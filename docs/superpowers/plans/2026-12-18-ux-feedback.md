# RTPVA UX Feedback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the UX review recommendations without changing the app's core authentication or payment behavior.

**Architecture:** Keep the existing page structures and styling tokens. Add clearer login guidance, an accessible product-management disclosure, and dashboard status text driven by API refresh outcomes; remove unsupported claims that look like real fraud detection.

**Tech Stack:** Static HTML/CSS/JavaScript, Node.js tests, Apps Script source.

**Spec:** `docs/superpowers/specs/2026-12-18-ux-feedback-design.md`

## Global Constraints

- Keep login and payment API behavior unchanged.
- Do not claim automated AI/fraud detection.
- Display dashboard values as unavailable/loading until data is received.
- Do not push or deploy Apps Script production without separate approval.

## Review Focus

- Login input uncertainty: show valid PromptPay formats next to the field.
- Product maintenance distraction: keep product selection visible and put catalog editing in a disclosure.
- API failures: show partial/unavailable status without presenting initial zeros as current data.
- Honest fraud language: clearly distinguish the siren demo from actual detection.
- Apps Script title: keep source title RTPVA and verify structural regression coverage.

---

### Task 1: Login guidance and page title metadata

**Files:**
- Modify: `docs/login.html`
- Test: `tests/ui-structure.test.mjs`
- Test: `tests/hosted-backend-structure.test.mjs`

- [ ] Add tests for the PromptPay format hint and RTPVA page title source.
- [ ] Run targeted tests and confirm they fail before implementation.
- [ ] Add a concise hint for 10-digit phone numbers and 13-digit national IDs; keep existing validation.
- [ ] Run targeted tests and the full suite.

### Task 2: Fold product catalog editing away from QR creation

**Files:**
- Modify: `docs/qr.html`
- Test: `tests/ui-structure.test.mjs`

- [ ] Add a test requiring product editing controls to be inside a closed-by-default `<details>` disclosure with a clear summary.
- [ ] Run the targeted test and confirm it fails.
- [ ] Move only catalog creation controls into the disclosure; keep product selection and total visible.
- [ ] Run targeted tests and the full suite.

### Task 3: Truthful dashboard loading, connection, and fraud demo state

**Files:**
- Modify: `docs/index.html`
- Modify: `docs/js/app.js`
- Test: `tests/ui-structure.test.mjs`

- [ ] Add structural tests for loading placeholders, live connection/last-sync status, and explicit demo wording.
- [ ] Run the targeted test and confirm it fails.
- [ ] Replace fake `Active`/fraud counters with API-derived state and only show zero after successful data load.
- [ ] Show last successful update time; report API failures without clearing last known values.
- [ ] Label fraud siren behavior as a demo and remove unsupported AI/cross-branch detection claims.
- [ ] Run all tests and `git diff --check`.
