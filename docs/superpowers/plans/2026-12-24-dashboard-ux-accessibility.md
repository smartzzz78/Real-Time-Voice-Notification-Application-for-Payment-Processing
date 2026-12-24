# Dashboard UX and Accessibility Improvements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make unavailable features unmistakably disabled, simplify the main money-entry flow, improve Android enrollment feedback, and close the key accessibility gaps.

**Architecture:** Keep the existing pages and JavaScript APIs. Make small markup and client-side state changes in the existing HTML files, with structural tests asserting the user-visible contract.

**Tech Stack:** Static HTML, vanilla JavaScript, shared CSS, Node test runner.

**Spec:** User-approved UX/UI recommendations in the conversation.

## Global Constraints

- Preserve the existing workspace, API, and navigation flows.
- Keep the current visual token system and Thai copy style.
- Do not claim slip verification while the scanner is unavailable.
- Keep all interactive controls keyboard accessible and visibly focusable.

## Review Focus

- Disabled scanner controls must not imply that camera or verification works.
- Enrollment code feedback must remain usable after copy, expiry, and successful enrollment.
- Optional money fields must remain available without crowding the primary task.
- Empty transaction state must provide a clear next action.
- Modal semantics and keyboard focus must remain accessible.

---

### Task 1: Make unavailable scanner state explicit

**Files:**
- Modify: `docs/index.html`
- Modify: `tests/ui-structure.test.mjs`

**Interfaces:**
- Scanner buttons remain present for discoverability but use disabled styling and `disabled` state.
- `startSlipVerificationFlow` remains defensive for non-button callers.

- [ ] **Step 1: Add failing UI assertions** for disabled scanner controls and unavailable copy.
- [ ] **Step 2: Run `node --test tests/ui-structure.test.mjs` and verify the new assertions fail.**
- [ ] **Step 3: Mark scanner actions disabled and remove misleading active affordances.**
- [ ] **Step 4: Run the focused UI tests and verify they pass.**

### Task 2: Improve Android enrollment feedback

**Files:**
- Modify: `docs/index.html`
- Modify: `tests/ui-structure.test.mjs`

**Interfaces:**
- `createNotifyEnrollment()` keeps calling `Api.request('createNotifyEnrollment')`.
- Add `copyNotifyEnrollmentCode()` and a countdown based on the returned `expiresAt`.
- Enrollment box exposes success, copy, and remaining-time states.

- [ ] **Step 1: Add failing assertions** for copy control, countdown, success state, and concise helper copy.
- [ ] **Step 2: Run the focused UI tests and verify they fail.**
- [ ] **Step 3: Implement the enrollment states and clipboard fallback without changing the API contract.**
- [ ] **Step 4: Run the focused UI tests and verify they pass.**

### Task 3: Simplify money entry and close accessibility gaps

**Files:**
- Modify: `docs/money-in.html`
- Modify: `docs/index.html`
- Modify: `tests/ui-structure.test.mjs`
- Modify: `tests/auth-ui-structure.test.mjs`

**Interfaces:**
- Primary money fields remain amount and slip.
- Optional customer, bank, reference, and note fields move under a native `<details>` disclosure.
- Slip modal receives `role="dialog"`, `aria-modal="true"`, an accessible close button, and focus-visible styles.
- Empty feed state includes a link to `money-in.html`.

- [ ] **Step 1: Add failing assertions** for progressive disclosure, empty-feed CTA, modal semantics, and focus-visible rules.
- [ ] **Step 2: Run the focused UI/auth tests and verify they fail.**
- [ ] **Step 3: Implement the markup and CSS changes while preserving existing IDs and submit behavior.**
- [ ] **Step 4: Run focused tests and the complete `npm test` suite.**

### Task 4: Final verification

- [ ] **Step 1: Run `npm test` and require the complete suite to pass.**
- [ ] **Step 2: Run `git diff --check`.**
- [ ] **Step 3: Review the diff for preserved API names, no misleading scanner claims, and no unrelated changes.**
