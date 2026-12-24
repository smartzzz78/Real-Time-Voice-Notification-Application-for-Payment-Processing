# RTPVA security and performance follow-ups

## Intent

Finish the four follow-ups requested after the urgent production fixes. Make the dashboard copy truthful, reduce account lockout denial-of-service risk, prevent arbitrary reset metadata from consuming shared Apps Script properties, and reduce repeated summary work as transaction history grows.

## Goals

- Rename the manual dashboard action from “ซิงก์ธนาคาร” to “รีเฟรชรายการ”; it reads the app's existing Google Sheets data and does not connect to a bank.
- Retain PIN brute-force protection while making a short burst of failed attempts less effective at locking out the workspace owner.
- Limit reset timestamp metadata to at most 20 account keys per workspace (including the default account).
- Cache summary results briefly and invalidate the affected account's cache after a successful write or reset.
- Add regression tests for the new behavior and deploy both GitHub Pages and the existing Apps Script deployment after verification.

## Non-goals and anti-goals

- Do not add a bank API, slip-verification provider, CAPTCHA vendor, or new credentials.
- Do not remove PIN throttling or suggest that account-based cooldown fully prevents denial of service.
- Do not change transaction storage or migrate historical data.
- Do not change the Apps Script production URL or combine the existing untracked planning/spec files.
- Do not let cache entries cross workspace boundaries or treat cached values as authoritative after a write/reset.

## Approaches considered

### Login abuse protection

1. **Short progressive cooldown with valid-PIN bypass (chosen):** Keep workspace-based throttling for incorrect PINs, but always allow a correct PIN to authenticate even while that workspace is cooling down. Start with a 60-second cooldown, escalate repeated lockouts to 2 minutes and then at most 5 minutes, and clear failure state after successful login or a quiet period. This needs no external service and prevents a wrong-PIN burst from locking out the owner; a determined attacker can still consume request capacity.
2. **Cloudflare Turnstile or similar challenge:** Verify a short-lived challenge token server-side before checking a PIN. Stronger against automated attempts, but requires a vendor integration, site/secret keys, configuration, and new operational dependencies. Not selected because the request did not authorize a third-party dependency or credential setup.

### Reset metadata

1. **Cap per-workspace Script Properties (chosen):** Keep the current storage format and behavior, but allow at most 20 distinct reset keys per workspace, including the default account. Serialize count-and-write under a script lock; undo remains available to free a slot. This directly bounds growth without a migration.
2. **Move reset metadata into a dedicated sheet:** Avoid shared Script Properties, but adds schema and sheet lifecycle/migration concerns. Not selected for this bounded fix.

### Summary performance

1. **Short-lived per-workspace/account cache (chosen):** Cache summaries for 30 seconds, key by workspace digest, a digest of the normalized account, and the Bangkok calendar date. Invalidate after successful record writes and reset/undo. This avoids most redundant 8-second poll scans. A cache miss still scans history; direct manual sheet edits may take up to the cache TTL to appear.
2. **Maintained aggregate/rollup:** Make reads independent of history size, but requires migration/backfill, update handling for every write path, and a policy for direct edits to Google Sheets. Defer until measured history size justifies that added complexity.

## Proposed behavior

- Login failure state remains keyed to the workspace because Apps Script does not expose a trustworthy client IP in this flow. Check the submitted PIN before enforcing a cooldown: a correct PIN always succeeds, while an incorrect PIN is rejected during cooldown. Use short, bounded escalation (60 seconds, 2 minutes, then 5 minutes maximum); never allow the delay to grow without limit. A valid PIN clears the failure state.
- Reset updates count existing properties for the active workspace while holding a script lock. A new key beyond the 20-key cap returns a clear error without writing; updates and undo for existing keys still work, and undo can always delete an existing key. The default account counts toward the cap.
- Summary cache keys include workspace digest, a digest of the normalized account (not the account itself or session token), and the Bangkok calendar date. Cache reads return copies of values; a successful record append invalidates that account's summary. Reset and undo invalidate before recomputing. Cache eviction is harmless and falls back to the existing calculation.
- Change the dashboard button label only; the existing refresh behavior remains intact.

## Verification

- Add tests first for bounded login cooldown and valid-PIN bypass, the 20-key workspace reset cap and undo, cache hits/invalidation/workspace isolation, and the dashboard label.
- Run the complete `npm test` suite and `git diff --check`.
- Publish GitHub Pages and update the existing Apps Script deployment; verify the public page and deployed version.

## Builder notes

- The selected short-cooldown strategy reduces but does not eliminate denial-of-service risk; replacing it later with a challenge provider requires a separate decision and configuration.
- A 30-second summary cache trades a small delay for manually edited Sheets data for fewer full-history scans.
