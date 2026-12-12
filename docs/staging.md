# HeartBox staging on one Ubuntu VPS

Use a dedicated Ubuntu 24.04 LTS host, a dedicated DNS name and synthetic albums. Only Caddy is public. Django serves private files from `heartbox_media` after checking membership. PostgreSQL uses `postgres_data` and Caddy keeps its certificates in `caddy_data`. Never reuse production secrets, accounts, uploads or backups for this rehearsal.

## 1. Prepare the host and DNS

1. Choose a VPS with room for a Next.js build, the running stack, a backup and a second restored copy. Confirm outbound SMTP submission is allowed. Arrange an encrypted off-host backup destination, a retention period and a maintenance window.
2. In the provider firewall, allow your admin IP to the actual SSH port and allow public TCP 80 and 443 plus optional UDP 443 for HTTP/3. Deny other inbound traffic for IPv4 and IPv6. Keep 3000, 8000, 5432 and the drill port 8444 private. [Docker port publishing can bypass UFW](https://docs.docker.com/engine/network/packet-filtering-firewalls/#docker-and-ufw), so check both the provider firewall and published ports.
3. Create a DNS-only A record for the staging hostname pointing at the VPS IPv4 address. Add AAAA only if IPv6 works through both firewalls. Remove stale addresses for this host. Use a separate verified sender with the SMTP provider's required SPF and DKIM records. Use a monitored address for certificate notices.
4. Connect with your SSH key as the VPS admin. Keep this session open and have the provider console available until a second SSH login succeeds. The following commands use Bash in an administrative shell on the dedicated host. Adjust the SSH rule **before** enabling UFW if the port differs.

```bash
sudo -i
apt-get update
apt-get install -y ca-certificates curl git openssl python3 dnsutils ufw nano
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw enable
ufw status verbose
```

Apply Ubuntu updates, reboot if needed and reconnect. Install Docker from [Docker's Ubuntu apt repository](https://docs.docker.com/engine/install/ubuntu/#install-using-the-apt-repository) on the fresh host.

```bash
install -d -m 0755 /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod 0644 /etc/apt/keyrings/docker.asc
cat >/etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: noble
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker
docker version
docker compose version
python3 --version
df -h /var/lib/docker
```

Use Docker Engine 28 or newer for [loopback-only publishing](https://docs.docker.com/engine/network/port-publishing/), Compose 2.24.4 or newer for [`!override`](https://docs.docker.com/reference/compose-file/merge/#replace-value), and Python 3.12 for the backup tool. Check that no other web server holds ports 80 or 443.

## 2. Pin the release and configure staging

Use the reviewed commit ID available on the remote. For a private repository, use a read-only deploy key or an approved Git credential helper. Keep credentials out of Git URLs. In a fresh administrative shell, clear any exported Compose, database and mail overrides from other projects. Shell values take precedence over the [Compose environment file](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/).

```bash
install -d -m 0700 /srv/heartbox /srv/hb-snapshots /srv/hb-drills
git clone https://github.com/DiegoCuevas1/heartbox.git /srv/heartbox
cd /srv/heartbox
read -rp 'Reviewed Git commit: ' release
git switch --detach "$release"
git rev-parse HEAD
umask 077
install -m 0600 .env.example .env
nano .env
```

Create `.env` once. On later logins use `sudo -i`, `cd /srv/heartbox` and `umask 077`. Edit the file directly. Never `source` it or print resolved Compose configuration into logs.

- Uncomment `COMPOSE_PROJECT_NAME=heartbox-staging` and `COMPOSE_FILE=docker-compose.yml:compose.staging.yml`. The stable project name selects the same volumes on every update. Both Compose and [the backup script](../scripts/backup.py) read these settings from the repository root.
- Set `DOMAIN` to the bare staging hostname, for example `stage.example.org`, and `ACME_EMAIL` to the certificate contact. [Caddy obtains and renews certificates](https://caddyserver.com/docs/automatic-https/) and redirects HTTP to HTTPS. The override derives Django's public URL, allowed hosts and trusted origins from the hostname.
- Generate independent `SECRET_KEY` and `POSTGRES_PASSWORD` values with `openssl rand -hex 48` and `openssl rand -hex 32` in a private session. Store them in the password manager. Keep the PostgreSQL value URL-safe. Editing it later does not change an initialized database's password.
- Set `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` and `DEFAULT_FROM_EMAIL` to the staging SMTP server, credentials and verified sender. Single-quote literal secrets containing `$` or `#`. Use `EMAIL_USE_TLS=true` and `EMAIL_USE_SSL=false` for STARTTLS on 587, or the reverse for implicit TLS on 465. Exactly one [SMTP encryption mode](https://docs.djangoproject.com/en/5.2/ref/settings/#email-use-tls) must be enabled.
- `SECURE_HSTS_SECONDS` and `PASSWORD_RESET_TIMEOUT` each default to 3600 seconds in staging. HSTS applies only to this host. Keep Cloudinary and social credentials blank. The staging override selects private disk storage and passes only the required settings.
- Back up the environment file separately in encrypted storage. Keep secrets, invite codes, SMTP messages and reset URLs out of tickets, shell history and screenshots.

## 3. Validate and start

Set `site` again on each new login. Confirm the DNS answers from outside the VPS match its addresses. Check that `docker compose config --services` lists `db`, `backend`, `frontend` and `caddy`. Stop if any command fails.

```bash
cd /srv/heartbox
site=stage.example.org
dig +short A "$site"
dig +short AAAA "$site"
docker compose config --quiet
docker compose config --services
docker compose config --format json | python3 -c '
import json, sys
c = json.load(sys.stdin)
assert c["name"] == "heartbox-staging"
assert c["services"]["backend"]["environment"]["DJANGO_ENV"] == "staging"
assert c["services"]["caddy"]["environment"]["DOMAIN"] == sys.argv[1]
assert all(not s.get("ports") for n, s in c["services"].items() if n != "caddy")
' "$site"
docker compose pull db caddy
docker compose build --pull backend frontend
docker compose run --rm --no-deps --entrypoint caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
docker compose run --rm --no-deps --entrypoint python backend manage.py check --deploy
```

Django may report `security.W005` and `security.W021` because staging intentionally excludes subdomains and HSTS preload. Investigate other warnings before starting. The backend entrypoint runs migrations on startup.

```bash
docker compose up -d --no-build --wait --wait-timeout 180
docker compose ps
docker compose exec -T backend python manage.py migrate --check
curl -sSI "http://$site/"
curl -fsSI "https://$site/home"
curl -fsS "https://$site/api/health"
```

Allow time for certificate issuance. Expect an HTTP redirect, a valid HTTPS certificate for the hostname, one `Strict-Transport-Security` header and `{"status":"ok"}`. Check from another network without disabling TLS verification. If issuance fails, inspect `docker compose logs --tail=80 caddy` privately and check DNS, ports and CAA restrictions. Keep the certificate volume between releases.

## 4. Verify access and mail

Create the bootstrap owner once using a dedicated test inbox. This calls the existing management command and keeps the password out of process arguments. Running it again with an existing email **resets that password**. The final line contains the private invite code.

```bash
docker compose exec backend python manage.py shell -c '
from getpass import getpass
from django.core.management import call_command
call_command("bootstrap_heartbox", email=input("Test owner email: "),
             password=getpass("Unique generated password: "), first_name="Staging",
             last_name="Owner", box_name="Staging album")
'
```

1. Sign in as the owner. In a separate browser profile, sign up at `/auth/sign-up` with the code and a second controlled inbox. Confirm the member joins and the owner sees four invites left after refreshing.
2. Have the owner create a second HeartBox. Use its code in a third profile for an outsider. Add a synthetic photo, short video and comment in the first box. Verify playback, seeking and replies as the member. The outsider must be denied access to saved first-box relic and media URLs. Retain the test credentials and sample IDs privately for the drill.
3. Request a reset at `/auth/forgot-password` for the member. The generic response hides delivery failures. Verify receipt, sender and the correct HTTPS hostname in the inbox. Change the password, replay the same link before signing in and confirm it fails. Check the new password works and the old one fails.
4. Request a fresh link. Wait past `PASSWORD_RESET_TIMEOUT` without using it or signing in again. Confirm the expired link fails and the password is unchanged. Check the browser's secure session and CSRF cookies. Record results and times without tokens. Local development still uses console mail.

## 5. Back up and rehearse recovery on the same VPS

Follow the [recovery guide](recovery.md). Set aside a maintenance window and enough disk space. Keep `db` running and pause other writers. The script stops the API during the snapshot and restarts it only if it was running. API requests will fail briefly. Run from the source checkout.

```bash
cd /srv/heartbox
umask 077
stamp=$(date -u +%Y%m%dT%H%M%SZ)
snap=/srv/hb-snapshots/$stamp
docker context show
docker compose ps
df -h /srv /var/lib/docker
python3 scripts/backup.py backup "$snap" --project-name heartbox-staging
test -s "$snap/manifest.json" && git rev-parse HEAD >"$snap/revision"
docker compose ps
curl -fsS "https://$site/api/health"
```

Require a successful exit and all four files, `database.dump`, `media.tar`, `manifest.json` and `revision`. Copy the set encrypted to the off-host destination and verify retrieval. The manifest checks integrity, not provenance. Keep the matching secret version separately. Schedule regular snapshots and alert on failures before admitting families.

Use only a trusted snapshot. Run in a separate shell with no live credentials exported. Use an unused loopback port and a new project name every time. The following creates a fresh checkout of the saved revision without the staging environment file. The [drill override](../compose.check.yml) binds Caddy to loopback, disables outbound mail and keeps all volumes separate. Do not combine it with the staging override.

```bash
cd /srv/heartbox
umask 077
set -o pipefail
read -rp 'Absolute path of the verified snapshot: ' snap
drill=hb-drill-$(date -u +%Y%m%d%H%M%S)
work=/srv/hb-drills/$drill
mkdir -m 0700 "$work"
git archive "$(cat "$snap/revision")" | tar -x -C "$work"
cd "$work"
cat >.env <<EOF
COMPOSE_PROJECT_NAME=$drill
COMPOSE_FILE=docker-compose.yml:compose.check.yml
DOMAIN=localhost
CHECK_PORT=8444
DRILL_TAG=$drill
SECRET_KEY=$(openssl rand -hex 48)
POSTGRES_PASSWORD=$(openssl rand -hex 32)
EOF
docker compose config --quiet
docker compose build backend frontend
python3 scripts/backup.py restore "$snap" --project-name "$drill"
docker compose ps
```

Stop on any error. The tool rejects existing resources and bad checksums. Only the restored database should be running now. Never run migrations or start the target stack before restoring.

```bash
docker compose up -d --no-build --wait --wait-timeout 180
docker compose port caddy 443
docker compose cp caddy:/data/caddy/pki/authorities/local/root.crt ./drill-ca.crt
curl --cacert ./drill-ca.crt -fsS https://localhost:8444/api/health
```

Expect `127.0.0.1:8444`. Wait for the local certificate if necessary. From your workstation, connect through SSH using the VPS admin address.

```bash
ssh -N -L 127.0.0.1:8444:127.0.0.1:8444 admin@stage.example.org
```

Open `https://localhost:8444` in a disposable browser profile. Verify the localhost certificate against the drill's public CA over SSH. Limit any temporary trust to this profile. Never copy the CA private key. Repeat the member, media, comment and outsider checks from section 4, restart the drill with `docker compose restart` in its directory and repeat. Confirm the public staging site is unaffected. Record the snapshot ID, elapsed recovery time and results. Stop the drill in its directory with `docker compose stop`, close the tunnel and discard the browser profile. Retain or dispose of the isolated volumes and credentials under the agreed policy. Never use `down -v` on staging.

## 6. Update a release

1. Return to `/srv/heartbox` in a clean shell. Confirm the selected project, clean Git status, available space and the target commit. Record the current SHA, image IDs, environment version and maintenance start. Make a protected copy of `.env` outside Git.
2. Announce downtime. Keep the entry point closed and stop all writers before taking the final snapshot. A stopped API stays stopped after backup. Retain the snapshot and previous images until validation is complete.

```bash
cd /srv/heartbox
umask 077
git status --short
git fetch origin --tags
old=$(git rev-parse HEAD)
read -rp 'New reviewed commit: ' release
git show --no-patch --oneline "$release"
docker compose images
docker compose stop caddy frontend backend
snap=/srv/hb-snapshots/$(date -u +%Y%m%dT%H%M%SZ)
python3 scripts/backup.py backup "$snap" --project-name heartbox-staging
test -s "$snap/manifest.json" && printf '%s\n' "$old" >"$snap/revision"
```

3. Require a verified off-host copy before proceeding. Switch versions, review new environment requirements and inspect migrations **before** the normal entrypoint applies them. Keep the project name, database credentials and media volume stable.

```bash
git switch --detach "$release"
git diff "$old" HEAD -- .env.example docker-compose.yml compose.staging.yml Caddyfile
docker compose config --quiet
docker compose build --pull backend frontend
docker compose run --rm --no-deps --entrypoint python backend manage.py check --deploy
docker compose run --rm --no-deps --entrypoint python backend manage.py migrate --plan
docker compose run --rm --no-deps --entrypoint caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
```

4. If the plan is safe, start the services below. Replace Caddy so its bind mount sees the checked-out Caddyfile. Repeat section 3's public checks and section 4's access and playback checks before inviting traffic back. Keep writes paused until the rollback decision.

```bash
docker compose up -d --no-build --wait --wait-timeout 180 backend frontend
docker compose exec -T backend python manage.py migrate --check
docker compose up -d --force-recreate --no-deps caddy
docker compose ps
```

## 7. Roll back

Stop public traffic and writers again with `docker compose stop caddy frontend backend`. Preserve the failed revision, database and uploads. Set `snap` to the verified pre-update snapshot. Determine whether any new data must be reconciled. A snapshot omits every write after it was taken.

**Compatible database and media** — If no incompatible migration or storage change ran, restore the previous environment version, then rebuild at the saved commit using the same project and volumes.

```bash
cd /srv/heartbox
git switch --detach "$(cat "$snap/revision")"
docker compose config --quiet
docker compose build backend frontend
docker compose up -d --no-build --wait --wait-timeout 180 backend frontend
docker compose exec -T backend python manage.py migrate --check
docker compose up -d --force-recreate --no-deps caddy
```

**Incompatible or uncertain state** — Leave the original stack stopped. Restore the saved revision and snapshot into a new isolated project as in section 5. Verify it privately and reconcile newer writes or obtain an explicit decision about data loss. Never point older application code at an incompatible database.

For a cutover, stop the verified recovery project. In a clean Git checkout of the saved commit, prepare a protected staging `.env` as in section 2. Use the **recovery project's exact name and database password** so Compose reuses its restored volumes. Select `docker-compose.yml:compose.staging.yml`, restore the staging domain, ACME contact and SMTP settings, and use a fresh signing key to invalidate restored sessions and links. Keep the original Caddy stopped. Repeat section 3 with the replacement project name in the assertion, rebuild the app images and recreate the replacement Caddy with the public bindings. Verify the public checks, access, media and mail before reopening. Update the active checkout path, project name, backups and monitoring. Preserve the original volumes until recovery is accepted.
