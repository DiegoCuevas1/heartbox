from django.core.cache import cache
from django.test import TestCase

from .models import Family, UserProfile


class SettingsTests(TestCase):
    def setUp(self):
        cache.clear()
        self.user = UserProfile.objects.create_user("olive@example.com", "Olive", "Hill", password="helloCarrot33")
        self.client.force_login(self.user)
        self.url = "/api/user/settings"
        self.auth = {"current_password": "helloCarrot33"}

    def test_preferences_are_private_and_persist(self):
        self.assertEqual(self.client.get(self.url).json()["profile_visibility"], "circle")
        changes = {"profile_visibility": "connections", "notify_likes": False}
        response = self.client.patch(self.url, changes, content_type="application/json")
        self.assertEqual(response.status_code, 200)
        settings = self.client.get(self.url).json()
        self.assertFalse(settings["notify_likes"])
        self.assertEqual(settings["profile_visibility"], "connections")
        self.assertNotIn("password", settings)
        self.client.logout()
        self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_invalid_settings_are_atomic(self):
        for data in [{"notify_likes": "no"}, {"profile_visibility": "any"}, {"is_staff": True}]:
            data["notify_family"] = False
            self.assertEqual(self.client.patch(self.url, data, content_type="application/json").status_code, 400)
        self.user.refresh_from_db()
        self.assertTrue(self.user.notify_family)
        self.assertFalse(self.user.is_staff)

    def test_change_password_validates_and_keeps_session(self):
        url = "/api/user/change-password"
        payload = {"new_password": "mintyCactus211"}
        self.assertEqual(self.client.post(url, payload).status_code, 400)
        self.assertEqual(self.client.post(url, {**self.auth, "new_password": "123"}).status_code, 400)
        self.assertEqual(self.client.post(url, {**self.auth, **payload}).status_code, 200)
        self.assertEqual(self.client.get(self.url).status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(payload["new_password"]))

    def test_deactivation_requires_password_and_signs_out(self):
        url = "/api/user/deactivate"
        self.assertEqual(self.client.post(url, {}).status_code, 400)
        self.assertEqual(self.client.post(url, self.auth).status_code, 204)
        self.user.refresh_from_db()
        self.assertFalse(self.user.is_active)
        self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_cannot_abandon_managed_box(self):
        Family.objects.create_family("Us", "", self.user)
        self.assertEqual(self.client.post("/api/user/deactivate", self.auth).status_code, 409)
        self.user.refresh_from_db()
        self.assertTrue(self.user.is_active)
