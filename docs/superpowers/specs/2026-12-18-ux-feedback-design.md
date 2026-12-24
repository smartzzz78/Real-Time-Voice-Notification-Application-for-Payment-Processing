# RTPVA UX Feedback Follow-up

- **Intent:** Make the login and QR flows easier to understand and make dashboard status claims match the data the app actually receives.
- **Approach:** Keep the visual system and page structure; improve field guidance, collapse product administration behind a disclosure, replace unsupported fraud/Active dashboard claims with live API status and last-sync feedback, and explicitly label the fraud siren as a demo.
- **Alternatives:** Redesign all screens (unnecessary for the reported issues); preserve dashboard labels and only add hints (leaves misleading claims); or make narrow, tested changes to the current flows (chosen).
- **Constraints/non-goals:** Do not change authentication/API behavior or claim automated fraud detection. Update repository Apps Script title source, but do not push/deploy Apps Script production without separate approval.
- **Verification:** Add regression coverage for these user-facing states, run the full `npm test` suite, and check mobile layout via existing responsive rules and browser preview where available.
