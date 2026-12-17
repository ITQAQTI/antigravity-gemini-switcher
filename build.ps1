[CmdletBinding()]
param([switch]$TestBuild)
$ErrorActionPreference = 'Stop'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (!(Test-Path -LiteralPath $compiler -PathType Leaf)) {
    throw 'This build requires the x64 .NET Framework 4.x C# compiler on Windows.'
}
$dist = Join-Path $PSScriptRoot 'dist'
[void](New-Item -ItemType Directory -Path $dist -Force)
$name = if ($TestBuild) { 'Manager-test.exe' } else { 'AntigravityGeminiSwitcher.exe' }
$output = Join-Path $dist $name
$flags = @(
    '/nologo', '/platform:x64', '/codepage:65001', '/optimize+', '/target:winexe',
    '/win32manifest:Manager.manifest', '/r:System.Drawing.dll', '/r:System.Windows.Forms.dll',
    '/r:System.Web.Extensions.dll', '/r:Microsoft.CSharp.dll', "/out:$output"
)
if ($TestBuild) { $flags += '/define:QA' }
Push-Location -LiteralPath (Join-Path $PSScriptRoot 'source')
try {
    # A sandboxed preload has one lexical scope. Join the named sections
    # at build time so it never needs filesystem access in the renderer.
    $template = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'source\hub.js')).Replace("`r`n","`n")
    $parts = @(
        foreach ($line in $template.Split([char]10)) {
            if ($line -cmatch '^    // @include ([a-z-]+\.js)$') {
                $part = Join-Path $PSScriptRoot ('source\hub\' + $Matches[1])
                [IO.File]::ReadAllText($part).Replace("`r`n","`n").TrimEnd([char]10)
            } elseif ($line.Contains('@include')) {
                throw "Unexpected preload include: $line"
            } else {
                $line
            }
        }
    )
    $preload = Join-Path $dist 'hub.js'
    [IO.File]::WriteAllText($preload, ($parts -join [char]10), [Text.UTF8Encoding]::new($false))
    $flags += '/resource:..\dist\hub.js,hub.js'
    foreach ($resource in 'companion.js','relaunch.js','inline.js','gemini.js','palette.js','pet.js','usage.js','surfaces.js') {
        $flags += "/resource:$resource,$resource"
    }
    & $compiler @flags 'Archive.cs' 'Manager.cs' 'Install.cs' 'Launch.cs' 'Window.cs' 'Target.cs' 'Discovery.cs' 'Agent.cs'
    if ($LASTEXITCODE -ne 0) { throw 'Compilation failed.' }
    Get-FileHash -Algorithm SHA256 -LiteralPath $output | Format-List Path,Hash
} finally {
    Pop-Location
}
