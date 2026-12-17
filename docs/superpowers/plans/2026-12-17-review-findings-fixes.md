# Review Findings Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the reviewed unsafe slip link, login information leak, and unbounded transaction-feed read.

**Architecture:** Reuse the existing authenticated file retrieval path; unify public workspace-login failures and apply existing per-identifier throttling to unknown IDs; scan transaction rows from newest to oldest in fixed batches while preserving output semantics.

**Tech Stack:** Google Apps Script V8, browser JavaScript, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-17-review-findings-fixes-design.md`

## Global Constraints

- Keep private file ownership checks in `getFileData_`.
- Preserve the six-hour session and five-attempt, fifteen-minute per-identifier throttle.
- Preserve newest-first feed ordering, account filtering, synthetic IDs, and complete summary totals.
- Do not add dependencies.

## Review Focus

- A malicious `javascript:` file reference must never become a clickable link; valid references must still open through the authenticated file loader.
- A missing workspace and an incorrect PIN must expose the same public error; repeated unknown-ID attempts must be throttled.
- A large history with sparse account matches must return the newest matching records without loading every sheet row.
- Empty sheets and fewer-than-limit results must not create zero-row ranges or lose records.
- `summary` must continue accounting for every matching historical row.

---

### Task 1: Remove unsafe slip URL rendering

**Files:**
- Modify: `docs/js/app.js`
- Test: `tests/ui-structure.test.mjs`

**Interfaces:**
- Consumes: `window.openRecordModal(index)` and authenticated `getFileData`
- Produces: a button for slip records; no dynamic `href` from `r.fileUrl`

- [x] Add a regression assertion that the slip card does not interpolate `r.fileUrl` into an `href`, and that the card control routes through `openRecordModal(i)`.
- [x] Run `node --test tests/ui-structure.test.mjs` and verify the new assertion fails.
- [x] Replace the dynamic anchor with a button that invokes the existing modal/file retrieval flow.
- [x] Run the focused UI tests and verify they pass.

### Task 2: Normalize and throttle failed workspace logins

**Files:**
- Modify: `backend/WorkspaceAuth.gs`
- Test: `tests/workspace-auth.test.mjs`

**Interfaces:**
- Consumes: `workspaceFailureKey_(digest)`, `CacheService`, `workspaceError_`
- Produces: one generic login failure code/message for unknown workspace and incorrect PIN

- [x] Add tests asserting missing and provisioned workspaces with wrong PIN expose the same code/message, and repeated unknown-ID attempts reach `LOGIN_THROTTLED`.
- [x] Run `node --test tests/workspace-auth.test.mjs` and verify the new assertions fail.
- [x] Count failed attempts for unknown IDs and return the same generic login error used for incorrect PINs.
- [x] Run the workspace auth tests and verify they pass.

### Task 3: Bound transaction-feed reads

**Files:**
- Modify: `backend/Sheets.gs`
- Test: `tests/workspace-backend.test.mjs`

**Interfaces:**
- Consumes: existing `listRecords_(limitParam, accountParam)` API
- Produces: same record shape and newest-first ordering, with backward reads in fixed 500-row batches

- [x] Add a fake-sheet test with more than 500 rows and sparse matching account rows; assert the right newest-first results and that reads stop before the start of the sheet.
- [x] Run `node --test tests/workspace-backend.test.mjs` and verify the new assertion fails.
- [x] Read 500-row chunks backward, filter by account, preserve synthetic IDs from actual row numbers, and stop after the requested result count.
- [x] Run backend tests and verify they pass.

### Final verification

- [x] Run `npm test` and confirm all tests pass.
- [x] Run `git diff --check`.
