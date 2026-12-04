# Security

- Do not commit API keys, notification tokens, signing keys, signing passwords, APKs, or environment files.
- Runtime secrets belong in Google Apps Script Properties or another server-side secret store.
- Android signing material and private Android source/configuration are maintained outside this public repository.
- If a secret is exposed, revoke or rotate it before publishing a fix.
- PayVox requires a signed-in Google account for every Apps Script action.
- The backend resolves each user's Spreadsheet and Drive folder from `UserProperties`; client-supplied `account`, email, or Spreadsheet ID is not an authorization boundary.
- PromptPay/account values may group records inside the authenticated user's Spreadsheet, but they are not authentication.
- Google access and refresh tokens are not stored in frontend `localStorage`.
- The Android `notify` token is an additional device check, not a replacement for Google account authentication. The old anonymous notify integration must not be used with the personal-resource deployment.
