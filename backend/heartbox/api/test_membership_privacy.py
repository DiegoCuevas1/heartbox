"""Membership changes must affect already signed-in clients and saved links."""
import json
from tempfile import TemporaryDirectory

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase, override_settings
from django.urls import reverse
from rest_framework.test import APIClient

from .models import Connection, Family, Post, UserProfile
from .tests import ThrottleResetMixin, make_user, photo


def signed_in(user):
    client = APIClient()
    client.force_login(user)
    return client


@override_settings(
    USE_CLOUDINARY=False,
    PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'],
)
class MembershipPrivacyTests(ThrottleResetMixin, TestCase):
    def setUp(self):
        super().setUp()
        directory = self.enterContext(TemporaryDirectory())
        self.enterContext(override_settings(MEDIA_ROOT=directory))
        owner = make_user('owner@example.test', 'Rosa')
        self.member = make_user('member@example.test', 'Luis')
        # Keep the connection after removal. Only shared membership grants access.
        Connection.objects.create(from_user=owner, to_user=self.member, status='ACCEPTED')
        self.manager = signed_in(owner)
        self.guest = signed_in(self.member)
        self.outsider = signed_in(make_user('other@example.test', 'Eli'))
        self.box = Family.objects.create_family('Seaside album', '', creator=owner)
        self.settings_url = reverse('update_family', args=[self.box.pk])

    def join(self):
        response = self.guest.post(reverse('join_family'), {'inviteCode': self.box.invite_code})
        self.assertEqual(response.status_code, 200)

    def remove(self):
        url = reverse('remove_family_member', args=[self.box.pk])
        response = self.manager.post(url, {'userId': self.member.pk})
        self.assertEqual(response.status_code, 200)

    def signup(self, email, **overrides):
        payload = {
            'firstName': 'New', 'lastName': 'Member', 'email': email,
            'password': 'a-strong-password-123', 'inviteCode': self.box.invite_code,
        }
        payload.update(overrides)
        return Client().post(reverse('user_signup'), json.dumps(payload), content_type='application/json')

    def test_signup_requires_a_current_invite_code(self):
        stale = self.box.invite_code
        self.box.regenerate_invite_code()
        closed = self.signup('new@example.test', inviteCode=stale)
        self.assertEqual(closed.status_code, 400)
        self.assertFalse(UserProfile.objects.filter(email='new@example.test').exists())
        opened = self.signup('new@example.test')
        self.assertEqual(opened.status_code, 200, msg=opened.content.decode())
        self.assertTrue(self.box.members.filter(email='new@example.test').exists())

    def test_signup_member_reads_shared_relic_then_loses_access_on_removal(self):
        shared = Post.objects.create_post('Seaside reunion', '', self.box.creator, self.box)
        response = self.signup('new@example.test')
        self.assertEqual(response.status_code, 200, msg=response.content.decode())
        newcomer = UserProfile.objects.get(email='new@example.test')
        client = signed_in(newcomer)
        self.assertEqual([p['id'] for p in client.get(reverse('posts')).json()], [shared.pk])
        self.manager.post(reverse('remove_family_member', args=[self.box.pk]), {'userId': newcomer.pk})
        self.assertEqual(client.get(reverse('posts')).json(), [])

    def test_discovery_and_galleries_follow_current_membership(self):
        shared = Post.objects.create_post('Seaside reunion', '', self.box.creator, self.box)

        def check(client, sent, received):
            results = client.get(reverse('search'), {'q': 'Seaside'}).json()
            self.assertEqual([box['id'] for box in results['families']], [self.box.pk] if sent or received else [])
            self.assertCountEqual([post['id'] for post in results['relics']], sent + received)
            for scope, expected in [('sent', sent), ('received', received)]:
                gallery = client.get(reverse('posts'), {'scope': scope}).json()
                self.assertCountEqual([post['id'] for post in gallery], expected)

        check(self.guest, [], [])
        self.join()
        contribution = Post.objects.create_post('Seaside walk', '', self.member, self.box)
        check(self.guest, [contribution.pk], [shared.pk])
        check(self.outsider, [], [])
        self.remove()
        check(self.guest, [], [])
        check(self.manager, [shared.pk], [contribution.pk])

    def test_saved_cover_and_video_range_requests_require_membership(self):
        cover = self.manager.patch(self.settings_url, {'family_picture': photo()}).json()['family_picture']
        header = b'\0\0\0\x18ftypmp42' + bytes(range(32))
        response = self.manager.post(reverse('posts'), {
            'familyId': self.box.pk, 'title': 'Seaside walk', 'media_type': 'VIDEO',
            'media': SimpleUploadedFile('walk.mp4', header, content_type='video/mp4'),
        })
        self.assertEqual(response.status_code, 201)
        video = Post.objects.get().media_url

        def check(client, allowed):
            # Read the streams instead of closing the responses: closing one
            # fires request_finished, which closes the test database connection.
            head = client.head(cover)
            self.assertEqual(head.status_code, 200 if allowed else 404)
            if allowed:
                self.assertEqual(b''.join(head.streaming_content), b'')
            part = client.get(video, HTTP_RANGE='bytes=4-7')
            self.assertEqual(part.status_code, 206 if allowed else 404)
            if allowed:
                self.assertEqual(b''.join(part.streaming_content), b'ftyp')

        check(self.guest, False)
        self.join()
        check(self.guest, True)
        check(self.outsider, False)
        self.remove()
        check(self.guest, False)
        check(self.manager, True)

    def test_removal_hides_comment_notifications_and_saved_detail_links(self):
        self.join()
        post = Post.objects.create_post('Seaside walk', '', self.member, self.box)
        response = self.manager.post(reverse('comments'), {'postId': post.pk, 'message': 'Private memory'})
        self.assertEqual(response.status_code, 201)
        url = reverse('notifications')
        notification, = self.guest.get(url).json()
        detail = {'notificationId': notification['id']}
        self.assertEqual(self.guest.get(url, detail).json()['comment_message'], 'Private memory')
        self.assertEqual(self.guest.get(reverse('notification_count')).json()['count'], 1)
        self.remove()
        for client in (self.guest, self.outsider):
            self.assertEqual(client.get(url).json(), [])
            self.assertEqual(client.get(reverse('notification_count')).json()['count'], 0)
            self.assertEqual(client.get(url, detail).status_code, 404)
            self.assertEqual(client.post(reverse('mark_notification_read', args=[notification['id']])).status_code, 404)
            self.assertEqual(client.get(reverse('comments'), {'postId': post.pk}).status_code, 404)

    def test_replacing_code_rejects_old_code_and_keeps_current_members(self):
        self.join()
        rotate = {'regenerate_invite_code': True}
        self.assertEqual(self.outsider.patch(self.settings_url, rotate).status_code, 404)
        self.assertEqual(self.guest.patch(self.settings_url, rotate).status_code, 403)
        replacement = self.manager.patch(self.settings_url, rotate).json()['invite_code']
        self.assertNotEqual(replacement, self.box.invite_code)
        self.assertTrue(self.box.is_member(self.member))
        join = reverse('join_family')
        self.assertEqual(self.outsider.post(join, {'inviteCode': self.box.invite_code}).status_code, 400)
        self.assertEqual(self.outsider.post(join, {'inviteCode': replacement}).status_code, 200)
