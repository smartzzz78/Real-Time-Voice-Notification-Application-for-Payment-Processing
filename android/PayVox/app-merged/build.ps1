# build.ps1 - build PayVox (web + KTB notification reader)
#
# Requires: JDK 17, Android SDK build-tools (aapt2/d8/zipalign/apksigner), android.jar
# Usage:    powershell -ExecutionPolicy Bypass -File .\build.ps1
#
# Output:   ..\RTPVA-v<version>.apk  (same package + key as the old TWA => upgrade in place)
# NOTE: keep this file ASCII-only (Windows PowerShell 5.1 reads it as ANSI).

$ErrorActionPreference = 'Stop'

$ProjDir    = Split-Path -Parent $MyInvocation.MyCommand.Path
$Jdk        = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { 'C:\Users\PC22\AppData\Local\Temp\opencode\jdk\jdk-17.0.21+9' }
$SdkRoot    = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$BuildTools = Join-Path $SdkRoot 'build-tools\36.1.0'
$AndroidJar = Join-Path $SdkRoot 'platforms\android-36\android.jar'

$Keystore   = if ($env:PAYVOX_KEYSTORE) { $env:PAYVOX_KEYSTORE } else {
    Join-Path (Split-Path -Parent $ProjDir) 'android.keystore'
}
$NotifyToken = $env:PAYVOX_NOTIFY_TOKEN
$KsAlias    = 'android'
$KsPass     = 'SukJai-Slip-2026-Kp7x'

$MinSdk     = 24
$VersionName = '1.2.4'

$BuildDir   = Join-Path $ProjDir 'build'
$OutDir     = Split-Path -Parent $ProjDir
$ApkName    = "RTPVA-v$VersionName.apk"

$javac = Join-Path $Jdk 'bin\javac.exe'
$java  = Join-Path $Jdk 'bin\java.exe'
foreach ($p in @($javac, $java, $AndroidJar, $Keystore)) {
    if (-not (Test-Path $p)) { throw "Missing file: $p" }
}
if (-not $NotifyToken) { throw 'Missing PAYVOX_NOTIFY_TOKEN environment variable' }
$Aapt2     = Join-Path $BuildTools 'aapt2.exe'
$D8        = Join-Path $BuildTools 'd8.bat'
$ZipAlign  = Join-Path $BuildTools 'zipalign.exe'
$ApkSigner = Join-Path $BuildTools 'apksigner.bat'
foreach ($p in @($Aapt2, $D8, $ZipAlign, $ApkSigner)) {
    if (-not (Test-Path $p)) { throw "Missing build-tool: $p" }
}

$env:JAVA_HOME = $Jdk
$env:PATH = (Join-Path $Jdk 'bin') + ';' + $env:PATH
$ErrorActionPreference = 'Continue'   # native tools warn on stderr

Write-Host '==> clean build dir' -ForegroundColor Cyan
if (Test-Path $BuildDir) { Remove-Item $BuildDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $BuildDir,
    (Join-Path $BuildDir 'classes'),
    (Join-Path $BuildDir 'dex'),
    (Join-Path $BuildDir 'generated-src\th\coffeesukjai\slipverify') | Out-Null

$configTemplate = Get-Content (Join-Path $ProjDir 'src\th\coffeesukjai\slipverify\AppConfig.java') -Raw
$configTemplate = $configTemplate.Replace('__PAYVOX_NOTIFY_TOKEN__', $NotifyToken)
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[IO.File]::WriteAllText(
    (Join-Path $BuildDir 'generated-src\th\coffeesukjai\slipverify\AppConfig.java'),
    $configTemplate,
    $utf8NoBom
)

Write-Host '==> javac' -ForegroundColor Cyan
$sources = @(Get-ChildItem (Join-Path $ProjDir 'src') -Recurse -Filter *.java |
    Where-Object { $_.Name -ne 'AppConfig.java' } |
    ForEach-Object { $_.FullName })
$sources += Get-ChildItem (Join-Path $BuildDir 'generated-src') -Recurse -Filter *.java |
    ForEach-Object { $_.FullName }
& $javac -encoding UTF-8 -source 8 -target 8 -bootclasspath $AndroidJar -classpath $AndroidJar `
    -d (Join-Path $BuildDir 'classes') $sources
if ($LASTEXITCODE -ne 0) { throw 'javac failed' }

Write-Host '==> d8 (classes.dex)' -ForegroundColor Cyan
$classFiles = Get-ChildItem (Join-Path $BuildDir 'classes') -Recurse -Filter *.class | ForEach-Object { $_.FullName }
& $D8 --min-api $MinSdk --lib $AndroidJar --output (Join-Path $BuildDir 'dex') $classFiles
if ($LASTEXITCODE -ne 0) { throw 'd8 failed' }

Write-Host '==> aapt2 compile/link' -ForegroundColor Cyan
& $Aapt2 compile --dir (Join-Path $ProjDir 'res') -o (Join-Path $BuildDir 'res.zip')
if ($LASTEXITCODE -ne 0) { throw 'aapt2 compile failed' }

$baseApk = Join-Path $BuildDir 'base.apk'
& $Aapt2 link -o $baseApk `
    -I $AndroidJar `
    --manifest (Join-Path $ProjDir 'AndroidManifest.xml') `
    --min-sdk-version $MinSdk `
    (Join-Path $BuildDir 'res.zip')
if ($LASTEXITCODE -ne 0) { throw 'aapt2 link failed' }

Write-Host '==> add classes.dex' -ForegroundColor Cyan
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$unsigned = Join-Path $BuildDir 'unsigned.apk'
Copy-Item $baseApk $unsigned -Force
$zip = [System.IO.Compression.ZipFile]::Open($unsigned, 'Update')
try {
    $existing = $zip.GetEntry('classes.dex')
    if ($existing) { $existing.Delete() }
    $entry = $zip.CreateEntry('classes.dex', [System.IO.Compression.CompressionLevel]::Optimal)
    $dest = $entry.Open()
    try {
        $src = [System.IO.File]::OpenRead((Join-Path $BuildDir 'dex\classes.dex'))
        try { $src.CopyTo($dest) } finally { $src.Dispose() }
    } finally { $dest.Dispose() }
} finally {
    $zip.Dispose()
}

Write-Host '==> zipalign' -ForegroundColor Cyan
$aligned = Join-Path $BuildDir 'aligned.apk'
& $ZipAlign -f 4 $unsigned $aligned
if ($LASTEXITCODE -ne 0) { throw 'zipalign failed' }

Write-Host '==> apksigner' -ForegroundColor Cyan
$finalApk = Join-Path $OutDir $ApkName
if (Test-Path $finalApk) { Remove-Item $finalApk -Force }
& $ApkSigner sign `
    --ks $Keystore `
    --ks-key-alias $KsAlias `
    --ks-pass "pass:$KsPass" `
    --key-pass "pass:$KsPass" `
    --min-sdk-version $MinSdk `
    --out $finalApk `
    $aligned
if ($LASTEXITCODE -ne 0) { throw 'apksigner failed' }

Write-Host '==> verify signature' -ForegroundColor Cyan
& $ApkSigner verify --min-sdk-version $MinSdk --print-certs $finalApk
if ($LASTEXITCODE -ne 0) { throw 'signature verification failed' }

$size = [math]::Round((Get-Item $finalApk).Length / 1KB, 1)
Write-Host ''
Write-Host "DONE: $finalApk ($size KB)" -ForegroundColor Green
exit 0
