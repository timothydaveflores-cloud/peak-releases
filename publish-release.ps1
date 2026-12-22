param([Parameter(Mandatory=$true)][string]$Version)
$pkg = (Get-Content package.json -Raw | ConvertFrom-Json).version
if ($pkg -ne $Version) { throw "package.json is $pkg, expected $Version" }
$yml = Get-Content release\latest.yml -Raw
if ($yml -notmatch "version:\s*$([regex]::Escape($Version))") { throw "latest.yml version mismatch" }
gh release create $Version release\PeakBrowserSetup.exe release\PeakBrowserSetup.exe.blockmap release\latest.yml --repo timothydaveflores-cloud/peak-releases --title $Version --notes "Peak Browser $Version"