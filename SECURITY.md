# Security

- Do not commit API keys, notification tokens, signing keys, signing passwords, APKs, or environment files.
- Runtime secrets belong in Google Apps Script Properties or another server-side secret store.
- Android signing material and private Android source/configuration are maintained outside this public repository.
- If a secret is exposed, revoke or rotate it before publishing a fix.
- The Apps Script web app runs as its owner and is anonymously reachable. Every data action must require a valid six-hour workspace session, except `openWorkspace` for owner-provisioned workspaces and token-protected Android `notify`. Workspace provisioning is editor-only.
- A normalized PromptPay identifier selects the workspace; a salted HMAC verifier checks its numeric PIN. PromptPay is not proof of ownership, and anyone with both the identifier and PIN can access that workspace.
- Workspace Sheets, Drive folders, and reset metadata must be resolved only from the validated server-side workspace registry, never from client-supplied resource IDs.
- Workspace session tokens are opaque, short-lived, and stored in browser `sessionStorage`; never put the PIN or verifier in frontend storage.
- New slip uploads must remain private. File contents may be returned only after session validation and verifying that the file belongs to the active workspace folder.
- Existing Google-user spreadsheets and data are out of scope and must not be migrated, modified, or deleted.
- Android `notify` must route only to the configured, registered PromptPay workspace.
