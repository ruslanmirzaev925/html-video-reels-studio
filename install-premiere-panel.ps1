$ErrorActionPreference = "Stop"

$source = Join-Path $PSScriptRoot "premiere-panel"
$extensionRoot = Join-Path $env:APPDATA "Adobe\CEP\extensions"
$destination = Join-Path $extensionRoot "VideoGraphStudioPremiere"

if (-not (Test-Path -LiteralPath (Join-Path $source "CSXS\manifest.xml"))) {
    throw "CEP manifest not found in the repository: $source"
}

New-Item -ItemType Directory -Path $extensionRoot -Force | Out-Null
New-Item -ItemType Directory -Path $destination -Force | Out-Null
Copy-Item -Path (Join-Path $source "*") -Destination $destination -Recurse -Force

foreach ($cepVersion in @("11.0", "12.0", "13.0")) {
    $registryPath = "HKCU:\Software\Adobe\CSXS.$cepVersion"
    New-Item -Path $registryPath -Force | Out-Null
    New-ItemProperty -Path $registryPath -Name "PlayerDebugMode" -Value 1 -PropertyType DWord -Force | Out-Null
}

Write-Host "Installed VideoGraph Studio Premiere to: $destination"
Write-Host "Fully exit and restart Premiere Pro, then open Window > Extensions (Legacy) > VideoGraph Studio Premiere."
