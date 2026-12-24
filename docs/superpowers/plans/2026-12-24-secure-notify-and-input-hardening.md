# Secure Notify and Input Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the shared notification token from public APKs and harden upload, input, rollback, and slip-modal behavior.

**Architecture:** Add one-time workspace enrollment for a per-device HMAC credential stored by Android using Keystore-backed encryption. Apps Script validates device, timestamp, nonce, and signature before writing notifications. The web upload flow becomes one backend transaction, with server-side file and field validation.

**Tech Stack:** Apps Script V8, Google Sheets/Drive, browser JavaScript, hand-written Android Java, Node test suite, Android SDK build scripts.

**Spec:** `docs/superpowers/specs/2026-12-24-secure-notify-and-input-hardening-design.md`

## Global Constraints

- Public APK must not contain `NOTIFY_TOKEN` or a shared credential.
- Preserve the current Android package name, signing key, deployment URL, workspace/PIN flow, and existing Sheets schema.
- Allow only PNG, JPEG, and WebP slip uploads after server-side byte validation.
- Keep the project dependency-free; use Android Keystore and platform crypto APIs.

## Review Focus

- Replayed or expired device notifications must not create records: Task 2 tests timestamp and nonce rejection.
- A device enrolled in one workspace must not write to another: Task 2 tests workspace binding.
- Oversized or spoofed image payloads must not create Drive files: Task 3 tests limits and magic bytes.
- Failed record creation must not leave a Drive file: Task 3 tests rollback.
- A stale slip response must not replace the current modal image: Task 4 tests request generations.

---

### Task 1: Add failing coverage for the new notify contract

**Files:**
- Modify: `tests/workspace-backend.test.mjs`
- Modify: `tests/android-source.test.mjs`

**Interfaces:**
- Consumes: existing backend source simulation and Android source assertions.
- Produces: regression tests requiring enrollment/device HMAC and forbidding token injection.

- [ ] **Step 1: Write failing tests** for one-time enrollment, valid signed notify, invalid signature, expired timestamp, replayed nonce, workspace mismatch, and absence of `NOTIFY_TOKEN` injection in Android build/source.
- [ ] **Step 2: Run `npm test`** and verify the new assertions fail for the current shared-token implementation.
- [ ] **Step 3: Keep the failure output** as the baseline for implementation; do not weaken assertions to match existing behavior.

### Task 2: Implement per-device enrollment and authenticated notify

**Files:**
- Modify: `backend/Code.gs`
- Modify: `backend/Notify.gs`
- Modify: `backend/WorkspaceAuth.gs`
- Modify: `docs/js/api.js`
- Modify: `docs/js/workspace.js`
- Modify: `docs/index.html`
- Modify: `android/PayVox/app-merged/src/th/coffeesukjai/slipverify/AppConfig.java`
- Modify: `android/PayVox/app-merged/src/th/coffeesukjai/slipverify/ApiClient.java`
- Modify: `android/PayVox/app-merged/src/th/coffeesukjai/slipverify/SetupActivity.java`
- Modify: `android/PayVox/app-merged/src/th/coffeesukjai/slipverify/KtbNotificationListener.java`
- Modify: `android/PayVox/ktb-notify/src/th/coffeesukjai/ktbnotify/AppConfig.java`
- Modify: `android/PayVox/ktb-notify/src/th/coffeesukjai/ktbnotify/ApiClient.java`
- Test: `tests/workspace-backend.test.mjs`, `tests/android-source.test.mjs`

**Interfaces:**
- `createNotifyEnrollment_()` returns `{ code, expiresAt }` to an authenticated workspace.
- `enrollNotifyDevice_(payload)` consumes `{ code, deviceId, secret }` and returns `{ deviceId }`.
- `notifyRecord_(payload)` consumes `{ deviceId, timestamp, nonce, signature, amount, ref, dryRun }`.
- Android stores the per-device secret using a Keystore-backed AES-GCM helper and signs a canonical request string with HMAC-SHA256.

- [ ] **Step 1: Implement the failing backend tests’ minimum enrollment and signature fixtures.**
- [ ] **Step 2: Run the focused backend tests and verify they fail with missing actions/validation.**
- [ ] **Step 3: Add protected enrollment creation and one-time enrollment consumption, binding each device to the workspace digest and expiring enrollment records after 10 minutes.**
- [ ] **Step 4: Replace token validation with device lookup, timestamp-window validation, nonce replay protection, constant-time HMAC verification, device active-state checks, and per-device rate limiting.**
- [ ] **Step 5: Add the authenticated web control that creates an enrollment code without exposing device secrets.**
- [ ] **Step 6: Implement Android Keystore-backed secret storage and request signing; remove token constants and token build substitution from both Android source trees.**
- [ ] **Step 7: Run focused tests and verify enrollment, signing, replay rejection, and token-removal assertions pass.**

### Task 3: Harden upload and record transaction boundaries

**Files:**
- Modify: `backend/Code.gs`
- Modify: `backend/Drive.gs`
- Modify: `backend/Sheets.gs`
- Modify: `docs/js/api.js`
- Modify: `docs/money-in.html`
- Test: `tests/workspace-backend.test.mjs`

**Interfaces:**
- `createWithUpload` is a protected POST action accepting `{ record, file }`.
- `createRecordWithUpload_(recordPayload, filePayload)` returns the created record and deletes the newly-created Drive file if record creation fails.
- `validateRecordPayload_` and `validateProductPayload_` enforce server-side field lengths and numeric bounds.

- [ ] **Step 1: Add failing tests** for MIME allowlist, PNG/JPEG/WebP magic bytes, filename normalization, oversized fields, invalid amount bounds, and rollback after simulated append failure.
- [ ] **Step 2: Run focused backend tests and verify they fail before implementation.**
- [ ] **Step 3: Add server-side validators and file signature checks; reject SVG, arbitrary MIME, oversized base64, and oversized text fields before Drive/Sheets writes.**
- [ ] **Step 4: Add `createWithUpload` with `try/finally` cleanup and route the form through that action.**
- [ ] **Step 5: Run focused tests and confirm no orphan remains after create failure.**

### Task 4: Prevent stale slip modal responses

**Files:**
- Modify: `docs/index.html`
- Test: `tests/frontend.test.mjs` or the existing frontend test file that covers slip loading

**Interfaces:**
- `openSlipModal` increments a modal request generation and only applies a response matching the current generation and open file ID.

- [ ] **Step 1: Add a failing test** that resolves an older `getFileData` response after a newer modal request and asserts the older image is ignored.
- [ ] **Step 2: Run the focused test and verify the current modal code fails it.**
- [ ] **Step 3: Add request generation/file identity checks and revoke object URLs only for the active modal request.**
- [ ] **Step 4: Run the focused test and verify stale responses no longer update the modal.**

### Task 5: Full verification and release hygiene

**Files:**
- Modify: documentation only if the enrollment flow requires user instructions
- Test: all existing tests and Android build output

- [ ] **Step 1: Run `npm test` and require the complete suite to pass.**
- [ ] **Step 2: Build and sign the merged APK using the existing signing key.**
- [ ] **Step 3: Inspect the APK/classes for `NOTIFY_TOKEN` and the old shared token; both must be absent.**
- [ ] **Step 4: Verify the Apps Script/API contract with a valid enrolled device fixture and rejected replay/invalid requests.**
- [ ] **Step 5: Report changed files, test results, APK hash, and any deployment steps without committing secrets, APKs, or keys.**
