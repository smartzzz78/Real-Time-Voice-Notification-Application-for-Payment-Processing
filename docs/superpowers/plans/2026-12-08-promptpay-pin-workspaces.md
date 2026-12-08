# PromptPay PIN Workspaces Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Google-account login with new, PIN-protected shared workspaces identified by PromptPay number.

**Architecture:** The Apps Script web app executes as its owner and is anonymously reachable. A first-time number+PIN creates a new per-workspace spreadsheet and Drive folder; later access exchanges the PIN for a short-lived opaque session token. Every data API action is session-guarded, and the hosted UI bridge is the only browser entry point.

**Tech Stack:** Google Apps Script V8, HtmlService `google.script.run`, vanilla JavaScript, Node.js built-in tests.

**Spec:** `docs/superpowers/specs/2026-12-08-promptpay-pin-workspaces-design.md`

## Global Constraints

- “Start with empty, new data. Do not migrate, modify, or delete existing Google-user spreadsheets.”
- “A PromptPay number is an identifier, not proof of ownership or a secret.”
- “Anyone who knows both the number and PIN can access that workspace.”
- “No self-service PIN reset without independently verifying number ownership.”
- “New slip uploads must not be publicly shared by link; serve them only after workspace authorization.”
- “Keep Android notification writes protected by the existing server-side token and route them only to its configured workspace.”

## File Map

- `backend/WorkspaceAuth.gs`: identifier normalization, workspace registry, PIN verifier, lockout, session token, active workspace resource.
- `backend/Code.gs`: public workspace-open action, session validation for all data actions, notify-token exception.
- `backend/Auth.gs`: replace Google user resource lookup with active workspace resource lookup.
- `backend/Sheets.gs`, `backend/Drive.gs`, `backend/Notify.gs`: use the active workspace and private file retrieval.
- `backend/appsscript.json`: owner execution, anonymous web access, remove Google email scope.
- `docs/js/workspace.js`: client workspace session, hosted-only bridge, sessionStorage, static-page handoff.
- `docs/js/api.js`: pass session token to bridge and require it for protected actions.
- `docs/login.html`, `docs/js/chrome.js`, protected pages, `docs/js/app.js`, `docs/css/payvox.css`: replace Google login UI/state with PromptPay+PIN and authorized file viewing.
- `tests/workspace-auth.test.mjs` and existing auth/backend/UI tests: pin workspace lifecycle, authorization, isolation, frontend behavior, and deployment settings.
- `docs/superpowers/runbooks/promptpay-pin-deployment.md`: document owner-run anonymous deployment and workspace operations.

## Review Focus

- First registration and normalized identifier variants must resolve to one workspace; VM-backed tests pin create/reopen behavior.
- Wrong PIN, lockout, missing/expired session, and unknown actions must not expose workspace data; backend tests pin the rejection boundary.
- Two workspace identifiers must receive different Sheets, folders, products, reset values, and files; isolation tests pin resource resolution.
- Public direct API calls must not bypass the PIN session; API/notify tests pin the only allowed unauthenticated exceptions.
- Expired/evicted browser session must return safely to the workspace entry form, not reveal stale protected content; frontend tests pin this transition.

---

### Task 1: Workspace registry and PIN sessions

**Files:**
- Create: `backend/WorkspaceAuth.gs`
- Create: `tests/workspace-auth.test.mjs`
- Test: `tests/backend-auth-structure.test.mjs`

**Interfaces:**
- Produces `normalizeWorkspaceId_(value)`, `openWorkspace_(workspaceId, pin)`, `requireWorkspaceSession_(token)`, `getWorkspaceResource_()`, and `withWorkspace_(workspaceId, callback)`.
- `openWorkspace_` returns `{ authenticated: true, workspaceId, workspaceLabel, sessionToken }`; it creates a blank workspace only when no registry entry exists.
- Workspace IDs normalize to 10–15 digits. PINs are 8–32 digits. Session TTL is 21,600 seconds.

- [x] **Step 1: Add VM-backed failing tests** for normalization, first registration creating one isolated workspace, same normalized number+PIN reopening it, wrong PIN rejection, invalid PIN rejection, lockout after five failures, and token expiry.
- [x] **Step 2: Run `node --test tests/workspace-auth.test.mjs`** and confirm the missing workspace auth implementation fails the new cases.
- [x] **Step 3: Implement the registry and session primitives** in `backend/WorkspaceAuth.gs`. Key Script Properties by a SHA-256 digest of normalized PromptPay ID; use a random per-workspace salt and a Script Properties HMAC secret for the PIN verifier; protect registration/failure counters with `LockService`; store opaque sessions in `CacheService`.
- [x] **Step 4: Run the focused VM tests** and confirm the workspace lifecycle and security cases pass.

### Task 2: Guard backend actions and isolate all resources

**Files:**
- Modify: `backend/Code.gs`
- Modify: `backend/Auth.gs`
- Modify: `backend/Sheets.gs`
- Modify: `backend/Drive.gs`
- Modify: `backend/Notify.gs`
- Modify: `backend/appsscript.json`
- Test: `tests/backend-auth-structure.test.mjs`
- Test: `tests/hosted-backend-structure.test.mjs`
- Test: `tests/workspace-auth.test.mjs`

**Interfaces:**
- Consumes Task 1 `requireWorkspaceSession_(token)` and `withWorkspace_(workspaceId, callback)`.
- `clientRequest(action, payload, params, sessionToken)` allows only `openWorkspace` without a session; validates a session before every other browser action.
- `getUserResource_()` becomes a compatibility wrapper for the active workspace resource during this migration.

- [x] **Step 1: Add failing tests** that unauthenticated API reads/writes are rejected, only `openWorkspace` and token-protected Android `notify` are public exceptions, two workspaces map to different Sheets/folders, reset metadata is namespaced by workspace digest, and uploads are private.
- [x] **Step 2: Run the focused backend tests** and confirm existing Google-user-only authorization does not satisfy them.
- [x] **Step 3: Route API dispatch through verified workspace context** and use Script Properties for workspace-scoped reset timestamps.
- [x] **Step 4: Preserve `notify` token validation** while directing it to the configured PromptPay workspace; reject notification writes if that workspace is not registered.
- [x] **Step 5: Make new Drive uploads private** and add a session-guarded `getFileData` action returning base64, MIME type, and file name only to the active workspace.
- [x] **Step 6: Set `executeAs` to `USER_DEPLOYING`, `access` to `ANYONE_ANONYMOUS`, and remove `userinfo.email` from `oauthScopes`; update related structural tests.**
- [x] **Step 7: Run focused backend tests** and confirm all authorization, isolation, notify, and private-file assertions pass.

### Task 3: PromptPay+PIN client and hosted-page handoff

**Files:**
- Create: `docs/js/workspace.js`
- Modify: `docs/js/api.js`
- Modify: `docs/login.html`
- Modify: `docs/js/chrome.js`
- Modify: `docs/js/app.js`
- Modify: `docs/index.html`
- Modify: `docs/qr.html`
- Modify: `docs/money-in.html`
- Modify: `docs/css/payvox.css`
- Delete: `docs/js/auth.js`
- Test: `tests/auth-ui-structure.test.mjs`
- Test: `tests/google-login-page.test.mjs`
- Test: `tests/hosted-ui-structure.test.mjs`

**Interfaces:**
- Consumes Task 2 `clientRequest('openWorkspace', { workspaceId, pin })`.
- Exposes `window.PayVoxWorkspace.open(workspaceId, pin)`, `.require()`, `.isAuthenticated()`, `.signOut()`, and `.onChange(listener)`.
- `Api.request` automatically passes the current `sessionStorage` token for protected calls; `openWorkspace` has no token.

- [x] **Step 1: Add failing frontend tests** for the number/PIN form, sessionStorage token lifecycle, no Google-login strings or `PayVoxAuth`, Apps Script hosted bridge use, and GitHub Pages handoff preserving index/QR/money-in routes.
- [x] **Step 2: Run focused frontend tests** and confirm the current Google auth UI fails these assertions.
- [x] **Step 3: Implement `workspace.js`** with validation, login state, session expiry handling, logout, and automatic redirect from non-hosted pages to matching `?page=` routes.
- [x] **Step 3a: On successful workspace entry, set the current PromptPay identifier as the default account filter** so a second device immediately sees the same records.
- [x] **Step 4: Update `api.js`** to send the session token only to the hosted bridge and reject protected calls without an active session.
- [x] **Step 5: Replace the login form** with PromptPay ID and 8–32 digit PIN fields; explain that first use creates a new workspace and later devices enter the same pair.
- [x] **Step 6: Replace Google auth references in page initialization and shared chrome**; keep protected content hidden until a valid workspace session is returned.
- [x] **Step 7: Update slip viewing** to fetch private file data through the authorized bridge and open a Blob URL; do not expose direct public Drive URLs.
- [x] **Step 8: Run focused frontend tests** and confirm the new entry, session, and file-view flows pass.

### Task 4: Deployment documentation and end-to-end verification

**Files:**
- Modify: `docs/superpowers/runbooks/promptpay-pin-deployment.md`
- Modify: `README.md`, `SECURITY.md`
- Test: all `tests/*.test.mjs`

- [x] **Step 1: Rewrite the deployment runbook** for owner execution, anonymous access, required scopes, redeployment, new blank workspaces, no recovery, private uploads, and the Android notification exception.
- [x] **Step 2: Run `npm test`** and confirm all tests pass.
- [ ] **Step 3: Run `git diff --check`** and inspect the complete diff for any remaining Google-login path, unguarded data action, public file share, or old per-user data mutation.
- [ ] **Step 4: Verify the browser flow**: create a new workspace with a test PromptPay ID and PIN, access from a second browser context with the same pair, reject a wrong PIN, and confirm different IDs do not share records/files.
- [ ] **Step 5: Deploy static pages and Apps Script with owner-controlled settings**, then verify the production entry and anonymous/PIN-only flow before declaring complete.
