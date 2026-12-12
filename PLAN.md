# HeartBox release plan

**Proposed next milestone** — A small, invitation-only family beta. Two relatives on different devices should be able to share a memory, find it again and control who can see it without developer help.

## Where we are

The local app supports accounts, private groups, invitations, relics, galleries, comments, connections and privacy settings. See the [README](README.md) for setup and checks.

Phase 1 passed on [main at e71ceaf](https://github.com/DiegoCuevas1/heartbox/actions/runs/48945256173). The four jobs covered the frontend, API, browser flows and PostgreSQL recovery. The next milestone is a private HTTPS staging site for the invite-only beta.

## 1. Make the current version reproducible

- [x] Review the working tree and save the app, migrations, tests and assets in Git. Check that secrets, local databases and family uploads are excluded.
- [x] Install from a fresh checkout and run Django checks, migration checks, 61 API tests, lint, type checking and a production frontend build. These passed at `c54d05f`.
- [x] Add Playwright to GitHub Actions with an isolated database. Run all three flows locally in Edge against the previously built frontend and disposable Django server.
- [x] Verify a photo, playable WebM, comment and outsider denial before and after a local API restart with SQLite.
- [x] Repeat the build and browser checks with updated dependencies. Full and production npm audits reported zero findings for the new lockfile.
- [x] Start the full Compose stack with PostgreSQL and persistent media. Upload a test photo and video, restart the containers and confirm both still open.

**Done when** a fresh install and a restart both pass the sharing flow without manual database edits.

## 2. Protect memories before inviting families

- [x] Require a valid HeartBox code at signup, join the account to that box and provide the first-owner bootstrap command.
- [x] Limit each HeartBox to five successful beta invites across signup, code joins and direct invitations. Show the remaining count and [test simultaneous signups for the last invite](backend/heartbox/api/test_invite_quota.py).
- [x] Prepare and validate the [staging Compose configuration](compose.staging.yml) and Caddy settings offline. See the [VPS runbook](docs/staging.md).
- [ ] Set up an HTTPS staging site with separate credentials and test accounts. Confirm invites, password reset and restore procedures on the intended host.
- [ ] Start with the private media volume unless hosting requires external storage. Inventory legacy public Cloudinary URLs before importing existing data. Migrate affected files and verify that old public links stop working.
- [x] Test access with a manager, a member and an outsider. Check direct media links, search, notifications and galleries before joining and after removal. Confirm that replacing an invite code invalidates the old one. See the [regression tests](backend/heartbox/api/test_membership_privacy.py).
- [x] Add an offline backup and isolated restore tool, a CI recovery drill and [recovery and rollback instructions](docs/recovery.md).
- [x] Run the drill with PostgreSQL and local uploads. Confirm a photo, playable video, comment and membership permissions in the restored stack.
- [ ] Explain what remains visible after leaving or deactivating. Define how a sole manager can close a box, how families can obtain a copy of their memories and how to request deletion.

**Done when** a removed member cannot fetch private content, a restore has succeeded and participants can understand how their data is handled.

## 3. Test the experience on real phones

- [x] Test staging SMTP configuration and verify password reset [expiration and single use](backend/heartbox/api/tests.py) with in-memory email.
- [ ] Configure SMTP. Verify delivery, expiration and single use of password reset links from an actual inbox.
- [ ] Test iPhone Safari and Android Chrome with camera photos, HEIC files and short videos. Check orientation, playback, slow connections and interrupted uploads. Preserve the draft when an upload fails.
- [ ] Walk through signup, joining by code, accepting a direct invitation and sharing a first relic with large text, keyboard navigation and a screen reader.
- [ ] Add error monitoring and storage alerts. Keep personal messages, invite codes, reset links and media out of logs.

**Done when** two people can join, post, reply, recover access and find the memory again on their own phones.

## 4. Run a small family beta

- [ ] Invite two or three households with their consent. Give each household a private feedback channel.
- [ ] Observe where people need help. Ask who they think can see a relic and how they would find it a week later.
- [ ] Pause expansion for any access leak, lost upload or failed recovery. Resolve those issues and add regression tests before inviting more households.
- [ ] Review feedback after one week and choose the next improvement based on repeated problems.

## Ideas to evaluate after the beta

1. Add an optional date for when a memory happened so older photos appear in family history order.
2. Support multiple photos per relic with captions and reordering.
3. Offer a downloadable family archive with original dates, captions and comments, subject to member permissions.
4. Consider opt-in anniversary reminders and social sign-in if families request them.
