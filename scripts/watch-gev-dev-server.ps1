$ErrorActionPreference = 'Continue'

$repoRoot = 'D:\Tools\repos\gods-eye-view'
$watchLog = Join-Path $repoRoot '.gev-logs\vite-watchdog.log'
$oneShot = Join-Path $repoRoot 'scripts\keep-gev-dev-server.ps1'
$mutex = [Threading.Mutex]::new($false, 'Global\GodsEyeDevServerWatchdog')

try {
  if (-not $mutex.WaitOne(0)) { exit 0 }
} catch {
  exit 1
}

try {
  while ($true) {
    try {
      $worker = Start-Process -FilePath "$env:WINDIR\System32\WindowsPowerShell\v1.0\powershell.exe" -ArgumentList @('-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', $oneShot) -WindowStyle Hidden -PassThru -Wait
      if ($worker.ExitCode -ne 0) {
        Add-Content -LiteralPath $watchLog -Encoding UTF8 -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss zzz')] Watchdog check returned exit code $($worker.ExitCode)."
      }
    } catch {
      Add-Content -LiteralPath $watchLog -Encoding UTF8 -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss zzz')] Watchdog launch error: $($_.Exception.Message)"
    }
    Start-Sleep -Seconds 20
  }
} finally {
  $mutex.ReleaseMutex()
  $mutex.Dispose()
}
