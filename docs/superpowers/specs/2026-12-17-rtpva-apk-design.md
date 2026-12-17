# RTPVA Android APK Rename

- **Intent:** Align the Android app's launcher branding with the approved RTPVA name and allow the replacement to update an existing installation.
- **Design:** Change the Android string resource `app_name` to `RTPVA`; retain package ID and signing identity; set version code to 8 while retaining version name `1.2.3`; build and name the output `RTPVA-v1.2.3.apk`.
- **Approaches:** Rename only the output (does not change launcher branding); bump version name and code (unnecessarily changes the agreed version name); or update the app label and increment only version code (chosen to preserve the agreed filename/version name while enabling in-place updates).
- **Non-goals/constraints:** No package ID, icon, app behavior, or key changes. Keep the APK outside the repository in the Android project's parent folder. After the user's later approval, add it to the existing GitHub release `v1.2.3`, retain the old APK asset, and rename the release to `RTPVA v1.2.3`.
- **Verification:** Inspect APK metadata for package/version/label, verify its signing certificate against the existing release APK, and run the repository tests for the web branding changes.
