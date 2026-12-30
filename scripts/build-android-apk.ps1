param(
    [ValidateSet('student', 'admin', 'both')]
    [string]$Portal = 'both',
    [switch]$Deploy,
    [switch]$InstallOnly
)

$ErrorActionPreference = 'Stop'

$RawRoot = Split-Path -Parent $PSScriptRoot
$RootItem = Get-Item -LiteralPath $RawRoot
$ProjectRoot = if ($RootItem.LinkType -eq 'Junction' -and $RootItem.Target) {
    $RootItem.Target[0]
} else {
    $RawRoot
}
$PublicAndroid = 'C:\Users\Public\Android'
$JunctionPath = Join-Path $PublicAndroid 'ktx-project'
$SdkPath = Join-Path $PublicAndroid 'sdk'
$JdkPath = Join-Path $PublicAndroid 'jdk21\jdk-21.0.13.1+2'
$GradleHome = Join-Path $PublicAndroid 'gradle-home'
$AndroidHomeDir = Join-Path $PublicAndroid 'home'
$AndroidCli = Join-Path $env:USERPROFILE 'AppData\AndroidCLI\android.exe'

# Ensure pure-ASCII NTFS junction exists (avoids Gradle/Android CLI Unicode username bug)
if (-not (Test-Path $JunctionPath)) {
    New-Item -ItemType Directory -Force -Path $PublicAndroid | Out-Null
    cmd /c mklink /J "`"$JunctionPath`"" "`"$ProjectRoot`"" | Out-Null
}

$Targets = if ($Portal -eq 'both') { @('student', 'admin') } else { @($Portal) }

function Get-PortalMeta([string]$p) {
    if ($p -eq 'admin') {
        return @{
            Name = 'KTX Admin'
            GradleTask = 'assembleAdminDebug'
            BuiltRelative = 'android\app\build\outputs\apk\admin\debug\app-admin-debug.apk'
            OutputName = 'KTX-SmartHub-Admin.apk'
            PackageId = 'vn.tt601k16.ktxadmin'
        }
    }
    return @{
        Name = 'KTX SmartHub (Student)'
        GradleTask = 'assembleStudentDebug'
        BuiltRelative = 'android\app\build\outputs\apk\student\debug\app-student-debug.apk'
        OutputName = 'KTX-SmartHub-Student.apk'
        PackageId = 'vn.tt601k16.ktxsmarthub'
    }
}

if (-not $InstallOnly) {
    Push-Location $ProjectRoot
    try {
        foreach ($t in $Targets) {
            $meta = Get-PortalMeta $t
            Write-Host "`n================ BUILDING $($meta.Name) [$t] ================" -ForegroundColor Magenta

            $env:VITE_APP_PORTAL = $t
            Write-Host "[1/3] Compiling Vite bundle ($t)..." -ForegroundColor Cyan
            npx tsc -b
            if ($LASTEXITCODE -ne 0) { throw "TypeScript check failed for $t." }
            npx vite build
            if ($LASTEXITCODE -ne 0) { throw "Vite build failed for $t." }

            Write-Host "[2/3] Syncing Capacitor Android web assets ($t)..." -ForegroundColor Cyan
            npx cap sync android
            if ($LASTEXITCODE -ne 0) { throw "Capacitor sync failed for $t." }

            Write-Host "[3/3] Compiling signed debug APK via Gradle ($($meta.GradleTask))..." -ForegroundColor Cyan
            $env:JAVA_HOME = $JdkPath
            $env:ANDROID_HOME = $SdkPath
            $env:ANDROID_SDK_ROOT = $SdkPath
            $env:ANDROID_USER_HOME = $AndroidHomeDir
            $env:GRADLE_USER_HOME = $GradleHome
            $env:Path = "$JdkPath\bin;$SdkPath\platform-tools;$env:Path"

            Push-Location (Join-Path $JunctionPath 'android')
            try {
                .\gradlew.bat $meta.GradleTask --no-daemon
                if ($LASTEXITCODE -ne 0) { throw "Gradle $($meta.GradleTask) failed." }
            } finally {
                Pop-Location
            }

            $BuiltApk = Join-Path $JunctionPath $meta.BuiltRelative
            $OutApk = Join-Path $JunctionPath $meta.OutputName
            Copy-Item -Force $BuiltApk $OutApk
            $SizeMb = [Math]::Round((Get-Item $OutApk).Length / 1MB, 2)
            Write-Host "APK READY: $ProjectRoot\$($meta.OutputName) ($SizeMb MB)" -ForegroundColor Green
        }
    } finally {
        Remove-Item Env:\VITE_APP_PORTAL -ErrorAction SilentlyContinue
        Pop-Location
    }
}

if ($Deploy -or $InstallOnly) {
    $env:ANDROID_HOME = $SdkPath
    $env:ANDROID_SDK_ROOT = $SdkPath
    $env:ANDROID_USER_HOME = $AndroidHomeDir
    $env:USERPROFILE = $AndroidHomeDir
    $env:JAVA_HOME = $JdkPath

    foreach ($t in $Targets) {
        $meta = Get-PortalMeta $t
        $JunctionApk = Join-Path $JunctionPath $meta.OutputName
        if (-not (Test-Path $JunctionApk)) {
            throw "APK not found at $JunctionApk. Run without -InstallOnly first."
        }
        Write-Host "`nInstalling $($meta.Name) ($($meta.PackageId))..." -ForegroundColor Cyan
        & "$SdkPath\platform-tools\adb.exe" install -r $JunctionApk
        if ($LASTEXITCODE -ne 0) {
            throw "Install failed for $($meta.Name). Ensure USB Debugging + Install via USB are enabled."
        }
        Write-Host "Installed $($meta.Name) successfully!" -ForegroundColor Green
    }

    # Launch the last installed target on device
    $launchMeta = Get-PortalMeta $Targets[-1]
    & "$SdkPath\platform-tools\adb.exe" shell monkey -p $launchMeta.PackageId -c android.intent.category.LAUNCHER 1 | Out-Null
    Write-Host "Launched $($launchMeta.Name) on device!" -ForegroundColor Green
}
