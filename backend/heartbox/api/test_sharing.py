"""End-to-end API checks for shared and private content."""
from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.core.files.storage import default_storage
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase, override_settings
from django.urls import reverse
from rest_framework.test import APIClient

from .models import DEFAULT_PROFILE_PICTURE, Comment, Connection, Family, Notification, Post, UserProfile
from .tests import ThrottleResetMixin, make_user, photo
from .views import resolve_category


@override_settings(
    USE_CLOUDINARY=False,
    PASSWORD_HASHERS=['django.contrib.auth.hashers.MD5PasswordHasher'],
)
class SharingTests(ThrottleResetMixin, TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.alice = make_user('alice@example.com', 'Alice')
        cls.bob = make_user('bob@example.com', 'Bob')
        cls.other = make_user('other@example.com', 'Other')
        cls.family = Family.objects.create_family('Smiths', '', creator=cls.alice)
        cls.family.members.add(cls.bob)

    def setUp(self):
        super().setUp()
        directory = self.enterContext(TemporaryDirectory())
        self.enterContext(override_settings(MEDIA_ROOT=directory))
        self.client = APIClient()
        self.client.force_login(self.alice)

    def upload(self, file, kind='IMAGE'):
        response = self.client.post(reverse('posts'), {
            'familyId': self.family.pk, 'title': 'At the beach', 'media_type': kind, 'media': file,
        })
        self.assertEqual(response.status_code, 201, response.content)
        return Post.objects.get()

    def assert_photo_available(self, url):
        # Consume the empty iterator so Django's test client handles cleanup.
        # Calling close() directly also closes the PostgreSQL test transaction.
        response = self.client.head(url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(b''.join(response.streaming_content), b'')

    def test_photo_membership_revocation_and_deletion(self):
        post = self.upload(photo())
        self.assertTrue(post.media_url.startswith('/api/media/local/post_media/'))
        self.assertEqual(Client().get(post.media_url).status_code, 404)
        self.client.force_login(self.other)
        self.assertEqual(self.client.get(post.media_url).status_code, 404)
        self.client.force_login(self.bob)
        response = self.client.get(post.media_url)
        self.assertEqual(response['Content-Type'], 'image/webp')
        self.assertIn('no-store', response['Cache-Control'])
        self.assertEqual(b''.join(response.streaming_content)[8:12], b'WEBP')
        self.family.members.remove(self.bob)
        self.assertEqual(self.client.get(post.media_url).status_code, 404)
        self.client.force_login(self.alice)
        with self.captureOnCommitCallbacks(execute=True):
            self.client.delete(reverse('post_detail', args=[post.id]))
        self.assertFalse(default_storage.exists(post.media_url.removeprefix('/api/media/local/')))

    def test_video_ranges_and_validation(self):
        data = b'\0\0\0\x18ftypmp42' + bytes(range(128))
        post = self.upload(SimpleUploadedFile('video.mp4', data, content_type='video/mp4'), 'VIDEO')
        for request_range, start, stop in [('5-11', 5, 12), ('120-', 120, 140), ('-6', 134, 140)]:
            response = self.client.get(post.media_url, HTTP_RANGE='bytes=' + request_range)
            self.assertEqual(response.status_code, 206)
            self.assertEqual(response['Content-Range'], f'bytes {start}-{stop - 1}/{len(data)}')
            self.assertEqual(response['Content-Type'], 'video/mp4')
            self.assertEqual(b''.join(response.streaming_content), data[start:stop])
        self.assertEqual(self.client.get(post.media_url, HTTP_RANGE='bytes=500-').status_code, 416)
        response = self.client.post(reverse('posts'), {
            'familyId': self.family.pk, 'title': 'Invalid file', 'media_type': 'VIDEO',
            'media': SimpleUploadedFile('video.mp4', b'not a video', content_type='video/mp4'),
        })
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Post.objects.count(), 1)

    @override_settings(USE_CLOUDINARY=True)
    @patch('api.media.requests.get')
    @patch('api.media.cloudinary.utils.cloudinary_url', return_value=('https://example.com/image', {}))
    @patch('api.media.cloudinary.uploader.upload')
    def test_private_cloud_delivery(self, upload, sign, fetch):
        post = self.upload(photo())
        self.assertEqual(upload.call_args.kwargs['type'], 'authenticated')
        self.client.force_login(self.other)
        self.assertEqual(self.client.get(post.media_url).status_code, 404)
        sign.assert_not_called()
        self.client.force_login(self.bob)
        fetch.return_value.status_code = 200
        fetch.return_value.iter_content.return_value = [b'photo']
        response = self.client.get(post.media_url)
        self.assertEqual(b''.join(response.streaming_content), b'photo')
        fetch.return_value.iter_content.assert_called_once_with(64 * 1024)
        self.assertTrue(sign.call_args.kwargs['sign_url'])
        self.assertEqual(sign.call_args.kwargs['type'], 'authenticated')

    def test_profile_update_only_affects_session_owner(self):
        response = self.client.patch(reverse('update_profile'), {
            'userId': self.bob.pk, 'first_name': ' Sunny ', 'profile_picture': photo(), 'is_staff': True,
        })
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()['first_name'], 'Sunny')
        self.assertEqual(response.json()['id'], str(self.alice.pk))
        picture = response.json()['profile_picture']
        self.assert_photo_available(picture)
        self.alice.refresh_from_db()
        self.assertFalse(self.alice.is_staff)
        self.bob.refresh_from_db()
        self.assertEqual(self.bob.first_name, 'Bob')
        self.assertEqual(self.client.patch(reverse('update_profile'), {'first_name': ' '}).status_code, 400)
        self.client.force_login(self.other)
        self.assertEqual(self.client.get(picture).status_code, 404)
        self.client.force_login(self.alice)
        response = self.client.patch(reverse('update_profile'), {'remove_picture': True}, format='json')
        self.assertEqual(response.json()['profile_picture'], DEFAULT_PROFILE_PICTURE)
        self.assertEqual(self.client.get(picture).status_code, 404)

    def test_profile_privacy_applies_to_photo_search_and_relics(self):
        photo_url = self.client.patch(reverse('update_profile'), {'profile_picture': photo()}).json()['profile_picture']
        Post.objects.create_post('Title', '', self.alice, self.family)
        profile = reverse('user_details_by_id') + f'?userId={self.alice.pk}'
        search = reverse('search') + '?q=Alice'
        self.client.force_login(self.other)
        self.assertEqual(self.client.get(search).json()['people'], [])
        UserProfile.objects.filter(pk=self.alice.pk).update(profile_visibility='everyone')
        self.assertEqual(self.client.get(profile).status_code, 200)
        self.assertEqual(len(self.client.get(search).json()['people']), 1)
        self.client.force_login(self.bob)
        UserProfile.objects.filter(pk=self.alice.pk).update(profile_visibility='connections')
        self.assertEqual(self.client.get(profile).status_code, 404)
        self.assertEqual(self.client.get(photo_url).status_code, 404)
        self.assertEqual(self.client.get(search).json()['people'], [])
        self.assertEqual(self.client.get(reverse('posts')).json()[0]['user_details']['profile_picture'],
                         DEFAULT_PROFILE_PICTURE)
        connection = Connection.objects.create(from_user=self.alice, to_user=self.bob)
        self.assertEqual(self.client.get(profile).status_code, 404)
        connection.accept()
        self.assertEqual(self.client.get(profile).status_code, 200)
        self.assert_photo_available(photo_url)

    def test_gallery_scope_and_nested_comments(self):
        category = resolve_category('Christmas')
        sent = Post.objects.create_post('Sent', '', self.alice, self.family, categories=[category])
        received = Post.objects.create_post('Received', '', self.bob, self.family, categories=[category])
        Post.objects.create_post('Other', '', self.bob, self.family)
        parent = Comment.objects.create_comment('Hello!', self.bob, received)
        self.client.post(reverse('comments'), {'message': 'Hi!', 'postId': received.pk, 'parentId': parent.pk})
        comments = self.client.get(reverse('comments'), {'postId': received.pk}).json()
        self.assertEqual(comments[0]['replies'][0]['parent_user']['first_name'], 'Bob')
        items = self.client.get(reverse('posts'), {'scope': 'received', 'category': 'christmas'}).json()
        self.assertEqual([item['id'] for item in items], [received.pk])
        self.assertTrue(items[0]['family_details']['is_creator'])
        self.assertEqual(items[0]['comments_count'], 2)
        sent_items = self.client.get(reverse('posts_by_category', args=['christmas']), {'scope': 'sent'}).json()
        self.assertEqual([item['id'] for item in sent_items], [sent.pk])

    def test_relationship_labels_are_independent_and_private(self):
        connected = Connection.objects.create(from_user=self.alice, to_user=self.bob, status='ACCEPTED')
        url = reverse('connections')
        def label(value):
            return self.client.patch(url, {'connectionId': connected.pk, 'relationship': value}, format='json')

        self.assertEqual(label('Brother').status_code, 200)
        self.client.force_login(self.other)
        self.assertEqual(label('Cousin').status_code, 404)
        self.client.force_login(self.bob)
        self.assertEqual(self.client.get(url).json()[0]['relationship'], '')
        self.assertEqual(label('Sister').status_code, 200)
        self.bob.profile_visibility = 'private'
        self.bob.save()
        self.client.force_login(self.alice)
        member = self.client.get(url).json()[0]
        self.assertEqual(member['relationship'], 'Brother')
        self.assertIsNone(member['connection_count'])
        self.assertEqual(self.client.get(reverse('user_details_by_id'), {'userId': self.bob.pk}).status_code, 404)

    def test_notification_preferences_and_removal(self):
        self.alice.notify_likes = self.alice.notify_comments = self.alice.notify_family = False
        self.alice.save()
        self.client.force_login(self.other)
        joined = self.client.post(reverse('join_family'), {'inviteCode': self.family.invite_code})
        self.assertEqual(joined['X-Family-Id'], str(self.family.id))
        post = Post.objects.create_post('Title', '', self.alice, self.family)
        self.client.post(reverse('like_post', args=[post.pk]))
        self.client.post(reverse('comments'), {'message': 'Hello!', 'postId': post.pk})
        self.assertFalse(Notification.objects.filter(recipient=self.alice).exists())
        self.assertTrue(Notification.objects.filter(recipient=self.bob).exists())
        self.client.force_login(self.alice)
        self.client.post(reverse('remove_family_member', args=[self.family.pk]), {'userId': self.bob.pk})
        self.client.force_login(self.bob)
        self.assertEqual(self.client.get(reverse('notifications')).json(), [])
        self.assertEqual(self.client.get(reverse('notification_count')).json()['count'], 0)
        self.assertEqual(self.client.post(reverse('join_family'), {'inviteCode': self.family.invite_code}).status_code, 400)

    def test_anonymous_login_requires_csrf(self):
        client = Client(enforce_csrf_checks=True)
        payload = {'email': self.alice.email, 'password': 'a-strong-password-123'}
        self.assertEqual(client.post(reverse('user_login'), payload).status_code, 403)
        response = client.get(reverse('check_login'))
        self.assertIn('providers', response.json())
        response = client.post(reverse('user_login'), payload, HTTP_X_CSRFTOKEN=client.cookies['csrftoken'].value)
        self.assertEqual(response.status_code, 202)

    def test_invitations_require_consent_and_only_disclose_the_name(self):
        url = reverse('invite_connections', args=[self.family.pk])
        payload = {'userIds': [str(self.other.pk)]}
        self.assertEqual(self.client.post(url, payload, format='json').status_code, 400)
        Connection.objects.create(from_user=self.other, to_user=self.alice, status='ACCEPTED')
        for _ in range(2):
            self.assertEqual(self.client.post(url, payload, format='json').status_code, 204)
        self.assertFalse(self.family.is_member(self.other))
        invitation = Notification.objects.get(notification_type='GROUP_INVITATION')
        respond = reverse('respond_to_invitation', args=[invitation.id])
        self.client.force_login(self.bob)
        self.assertEqual(self.client.post(url, payload, format='json').status_code, 403)
        self.assertEqual(self.client.post(respond, {'action': 'accept'}).status_code, 404)
        self.client.force_login(self.other)
        item = self.client.get(reverse('notifications')).json()[0]
        self.assertEqual(item['family_details'], {'id': self.family.pk, 'family_name': 'Smiths'})
        self.assertEqual(self.client.post(respond, {'action': 'accept'}).status_code, 200)
        self.assertTrue(self.family.is_member(self.other))
        self.assertEqual(self.client.post(respond, {'action': 'accept'}).status_code, 404)

    def test_declining_or_rotating_the_code_revokes_pending_invitations(self):
        Connection.objects.create(from_user=self.alice, to_user=self.other, status='ACCEPTED')
        for decline in [True, False]:
            self.client.force_login(self.alice)
            self.client.post(reverse('invite_connections', args=[self.family.pk]),
                             {'userIds': [str(self.other.pk)]}, format='json')
            invitation = Notification.objects.get(notification_type='GROUP_INVITATION')
            respond = reverse('respond_to_invitation', args=[invitation.id])
            self.client.force_login(self.other)
            if decline:
                self.assertEqual(self.client.post(respond, {'action': 'decline'}).status_code, 204)
            else:
                self.family.regenerate_invite_code()
            self.assertEqual(self.client.post(respond, {'action': 'accept'}).status_code, 404)
            self.assertFalse(self.family.is_member(self.other))

    def test_family_creation_cover_and_last_member(self):
        response = self.client.post(reverse('family'), {'family_name': 'New', 'family_picture': photo()})
        family = Family.objects.get(pk=response['X-Family-Id'])
        self.assert_photo_available(family.family_picture)
        self.assertEqual(self.client.post(reverse('leave_family'), {'familyId': family.pk}).status_code, 400)
        self.client.force_login(self.bob)
        self.assertEqual(self.client.head(family.family_picture).status_code, 404)
