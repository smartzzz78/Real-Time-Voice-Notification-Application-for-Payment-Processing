# Android PayVox source

The Android source was moved here from the local PayVox project folder.

## Build the main app

`app-merged/build.ps1` builds and signs `RTPVA-v1.2.4.apk`.

The signing keystore and notification token are intentionally kept outside
the repository. Set these environment variables before building:

```powershell
$env:PAYVOX_KEYSTORE = 'C:\path\to\android.keystore'
$env:PAYVOX_NOTIFY_TOKEN = '<configured Apps Script notification token>'
$env:JAVA_HOME = 'C:\path\to\jdk-17'
.\app-merged\build.ps1
```

The build injects the token into a temporary generated source file. The
tracked `AppConfig.java` files contain only a placeholder.

## Current backend

The Android notification clients target the current Apps Script production
deployment (`@45`) and the same GitHub Pages URL used by the web app.
