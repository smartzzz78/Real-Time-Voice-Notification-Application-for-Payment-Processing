# PromptPay + PIN Workspace Deployment

## Apps Script deployment

Set the web app deployment to:

- **Execute as:** `Me` / deployment owner (`USER_DEPLOYING`)
- **Who has access:** `Anyone` (`ANYONE_ANONYMOUS`)
- Approve Sheets, Drive, and URL Fetch scopes as the owner.
- Do not add `userinfo.email`; Google identity is not used for user access.

Anonymous reachability is intentional. Workspace login is public, but every
identifier must be provisioned by the deployment owner before it can be used.
Every browser data action except `openWorkspace` requires a valid six-hour workspace session.
Android `notify` instead requires the server-side
`NOTIFY_TOKEN` and a configured workspace.
Never add an API action that reads/writes workspace data without one of these
checks.

## First use and workspace behavior

1. In Apps Script **Project Settings → Script Properties**, temporarily set
   `PV_PROVISION_WORKSPACE_ID` and `PV_PROVISION_WORKSPACE_PIN` to the
   PromptPay identifier and an 8–32 digit numeric PIN. Then run the private
   `provisionWorkspace_` function from the Apps Script editor. The function
   removes both temporary properties immediately. This creates a
   new blank Spreadsheet and private Drive folder; it does not import or edit
   any existing Google-user data.
2. The underscore suffix prevents browser `google.script.run` calls from
   invoking this provisioning function. Do not expose a public provisioning
   action or remove the suffix.
3. Open the Apps Script web app login page and enter the provisioned identifier
   and PIN. Unprovisioned identifiers are rejected.
4. On another device enter the same normalized identifier and PIN to access
   the shared workspace.
5. Keep the PIN secret. Anyone who knows both values can access the data.
   There is no SMS ownership verification or self-service PIN reset.
6. Sessions expire after six hours or CacheService eviction; sign in again.

Newly uploaded slips remain private in their workspace folder. The frontend
requests file contents through the authenticated bridge; do not re-enable
`ANYONE_WITH_LINK`.

## Deploy

```powershell
cd backend
clasp push
clasp deploy --description "promptpay-pin-workspaces"
```

Use the Apps Script Web App URL as the production entry point:

```text
https://script.google.com/macros/s/DEPLOYMENT_ID/exec
```

`?page=index`, `?page=qr`, and `?page=money-in` are protected routes. GitHub
Pages hands these routes to the configured hosted bridge. Update
`docs/js/config.js` and `HOSTED_FRONTEND_BASE` if the deployment or static
frontend URL changes. Deploy static pages after changing them, then clear the
Apps Script hosted HTML cache by waiting five minutes or bumping
`HOSTED_FRONTEND_VERSION`.

Hosted pages call `google.script.run` to avoid cross-origin API issues; the
GitHub Pages fallback hands users to the same Apps Script bridge. The hosted
HtmlService pages do not register a Service Worker; only the static fallback
may use one.

## Acceptance checks

1. Provision a dedicated test PromptPay ID with a test PIN from the Apps Script
   editor; verify an unprovisioned ID cannot create a workspace through login.
2. Confirm the workspace starts empty and has a newly created Sheet and folder.
3. Sign in from a second browser/device with the same pair and verify the same
   data is visible.
4. Verify a wrong PIN, missing session, expired session, and another ID cannot
   read or write the first workspace.
5. Upload a test slip and verify Drive sharing is private. Fetching its file ID
   through another workspace must be rejected.
6. Confirm existing Google-user spreadsheets and their data have not changed.
7. Verify Android notification requests require the configured notification
   token and write only to the workspace configured by `NOTIFY_ACCOUNT`.

## Android notifications

Run `setNotifyToken_('<secret of at least 20 characters>')` and
`setNotifyAccount_('<registered PromptPay ID>')` from the Apps Script editor.
The Android client continues to use the token; the configured workspace must
already be registered. Re-run these checks after changing the token or target.
