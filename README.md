# HeartBox

HeartBox is a private family album. Create a HeartBox, invite someone, then share a story, photo or video as a **relic**. Members can browse a timeline, filter by occasion, open the Sent and Received galleries, leave hearts and reply to comments.

Created by Diego Cuevas, Kyle Mantovani and Rob Mantovani.

See the [release plan](PLAN.md) for the proposed family beta and remaining checks.

## Local setup

Use Python 3.12 and Node.js 22. From the repository root in PowerShell, install the dependencies once.

```powershell
python -m venv backend/heartbox/.venv
backend/heartbox/.venv/Scripts/python.exe -m pip install -r backend/heartbox/requirements.txt
npm.cmd ci --prefix frontend
```

On macOS or Linux, use `python3`, `backend/heartbox/.venv/bin/python` and `npm` in place of their Windows equivalents.

Start both servers from the repository root.

```powershell
python start.py
```

Open [HeartBox](http://127.0.0.1:3000). The launcher applies pending migrations, starts Django on port 8000 and Next.js on port 3000. Press Ctrl+C to stop both. Restart after changing Python files. For a manual Django startup with hot reload, run `python manage.py runserver` from the activated backend environment and run `npm run dev` in `frontend` separately.

Use `--prod` to preview navigation with a production frontend build. The launcher builds and runs the same Next.js standalone server used in Docker, including its public files and static assets. Django still runs as a local development server.

```powershell
python start.py --prod
```

Registration is invite-only, so the first account has to be created from the command line. Run this once (the launcher must have migrated the database), then share the invite code it prints last:

```powershell
backend/heartbox/.venv/Scripts/python.exe backend/heartbox/manage.py bootstrap_heartbox --email you@example.com --password "a-strong-password" --first-name "Your" --last-name "Name" --box-name "My family"
```

Everyone else signs up at [sign-up](http://127.0.0.1:3000/auth/sign-up) with that code and joins the HeartBox automatically.

Local development uses SQLite at `backend/heartbox/db.sqlite3` and stores uploads in `backend/heartbox/media/`. No secrets or external services are required. Password reset emails appear in the Django console. See [backend settings](backend/heartbox/.env.example) and [frontend settings](frontend/.env.example) for optional overrides in `backend/heartbox/.env` and `frontend/.env.local`.

### Beta invites

Each HeartBox starts with **five invites** in addition to its creator. The wall and settings show how many remain. Signing up with the code, joining with an existing account or accepting a direct invitation uses one invite. Sending or declining an invitation uses none. Pending invitations expire when the fifth person joins.

Leaving, removing someone, changing managers or replacing the code won’t restore invites. Rejoining uses another invite. Each new HeartBox gets its own five, so the total number of beta accounts can still grow.

When upgrading, existing members keep access. The migration counts current members other than the manager toward the five. Older versions didn’t track members who had already left.

## Try sharing a memory

1. Run `bootstrap_heartbox` (above) to create the first owner and HeartBox, then copy the invite code it prints.
2. In a second browser profile or private window, sign up at **Sign up** with the invite code — you land inside that HeartBox. Choose **Add a relic** and save a photo or story.
3. Open the shared relic, add a heart or a comment, then check notifications in the first window.
4. To invite people directly, open a member’s profile and send a connection request. After acceptance, a HeartBox manager can invite that connection. The recipient can join or decline from Notifications.

Only members can browse a HeartBox. A connection alone grants no access to relics. Each person chooses their own private relationship labels. Profile visibility controls discovery and profile access. A member’s name still appears alongside their contributions.

The manager can replace a code or remove members. When a manager leaves, the longest-standing remaining active member takes over. At least one active member must stay in each HeartBox. Managers must leave their HeartBoxes before deactivating their account. Deactivation retains existing contributions and requires an administrator to reactivate the account.

## Checks

Run these from the repository root in PowerShell.

```powershell
backend/heartbox/.venv/Scripts/python.exe backend/heartbox/manage.py check
backend/heartbox/.venv/Scripts/python.exe backend/heartbox/manage.py makemigrations --check --dry-run
backend/heartbox/.venv/Scripts/python.exe backend/heartbox/manage.py test api
npm.cmd run lint --prefix frontend
npm.cmd run typecheck --prefix frontend
npm.cmd run build --prefix frontend
```

For browser tests, stop any Next.js development server in this checkout. Playwright starts separate servers on ports 3100 and 8100 with a disposable database, isolated media and in-memory email. The same suite runs with Chromium in GitHub Actions.

```powershell
cd frontend
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

On Windows with Edge installed, you can skip the Chromium installation and set `$env:HEARTBOX_BROWSER = "msedge"` before running the tests.

The [CI workflow](.github/workflows/ci.yml) also includes a recovery drill on a separate runner. It creates synthetic accounts, shares a photo and a generated video, checks access after a restart and repeats the checks against a restored copy. See the [backup and recovery guide](docs/recovery.md) for the procedure and its storage limits.

## Architecture and storage

- The [Next.js app](frontend/src/app) uses React, TypeScript and Tailwind. The [Django REST API](backend/heartbox/api/urls.py) uses session authentication and CSRF protection. Next.js proxies `/api/`, `/accounts/`, `/admin/` and `/static/` locally. [Caddy](Caddyfile) routes these paths in production. Check [API health](http://127.0.0.1:3000/api/health) through the same origin as the app.
- New uploads are served through authenticated `/api/media/` routes that check access on every request. Photos are resized and re-encoded as WebP with EXIF removed. Default upload limits are 10 MB per image and 50 MB per video. Video playback depends on browser codec support.
- Set all three Cloudinary credentials to use authenticated Cloudinary storage for new files. Leave all three blank for local storage. Keep existing storage available when changing providers. Legacy Cloudinary public IDs still resolve through their original delivery URLs. These files need a separate migration to restrict access to previously public links.

## Deployment

For a single Ubuntu VPS, follow the [HTTPS staging runbook](docs/staging.md). It covers separate credentials, SMTP, test accounts, a private restore drill and rollback.

The [Compose stack](docker-compose.yml) runs PostgreSQL 16, Django, Next.js and Caddy. Back up your database and uploads before upgrading. For older databases without Django migration history, reconcile the existing schema with the migrations on a copy first.

1. Point a domain at the server. Copy the root [.env.example](.env.example) to `.env`. Set the domain, a unique Django secret, a strong URL-safe PostgreSQL password and working SMTP settings. Keep credentials outside version control.
2. Run `docker compose up -d --build`. The API image build collects static files, and its entrypoint runs migrations at startup. Caddy handles HTTPS.
3. Create the first HeartBox owner and its invite code. Registration is invite-only, so this bootstraps the first account; the last line printed is the code to share. Set the owner’s email, a strong password and the HeartBox name:

   ```sh
   docker compose exec backend python manage.py bootstrap_heartbox --email you@example.com --password "a-strong-password" --first-name "Your" --last-name "Name" --box-name "My family"
   ```

   Re-running the command with the same email reuses that owner and can add another HeartBox (run it again with a different `--box-name`).
4. Run `docker compose exec backend python manage.py createsuperuser` for the Django admin. Verify the public `/api/health` endpoint, password reset and private photo playback.
5. Schedule backups for PostgreSQL and the `heartbox_media` volume or your configured external storage. Verify that you can restore them.

Optional Google, Facebook and GitHub sign-in requires each provider’s client ID and secret. Register `https://<DOMAIN>/accounts/<provider>/login/callback/` with that provider. Use `google`, `facebook` or `github` for the provider name. Registration is invite-only, so social sign-in only works for accounts that already exist; it never creates a new one.
