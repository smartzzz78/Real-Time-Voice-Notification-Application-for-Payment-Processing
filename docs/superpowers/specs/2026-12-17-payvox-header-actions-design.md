# PayVox Header Actions

## Intent

Remove the visually awkward sound button floating in the center of the shared
header, while keeping the brand on the left and controls easy to find.

## Design

- Keep the PayVox brand and current page label on the left.
- Group the sound test button, workspace status, and sign-out action together
  on the right.
- Preserve existing labels, actions, and accessible names.
- Keep the shared header usable at mobile widths without horizontal overflow.

## Approaches

- **Right-side control group (selected):** align sound, workspace status, and
  sign-out as one cluster. This matches their shared control purpose and clears
  the visual center.
- Move the sound button beside the brand: rejected because it makes the brand
  area crowded on narrow screens.

## Constraints and non-goals

- Reuse the shared `PayVoxChrome` header and existing visual tokens.
- Do not change authentication, sound behavior, page navigation, or copy.
- Verify structure and responsive layout with the existing test suite.
