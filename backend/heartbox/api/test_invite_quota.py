"""A HeartBox's lifetime allowance is shared by all ways of joining."""
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest import skipUnless

from django.db import connection, connections
from django.test import TestCase, TransactionTestCase, override_settings
from django.urls import reverse
from rest_framework.test import APIClient

from .models import Connection, Family, Notification, UserProfile
from .tests import ThrottleResetMixin, make_user


def signed_in(user):
    client = APIClient()
    client.force_authenticate(user)
    return client


def signup(code, email, **overrides):
    data = {
        'firstName': 'New', 'lastName': 'Member', 'email': email,
        'password': 'a-strong-password-123', 'inviteCode': code,
        **overrides,
    }
    return APIClient().post(reverse('user_signup'), data, format='json')


@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class InviteQuotaTests(ThrottleResetMixin, TestCase):
    def setUp(self):
        super().setUp()
        self.owner = make_user('owner@example.test')
        self.manager = signed_in(self.owner)
        self.box = Family.objects.create_family('Family album', '', self.owner)
        self.pending = self.box.family_notifications.filter(notification_type='GROUP_INVITATION')

    def assert_quota(self, used, viewer=None):
        self.box.refresh_from_db()
        self.assertEqual(self.box.invites_used, used)
        response = (viewer or self.manager).get(reverse('family'), {'familyId': self.box.pk})
        self.assertEqual(response.status_code, 200)
        box, = response.json()
        self.assertEqual(box['invite_limit'], 5)
        self.assertEqual(box['invites_remaining'], 5 - used)
        self.assertEqual(box['invite_code'], self.box.invite_code if used < 5 else None)

    def join(self, user):
        return signed_in(user).post(reverse('join_family'), {'inviteCode': self.box.invite_code})

    def add_members(self, count):
        users = [make_user(f'member{i}@example.test') for i in range(count)]
        for user in users:
            self.assertEqual(self.join(user).status_code, 200)
        return users

    def connect(self, email):
        user = make_user(email)
        Connection.objects.create(from_user=self.owner, to_user=user, status='ACCEPTED')
        return user

    def invite(self, *users):
        ids = [str(user.pk) for user in users]
        url = reverse('invite_connections', args=[self.box.pk])
        return self.manager.post(url, {'userIds': ids}, format='json')

    def test_only_successful_joins_spend_invites(self):
        self.assert_quota(0)
        code = self.box.invite_code
        self.assertEqual(signup(code, 'new@example.test', password='123').status_code, 400)
        self.assertEqual(signup(code, self.owner.email).status_code, 409)
        self.assert_quota(0)
        self.assertEqual(signup(code, 'new@example.test').status_code, 200)
        self.assert_quota(1)
        member, = self.add_members(1)
        self.assertEqual(self.join(member).status_code, 400)
        self.assert_quota(2, signed_in(member))

        guest = self.connect('guest@example.test')
        client = signed_in(guest)
        for action, expected in [('decline', 204), ('accept', 200)]:
            self.assertEqual(self.invite(guest).status_code, 204)
            self.assertEqual(self.invite(guest).status_code, 204)
            self.assert_quota(2)
            url = reverse('respond_to_invitation', args=[self.pending.get().pk])
            self.assertEqual(client.post(url, {'action': action}).status_code, expected)
            self.assertEqual(client.post(url, {'action': 'accept'}).status_code, 404)
        self.assert_quota(3)
        self.assertTrue(self.box.is_member(guest))

    def test_last_join_expires_pending_invites_and_blocks_all_entry_points(self):
        self.add_members(4)
        self.assert_quota(4)
        first = self.connect('first@example.test')
        second = self.connect('second@example.test')
        self.assertEqual(self.invite(first, second).status_code, 409)
        self.assertFalse(self.pending.exists())
        self.assertEqual(self.invite(first).status_code, 204)
        invitation = self.pending.get()
        code = self.box.invite_code
        self.assertEqual(signup(code, 'last@example.test').status_code, 200)
        self.assert_quota(5)
        self.assertFalse(self.pending.exists())
        url = reverse('respond_to_invitation', args=[invitation.pk])
        self.assertEqual(signed_in(first).post(url, {'action': 'accept'}).status_code, 404)
        self.assertEqual(self.invite(second).status_code, 409)
        self.assertEqual(self.join(second).status_code, 409)
        self.assertEqual(signup(code, 'blocked@example.test').status_code, 409)
        self.assertFalse(UserProfile.objects.filter(email='blocked@example.test').exists())
        self.assertFalse(Notification.objects.filter(family_joined=self.box, sender=second).exists())
        self.assertEqual(self.box.members.count(), 6)
        self.assert_quota(5)

    def test_rotation_departures_and_new_owner_do_not_refund_joins(self):
        successor, removed, leaving = self.add_members(3)
        settings = reverse('update_family', args=[self.box.pk])
        old_code = self.box.invite_code
        self.assertEqual(self.manager.patch(settings, {'regenerate_invite_code': True}).status_code, 200)
        self.assert_quota(3)
        self.assertNotEqual(self.box.invite_code, old_code)
        remove = reverse('remove_family_member', args=[self.box.pk])
        self.assertEqual(self.manager.post(remove, {'userId': removed.pk}).status_code, 200)
        self.assert_quota(3)
        leave = reverse('leave_family')
        self.assertEqual(signed_in(leaving).post(leave, {'familyId': self.box.pk}).status_code, 200)
        self.assertEqual(self.manager.post(leave, {'familyId': self.box.pk}).status_code, 200)
        self.assert_quota(3, signed_in(successor))
        self.assertEqual(self.box.creator_id, successor.pk)
        self.assertEqual(self.join(leaving).status_code, 200)
        self.assertEqual(self.join(removed).status_code, 200)
        self.assertEqual(self.join(self.owner).status_code, 409)
        self.assert_quota(5, signed_in(successor))
        other = Family.objects.create_family('Another album', '', successor)
        self.assertEqual(other.invites_used, 0)
        self.assertEqual(signup(other.invite_code, 'elsewhere@example.test').status_code, 200)


@skipUnless(connection.vendor == 'postgresql', 'Requires PostgreSQL row locks.')
@override_settings(PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'])
class LastInviteRaceTests(ThrottleResetMixin, TransactionTestCase):
    def test_two_simultaneous_signups_only_create_one_account(self):
        owner = make_user('owner@example.test')
        box = Family.objects.create_family('Family album', '', owner)
        Family.objects.filter(pk=box.pk).update(invites_used=4)
        barrier = Barrier(2, timeout=10)
        emails = ['one@example.test', 'two@example.test']

        def claim(email):
            try:
                barrier.wait()
                return signup(box.invite_code, email).status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(claim, emails))
        self.assertCountEqual(results, [200, 409])
        box.refresh_from_db()
        self.assertEqual(box.invites_used, 5)
        created = UserProfile.objects.get(email__in=emails)
        self.assertTrue(box.is_member(created))
        self.assertEqual(box.members.count(), 2)
