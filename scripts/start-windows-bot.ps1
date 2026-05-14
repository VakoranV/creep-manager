$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $scriptDir
$logDir = Join-Path $root "logs"
$transcript = Join-Path $logDir "windows-startup.log"

if (-not (Test-Path $logDir)) {
  New-Item -ItemType Directory -Path $logDir | Out-Null
}

Start-Transcript -Path $transcript -Append | Out-Null

try {
  Set-Location $root

  if (-not (Test-Path (Join-Path $root "node_modules"))) {
    & npm install
    if ($LASTEXITCODE -ne 0) {
      throw "npm install failed."
    }
  }

  $pm2 = Join-Path $root "node_modules\.bin\pm2.cmd"
  if (-not (Test-Path $pm2)) {
    throw "PM2 bulunamadi. npm install calistir."
  }

  & $pm2 describe creep-manager *> $null
  if ($LASTEXITCODE -eq 0) {
    & $pm2 restart creep-manager --update-env
  } else {
    & $pm2 start ecosystem.config.cjs
  }

  if ($LASTEXITCODE -ne 0) {
    throw "PM2 botu baslatamadi."
  }

  & $pm2 save
} finally {
  Stop-Transcript | Out-Null
}
