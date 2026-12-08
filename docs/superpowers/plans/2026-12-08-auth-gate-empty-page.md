# Auth Gate Empty Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a useful Google sign-in panel instead of blank content when a protected PayVox page is unauthenticated.

**Architecture:** Add one shared gate panel dynamically from `docs/js/auth.js`. Keep the existing protected `<main>` hidden until authentication succeeds; while unauthenticated or in a service-error state, CSS shows only the full-screen gate and hides shared header, footer, and navigation.

**Tech Stack:** Vanilla JavaScript, shared CSS, Node.js built-in tests.

**Spec:** `docs/superpowers/specs/2026-12-08-auth-gate-empty-page-design.md`

## Global Constraints

- Preserve the existing route and Google sign-in flow.
- Never reveal protected page content before authentication succeeds.
- Keep the gate accessible and responsive.
- Hide shared header, footer, and navigation while the gate is active; restore them after authentication.
- Keep backend authorization and data access unchanged.

## Review Focus

- Initial `loading` state must not flash protected page content; keep the existing pending visibility rule.
- Unauthenticated state must reveal only the full-screen gate while protected content and shared chrome remain hidden; test the state and actions.
- Service-error state must explain the failure and allow retry; test it separately from sign-in-required.
- Authenticated state must hide the gate; test its visibility contract.
- All protected pages must continue loading the shared auth module; existing coverage remains the guard for route consistency.

---

### Task 1: Shared protected-page auth gate

**Files:**
- Modify: `docs/js/auth.js`
- Modify: `docs/css/payvox.css`
- Test: `tests/auth-ui-structure.test.mjs`

**Interfaces:**
- Consumes: Existing `PayVoxAuth` statuses: `loading`, `authenticated`, `unauthenticated`, `error`.
- Produces: A shared `#pv-auth-gate` region with a Google sign-in action and retry action; only visible while `html.pv-auth-required` is set.

- [x] **Step 1: Write failing tests** for the shared gate being mounted, using `PayVoxAuth.signIn()` and `PayVoxAuth.bootstrap()`, and for CSS showing the gate while keeping `main` hidden in the auth-required state.
- [x] **Step 2: Run the focused test** with `node --test tests/auth-ui-structure.test.mjs` and confirm the new assertions fail because no gate exists.
- [x] **Step 3: Implement the gate** in `docs/js/auth.js` using DOM creation/text content (not HTML interpolation), insert it before `[data-pv-chrome="nav"]`, and give its sign-in and retry buttons accessible labels. Add shared responsive styles in `docs/css/payvox.css`; do not change the existing protected-main visibility rules.
- [x] **Step 4: Run focused and full tests** with `node --test tests/auth-ui-structure.test.mjs` and `npm test`; expect all tests to pass.
- [x] **Step 5: Review the local page** at service-error and authenticated visual states; verify that auth-required shows only the centered card and authenticated state restores the full page.
