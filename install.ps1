# Windows PowerShell 5.1 or PowerShell 7. Run as the desktop user.
# See AGENTS.md for the JSON contract and the separate Start menu shortcut.
[CmdletBinding()]
param(
    [string]$AppPath,
    [switch]$Status,
    [switch]$Uninstall,
    [switch]$Preload,
    [switch]$NoPreload
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$version = '3.0.0'
$expected = '42d66f876bfab227bcaca273af03daf044756a8d9ea057c3333caf24c4018c14'
$name = 'AntigravityGeminiSwitcher.exe'
$url = "https://github.com/ITQAQTI/antigravity-gemini-switcher/releases/download/v$version/$name"
$utf8 = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = $utf8

function Write-InstallError([string]$State, [int]$Code, [string]$Message) {
    [ordered]@{
        status = $State
        exitCode = $Code
        toolVersion = $version
        verified = $false
        message = $Message
    } | ConvertTo-Json -Compress
}

if ((@($Status, $Uninstall, $Preload, $NoPreload) | Where-Object { $_ }).Count -gt 1) {
    Write-InstallError 'invalid_arguments' 64 'Use just one of -Status, -Uninstall, -Preload or -NoPreload.'
    exit 64
}
$arguments = if ($Status) { '--status' } elseif ($Uninstall) { '--uninstall' }
             elseif ($Preload) { '--install --preload' } elseif ($NoPreload) { '--install --no-preload' }
             else { '--install' }
if ($PSBoundParameters.ContainsKey('AppPath')) {
    if ($AppPath -notmatch '^[a-zA-Z]:[\\/](?:[^:"<>|?*\x00-\x1f]*[\\/])?Antigravity\.exe\z') {
        Write-InstallError 'invalid_arguments' 64 'Supply the full local path to Antigravity.exe.'
        exit 64
    }
    $arguments += ' --app "' + $AppPath + '"'
}

$download = $null
$guard = $null
$process = $null
$code = 20
try {
    if ([Environment]::OSVersion.Platform -ne 'Win32NT' -or ![Environment]::Is64BitOperatingSystem) {
        throw 'Requires Windows x64 and the Antigravity desktop client.'
    }
    # Never look up the old application-patching recovery executable.
    $exe = Join-Path $PSScriptRoot $name
    if (!(Test-Path -LiteralPath $exe -PathType Leaf)) {
        $folder = Join-Path ([IO.Path]::GetTempPath()) ('ag-gemini-' + [Guid]::NewGuid().ToString('N'))
        $download = (New-Item -Path $folder -ItemType Directory).FullName
        $exe = Join-Path $download $name
        if ($PSVersionTable.PSVersion.Major -lt 6) {
            [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        }
        Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $exe -TimeoutSec 90
    }
    # Deny writes and replacement between the digest check and execution.
    $guard = [IO.File]::Open($exe, 'Open', 'Read', 'Read')
    if ($guard.Length -gt 2MB -or (Get-FileHash -InputStream $guard -Algorithm SHA256).Hash -ne $expected) {
        throw 'SHA-256 mismatch. The installer was not started. Obtain a fresh release.'
    }
    $start = [Diagnostics.ProcessStartInfo]::new()
    $start.FileName = $exe
    $start.WorkingDirectory = [IO.Path]::GetDirectoryName($exe)
    $start.Arguments = $arguments
    $start.UseShellExecute = $false
    $start.CreateNoWindow = $true
    $start.RedirectStandardOutput = $true
    $start.StandardOutputEncoding = $utf8
    $process = [Diagnostics.Process]::Start($start)
    $json = $process.StandardOutput.ReadToEnd().Trim()
    $process.WaitForExit()
    $record = $json | ConvertFrom-Json
    if ($record.toolVersion -ne $version -or !$record.status -or $record.exitCode -ne $process.ExitCode) {
        throw 'Unexpected response from the installer. Check the installation with -Status.'
    }
    $code = $process.ExitCode
    Write-Output $json
} catch {
    Write-InstallError 'bootstrap_failed' 20 $_.Exception.Message
} finally {
    if ($null -ne $guard) { $guard.Dispose() }
    if ($null -ne $process) { $process.Dispose() }
    if ($download) {
        Remove-Item -LiteralPath $exe -Force -ErrorAction SilentlyContinue
        try { [IO.Directory]::Delete($download, $false) } catch {}
    }
}
exit $code
