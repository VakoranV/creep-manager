param(
  [string]$InstallDir = "C:\creep-manager",
  [string]$RepoZipUrl = "https://github.com/VakoranV/creep-manager/archive/refs/heads/main.zip"
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Write-Step {
  param([string]$Message)
  Write-Host ""
  Write-Host "==> $Message" -ForegroundColor Cyan
}

function Test-Command {
  param([string]$Name)
  return [bool](Get-Command $Name -ErrorAction SilentlyContinue)
}

function Install-NodeIfMissing {
  if (Test-Command "node") {
    $major = [int]((& node -v).TrimStart("v").Split(".")[0])
    if ($major -ge 20) {
      Write-Host "Node.js hazir: $(& node -v)"
      return
    }
  }

  Write-Step "Node.js 22 kuruluyor"
  $nodeMsi = Join-Path $env:TEMP "node-v22.22.1-x64.msi"
  Invoke-WebRequest "https://nodejs.org/dist/v22.22.1/node-v22.22.1-x64.msi" -OutFile $nodeMsi
  Start-Process "msiexec.exe" -ArgumentList "/i `"$nodeMsi`" /qn /norestart" -Wait
  $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")

  if (-not (Test-Command "node")) {
    throw "Node.js kuruldu ama bu terminalde gorunmuyor. PowerShell'i kapatip tekrar ac."
  }
}

function Download-Project {
  Write-Step "Proje indiriliyor"

  $zipPath = Join-Path $env:TEMP "creep-manager-main.zip"
  $extractDir = Join-Path $env:TEMP ("creep-manager-" + [guid]::NewGuid().ToString("N"))

  Invoke-WebRequest $RepoZipUrl -OutFile $zipPath
  Expand-Archive -Path $zipPath -DestinationPath $extractDir -Force

  $sourceDir = Get-ChildItem $extractDir -Directory | Select-Object -First 1
  if (-not $sourceDir) {
    throw "GitHub zip dosyasi acilamadi."
  }

  if (-not (Test-Path $InstallDir)) {
    New-Item -ItemType Directory -Path $InstallDir | Out-Null
  }

  Get-ChildItem $sourceDir.FullName -Force | ForEach-Object {
    if ($_.Name -in @(".env", ".git", "data", "logs", "node_modules")) {
      return
    }

    $target = Join-Path $InstallDir $_.Name
    if (Test-Path $target) {
      Remove-Item $target -Recurse -Force
    }

    Copy-Item $_.FullName -Destination $target -Recurse -Force
  }

  Remove-Item $zipPath -Force -ErrorAction SilentlyContinue
  Remove-Item $extractDir -Recurse -Force -ErrorAction SilentlyContinue
}

function Ensure-EnvFile {
  Write-Step ".env kontrol ediliyor"

  $envPath = Join-Path $InstallDir ".env"
  $examplePath = Join-Path $InstallDir ".env.example"

  if (-not (Test-Path $envPath)) {
    Copy-Item $examplePath $envPath
  }

  $envText = Get-Content $envPath -Raw
  if ($envText -match "BOT_TOKENINI_BURAYA_YAZ" -or $envText -notmatch "DISCORD_TOKEN=.+") {
    $token = Read-Host "Discord bot tokenini yapistir"
    $envText = $envText -replace "DISCORD_TOKEN=.*", "DISCORD_TOKEN=$token"
    Set-Content -Path $envPath -Value $envText -Encoding UTF8
  }
}

function Install-Dependencies {
  Write-Step "Node paketleri kuruluyor"
  Set-Location $InstallDir
  & npm install
  if ($LASTEXITCODE -ne 0) {
    throw "npm install basarisiz."
  }

  & npm run doctor
  if ($LASTEXITCODE -ne 0) {
    throw "npm run doctor basarisiz."
  }

  & npm run check
  if ($LASTEXITCODE -ne 0) {
    throw "npm run check basarisiz."
  }
}

function Register-StartupTask {
  Write-Step "Windows acilis gorevi kuruluyor"

  $scriptPath = Join-Path $InstallDir "scripts\start-windows-bot.ps1"
  $action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$scriptPath`""
  $trigger = New-ScheduledTaskTrigger -AtStartup
  $principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -RunLevel Highest

  Register-ScheduledTask -TaskName "CREEP Manager Bot" -Action $action -Trigger $trigger -Principal $principal -Force | Out-Null
}

function Start-Bot {
  Write-Step "Bot baslatiliyor"
  Start-ScheduledTask -TaskName "CREEP Manager Bot"
  Start-Sleep -Seconds 5
}

Write-Step "CREEP Manager Windows VDS kurulumu basladi"
Install-NodeIfMissing
Download-Project
Ensure-EnvFile
Install-Dependencies
Register-StartupTask
Start-Bot

Write-Host ""
Write-Host "Kurulum bitti. Log icin:" -ForegroundColor Green
Write-Host "cd $InstallDir"
Write-Host "npm run pm2:logs"
