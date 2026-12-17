[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$Electron,
    [switch]$Screenshots
)
$ErrorActionPreference = 'Stop'
$runtime = (Resolve-Path -LiteralPath $Electron).ProviderPath
foreach ($test in 'title','panes') {
    $entry = Join-Path $PSScriptRoot "$test.cjs"
    $log = Join-Path $PSScriptRoot "$test.log"
    $flags = @('"' + $entry + '"')
    if ($Screenshots) { $flags += '--screenshots' }
    [IO.File]::WriteAllText($log, '')
    $p = Start-Process -FilePath $runtime -ArgumentList $flags -WindowStyle Hidden -PassThru
    if (!$p.WaitForExit(60000)) { throw "Timed out in $test" }
    $results = Get-Content -LiteralPath $log -Encoding UTF8
    $results
    if ($p.ExitCode -ne 0 -or ($results -cmatch '^FAIL') -or !($results -cmatch '^PASS')) {
        throw "Failed $test"
    }
}
