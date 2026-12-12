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
        # Keep browser flows within the same five-join allowance as real users.
        execute_from_command_line([
            "manage.py", "bootstrap_heartbox",
            "--email", "beta@example.test", "--password", "beta-owner-password-123",
            "--first-name", "Beta", "--last-name", "Owner", "--box-name", "Beta Family",
        ])
        from api.models import Family

        first = Family.objects.get(family_name="Beta Family")
        sharing = Family.objects.create_family("Beta Family", "", first.creator)
        last_spot = Family.objects.create_family("Beta Family", "", first.creator)
        # Simulate four previous joins so the next signup exhausts this box.
        Family.objects.filter(pk=last_spot.pk).update(invites_used=4)
        code_file = Path(__file__).resolve().parents[2] / ".e2e-invite.json"
        code_file.write_text(json.dumps({
            "inviteCode": first.invite_code,
            "sharingCode": sharing.invite_code,
            "lastSpotCode": last_spot.invite_code,
        }))
        execute_from_command_line(["manage.py", "runserver", "127.0.0.1:8100", "--noreload"])
