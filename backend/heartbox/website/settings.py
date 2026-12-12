"""
Django settings for the HeartBox API.

Every deploy-specific value comes from the environment (see .env.example).
Local development works with no .env at all: DEBUG defaults to on only when
DJANGO_ENV is "development" (the default), and deployed environments refuse to start
without a real SECRET_KEY.
"""
import os
from pathlib import Path
from urllib.parse import urlsplit

import dj_database_url
from django.conf import global_settings
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent


def env_list(name, default=""):
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]


def env_bool(name, default=False):
    return os.getenv(name, str(default)).lower() in ("1", "true", "yes", "on")


DJANGO_ENV = os.getenv("DJANGO_ENV", "development")
IS_STAGING = DJANGO_ENV == "staging"
IS_DEPLOYED = DJANGO_ENV in ("staging", "production")

DEBUG = False if IS_STAGING else env_bool("DEBUG", default=not IS_DEPLOYED)

SECRET_KEY = os.getenv("SECRET_KEY")
if not SECRET_KEY:
    if IS_DEPLOYED:
        raise ImproperlyConfigured(f"SECRET_KEY must be set in {DJANGO_ENV}.")
    SECRET_KEY = "dev-only-insecure-secret-key"

ALLOWED_HOSTS = env_list("ALLOWED_HOSTS", "localhost,127.0.0.1,backend")

# The public URL of the Next.js app. Used for password reset links and
# redirects after social login.
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000").rstrip("/")

SITE_ID = 1

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "corsheaders",
    "api.apps.ApiConfig",
    "django.contrib.sites",
    "allauth",
    "allauth.account",
    "allauth.socialaccount",
    "allauth.socialaccount.providers.google",
    "allauth.socialaccount.providers.facebook",
    "allauth.socialaccount.providers.github",
    "cloudinary",
]

SOCIALACCOUNT_PROVIDERS = {
    "google": {
        "APP": {
            "client_id": os.getenv("GOOGLE_CLIENT_ID"),
            "secret": os.getenv("GOOGLE_CLIENT_SECRET"),
            "key": "",
        },
        "SCOPE": ["profile", "email"],
        "AUTH_PARAMS": {"access_type": "online"},
    },
    "facebook": {
        "APP": {
            "client_id": os.getenv("FACEBOOK_CLIENT_ID"),
            "secret": os.getenv("FACEBOOK_CLIENT_SECRET"),
            "key": "",
        },
        "METHOD": "oauth2",
        "SCOPE": ["email", "public_profile"],
        "FIELDS": ["id", "email", "name", "first_name", "last_name", "picture"],
    },
    "github": {
        "APP": {
            "client_id": os.getenv("GITHUB_CLIENT_ID"),
            "secret": os.getenv("GITHUB_CLIENT_SECRET"),
            "key": "",
        },
        "SCOPE": ["user", "email"],
    },
}

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "allauth.account.middleware.AccountMiddleware",
]

# The frontend proxies /api and /accounts to Django, so browsers see a single
# origin and CORS is normally not needed. Only list origins here if the
# frontend calls the API directly from another domain.
DEFAULT_ORIGINS = FRONTEND_URL if IS_DEPLOYED else f"{FRONTEND_URL},http://127.0.0.1:3000"
CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS", DEFAULT_ORIGINS)
CORS_ALLOW_CREDENTIALS = True
CSRF_TRUSTED_ORIGINS = env_list("CSRF_TRUSTED_ORIGINS", DEFAULT_ORIGINS)
if IS_STAGING:
    origin = urlsplit(FRONTEND_URL)
    if (origin.scheme != "https" or not origin.hostname
            or FRONTEND_URL != f"https://{origin.netloc}" or origin.username is not None
            or origin.hostname not in ALLOWED_HOSTS or "*" in ALLOWED_HOSTS):
        raise ImproperlyConfigured("Staging needs an HTTPS FRONTEND_URL and its host in ALLOWED_HOSTS.")
    if CSRF_TRUSTED_ORIGINS != [FRONTEND_URL] or CORS_ALLOWED_ORIGINS != [FRONTEND_URL]:
        raise ImproperlyConfigured("Only the staging FRONTEND_URL may be trusted for CSRF and CORS.")

SESSION_ENGINE = "django.contrib.sessions.backends.db"
SESSION_COOKIE_AGE = 60 * 60 * 24 * 30  # 30 days
SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SAMESITE = "Lax"
# The frontend reads the CSRF cookie to send it back in the X-CSRFToken header.
CSRF_COOKIE_HTTPONLY = False

# Trust the reverse proxy (Caddy / Next.js rewrites) for scheme and host.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = env_bool("USE_X_FORWARDED_HOST", default=True)

if IS_DEPLOYED:
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_SSL_REDIRECT = IS_STAGING or env_bool("SECURE_SSL_REDIRECT")
    SECURE_HSTS_SECONDS = int(os.getenv("SECURE_HSTS_SECONDS", "3600" if IS_STAGING else "0"))
    if IS_STAGING and SECURE_HSTS_SECONDS < 1:
        raise ImproperlyConfigured("Staging requires a positive SECURE_HSTS_SECONDS.")
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SECURE_REFERRER_POLICY = "strict-origin" if IS_STAGING else "same-origin"

ROOT_URLCONF = "website.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "website.wsgi.application"

# Keep local data in this project regardless of the working directory.
if IS_DEPLOYED and not os.getenv("DATABASE_URL"):
    raise ImproperlyConfigured(f"DATABASE_URL must be set in {DJANGO_ENV}.")
DATABASES = {
    "default": dj_database_url.config(
        default=f"sqlite:///{(BASE_DIR / 'db.sqlite3').as_posix()}",
        conn_max_age=int(os.getenv("DB_CONN_MAX_AGE", "60")),
        conn_health_checks=True,
    )
}

AUTHENTICATION_BACKENDS = (
    "django.contrib.auth.backends.ModelBackend",
    "allauth.account.auth_backends.AuthenticationBackend",
)

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework.authentication.SessionAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    # Number of trusted reverse proxies in front of Django, so throttling uses
    # the real client IP from X-Forwarded-For (1 behind Caddy).
    "NUM_PROXIES": int(os.environ["NUM_PROXIES"]) if os.getenv("NUM_PROXIES") else None,
    "DEFAULT_THROTTLE_RATES": {
        "auth": os.getenv("THROTTLE_AUTH", "10/min"),
        "invite": os.getenv("THROTTLE_INVITE", "10/min"),
        "password_reset": os.getenv("THROTTLE_PASSWORD_RESET", "5/hour"),
    },
}

LANGUAGE_CODE = "en-us"
TIME_ZONE = "America/New_York"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_ROOT = BASE_DIR / "media"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
AUTH_USER_MODEL = "api.UserProfile"

CLOUDINARY = {
    "cloud_name": os.getenv("CLOUDINARY_CLOUD_NAME"),
    "api_key": os.getenv("CLOUDINARY_API_KEY"),
    "api_secret": os.getenv("CLOUDINARY_API_SECRET"),
}
USE_CLOUDINARY = all(CLOUDINARY.values())
if any(CLOUDINARY.values()) and not USE_CLOUDINARY:
    raise ImproperlyConfigured("Set all three CLOUDINARY_* credentials or leave them all blank.")

# Upload limits enforced by the API (bytes). Keep these small: media storage
# and bandwidth are the largest running cost.
MAX_IMAGE_UPLOAD_BYTES = int(os.getenv("MAX_IMAGE_UPLOAD_BYTES", str(10 * 1024 * 1024)))
MAX_VIDEO_UPLOAD_BYTES = int(os.getenv("MAX_VIDEO_UPLOAD_BYTES", str(50 * 1024 * 1024)))

# Email (password resets). Staging always uses authenticated, encrypted SMTP.
EMAIL_BACKEND = os.getenv(
    "EMAIL_BACKEND",
    "django.core.mail.backends.smtp.EmailBackend"
    if IS_DEPLOYED
    else "django.core.mail.backends.console.EmailBackend",
)
EMAIL_HOST = os.getenv("EMAIL_HOST", "")
EMAIL_PORT = int(os.getenv("EMAIL_PORT", "587"))
EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "")
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", default=True)
EMAIL_USE_SSL = env_bool("EMAIL_USE_SSL")
DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", "HeartBox <no-reply@heartbox.app>")
PASSWORD_RESET_TIMEOUT = int(os.getenv(
    "PASSWORD_RESET_TIMEOUT", "3600" if IS_STAGING else global_settings.PASSWORD_RESET_TIMEOUT
))
if PASSWORD_RESET_TIMEOUT < 1:
    raise ImproperlyConfigured("PASSWORD_RESET_TIMEOUT must be positive.")
if IS_STAGING:
    EMAIL_TIMEOUT = 10
    if EMAIL_BACKEND != "django.core.mail.backends.smtp.EmailBackend":
        raise ImproperlyConfigured("Staging requires SMTP.")
    for key in ("EMAIL_HOST", "EMAIL_HOST_USER", "EMAIL_HOST_PASSWORD", "DEFAULT_FROM_EMAIL"):
        if not os.getenv(key, "").strip():
            raise ImproperlyConfigured(f"Set {key} for staging SMTP.")
    if not 1 <= EMAIL_PORT <= 65535 or EMAIL_USE_TLS == EMAIL_USE_SSL:
        raise ImproperlyConfigured("Use a valid SMTP port and exactly one of EMAIL_USE_TLS and EMAIL_USE_SSL.")

# Social auth (django-allauth). Registration is invite-only, so allauth's own
# signup page and social auto-signup are closed; only existing accounts may sign in.
ACCOUNT_ADAPTER = "api.adapters.InviteOnlyAccountAdapter"
SOCIALACCOUNT_ADAPTER = "api.adapters.InviteOnlySocialAccountAdapter"
ACCOUNT_EMAIL_REQUIRED = True
ACCOUNT_UNIQUE_EMAIL = True
ACCOUNT_USERNAME_REQUIRED = False
ACCOUNT_USER_MODEL_USERNAME_FIELD = None
ACCOUNT_AUTHENTICATION_METHOD = "email"
ACCOUNT_EMAIL_VERIFICATION = "mandatory"
SOCIALACCOUNT_EMAIL_VERIFICATION = "none"
SOCIALACCOUNT_AUTO_SIGNUP = False

LOGIN_REDIRECT_URL = f"{FRONTEND_URL}/timeline"
LOGOUT_REDIRECT_URL = f"{FRONTEND_URL}/home"

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": os.getenv("LOG_LEVEL", "INFO")},
}
