# Google Login Page Design

## Intent

Provide a dedicated, branded PayVox sign-in screen that uses the existing
Google account authentication. There is no Gmail OTP flow.

## User Flow

```text
Open the Apps Script web app
  → show the PayVox sign-in page
  → user selects “เข้าสู่ระบบด้วย Google”
  → existing Apps Script Google authorization flow runs
  → after authorization, return to PayVox and continue to the main page
```

## Approach

Add a dedicated `login.html` page and register it in the Apps Script hosted
page allowlist. Make the hosted web app open this page by default. Keep direct
`?page=index`, `?page=qr`, and `?page=money-in` routes. Reuse the existing
`PayVoxAuth` state and sign-in action; do not introduce another identity or
session mechanism.

The GitHub Pages version is a preview/fallback; the production sign-in entry
is the Apps Script hosted URL because it can call the authenticated bridge
without cross-origin fetch.

## Page Contents

- PayVox brand and concise Thai sign-in explanation
- One primary action: “เข้าสู่ระบบด้วย Google”
- Calm loading/error state and a privacy note that account data remains
  protected by the existing backend
- Accessible label, keyboard focus, responsive layout, and reduced-motion
  support

## Non-goals

- No Gmail OTP, password registration, or third-party email service
- No changes to per-user resource ownership or backend authentication
- No redesign of the main, QR, or money-in pages

## Acceptance Criteria

- Opening the Apps Script web-app URL serves the dedicated login page
- The page uses the existing Google sign-in action and session bootstrap
- A signed-in user is directed to the main PayVox page
- Login failure remains visible and offers retry
- Existing page routes and GitHub Pages preview remain intact
- `npm test` passes
