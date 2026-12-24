# RTPVA security and performance follow-ups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Correct the refresh label, reduce login lockout abuse, bound reset metadata, and avoid repeated full-history summary scans.

**Architecture:** Keep Apps Script and the existing browser architecture. Use a bounded workspace-scoped PIN cooldown, a 20-key per-workspace reset-property cap, and a short-lived summary cache keyed by workspace, account digest, and Bangkok date.

**Tech Stack:** Google Apps Script V8, vanilla JavaScript, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-18-security-performance-followups-design.md`

## Global Constraints

- Do not add a bank API, slip-verification provider, CAPTCHA vendor, or new credentials.
- Do not remove PIN throttling or suggest that account-based cooldown fully prevents denial of service.
- Do not change transaction storage or migrate historical data.
- Do not change the Apps Script production URL or combine the existing untracked planning/spec files.
- Do not let cache entries cross workspace boundaries or treat cached values as authoritative after a write/reset.
- A workspace may have at most 20 distinct reset metadata keys, including the default account.
- Summary cache TTL is 30 seconds; cache keys use workspace digest, account digest, and Bangkok calendar date.

## Review Focus

- A correct PIN must authenticate while its workspace has an active cooldown — Task 2 tests this.
- Cooldown escalation must stop at five minutes and recover after quiet expiry — Task 2 tests each escalation and expiry.
- Simultaneous reset requests must not exceed 20 metadata keys — Task 3 tests serialized cap enforcement.
- Undo and updates to existing reset keys must remain possible at the cap — Task 3 tests both cases.
- Cache entries must not leak across workspace/account/date boundaries or survive writes/reset — Task 4 tests isolation and invalidation.

---

### Task 1: Rename the manual refresh action

**Files:**
- Modify: `docs/index.html:179`
- Test: `tests/ui-copy.test.mjs`

**Interfaces:**
- Produces: the visible button label `รีเฟรชรายการ`; the existing `refreshSlipFeed()` behavior remains unchanged.

- [ ] **Step 1: Write the failing test**

Add a test named `manual refresh button does not imply a bank connection` asserting the visible text contains `รีเฟรชรายการ` and does not contain `ซิงก์ธนาคาร`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/ui-copy.test.mjs`
Expected: FAIL because the button still says `ซิงก์ธนาคาร`.

- [ ] **Step 3: Rename the button in `docs/index.html`**

Change only the user-visible label. Do not change its click handler or refresh behavior.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/ui-copy.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add tests/ui-copy.test.mjs docs/index.html
git commit -m "fix: label sheet refresh accurately"
```

### Task 2: Make PIN throttling owner-recoverable

**Files:**
- Modify: `backend/WorkspaceAuth.gs`
- Test: `tests/workspace-auth.test.mjs`

**Interfaces:**
- Consumes: `openWorkspace_(workspaceId, pin)`, `workspaceFailureKey_(digest)`, `CacheService.getScriptCache()`.
- Produces: `openWorkspace_` authenticates a correct PIN even during cooldown; incorrect guesses remain throttled. Cooldown durations are 60 seconds, 120 seconds, then at most 300 seconds.

- [ ] **Step 1: Write failing tests**

Add tests named:
- `correct PIN bypasses an active workspace cooldown and clears failures`
- `incorrect PIN cooldown escalates to but never exceeds five minutes`

Assert five invalid attempts return `LOGIN_INVALID`, the next incorrect attempt returns `LOGIN_THROTTLED`, a valid PIN then succeeds and clears the state, subsequent lockouts are 60s → 120s → 300s → 300s, and a quiet cache expiry restores the initial cooldown.

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/workspace-auth.test.mjs`
Expected: FAIL because current throttling rejects all attempts before validating the PIN and has no cooldown escalation state.

- [ ] **Step 3: Implement bounded cooldown in `backend/WorkspaceAuth.gs`**

Keep the existing five-failure threshold and 15-minute failure-state lifetime. Persist failure count, cooldown level, and blocked-until time as one cache value. For provisioned workspaces, check the PIN before enforcing a cooldown so a valid PIN always clears the state and creates a session. Unknown workspaces remain indistinguishable from wrong-PIN failures. Cap cooldown at 300 seconds.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/workspace-auth.test.mjs`
Expected: PASS, including existing unknown-workspace and wrong-PIN throttling tests.

- [ ] **Step 5: Commit**

```bash
git add tests/workspace-auth.test.mjs backend/WorkspaceAuth.gs
git commit -m "fix: allow valid PIN through login cooldown"
```

### Task 3: Bound reset metadata per workspace

**Files:**
- Modify: `backend/Sheets.gs`
- Test: `tests/workspace-backend.test.mjs`

**Interfaces:**
- Consumes: `resetAtPropName_(accountKey)`, `resetSummary_(payload, accountParam)`, `PropertiesService.getScriptProperties()`.
- Produces: `MAX_RESET_KEYS_PER_WORKSPACE = 20`; `resetSummary_` allows updates and undo for existing keys at capacity, rejects a new key without writing, and serializes count-and-write with a script lock.

- [ ] **Step 1: Write failing tests**

Add tests named:
- `reset summary caps distinct reset keys at 20 per workspace`
- `reset summary permits updating and undoing existing reset keys at capacity`
- `reset summary does not write when the script lock is unavailable`

Assert the 21st distinct key writes no property, another workspace's keys do not count toward the cap, and undo/update of existing keys still works at capacity. Simulate contention by making `tryLock(10000)` fail and assert no property changes.

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/workspace-backend.test.mjs`
Expected: FAIL because `resetSummary_` currently writes any client-supplied account key without counting existing keys or locking the mutation.

- [ ] **Step 3: Implement the cap in `backend/Sheets.gs`**

Add a helper to count reset-property keys under `TOTAL_RESET_AT_<active workspace digest>_`. Under `LockService.getScriptLock()`, permit changes to an existing key and deletes at any count; permit a new key only when fewer than 20 keys exist. Return `RESET_LIMIT` for a new key beyond the limit and `RESET_BUSY` if the 10-second lock acquisition fails. Release the lock in `finally`, then recompute the summary after invalidation.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/workspace-backend.test.mjs`
Expected: PASS, including workspace isolation and existing reset behavior.

- [ ] **Step 5: Commit**

```bash
git add tests/workspace-backend.test.mjs backend/Sheets.gs
git commit -m "fix: cap reset metadata per workspace"
```

### Task 4: Cache summaries and invalidate after mutations

**Files:**
- Modify: `backend/Sheets.gs`
- Test: `tests/workspace-backend.test.mjs`

**Interfaces:**
- Consumes: `summarizeRecords_(accountParam)`, `createRecord_(payload)`, `resetSummary_(payload, accountParam)`, `getWorkspaceResource_()`.
- Produces: `SUMMARY_CACHE_TTL_SECONDS = 30`, `summaryCacheKey_(workspaceDigest, accountKey, date)`, and `invalidateSummaryCache_(accountKey)`.

- [ ] **Step 1: Write failing tests**

Add tests named:
- `summary cache reuses the same workspace account result for 30 seconds`
- `summary cache separates workspaces accounts and Bangkok dates`
- `record writes and reset actions invalidate the affected account summary`

Assert repeated calls scan the sheet once before expiry, another workspace/account/date does not reuse that entry, cache expiry recomputes, and record creation/reset causes the next read to recompute immediately.

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/workspace-backend.test.mjs`
Expected: FAIL because each call to `summarizeRecords_` currently reads the full sheet.

- [ ] **Step 3: Implement summary caching in `backend/Sheets.gs`**

Cache serialized summary objects for 30 seconds. Build keys from the workspace digest, `workspaceDigest_(normalizedAccount || 'default')`, and the Bangkok `yyyy-MM-dd` date; never put the raw account or session token in the cache key. Cache misses use the existing full-history calculation. Invalidate the current date's account key after a successful `appendRow` in `createRecord_` and after reset/undo mutations.

- [ ] **Step 4: Run the complete test suite**

Run: `npm test`
Expected: PASS with all existing and new tests.

- [ ] **Step 5: Commit**

```bash
git add tests/workspace-backend.test.mjs backend/Sheets.gs
git commit -m "perf: cache workspace summaries"
```

### Task 5: Publish and verify

**Files/Systems:**
- Publish commits to GitHub `main` so the `/docs` GitHub Pages site updates.
- Push Apps Script source and update the existing production deployment; keep the current `/exec` URL.

- [ ] **Step 1: Run final verification**

Run: `npm test` and `git diff --check`.
Expected: all tests pass and no whitespace errors.

- [ ] **Step 2: Publish**

Push the tested commits to `main`; wait for the GitHub Pages workflow to succeed; run `clasp push`; redeploy the existing production deployment ID.

- [ ] **Step 3: Verify production**

Confirm the live button says `รีเฟรชรายการ`, GitHub Pages workflow succeeds, and Apps Script deployment reports a new version on the existing deployment ID.
