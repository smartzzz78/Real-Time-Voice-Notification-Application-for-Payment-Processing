# PayVox Responsive Fit Design

## Intent

Make every PayVox page adapt to the available screen size on phones, tablets,
and desktops, without cropping controls or forcing unnecessary blank space.

## Approaches

- **Shared responsive layout rules (selected by the user):** correct global and
  per-page sizing across login, home, QR, and money-in. This addresses
  inconsistent sizing at the source and preserves a consistent experience on
  all supported devices.
- **Patch only visibly overflowing components:** smaller changes per symptom,
  but risks leaving similar overflow on other pages and devices.

## Design

- Keep the existing PayVox layout, colors, typography, content, and navigation.
- Use the actual available viewport dimensions instead of hard viewport
  assumptions such as `100vw` and a fixed `884px` minimum height.
- Let layouts fluidly use available width with sensible maximum widths, and
  adapt columns, spacing, and controls at responsive breakpoints.
- Let pages fill at least the visible height, then scroll normally when
  content needs more space.
- Check shared CSS and all four app routes (login, home, QR, and money-in) for
  fixed widths, minimum sizes, and overflow at narrow, medium, and wide
  viewports.
- Preserve safe-area padding and the existing desktop appearance where it
  already works.
- Do not redesign page sections or change data, authentication, navigation, or
  APK behavior.

## Acceptance

- Phone, tablet, and desktop viewports adapt without horizontal overflow or
  clipped controls.
- Short screens remain scrollable without artificial minimum heights.
- Login, home, QR, and money-in remain accessible and usable at narrow, medium,
  and wide viewport sizes.
- Existing tests pass, with regression coverage for mobile viewport sizing.
