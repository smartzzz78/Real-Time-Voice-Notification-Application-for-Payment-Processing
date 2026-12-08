# PayVox Login Layout Design

## Intent

Use the login screen space more deliberately so PromptPay + PIN remains the
clearest action on both desktop and mobile, without changing authentication or
workspace behavior.

## Approaches

- **Responsive split layout (selected by the user):** keep the existing
  introduction and form as two balanced desktop columns, then compact the
  introduction and form into a short mobile flow. This preserves context while
  reducing wasted vertical space.
- **One centered card at every size:** shortest implementation, but leaves
  unused desktop width and removes useful workspace onboarding context.

## Design

- Reuse the existing PayVox colors, typography, controls, and copy.
- Desktop: reduce the layout's maximum width and oversized minimum panel height;
  vertically center the introductory content and align it with the form card.
  Keep clear spacing between the PromptPay ID, PIN, primary action, and safety
  note.
- Mobile: keep a compact brand/intro header, remove decorative/duplicated
  benefits from the vertical flow, tighten outer/card padding, and ensure both
  fields and the primary action fit within a typical 390 × 844 viewport where
  practical. Allow normal scrolling on shorter screens or with enlarged text.
- Preserve accessible labels, focus indication, form validation, status/errors,
  safety disclosure, and security/about links.
- Do not change login logic, PIN rules, API/session behavior, or workspace
  creation.

## Acceptance

- Desktop has balanced columns with no oversized empty panel.
- At 390 px wide, there is no horizontal overflow and the primary button is
  visible without scrolling at the default text size.
- Shorter viewports and enlarged text remain scrollable and usable.
- PromptPay + PIN validation and submission behavior remain unchanged.
