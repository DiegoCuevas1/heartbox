"""Exercise environment parsing without reading local credentials or contacting SMTP."""
import os
import runpy
from unittest.mock import patch

from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase

from website import settings as project_settings


def read_settings(**environment):
    with patch.dict(os.environ, environment, clear=True), patch("dotenv.load_dotenv"):
        return runpy.run_path(project_settings.__file__)


class StagingSettingsTests(SimpleTestCase):
    def staging(self, **overrides):
        return read_settings(**{
            "DJANGO_ENV": "staging",
            "SECRET_KEY": "test-signing-key",
            "DATABASE_URL": "postgres://example@db/heartbox",
            "FRONTEND_URL": "https://stage.example.test",
            "ALLOWED_HOSTS": "stage.example.test,localhost",
            "CSRF_TRUSTED_ORIGINS": "https://stage.example.test",
            "EMAIL_HOST": "smtp.example.test",
            "EMAIL_HOST_USER": "test-user",
            "EMAIL_HOST_PASSWORD": "test-only",
            "DEFAULT_FROM_EMAIL": "reset@example.test",
            **overrides,
        })

    def test_staging_enforces_https_and_smtp(self):
        config = self.staging(DEBUG="true", SECURE_SSL_REDIRECT="false")
        self.assertFalse(config["DEBUG"])
        for key in ("SECURE_SSL_REDIRECT", "SESSION_COOKIE_SECURE", "CSRF_COOKIE_SECURE"):
            self.assertTrue(config[key])
        self.assertEqual(config["SECURE_HSTS_SECONDS"], 3600)
        self.assertEqual(config["ALLOWED_HOSTS"], ["stage.example.test", "localhost"])
        self.assertEqual(config["CSRF_TRUSTED_ORIGINS"], [config["FRONTEND_URL"]])
        self.assertEqual(config["PASSWORD_RESET_TIMEOUT"], 3600)
        self.assertEqual(config["EMAIL_BACKEND"], "django.core.mail.backends.smtp.EmailBackend")
        self.assertEqual(config["EMAIL_PORT"], 587)
        self.assertTrue(config["EMAIL_USE_TLS"])
        self.assertFalse(config["EMAIL_USE_SSL"])

    def test_provider_and_timeout_overrides(self):
        config = self.staging(EMAIL_PORT="465", EMAIL_USE_TLS="false", EMAIL_USE_SSL="true",
                              PASSWORD_RESET_TIMEOUT="900", SECURE_HSTS_SECONDS="600")
        self.assertEqual(config["EMAIL_PORT"], 465)
        self.assertFalse(config["EMAIL_USE_TLS"])
        self.assertTrue(config["EMAIL_USE_SSL"])
        self.assertEqual(config["PASSWORD_RESET_TIMEOUT"], 900)
        self.assertEqual(config["SECURE_HSTS_SECONDS"], 600)

    def test_incomplete_or_insecure_staging_fails_closed(self):
        for key, value in {
            "SECRET_KEY": "", "DATABASE_URL": "", "EMAIL_HOST": "", "EMAIL_HOST_USER": "",
            "EMAIL_HOST_PASSWORD": "", "DEFAULT_FROM_EMAIL": "", "EMAIL_USE_TLS": "false",
            "EMAIL_USE_SSL": "true", "EMAIL_BACKEND": "django.core.mail.backends.console.EmailBackend",
            "SECURE_HSTS_SECONDS": "0", "PASSWORD_RESET_TIMEOUT": "0",
            "FRONTEND_URL": "http://stage.example.test", "ALLOWED_HOSTS": "*",
            "CSRF_TRUSTED_ORIGINS": "https://other.example.test",
        }.items():
            with self.subTest(key=key), self.assertRaises(ImproperlyConfigured):
                self.staging(**{key: value})

    def test_local_defaults_use_console_email(self):
        config = read_settings()
        self.assertTrue(config["DEBUG"])
        self.assertEqual(config["EMAIL_BACKEND"], "django.core.mail.backends.console.EmailBackend")
