$ErrorActionPreference = 'Stop'

$repoRoot = 'D:\Tools\repos\gods-eye-view'
$logDir = Join-Path $repoRoot '.gev-logs'
$watchLog = Join-Path $logDir 'vite-watchdog.log'
$stdoutLog = Join-Path $logDir 'vite-4173.stdout.log'
$stderrLog = Join-Path $logDir 'vite-4173.stderr.log'
$nodeExe = 'C:\Program Files\nodejs\node.exe'
$viteEntry = Join-Path $repoRoot 'node_modules\vite\bin\vite.js'
$healthUrl = 'http://127.0.0.1:4173/'

New-Item -ItemType Directory -Path $logDir -Force | Out-Null

function Write-WatchLog([string]$message) {
  Add-Content -LiteralPath $watchLog -Encoding UTF8 -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss zzz')] $message"
}

function Test-GevPage {
  try {
    $response = Invoke-WebRequest -Uri $healthUrl -TimeoutSec 5 -UseBasicParsing
    return ($response.StatusCode -eq 200 -and $response.Content.Contains("<title>God's Eye View</title>"))
  } catch {
    return $false
  }
}

if (Test-GevPage) { exit 0 }

$listener = Get-NetTCPConnection -LocalPort 4173 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($listener) {
  Write-WatchLog "Port 4173 is occupied by PID $($listener.OwningProcess), but it did not serve the expected app; leaving it untouched."
  exit 2
}

if (-not (Test-Path -LiteralPath $nodeExe) -or -not (Test-Path -LiteralPath $viteEntry)) {
  Write-WatchLog 'Cannot start Vite: Node.js or the project Vite entry point is missing.'
  exit 3
}

foreach ($path in @($stdoutLog, $stderrLog)) {
  if ((Test-Path -LiteralPath $path) -and (Get-Item -LiteralPath $path).Length -gt 2MB) {
    Move-Item -LiteralPath $path -Destination ($path + '.1') -Force
  }
}

try {
  $server = Start-Process -FilePath $nodeExe -ArgumentList @($viteEntry, '--host', '127.0.0.1', '--port', '4173', '--strictPort') -WorkingDirectory $repoRoot -WindowStyle Hidden -RedirectStandardOutput $stdoutLog -RedirectStandardError $stderrLog -PassThru
  Write-WatchLog "Started Vite PID $($server.Id) on 127.0.0.1:4173."
} catch {
  Write-WatchLog "Vite launch failed: $($_.Exception.Message)"
  exit 4
}

for ($attempt = 0; $attempt -lt 30; $attempt++) {
  Start-Sleep -Seconds 1
  if (Test-GevPage) {
    Write-WatchLog "Health check passed for Vite PID $($server.Id)."
    exit 0
  }
  if ($server.HasExited) {
    Write-WatchLog "Vite PID $($server.Id) exited with code $($server.ExitCode); see stderr log."
    exit 5
  }
}

Write-WatchLog "Vite PID $($server.Id) did not pass the HTTP health check within 30 seconds."
exit 6
