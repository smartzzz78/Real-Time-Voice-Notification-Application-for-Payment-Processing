# Google Login Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a dedicated PayVox login page that uses the current Google authentication flow.

**Architecture:** Serve `login.html` as the default Apps Script hosted route, reuse the existing `PayVoxAuth` module, and redirect authenticated users to `?page=index`. GitHub Pages remains a fallback preview.

**Tech Stack:** Apps Script HtmlService, HTML, CSS, vanilla JavaScript, Node built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-04-google-login-page-design.md`

## Global Constraints

- Google sign-in only; no Gmail OTP or password flow.
- Keep the existing backend authentication and per-user resource ownership.
- Apps Script hosted URL is the production sign-in entry.
- Preserve existing index, QR, and money-in hosted routes.
- GitHub Pages behavior remains a fallback/preview.

## Review Focus

- Default route must show login, while explicit page routes still select their page (Task 1).
- Unauthenticated session/API errors must not create a false success state (Task 2).
- Authenticated users should continue into the app without being stuck on login (Task 2).
- Login UI must remain usable at mobile width and with keyboard focus (Task 2).
- Existing auth UI tests must continue to reflect Google-only sign-in (Task 2).

---

### Task 1: Register the hosted login route

**Files:**
- Modify: `backend/HostedFrontend.gs`
- Modify: `backend/Code.gs`
- Test: `tests/google-login-page.test.mjs`

**Interfaces:**
- Extend `ALLOWED_HOSTED_PAGES` with `login: 'login.html'`.
- `doGet` with no `action` and no `page` serves `login`.
- Explicit `?page=index|qr|money-in|login` keeps selecting the requested route.

- [x] Write failing tests for allowed login page and default route behavior.
- [x] Run `node --test tests/google-login-page.test.mjs` and confirm it fails.
- [x] Implement the allowlist and default route without changing action dispatch.
- [x] Run focused test and `npm test`.

### Task 2: Build the branded Google login screen

**Files:**
- Create: `docs/login.html`
- Modify: `docs/js/auth.js`
- Modify: `docs/css/payvox.css`
- Test: `tests/google-login-page.test.mjs`

**Interfaces:**
- Login page uses existing `PayVoxAuth.signIn()` and `PayVoxAuth.ready`.
- Successful auth redirects to `?page=index`; unauthenticated/error state shows retry.
- Add accessible, responsive login-specific styles using existing PayVox tokens.

- [x] Add failing tests for page structure, Google-only action, authenticated redirect, error/retry, and no OTP/password fields.
- [x] Run the focused test and confirm it fails.
- [x] Implement the page and minimal auth redirect hook.
- [x] Prevent stale auth bootstrap results from overriding newer results and preserve non-auth errors.
- [x] Run `npm test`.
- [x] Open the local preview and verify the desktop layout and interaction states.
- [x] Add responsive single-column layout rules for mobile.

### Task 3: Deploy and verify

**Files:**
- Modify: `README.md`
- Modify: `docs/superpowers/runbooks/google-login-deployment.md`

- [x] Document the Apps Script login URL as the entry point.
- [x] Run `npm test`.
- [ ] Push Apps Script source and redeploy the existing deployment (production publishing not yet authorized).
- [ ] Verify the hosted login page anonymously, then test Google sign-in with the authorized account.

