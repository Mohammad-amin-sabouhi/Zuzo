# Zuzo Server — one-command installer for Windows PowerShell.
# Usage: irm https://raw.githubusercontent.com/Mohammad-amin-sabouhi/Zuzo/main/install-server.ps1 | iex
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch {}
$Repo = if ($env:ZUZO_REPO) { $env:ZUZO_REPO } else { 'Mohammad-amin-sabouhi/Zuzo' }
$Branch = if ($env:ZUZO_BRANCH) { $env:ZUZO_BRANCH } else { 'main' }
$HomeDir = if ($env:ZUZO_HOME) { $env:ZUZO_HOME } else { Join-Path $env:USERPROFILE '.zuzo-server' }
$AppDir = if ($env:ZUZO_INSTALL_DIR) { $env:ZUZO_INSTALL_DIR } else { Join-Path $HomeDir 'app' }
$BinDir = if ($env:ZUZO_BIN_DIR) { $env:ZUZO_BIN_DIR } else { Join-Path $HomeDir 'bin' }
$NoStart = if ($env:ZUZO_NO_START) { $env:ZUZO_NO_START } else { '0' }

Write-Host 'Zuzo Server installer' -ForegroundColor Cyan
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Write-Host 'Node.js 18+ is required. Install it from https://nodejs.org and run this command again.' -ForegroundColor Red
  exit 1
}
$major = [int](& node -p "process.versions.node.split('.')[0]")
if ($major -lt 18) {
  Write-Host "Node.js 18+ is required (found $(& node -v))." -ForegroundColor Red
  exit 1
}

$tmp = Join-Path $env:TEMP ('zuzo-install-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $tmp -Force | Out-Null
try {
  Write-Host "Downloading Zuzo from GitHub ($Repo@$Branch)..." -ForegroundColor Cyan
  $zip = Join-Path $tmp 'zuzo.zip'
  $zipUrl = "https://github.com/$Repo/archive/refs/heads/$Branch.zip"
  if (Get-Command curl.exe -ErrorAction SilentlyContinue) { & curl.exe -fsSL $zipUrl -o $zip } else { Invoke-WebRequest -Uri $zipUrl -OutFile $zip -UseBasicParsing }
  Expand-Archive -Path $zip -DestinationPath $tmp -Force
  $src = Get-ChildItem -Path $tmp -Directory | Where-Object { $_.Name -like 'Zuzo-*' } | Select-Object -First 1
  if (-not $src -or -not (Test-Path (Join-Path $src.FullName 'server'))) { throw 'Downloaded archive did not contain server/.' }
  New-Item -ItemType Directory -Path $AppDir -Force | Out-Null
  New-Item -ItemType Directory -Path $BinDir -Force | Out-Null
  $destServer = Join-Path $AppDir 'server'
  if (Test-Path $destServer) { Remove-Item -Recurse -Force $destServer }
  Copy-Item -Path (Join-Path $src.FullName 'server') -Destination $destServer -Recurse -Force
  $cmd = Join-Path $BinDir 'zuzo-server.cmd'
  Set-Content -Path $cmd -Value "@echo off`r`nnode `"$destServer\index.js`" %*" -Encoding ASCII
  Write-Host "Zuzo Server installed at $AppDir" -ForegroundColor Green
  Write-Host "Command: $cmd" -ForegroundColor Green
  Write-Host "Add to PATH: $BinDir" -ForegroundColor DarkGray
  try { & node (Join-Path $destServer 'index.js') setup --auto } catch { Write-Host "Auto setup warning: $($_.Exception.Message)" -ForegroundColor Yellow }
  if ($NoStart -eq '1') {
    Write-Host "Start the server:  $cmd serve"
    Write-Host "Open the menu:    $cmd"
    exit 0
  }
  Write-Host 'Starting Zuzo Server...' -ForegroundColor Cyan
  & node (Join-Path $destServer 'index.js') serve --open
} finally {
  if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue }
}
