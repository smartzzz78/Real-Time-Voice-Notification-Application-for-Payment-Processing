# Apps Script Hosted Frontend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Serve PayVox pages from Apps Script HtmlService and route API calls through `google.script.run` so Google login works without GitHub Pages CORS failures.

**Architecture:** Apps Script `doGet` will serve a validated `page` route by fetching and rewriting the existing GitHub Pages HTML. Hosted pages mark themselves with `PAYVOX_APPS_SCRIPT_HOSTED` and use a public Apps Script `clientRequest` bridge; normal GitHub Pages preview keeps the existing fetch client.

**Tech Stack:** Google Apps Script V8, HtmlService, google.script.run, CacheService, vanilla JavaScript, Node.js built-in test runner

**Spec:** `docs/superpowers/specs/2026-12-04-appsscript-hosted-frontend-design.md`

## Global Constraints

- API every action still requires `requireAuthenticatedUser_()`.
- `action` takes precedence over `page`.
- Page values are fixed: `index`, `qr`, `money-in`.
- No user-provided HTML, URL, email, or Spreadsheet ID selects resources.
- Hosted mode does not register a Service Worker.
- GitHub Pages behavior remains unchanged as fallback/preview.
- No OAuth token is stored in browser storage.

## Review Focus

- Missing/invalid `page`: return deliberate HTML fallback, never API-shaped JSON (Task 1).
- Hosted bridge receives malformed/unsupported action: return stable `{ ok, code, error }` without bypassing auth (Task 1).
- Runtime chrome links and query strings: preserve route, cache-buster, and fragments (Task 2).
- Hosted page auth failure: show login state and do not initialize protected data controls (Task 2).
- GitHub Pages API client: continue using fetch and not require `google.script.run` (Task 2).

---

### Task 1: Apps Script hosted routing and API bridge

**Files:**
- Modify: `backend/Code.gs`
- Create: `backend/HostedFrontend.gs`
- Modify: `backend/appsscript.json`
- Test: `tests/hosted-backend-structure.test.mjs`

**Interfaces:**
- Produces `getHostedPage_(page) -> HtmlOutput`
- Produces `clientRequest(action, payload, params) -> { ok, data?, code?, error? }`
- Produces `rewriteHostedHtml_(html, page, appUrl) -> string`

- [ ] **Step 1: Write failing tests** for hosted page routing, `clientRequest`, fixed page allowlist, HtmlService output, and API action precedence.
- [ ] **Step 2: Run `node --test tests/hosted-backend-structure.test.mjs`** and verify failure because hosted helpers do not exist.
- [ ] **Step 3: Implement `HostedFrontend.gs`** with configured GitHub Pages source, short CacheService HTML cache keyed by page/version, safe URL rewriting, and `HtmlService.createHtmlOutput`.
- [ ] **Step 4: Update `Code.gs`** so `doGet` routes no-action requests to hosted HTML while preserving action JSON; add `clientRequest` that builds a safe internal request and invokes the same guarded dispatch path.
- [ ] **Step 5: Update manifest scopes only if required** for HtmlService/UrlFetch/CacheService; do not broaden access or remove auth scopes.
- [ ] **Step 6: Run focused and full tests**; expected all tests pass.
- [ ] **Step 7: Commit** with message `feat: serve payvox pages from apps script`.

### Task 2: Hosted frontend bridge and route-safe UI

**Files:**
- Modify: `docs/js/api.js`
- Modify: `docs/js/auth.js`
- Modify: `docs/js/chrome.js`
- Modify: `docs/index.html`
- Modify: `docs/qr.html`
- Modify: `docs/money-in.html`
- Modify: `docs/sw.js` or page bootstrap registration
- Test: `tests/hosted-ui-structure.test.mjs`

**Interfaces:**
- `Api.request` selects `google.script.run.clientRequest` only when
  `window.PAYVOX_APPS_SCRIPT_HOSTED === true`.
- `PayVoxAuth.bootstrap` uses the same bridge in hosted mode.
- `PayVoxChrome` generates `?page=index|qr|money-in` links in hosted mode and normal `.html` links otherwise.

- [ ] **Step 1: Write failing tests** for hosted bridge selection, auth bootstrap bridge usage, runtime route links, preserved query strings, and Service Worker suppression in hosted mode.
- [ ] **Step 2: Run the focused test** and verify it fails before implementation.
- [ ] **Step 3: Implement `Api.request` bridge adapter** using `google.script.run.withSuccessHandler/withFailureHandler`, normalizing the existing API response/error contract.
- [ ] **Step 4: Update `auth.js`** to bootstrap through the bridge in hosted mode and use top-level Apps Script navigation only as the sign-in fallback.
- [ ] **Step 5: Update `chrome.js` and hosted markers** so runtime navigation stays within Apps Script page routes while GitHub Pages links remain unchanged.
- [ ] **Step 6: Disable Service Worker registration only for hosted mode** and preserve normal PWA behavior on GitHub Pages.
- [ ] **Step 7: Run focused and full tests**; expected all tests pass.
- [ ] **Step 8: Commit** with message `feat: use apps script bridge for hosted pages`.

### Task 3: Deployment and production verification

**Files:**
- Modify: `README.md`
- Modify: `SECURITY.md`
- Modify: `docs/superpowers/runbooks/google-login-deployment.md`
- Test: `tests/hosted-docs.test.mjs`

- [ ] **Step 1: Write failing documentation tests** for Apps Script hosted URL, bridge mode, GitHub Pages fallback, and no-PWA hosted behavior.
- [ ] **Step 2: Run focused test and verify failure.**
- [ ] **Step 3: Update docs** with hosted URL as production entry point and GitHub Pages as fallback.
- [ ] **Step 4: Run `npm test`.**
- [ ] **Step 5: Force-push Apps Script source and deploy a new version.**
- [ ] **Step 6: Open hosted `/exec` with browser and verify login UI, bridge bootstrap, QR, and money-in routes.
- [ ] **Step 7: Test accounts A and B** for separate Sheets/Drive folders and records.
- [ ] **Step 8: Commit documentation and push the branch/PR.**

