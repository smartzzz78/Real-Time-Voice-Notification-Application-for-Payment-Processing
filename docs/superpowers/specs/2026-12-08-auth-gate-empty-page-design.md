# Auth Gate Empty Page Design

## Intent

When a visitor opens a protected PayVox page on GitHub Pages without an
authenticated session, show a clear Google sign-in prompt instead of a blank
content area. Keep the existing route and sign-in flow.

## Approaches

- **Inline gate panel (selected):** show an accessible sign-in panel while the
  protected page content remains hidden. This is small, works on every
  protected route, and keeps the current URL.
- Redirect to the dedicated login page: requires making the hosted login
  page's route and return behavior work for GitHub Pages too, which is a
  broader change.

## Scope and constraints

- Apply consistently to the protected index, QR, and money-in pages.
- Preserve the existing Google authentication and retry behavior.
- Never reveal protected page content before authentication succeeds.
- While unauthenticated or in a service-error state, show only the centered
  sign-in card; hide the shared header, footer, and navigation.
- Restore the shared page chrome after authentication succeeds.
- Show a helpful error and retry action for service failures.
- No changes to backend authorization or data access.

## Acceptance

- Unauthenticated visitors see a sign-in explanation and Google action in the
  centered full-screen card, without the shared header, footer, or navigation.
- Pending authentication does not flash protected content.
- Authenticated visitors see the existing page with no gate panel.
- The gate remains accessible on mobile and to keyboard/screen-reader users.
