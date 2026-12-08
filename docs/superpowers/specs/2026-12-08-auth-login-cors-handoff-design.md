# Auth Login CORS Handoff Design

## Intent

Make sign-in from GitHub Pages lead into a working PayVox session instead of
opening a raw JSON response and leaving the original page blocked by CORS.

## Approaches

- **Apps Script-hosted UI handoff (selected):** route the sign-in action to the
  existing Apps Script-hosted PayVox page, which calls the backend through
  `google.script.run`. This matches the existing hosted bridge and avoids
  cross-origin fetches.
- Keep GitHub Pages as the authenticated app and alter fetch credentials:
  rejected because Apps Script's wildcard CORS response cannot be used with
  credentialed cross-origin requests.
- Return to GitHub Pages after top-level authorization: rejected because its
  API calls would still fail the same CORS check.

## Scope and constraints

- The auth gate remains on GitHub Pages before sign-in.
- Clicking sign-in hands off to the Apps Script-hosted PayVox UI; the URL
  change is necessary for the existing `google.script.run` bridge.
- On the hosted UI, sign-in and bootstrap use the in-page bridge rather than
  opening the JSON API endpoint in a new tab.
- Preserve protected-page authorization and do not expose session data in
  browser storage.
- Do not change backend data access or API authorization.
- Bump the auth script asset version on every page and the service worker cache
  name so deployed clients do not keep the broken sign-in code.

## Acceptance

- On GitHub Pages, sign-in navigates to the Apps Script-hosted UI route and
  never opens `?action=bootstrap` as a visible JSON page.
- In hosted mode, the sign-in action retries bootstrap through
  `google.script.run`; successful authentication proceeds to the app.
- The existing GitHub Pages bootstrap remains error-safe and protected content
  stays hidden until successful authentication.
- All PayVox pages load the revised auth script, and the new service worker
  cache name invalidates previously cached assets.
