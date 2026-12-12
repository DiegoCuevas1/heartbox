"""Local browser-test API. Always uses a disposable database, media and mail."""
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory

from django.core.management import execute_from_command_line


if __name__ == "__main__":
    with TemporaryDirectory(prefix="heartbox-e2e-") as directory:
        os.environ.update(
            DJANGO_SETTINGS_MODULE="website.settings",
            DJANGO_ENV="development",
            DATABASE_URL="sqlite:///" + (Path(directory) / "test.sqlite3").as_posix(),
            EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
            CLOUDINARY_CLOUD_NAME="", CLOUDINARY_API_KEY="", CLOUDINARY_API_SECRET="",
            THROTTLE_AUTH="100/min",
            FRONTEND_URL="http://127.0.0.1:3100",
            CSRF_TRUSTED_ORIGINS="http://127.0.0.1:3100",
            ALLOWED_HOSTS="127.0.0.1,localhost",
        )
        from django.conf import settings

        settings.MEDIA_ROOT = Path(directory) / "media"
        execute_from_command_line(["manage.py", "migrate", "--noinput", "--verbosity=0"])
        # Signup is invite-only, so seed a HeartBox the browser tests can join and
        # share its code with the specs through a repo-root file.
        execute_from_command_line([
            "manage.py", "bootstrap_heartbox",
            "--email", "beta@example.test", "--password", "beta-owner-password-123",
            "--first-name", "Beta", "--last-name", "Owner", "--box-name", "Beta Family",
        ])
        from api.models import Family

        code_file = Path(__file__).resolve().parents[2] / ".e2e-invite.json"
        code_file.write_text(json.dumps({"inviteCode": Family.objects.get(family_name="Beta Family").invite_code}))
        execute_from_command_line(["manage.py", "runserver", "127.0.0.1:8100", "--noreload"])
