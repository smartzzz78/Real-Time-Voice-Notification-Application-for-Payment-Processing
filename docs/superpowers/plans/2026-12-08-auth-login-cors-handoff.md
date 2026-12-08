# Auth Login CORS Handoff Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make PayVox sign-in work by handing GitHub Pages users to the existing Apps Script-hosted UI.

**Architecture:** GitHub Pages cannot read credentialed Apps Script responses because the redirected endpoint uses wildcard CORS. Use the existing Apps Script-hosted UI and `google.script.run` bridge instead of trying to fetch the cross-origin API. On hosted UI, sign-in retries the in-page bootstrap.

**Tech Stack:** Vanilla JavaScript, Apps Script bridge, Node.js built-in tests.

**Spec:** `docs/superpowers/specs/2026-12-08-auth-login-cors-handoff-design.md`

## Global Constraints

- Never open the JSON `?action=bootstrap` response as a user-facing login page.
- Keep protected page content hidden until authentication succeeds.
- Do not store session credentials in browser storage.
- Keep backend authorization and data access unchanged.
- Ensure deployed pages and the PWA load the updated auth script.

## Review Focus

- GitHub Pages unauthenticated sign-in must navigate to hosted `?page=index`; structural test pins the destination and excludes the JSON action route.
- Hosted sign-in must retry `PayVoxAuth.bootstrap()` through `google.script.run`; structural test distinguishes hosted from GitHub Pages behavior.
- Failed hosted bootstrap must retain the retry/error gate; existing auth UI tests continue to cover state handling.

---

### Task 1: Route sign-in through the hosted UI

**Files:**
- Modify: `docs/js/auth.js`
- Test: `tests/auth-ui-structure.test.mjs`
- Test: `tests/hosted-ui-structure.test.mjs`
- Modify: `docs/index.html`, `docs/qr.html`, `docs/money-in.html`, and `docs/login.html` (auth script cache key)
- Modify: `docs/sw.js` (service worker cache name)

**Interfaces:**
- Uses existing `window.PAYVOX_APPS_SCRIPT_HOSTED`, `window.APP_CONFIG.API_URL`, and `PayVoxAuth.bootstrap()`.

- [x] **Step 1: Add a failing regression test** asserting hosted sign-in retries bootstrap in-page and GitHub Pages sign-in navigates to `API_URL?page=index`, not `?action=bootstrap`.
- [x] **Step 2: Run `node --test tests/auth-ui-structure.test.mjs`** and confirm the new assertion fails against the current behavior.
- [x] **Step 3: Update `PayVoxAuth.signIn()`** so hosted mode calls `PayVoxAuth.bootstrap().catch(...)`, while non-hosted mode navigates the current tab to the Apps Script `?page=index` route. Bump the auth script query to `v=2` on all four pages and the service worker cache name to `payvox-v1.2.23-calm-touch`.
- [x] **Step 4: Run focused tests** and confirm they pass.
- [x] **Step 5: Run `npm test` and `git diff --check`**; confirm all tests pass and no whitespace errors remain.
