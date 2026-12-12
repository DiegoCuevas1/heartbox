# HeartBox backup and recovery

Use [scripts/backup.py](../scripts/backup.py) from the repository root with Python 3.12 and Docker Compose v2. It covers the **PostgreSQL database and local media volume** in the supplied Compose stack. Cloudinary objects need a separate provider backup. Keep a protected copy of deployment secrets and record the application commit separately. The script never writes configuration or restores PostgreSQL roles.

## Take an offline backup

1. Confirm the Docker context, Compose project and free space. Use the same `COMPOSE_FILE` settings as the running installation. The examples assume the source project is named `heartbox`. You can omit `--project-name` for backup to use `COMPOSE_PROJECT_NAME` or Compose's default.
2. Schedule a maintenance window and stop any other writers. Leave `db` running. The script stops the backend during the snapshot and starts it again if it was running. API requests will fail while it is stopped.
3. Choose a new directory inside an existing, access-restricted folder outside the checkout. Replace the example date for every snapshot.

```sh
docker compose --project-name heartbox ps
python scripts/backup.py backup ../snapshots/heartbox-2026-12-11 --project-name heartbox
docker compose --project-name heartbox ps
```

Confirm that the backend is healthy and the public `/api/health` endpoint responds. If the machine crashed or restart failed, check the logs and run `docker compose --project-name heartbox start backend` if needed.

A complete directory contains `database.dump`, `media.tar` and a final `manifest.json` with SHA-256 checksums. Treat all three as sensitive. The database contains account data and sessions. Encrypt backups, store a copy off-host and restrict access. A missing manifest indicates an incomplete backup. Automated jobs should use unique destination names and alert on any nonzero exit.

## Restore into a new isolated project

Use a trusted backup. Checksums detect damage but cannot authenticate the person who created the dump. Use a separate checkout at the saved revision with its own root `.env`, fresh credentials, disabled outbound email and a private test domain. Keep production storage credentials out of the test environment. Use the supplied project-scoped named volumes and a private Docker network. Do not run concurrent Compose operations on the target.

Choose an unused project name different from the source. Explicit `--project-name` is required on restore and overrides `COMPOSE_PROJECT_NAME`. Keep that same name on every recovery command. The image build below prepares the media helper without starting the app.

```sh
docker compose --project-name hb-recovery-01 build backend
python scripts/backup.py restore ../snapshots/heartbox-2026-12-11 --project-name hb-recovery-01
docker compose --project-name hb-recovery-01 ps
```

The tool checks the manifest, refuses an existing target project or data volumes, starts only the database, extracts the files as the application user and restores the database in a transaction. The media helper bypasses normal startup migrations. If any step fails, keep the failed project isolated, investigate and use a fresh project name on retry.

## Verify and roll back

1. On an isolated host or with distinct private port bindings, start the restored stack using `docker compose --project-name hb-recovery-01 up -d --build`. The default Caddy ports overlap with a live stack on the same host. Avoid exposing a second copy of family data publicly.
2. With authorized test accounts, check a known photo, video playback and seeking, a comment thread and membership. Check that a nonmember cannot open saved links to the same files. Verify a second time after a restart. Record the backup ID, elapsed recovery time and results.
3. For an actual recovery, keep writes paused until the restored copy is verified and the loss window since the snapshot is understood. Reconfigure only the selected replacement with its production settings, then route traffic to it and repeat the health and access checks. Preserve the original volumes.
4. If verification fails, keep traffic off the replacement. Return to the original stack only if it is healthy and no new writes would be lost. Otherwise stay in maintenance mode, reconcile any changes and retry from a known-good snapshot. For a drill, stop the test stack with `docker compose --project-name hb-recovery-01 stop` and handle the retained volumes under the backup retention policy.

## Automated rehearsal

The [recovery job](../.github/workflows/ci.yml) uses a disposable Linux runner with Docker Compose, Python 3.12, Node 22 and Chromium. [compose.check.yml](../compose.check.yml) binds Caddy to loopback, overrides the production environment file and uses separate project volumes. Use Compose 2.24.4 or newer for the `!override` tag. Run this drill only on a clean runner without production credentials or a real `.env`.

The [browser check](../frontend/scripts/check-persistence.mjs) uses three synthetic accounts on the source: it bootstraps the first owner (`Rose`) with `manage.py bootstrap_heartbox` (registration is invite-only), then `Jay` signs up with Rose’s invite code and `Max` signs up with a code for a separate HeartBox. It records a short WebM and adds a photo and comment. It signs in again after restart and again on the restored project with fresh database credentials. It checks actual photo decoding, video playback and byte ranges, comment text, member count and outsider access to both saved media URLs. Browser certificate validation is skipped only for these temporary localhost certificates. The job does not publish the snapshots.

A successful drill covers the local storage implementation. Before accepting family data, also verify your scheduled backups on the intended host and measure restore time.
