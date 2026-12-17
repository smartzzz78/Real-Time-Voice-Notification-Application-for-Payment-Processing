# PayVox Header Actions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the sound test button from the visual center into the shared header's right-side control group.

**Architecture:** Keep rendering in `docs/js/chrome.js` and styling in `docs/css/payvox.css`. Update the shared markup once, then use the existing UI test suite to guard structure and narrow-screen layout.

**Tech Stack:** Vanilla JavaScript, CSS, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-17-payvox-header-actions-design.md`

## Global Constraints

- Keep the PayVox brand and current page label on the left.
- Group the sound test button, workspace status, and sign-out action together on the right.
- Preserve existing labels, actions, and accessible names.
- Keep the shared header usable at mobile widths without horizontal overflow.
- Reuse the shared `PayVoxChrome` header and existing visual tokens.
- Do not change authentication, sound behavior, page navigation, or copy.

## Review Focus

- `showSound: false` pages must not render an empty sound-button gap; test the QR header variant.
- Long page titles must truncate without pushing the right-side controls offscreen; test the existing title ellipsis rule.
- Narrow viewport width must preserve the brand and all controls without horizontal overflow; test at 390px.
- Sound button must remain keyboard-accessible with its current accessible name; assert its button markup.
- Auth status and sign-out remain grouped and retain their existing labels/actions; assert both remain within the control-group markup.

---

### Task 1: Group shared header controls

**Files:**
- Modify: `docs/js/chrome.js`
- Modify: `docs/css/payvox.css`
- Test: `tests/ui-structure.test.mjs`

**Interfaces:**
- Consumes: `PayVoxChrome.mount({ title, active, showSound })`
- Produces: shared header markup with `.pv-header-actions` containing the optional sound button and `.pv-auth-status`

- [x] **Step 1: Write the failing test**

Add a test asserting the sound button and workspace status are children of `.pv-header-actions`, with `pv-brand` remaining a separate left sibling and the sound label unchanged.

- [x] **Step 2: Run test to verify it fails**

Run: `node --test tests/ui-structure.test.mjs`
Expected: FAIL because the existing sound button is a direct centered child of `.pv-header-inner`.

- [x] **Step 3: Implement the minimal markup and responsive styles**

Wrap the optional sound button and auth status in `.pv-header-actions`; style that wrapper as a right-aligned flex group. Keep the brand flexible and truncate its subtitle. At narrow widths, reduce only the group gap and preserve existing 44px controls.

- [x] **Step 4: Run tests to verify behavior**

Run: `node --test tests/ui-structure.test.mjs`
Expected: PASS, including checks for the 390px layout constraints.

- [x] **Step 5: Run the complete suite**

Run: `npm test`
Expected: all tests pass.
