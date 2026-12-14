# PayVox Responsive Fit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make login, home, QR, and money-in pages adapt to phone, tablet, and desktop viewports without horizontal overflow, clipped controls, or artificial minimum heights.

**Architecture:** Keep the existing shared CSS and individual page structure. Replace hard viewport sizing assumptions with fluid sizing, then add regression checks for shared and page-specific CSS so all routes follow the same behavior.

**Tech Stack:** HTML, CSS, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-14-payvox-mobile-fit-design.md`

## Global Constraints

- Preserve existing page content, app behavior, and desktop appearance where it already works.
- Use available viewport dimensions rather than hard viewport assumptions such as `100vw` and a fixed `884px` minimum height.
- Pages fill at least the visible height and scroll normally when content needs more space.
- Preserve safe-area padding.
- Do not change data, authentication, navigation, or APK behavior.

## Review Focus

- Narrow phones (320 CSS px): controls and text must not create horizontal page overflow. Pin a regression assertion for all app routes in Task 1.
- Typical phones (360 and 390 CSS px): content remains visible and usable with natural vertical scrolling. Pin page rules in Task 1.
- Short screens and browser chrome changes: no fixed 884px minimum should force excess blank height. Pin absence of fixed minimum in Task 1.
- Tablets and desktop: responsive widths should remain bounded and the existing desktop layout should not be flattened. Preserve shared breakpoints and inspect diff in Task 2.
- Safe areas: top and bottom padding must remain present. Assert existing safe-area rules remain in Task 2.

---

### Task 1: Add responsive viewport regression tests

**Files:**
- Modify: `tests/ui-structure.test.mjs`

**Interfaces:**
- Consumes: `docs/superpowers/specs/2026-12-14-payvox-mobile-fit-design.md`
- Produces: tests that fail while app pages contain fixed viewport width or fixed 884px minimum height assumptions.

- [ ] **Step 1: Write failing tests**

Add a test covering `docs/login.html`, `docs/index.html`, `docs/qr.html`, `docs/money-in.html`, and `docs/css/payvox.css`. Assert page styles do not set `width: 100vw` and page styles do not force `min-height: max(884px, 100dvh)`. Keep checks targeted to actual style declarations so text and unrelated dimensions do not cause false failures.

- [ ] **Step 2: Run the focused test and verify it fails**

Run: `node --test tests/ui-structure.test.mjs`

Expected: FAIL because index and money-in pages currently use `width:100vw` and `min-height:max(884px, 100dvh)`.

---

### Task 2: Make shared and per-page sizing fluid

**Files:**
- Modify: `docs/css/payvox.css`
- Modify: `docs/index.html`
- Modify: `docs/money-in.html`
- Modify: `docs/qr.html` only if the new regression test identifies a fixed sizing rule
- Modify: `docs/login.html` only if the new regression test identifies a fixed sizing rule
- Test: `tests/ui-structure.test.mjs`

**Interfaces:**
- Consumes: viewport regression assertions from Task 1.
- Produces: app pages sized to their containing viewport, with responsive width and natural vertical scrolling.

- [ ] **Step 1: Replace fixed page widths and minimum heights**

Use `width: 100%` (or remove redundant width declarations) in place of page-level `100vw`. Remove the `max(884px, 100dvh)` rules from home and money-in. Keep `min-height: 100dvh` or the shared `min-height: 100dvh` baseline so short pages fill the viewport and long pages scroll naturally.

- [ ] **Step 2: Run focused regression tests**

Run: `node --test tests/ui-structure.test.mjs`

Expected: PASS, including the responsive sizing assertions and existing viewport zoom assertion.

- [ ] **Step 3: Run the full test suite**

Run: `npm test`

Expected: all tests pass.

- [ ] **Step 4: Review changed sizing declarations**

Run: `git diff --check`

Expected: no whitespace errors; diff contains only responsive sizing and its tests.

---

### Task 3: Verify responsive routes

**Files:**
- Verify: `docs/login.html`
- Verify: `docs/index.html`
- Verify: `docs/qr.html`
- Verify: `docs/money-in.html`
- Modify: `docs/index.html` and `tests/ui-structure.test.mjs` if a route exposes an overflow defect

**Interfaces:**
- Consumes: responsive styles from Task 2.
- Produces: confirmed layouts at narrow, medium, and wide viewports.

- [ ] **Step 1: Check layouts at 320, 360, 390, 768, and 1280 CSS px widths**

Use the in-app browser when attached, or a local headless Chromium viewport harness. For each route, confirm document width does not exceed viewport width, controls are not clipped, content scrolls vertically when needed, and tablet/desktop columns remain intact. If overflow appears, locate the element extending beyond the viewport, add a targeted failing regression assertion, fix its layout constraint, and rerun the focused test, full suite, and viewport matrix.

- [ ] **Step 2: If browser verification is unavailable, report the limitation**

Do not claim visual/device verification based only on source tests. Report that tests passed and ask the user to verify on their device.
