# Login Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the PromptPay + PIN login page use screen space well on desktop and mobile without changing its behavior.

**Architecture:** Keep the existing two-column desktop layout, reduce oversized panel dimensions, and center the intro content against the login card. At mobile widths, compact the intro and card spacing, suppress the benefit list and decoration, and retain a scrollable layout for short screens or enlarged text.

**Tech Stack:** Existing HTML/CSS, Node.js built-in test runner, in-app Chromium browser.

**Spec:** `docs/superpowers/specs/2026-12-08-login-layout-design.md`

## Global Constraints

- “Reuse the existing PayVox colors, typography, controls, and copy.”
- “Do not change login logic, PIN rules, API/session behavior, or workspace creation.”
- “Shorter viewports and enlarged text remain scrollable and usable.”

## Review Focus

- At 390 × 844, the form action must be visible without horizontal overflow.
- At shorter viewport heights, the document must remain scrollable; no fixed-height clipping.
- Enlarged text must not hide form controls or safety information.
- Desktop intro and form card must remain balanced without oversized empty panels.
- Existing accessible labels, validation, status/errors, privacy disclosure, and links must remain intact.

---

### Task 1: Compact responsive login layout

**Files:**
- Modify: `docs/css/payvox.css`
- Modify: `docs/login.html` only to update the stylesheet cache version if required.
- Test: `tests/auth-ui-structure.test.mjs`

**Interfaces:**
- Uses existing `.pv-login-main`, `.pv-login-layout`, `.pv-login-intro`, `.pv-login-card`, and `.pv-login-form` classes.
- No JavaScript or backend interface changes.

- [x] **Step 1: Write failing layout assertions** in `tests/auth-ui-structure.test.mjs` for desktop panel sizing/alignment and compact mobile rules while preserving the login form.
- [x] **Step 2: Run `node --test tests/auth-ui-structure.test.mjs`** and confirm the new responsive layout assertions fail against the current CSS.
- [x] **Step 3: Implement the responsive sizing** in `docs/css/payvox.css`: lower desktop max-width/min-height and center intro content; on mobile reduce outer/card padding, tighten heading spacing, hide only the benefit list and decoration, and keep the page naturally scrollable.
- [x] **Step 4: Run the focused test** and confirm the layout assertions pass.
- [ ] **Step 5: Inspect at 1440 × 900 and 390 × 844** in the browser; verify the primary action is visible at 390 × 844, no horizontal overflow, and the mobile layout scrolls on short heights. Browser viewport verification remains unavailable: browser navigation resolved to the existing production tab instead of the local preview.
- [x] **Step 6: Run `npm test` and `git diff --check`**; confirm all tests pass and no whitespace errors remain.
