# PromptPay and PIN Workspaces

## Intent

Replace Google-account login with PromptPay-number-plus-PIN access so a person
can use one new PayVox data space from multiple devices without signing in to
Google.

## User decisions

- A PromptPay number identifies the shared workspace; a PIN protects access.
- Workspace provisioning is performed by the deployment owner in the Apps
  Script editor. Public visitors cannot claim an unprovisioned identifier.
- Start with empty, new data. Do not migrate, modify, or delete existing
  Google-user spreadsheets.

## Approaches

- **Public Apps Script web app with PIN workspaces (selected):** execute as the
  script owner, make the web app anonymously reachable, and require a
  workspace session for all data actions. This removes Google login and
  preserves the existing Sheets/Drive backend.
- Keep execution as the accessing Google user: rejected because it still
  requires Google sign-in.
- Use a separate identity provider or SMS OTP: rejected for this iteration
  because the user accepted PIN-only registration without number verification.

## Design

- The hosted Apps Script UI is the app entry point. GitHub Pages routes hand
  off to the equivalent hosted route so all data calls use `google.script.run`
  rather than credentialed cross-origin fetch.
- The login page accepts a PromptPay identifier and PIN for an owner-provisioned
  workspace. The owner-only editor function creates a blank workspace.
- Normalize numeric identifiers consistently (allow 10–15 digits after
  removing spaces and hyphens).
- Use the workspace identifier as the default record account filter after
  entering the workspace so a clean second device sees the same records.
- Create a separate spreadsheet and Drive folder for each workspace. Keep
  workspace metadata in Script Properties keyed by a one-way hash of the
  normalized identifier. Existing per-Google-user resources stay untouched.
- Store a salted HMAC-SHA-256 PIN verifier, never the PIN. Require at least
  eight digits. Apply server-side failed-attempt throttling.
- On successful access, issue a random opaque session token in CacheService
  for up to six hours. Keep it in sessionStorage on the hosted client; require
  it for every read/write API action. Lost/expired sessions require entering
  the number and PIN again. There is no self-service PIN reset without
  independently verifying number ownership.
- Change the Apps Script deployment to execute as the owner and allow
  anonymous access. This makes PIN/session validation the security boundary;
  therefore no data action may run without a valid workspace session. Keep
  Android notification writes protected by the existing server-side token and
  route them only to its configured workspace.
- New slip uploads must not be publicly shared by link; serve them only after
  workspace authorization.

## Non-goals and constraints

- No Google login, email identity, SMS OTP, data migration, or change to old
  spreadsheets.
- A PromptPay number is an identifier, not proof of ownership or a secret.
- Anyone who knows both the number and PIN can access that workspace.
- A lost PIN cannot be recovered automatically in this iteration.

## Acceptance

- The owner can provision a new empty workspace with a valid number and PIN;
  a visitor can then access it without Google sign-in.
- Another device using the same normalized number and PIN sees the same data;
  a different number or wrong PIN cannot access it.
- A new device defaults to the workspace's PromptPay identifier for record
  filtering so existing records are visible without extra setup.
- All API reads/writes reject missing, invalid, expired, or throttled sessions,
  except the public workspace-open action and the token-protected Android
  notification action.
- Workspace Sheets, reset metadata, products, and Drive uploads stay isolated
  by workspace; newly uploaded files are private.
- Existing Google-user data remains unchanged and is not imported.
