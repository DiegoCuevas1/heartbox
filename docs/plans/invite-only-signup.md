# Proposal: invite-only signup

Status: **implemented** on branch `feat/invite-only-signup`. This document is
the design record for making account creation require a valid HeartBox invite
code and putting the new account into that HeartBox automatically.

Addresses [PLAN.md](../../PLAN.md) section 2: *"Restrict registration to beta
participants. A private HeartBox invite code currently controls group membership,
not site registration."*

## 1. Goal

- A `POST /api/user/sign-up` with no code, a malformed code, or a code that does
  not match an existing HeartBox is **rejected** and creates no account.
- A signup with a valid, current HeartBox code creates the account **and adds it
  to that HeartBox** in the same transaction, so the new member's first page is
  already populated with the relay they were invited to.
- The gate rides on the existing `Family.invite_code`; rotating a HeartBox code
  automatically closes signup for the old one (same guarantee the join flow
  already has).
- Every other way to create an account is closed: the allauth signup/social
  routes mounted at `/accounts/`.

## 2. Current behaviour (grounded)

- `views.user_signup` (`backend/heartbox/api/views.py:199`) is `AllowAny` +
  `AuthThrottle`, validates names/email/password/PIN, uploads the optional
  profile picture, then calls `UserProfile.objects.create_user(...)`
  (`models.py:47`). It ignores any invite code and does not touch membership.
- `views.join_family` (`views.py:461`) already does the code lookup we want:
  `Family.objects.select_for_update().filter(invite_code__iexact=code)`,
  case-insensitive, `@transaction.atomic`, `InviteThrottle`, then `_join(...)`
  (`views.py:471`) adds the member and raises `GROUP_JOIN` notifications.
- `Family.invite_code` is unique, 8 chars from a 32-symbol alphabet with no
  ambiguous characters (`models.py:159-188`, `generate_invite_code`), private to
  members via `FamilySerializer.get_invite_code` (`serializers.py:133`). Rotated
  by `regenerate_invite_code` (`models.py:207`), triggered from `update_family`
  and `remove_family_member` (`views.py:415`, `views.py:440`).
- Frontend signup is `AuthForm.tsx` (`frontend/src/app/auth/AuthForm.tsx`, mode
  `sign-up`); on success it signs in and does
  `window.location.replace("/families")` (line 86). Join-by-code lives in
  `frontend/src/app/families/add-family/form.tsx`, which posts `inviteCode` to
  `families/join-family` and uses the `X-Family-Id` response header to land on
  the box (lines 29-48).
- **Bypass hole:** `website/urls.py:14` mounts the whole of
  `allauth.urls` at `/accounts/`, `SOCIALACCOUNT_AUTO_SIGNUP = True`
  (`settings.py:250`), and `SOCIALACCOUNT_PROVIDERS` is populated
  (`settings.py:68`). A browser can therefore create an account through
  `/accounts/signup/` or through social login without ever touching our
  API. Any invite-only scheme that does not close this is not invite-only.

## 3. Approach: reuse `Family.invite_code` as the registration gate

No new model, no migration. The same code that governs group membership governs
registration. This matches the PLAN wording and keeps one concept ("the HeartBox
code") for users to learn.

Rejected alternative: a separate `BetaInvite` model for site-level codes. It
decouples beta access from any specific family, which is nicer if an operator
wants to admit people who aren't joining an existing family yet — but it adds a
model, a migration, admin, a rotation story and a second code the user must
understand, and it does not match "the invite code currently controls group
membership." Revisit only if a real need appears (see §10).

## 4. Backend changes

### 4.1 `views.user_signup` (`views.py:199`)

Validate first, write last: the code check, field validation and media upload
run before any database write; only a short locked block writes.

1. Read `inviteCode` from the payload; normalize with
   `(data.get('inviteCode') or '').strip().upper()` — same as `join_family`.
2. **Validate the code with no lock** and before any side effect:
   - missing → `400 "A HeartBox invite code is required."`
   - no match → `400 "Invalid invite code."` (generic; do not reveal existence)
   - lookup: `Family.objects.filter(invite_code__iexact=code).first()`
3. Keep all existing field validation and its order (name → email → password →
   PIN), then the optional profile-picture upload. Nothing is written before the
   code is known to be valid, so a bad code never reaches the upload.
4. **One short `with transaction.atomic()`** does the writes:
   - `Family.objects.select_for_update().filter(pk=family.pk).first()` to lock
     the row, because the code may have been rotated while the upload ran;
   - re-check `locked.invite_code.upper() == invite_code`; if it changed or the
     family is gone, `discard_media(profile_picture)` and return
     `400 "Invalid invite code."`;
   - `User.objects.create_user(...)`, then reuse `_join(locked, user)`
     (`views.py:471`) so the new member gets the same `GROUP_JOIN`
     notifications existing members receive when someone joins by code.
5. On `ValidationError`/`IntegrityError` from that block, `discard_media(
   profile_picture)` and return the existing `400` (`views.py:249-252`).
6. Return `200` plus the `X-Family-Id` header, mirroring `_join`
   (`views.py:481`). No auto-login: keep the existing "sign up then sign in"
   contract and its CSRF/session handling.

Illustrative shape (not final code):

```python
@api_view(['POST'])
@authentication_classes([AuthSessionAuthentication])
@permission_classes([AllowAny])
@throttle_classes([AuthThrottle])
def user_signup(request):
    data = request_data(request)
    code = (data.get('inviteCode') or '').strip().upper()
    if not code:
        return Response("A HeartBox invite code is required.", status=400)
    family = Family.objects.filter(invite_code__iexact=code).first()   # no lock
    if family is None:
        return Response("Invalid invite code.", status=400)
    # ... existing name/email/password/pin validation ...
    # ... existing media upload into profile_picture ...
    try:
        with transaction.atomic():                                     # short write
            locked = Family.objects.select_for_update().filter(pk=family.pk).first()
            if locked is None or locked.invite_code.upper() != code:
                discard_media(profile_picture)
                return Response("Invalid invite code.", status=400)
            user = User.objects.create_user(...)
            _join(locked, user)          # membership + GROUP_JOIN notifications
    except (ValidationError, IntegrityError):
        discard_media(profile_picture)
        return Response("Could not create that account...", status=400)
    return Response("User signup was successful", status=200,
                    headers={'X-Family-Id': family.pk})
```

### 4.2 Throttling

`AuthThrottle` (`10/min`, `settings.py:192`) already guards signup. The code
space is 32^8 ≈ 1.1e12, so online guessing is already infeasible; keep
`AuthThrottle` and optionally add `InviteThrottle` to the same view as
defence-in-depth. No new throttle rate is required.

### 4.3 Close the allauth / social bypass (`settings.py`, `website/urls.py`)

This is mandatory for the gate to mean anything. Recommended for the private
beta:

- Set `SOCIALACCOUNT_AUTO_SIGNUP = False` and stop offering the provider buttons
  (the beta only needs email+password; PLAN lists social sign-in as a post-beta
  idea). With no configured providers, `check_login` already returns an empty
  `providers` list (`views.py:270-275`) and the frontend renders no buttons
  (`AuthForm.tsx:225-237`).
- Disable allauth's own signup view so `/accounts/signup/` cannot create
  accounts. Cleanest is to not route it: replace the blanket
  `include("allauth.urls")` with the minimal set we actually use (login,
  callback, providers we keep), or override `ACCOUNT_ADAPTER`'s
  `is_open_for_signup()` to return `False` (and `SOCIALACCOUNT_ADAPTER` likewise)
  so any shortcut still mounted refuses to create users. The adapter override is
  preferred because it holds even if a URL is re-exposed later.
- Add the invite-code field to any allauth form we *do* keep, if we choose to keep
  social signup — but for this milestone, disabling is simpler and safer.

### 4.4 Model / migration

None. `Family.invite_code` is reused as-is; there is no model change, so under
AGENTS.md rule 3 there is nothing to migrate and
`makemigrations --check --dry-run` stays clean.

### 4.5 Bootstrap command and disposable servers

A new management command, `api/management/commands/bootstrap_heartbox.py`,
creates the first owner and HeartBox out of band:

```sh
python manage.py bootstrap_heartbox --email owner@example.com \
    --password 'a-strong-password' --first-name Ada --last-name Lovelace \
    --box-name 'Lovelace family'
```

It creates (or reuses) the owner, creates the HeartBox with that owner, and
prints the invite code as the **last line**, so callers capture it with
`tail -n1`. It reuses `Family.objects.create_family` (`models.py:165`).

The disposable servers use the same command:

- `backend/heartbox/e2e_server.py` bootstraps a `Beta Family` HeartBox for the
  Playwright specs and writes its invite code to a git-ignored
  `.e2e-invite.json`; `frontend/tests/memories.spec.ts` reads it for signups.
- The CI recovery drill runs it via `docker compose exec` (below).

### 4.6 Recovery drill

`frontend/scripts/check-persistence.mjs` and the `recovery` CI job now
bootstrap `Rose` with
`docker compose exec backend python manage.py bootstrap_heartbox ... | tail -n1`
(captured into `HEARTBOX_ROSE_CODE`), `Jay` signs up with Rose's code, and `Max`
signs up with the code of a **separate** HeartBox that the seed script has Rose
create — so Max stays an outsider to Rose's box. `README.md` deploy steps and
`docs/recovery.md` are updated to match.

## 5. Frontend changes

`AuthForm.tsx` (sign-up mode only):

- Add a required **HeartBox invite code** input, reusing the join form's
  presentation (`.hb-input font-mono uppercase tracking-widest`,
  `autoComplete="off"`, `autoCapitalize="characters"`, `maxLength={50}`,
  placeholder `ABCDEFGH`) — see `add-family/form.tsx:91-102`.
- Include `inviteCode` in the signup payload (the form already posts
  `Object.fromEntries(new FormData(...))`, line 52, so the field rides along).
- Update the helper copy: "Ask the person who invited you for their HeartBox
  code." and adjust the `sign-up` heading/lead to signal the invite-only beta.
- After the successful signup + auto sign-in, prefer the joined box: read the
  `X-Family-Id` header from the signup response and
  `window.location.replace("/families/" + id)` when present, else fall back to
  `"/families"` (line 86). `apiFetch` returns the `Response`, so the header is
  readable.
- Map backend errors through the existing `apiError(response)` path so the
  "Invalid invite code." / "A HeartBox invite code is required." messages appear
  inline (line 74).

No change is needed to the join-by-code flow; it keeps working and stays the way
an already-registered user joins an additional box.

## 6. Bootstrap: who creates the first HeartBox?

Invite-only signup is circular: you need a code to register, but creating a
HeartBox requires being registered. Resolve it out-of-band, never with a public
"if there are no families, allow signup" hole:

- The operator runs `manage.py bootstrap_heartbox` (§4.5) to create the first
  owner and HeartBox and print its code. This is the only account made outside
  the API; `createsuperuser` remains available for the Django admin.
- The README local-setup and deploy sections, and `docs/recovery.md`, document
  the command.

This keeps the API uniformly strict.

## 7. Tests to add

Do not weaken anything in `test_membership_privacy.py` or `test_sharing.py`
(AGENTS.md rule 2) — only add. Existing signup helpers must be updated to supply
a code, which means creating a family in their setup.

### 7.1 `api/tests.py` — `UserAuthenticationTests` (signup contract)

The `signup(**overrides)` helper now creates a family (`make_box`) and defaults
`inviteCode` to its code. Added:

- `test_signup_requires_invite_code` — omit `inviteCode` → `400`; no account
  created.
- `test_signup_rejects_unknown_invite_code` — bogus code → `400`, no account.
- `test_signup_with_valid_code_creates_member` — `200`; the new user is a member
  of that family; response `X-Family-Id` equals the family id.
- `test_signup_invite_code_is_case_insensitive` — lower-case code still
  succeeds.
- `test_signup_still_validates_fields_with_a_valid_code` — a valid code with a
  weak password still returns `400` and creates no account (field validation is
  unchanged and runs regardless of the code).
- `test_signup_notifies_existing_members` — existing members receive a
  `GROUP_JOIN` notification, because the signup path reuses `_join`.

### 7.2 `api/test_membership_privacy.py` (access-control regression home)

Added, alongside the existing "who can get in" coverage:

- `test_signup_requires_a_current_invite_code` — a rotated (stale) code is
  refused and creates no account; the current code then succeeds and the new
  user is a member of the box.
- `test_signup_member_reads_shared_relic_then_loses_access_on_removal` — a
  member created via `user_signup` sees a shared relic, then loses access once
  `remove_family_member` runs — signup membership is real, enforceable
  membership.

The `check()` media helper in this file was also switched from
`addCleanup(response.close)` to consuming the response stream, matching commit
`cd0fbf8` in `test_sharing.py`. Closing a streaming response fires
`request_finished`, which closes the PostgreSQL test connection and breaks
whatever test runs next in the class; the new signup tests sort after
`test_saved_cover...` and were the first to hit it.

### 7.3 `api/test_sharing.py`

No new access-control cases needed here (join by code is already covered at
`test_sharing.py:187`). Only the shared `make_user`/setup stay untouched; if a
helper builds users via the signup endpoint, give it a code.

### 7.4 Frontend Playwright (`frontend/tests/memories.spec.ts`)

The suite's `signup(page, name)` helper (line 3) drives the UI. Because the
first user can no longer self-serve, seed a bootstrap HeartBox:

- In `backend/heartbox/e2e_server.py`, after `migrate`, bootstrap a `Beta
  Family` HeartBox with `manage.py bootstrap_heartbox` and write its
  `invite_code` to a repo-root `.e2e-invite.json` (git-ignored) that the specs
  read. This is test scaffolding, not a production endpoint.
- Update `signup()` to fill the new "HeartBox invite code" field with that
  seeded code, and keep asserting the post-signup landing.
- Add a spec: **signup with a bad code is refused** — fill a wrong code, expect
  the inline error and that the user stays on the page.
- Add a spec: **a valid invite code joins the new account to that HeartBox** —
  sign up with the seeded code and assert the box page (`Family wall`) shows,
  proving the auto-join worked end to end.
- `welcome.spec.ts` also drives signup; it now fills the invite code and expects
  the joined `Beta Family` box (and the in-box empty timeline) instead of the old
  no-HeartBox onboarding state.

### 7.5 Settings/all-auth guard

Implemented as `SignupClosedTests` in `tests.py`: both django-allauth adapters
must report `is_open_for_signup(...) is False`, so a regression that re-opens the
signup bypass fails CI.

## 8. Rollout

- Existing accounts and memberships are untouched (no migration, no data
  backfill).
- Deploy the backend + settings change together with the frontend, since the
  signup form and API must agree on the new required field.
- Rotate any code that was shared publicly during the open-signup period before
  switching on the gate, so old codes don't silently become registration
  access.
- Keep the operator bootstrap (§6) in the staging runbook.

## 9. Verification before "done"

Run the AGENTS.md checks: backend `makemigrations --check --dry-run`,
`manage.py check`, `manage.py test api` (plus the Postgres run), and frontend
`lint`, `typecheck`, `build`, and `test:e2e`. Confirm no new migration is
generated and that the new signup/access tests pass.

## 10. Out of scope / open questions

- **Any member who can see a code can admit new site users.** Because the gate
  reuses the family invite code, and every member sees that code on the HeartBox
  page (`FamilySerializer.get_invite_code`, `serializers.py:133`), any member can
  hand it to a stranger and that stranger can then register a site account and
  join the HeartBox. The invite code is therefore both a membership and a
  registration credential. This is intended for a small family beta, but it means
  "share the code" is equivalent to "invite a new platform user". A manager can
  revoke a code that was shared too widely with `regenerate_invite_code`
  (`models.py:207`); that stops new signups and joins but does not remove members
  who already used it.
- **Site-level beta codes** distinct from family codes (the `BetaInvite`
  alternative) would decouple "may register" from "may join this HeartBox" and
  avoid the point above. Only pursue if that separation is needed.
- **Invite links** (`/auth/sign-up?code=XXXX` prefill) — nice UX follow-up; the
  field is the same, so it is additive.
- **Revocation semantics for already-registered users:** rotating a code stops
  *new* signups with it, but does not remove existing members (by design;
  removal is `remove_family_member`).
- **Email verification:** allauth sets `ACCOUNT_EMAIL_VERIFICATION = "mandatory"`
  but signup via our API does not use allauth, so new accounts are active
  immediately, as today. Whether the beta needs email confirmation is a separate
  decision; the invite code is the access control here.
- **Rate limiting** is IP-based; a shared NAT (one household) shares a bucket.
  Acceptable at beta scale; note it.
