# Review Findings Fixes

## Intent

Address the three actionable findings from the repository review without
changing the workspace authentication model or the dashboard's accounting
semantics.

## Design

- Render slip references as in-app controls that load files through the existing
  authenticated `getFileData` bridge, never as an arbitrary `href`.
- Return the same public login failure for missing workspaces and incorrect
  PINs, and count both against the per-identifier throttle.
- Read the transaction feed backward in bounded row batches until it finds the
  requested number of records for the selected account. Keep the full summary
  scan because all-time totals and direct Sheet edits must remain accurate.

## Approaches

- **Reuse authenticated file retrieval; per-ID login throttling; reverse batch
  reads (selected):** closes the identified paths with existing APIs and
  preserves current data behavior.
- Add new public file URLs, identity services, or persistent summary
  aggregations: rejected because these add scope and new state not needed to
  address the findings.

## Constraints

- Keep private file ownership checks in `getFileData_`.
- Preserve the existing six-hour session and five-attempt, fifteen-minute
  per-identifier throttle.
- Preserve feed ordering (newest first), account filtering, synthetic IDs for
  manually entered rows, and complete summary totals.
- Do not add dependencies.
