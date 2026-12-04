# Google Login Personal Sheet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ให้ผู้ใช้ Google ที่ sign in แล้วมี Spreadsheet และโฟลเดอร์อัปโหลดของตนเองโดยอัตโนมัติ พร้อมบังคับไม่ให้ anonymous request อ่านหรือเขียนข้อมูลได้

**Architecture:** Apps Script Web App จะ execute as the user accessing it และใช้ `Session.getActiveUser()` เป็น security boundary ก่อน resolve resource จาก `UserProperties`; ไม่รับ email หรือ Spreadsheet ID จาก client. Frontend static pages จะ bootstrap session ผ่าน API ก่อนโหลดข้อมูล และแสดง sign-in state เมื่อยังไม่ได้ authenticate โดยไม่เก็บ OAuth token.

**Tech Stack:** Google Apps Script V8, Google Sheets/Drive/PropertiesService, static HTML/CSS/vanilla JavaScript, Node.js built-in test runner

**Spec:** `docs/superpowers/specs/2026-12-04-google-login-personal-sheet-design.md`

## Global Constraints

- ผู้ใช้แต่ละคนต้องได้ Sheet และ Drive folder ของตัวเองอัตโนมัติ
- anonymous request ไม่สามารถอ่านหรือเขียนข้อมูลได้
- API ไม่เชื่อถือ `account` หรือ Spreadsheet ID จาก client เป็นสิทธิ์
- ไม่เก็บ access token หรือ refresh token ใน frontend/localStorage
- คงระบบเสียงและ flow เดิมของ PayVox
- ไม่ย้ายข้อมูล legacy/shared sheet เข้า Sheet ส่วนตัวโดยอัตโนมัติ
- ต้องทดสอบด้วยบัญชี Google อย่างน้อย 2 บัญชีจริงก่อน production deployment

## Review Focus

- `Session.getActiveUser().getEmail()` ว่าง/ไม่มี session: API ต้องตอบ auth error และไม่ fallback ไป shared resource (Task 1 test)
- ผู้ใช้เดิมเรียก bootstrap ซ้ำ: ต้องได้ Spreadsheet ID เดิม ไม่สร้างไฟล์ซ้ำ (Task 1 test)
- payload/query ปลอม `email`, `spreadsheetId`, หรือ `account`: ต้องไม่เปลี่ยน resource ที่ backend resolve (Task 1 test)
- API/network auth failure ระหว่าง bootstrap: UI ต้องหยุด data loading และแสดงปุ่ม sign-in ใหม่ (Task 2 test)
- หน้า QR และเพิ่มเงินเข้าต้องผ่าน auth gate เดียวกับหน้าหลัก และห้ามมี anonymous write path (Task 2 test)

---

### Task 1: Authenticated per-user Apps Script resource layer

**Files:**
- Modify: `backend/appsscript.json`
- Modify: `backend/Code.gs`
- Modify: `backend/Sheets.gs`
- Modify: `backend/Drive.gs`
- Create: `backend/Auth.gs`
- Test: `tests/backend-auth-structure.test.mjs`

**Interfaces:**
- Produces `requireAuthenticatedUser_() -> { email: string, userKey: string }`
- Produces `getUserResource_() -> { spreadsheet, spreadsheetId, spreadsheetUrl, sheetName, folder }`
- Produces `bootstrapSession_() -> { authenticated: true, email, spreadsheetId, spreadsheetUrl }`
- Existing record/product/upload functions continue using `getSheet_()` and `getDriveFolder_()`, which must resolve the authenticated user resource.

- [ ] **Step 1: Write failing static structure tests** for `Auth.gs`, manifest settings, auth guard calls in `handleRequest_`, and absence of the old Script Properties-only resource path in request handlers.
- [ ] **Step 2: Run `npm test` and the focused test** with `node --test tests/backend-auth-structure.test.mjs`; verify the new assertions fail before implementation.
- [ ] **Step 3: Implement `Auth.gs`** with `Session.getActiveUser().getEmail()`, a clear auth-required error for blank email, deterministic per-user `UserProperties` keys, and a bootstrap helper that creates a Spreadsheet and Drive folder only once.
- [ ] **Step 4: Update `Code.gs`** to add GET `session`/`bootstrap`, invoke the authentication guard before every supported action, and return a stable machine-readable auth error while preserving JSON response shape.
- [ ] **Step 5: Update `Sheets.gs` and `Drive.gs`** so request-time reads/writes use `getUserResource_()`; retain editor-only setup helpers separately and do not let client payload values select resources.
- [ ] **Step 6: Update `backend/appsscript.json`** to `executeAs: "USER_ACCESSING"` and `access: "ANYONE"` (Google-account sign-in required), preserving required Sheets/Drive scopes.
- [ ] **Step 7: Run focused and full tests**; expected focused auth structure tests and all existing UI tests pass.
- [ ] **Step 8: Commit** with message `feat: isolate apps script resources per google user`.

### Task 2: Frontend session bootstrap and auth gate

**Files:**
- Modify: `docs/js/api.js`
- Create: `docs/js/auth.js`
- Modify: `docs/js/app.js`
- Modify: `docs/js/qrcode.js`
- Modify: `docs/js/account.js`
- Modify: `docs/index.html`
- Modify: `docs/qr.html`
- Modify: `docs/money-in.html`
- Modify: `docs/js/chrome.js`
- Modify: `docs/css/payvox.css`
- Test: `tests/auth-ui-structure.test.mjs`

**Interfaces:**
- `window.Api.request(action, payload, params)` remains the call interface for existing features, but must send credentials and expose `error.code === 'AUTH_REQUIRED'`.
- `window.PayVoxAuth.bootstrap() -> Promise<SessionState>` owns session state and calls `Api.request('bootstrap')`.
- `window.PayVoxAuth.require() -> Promise<boolean>` gates page initialization without storing tokens.
- `window.PayVoxAuth.signIn()` navigates the browser to the configured Apps Script URL so Google can complete account authorization.

- [ ] **Step 1: Write failing tests** asserting all three pages load `auth.js`, expose login/logout/status hooks, call auth bootstrap before data scripts initialize, and retain the existing sound/navigation elements.
- [ ] **Step 2: Run the focused test** and verify it fails because the auth module and page hooks do not exist.
- [ ] **Step 3: Extend `api.js`** to use browser credentials for the Apps Script session, normalize backend auth errors, and avoid adding account/email/spreadsheet identifiers as authorization inputs.
- [ ] **Step 4: Implement `auth.js`** with in-memory session state only, bootstrap/loading/error states, sign-in navigation, sign-out UI state, and a no-data fallback for auth failure.
- [ ] **Step 5: Add shared auth UI in `chrome.js`/CSS** with accessible Thai labels, a clear “เข้าสู่ระบบด้วย Google” action, signed-in email display, and a sign-out action; keep the existing Calm Modern visual tokens.
- [ ] **Step 6: Gate `app.js`, `qrcode.js`, and money-in initialization** on `PayVoxAuth.require()`; preserve `account` only as an optional grouping/filter field after authentication and never as an auth boundary.
- [ ] **Step 7: Update all three HTML pages** to load the auth module in dependency order and include the shared auth status container without removing existing controls or sound flows.
- [ ] **Step 8: Run focused and full tests**; expected auth UI tests, `npm test`, and existing structural tests pass.
- [ ] **Step 9: Commit** with message `feat: gate payvox pages behind google session`.

### Task 3: Operational documentation and deployment verification

**Files:**
- Modify: `README.md`
- Modify: `SECURITY.md`
- Create: `docs/superpowers/runbooks/google-login-deployment.md`
- Modify: `tests/ui-copy.test.mjs` or create `tests/google-login-docs.test.mjs`

**Interfaces:**
- Deployment runbook documents the exact Apps Script deployment mode, required scopes, first-run authorization, and two-account isolation test.
- Security documentation explicitly states that PromptPay/account is grouping only and that no token is stored in localStorage.

- [ ] **Step 1: Write failing documentation tests** for `USER_ACCESSING`, signed-in Google account access, per-user Sheet creation, no legacy migration, and two-account verification instructions.
- [ ] **Step 2: Run the focused documentation test** and verify it fails.
- [ ] **Step 3: Write the deployment runbook** including clasp push/deploy commands, Apps Script deployment settings, authorization prompts, rollback note, and an acceptance matrix for users A and B.
- [ ] **Step 4: Update README and SECURITY** with the new auth boundary, data isolation behavior, and safe handling limitations.
- [ ] **Step 5: Run focused and full tests**; expected documentation checks and `npm test` pass.
- [ ] **Step 6: Commit** with message `docs: document google personal sheet deployment`.

### Task 4: Production verification gate

**Files:**
- No source changes expected unless verification exposes a defect.
- Evidence: test output and manual Apps Script/browser verification record.

- [ ] **Step 1: Run `npm test`** and retain passing output.
- [ ] **Step 2: Push/deploy Apps Script** only after confirming the deployment target and reviewing the generated diff.
- [ ] **Step 3: Test with Google account A**: sign in, verify one personal Sheet/folder is created, create/list/upload data, and record the returned resource IDs.
- [ ] **Step 4: Test with Google account B**: sign in separately, verify different resource IDs, confirm A’s records/files are absent, then create/list B data.
- [ ] **Step 5: Test anonymous/private-browser access**: confirm the login screen appears and no data or write action succeeds.
- [ ] **Step 6: Verify existing voice notification and QR/money-in flows** after authentication, then document any deployment URL/cache version changes.

