# Refresh Windows Desktop + Restore VisualFX & Transparency + Lock Taskbar Always-Visible + Clear Corrupted Icon Cache + Ensure God's Eye View Server (http://127.0.0.1:4173/) is Running
$ErrorActionPreference = 'SilentlyContinue'

# 1. Restore clean Windows 11 VisualFX (kills black icon boxes / solid black chrome) + Taskbar Always-Visible (StuckRects3 byte[8] = 2)
Set-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize' -Name EnableTransparency -Value 1 -Type DWord -Force -ErrorAction SilentlyContinue
Set-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\VisualEffects' -Name VisualFXSetting -Value 1 -Type DWord -Force -ErrorAction SilentlyContinue
Set-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced' -Name ListviewAlphaSelect -Value 1 -Type DWord -Force -ErrorAction SilentlyContinue
Set-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced' -Name ListviewShadow -Value 1 -Type DWord -Force -ErrorAction SilentlyContinue
Set-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced' -Name HideIcons -Value 0 -Type DWord -Force -ErrorAction SilentlyContinue
$mask = [byte[]](0x9E, 0x3E, 0x07, 0x80, 0x12, 0x00, 0x00, 0x00)
Set-ItemProperty 'HKCU:\Control Panel\Desktop' -Name UserPreferencesMask -Value $mask -Type Binary -Force -ErrorAction SilentlyContinue
$sr = (Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\StuckRects3' -ErrorAction SilentlyContinue).Settings
if ($sr -and $sr[8] -ne 2) {
  $sr[8] = 2
  Set-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\StuckRects3' -Name Settings -Value $sr -ErrorAction SilentlyContinue
}
rundll32.exe user32.dll,UpdatePerUserSystemParameters

# 2. Ensure Shell & AMD GPU processes are at Normal priority (never BelowNormal/Idle)
foreach ($n in @('explorer', 'StartMenuExperienceHost', 'ShellExperienceHost', 'RuntimeBroker', 'TextInputHost', 'RadeonSoftware', 'AMDRSServ', 'AMDRSSrcExt')) {
  Get-Process -Name $n -ErrorAction SilentlyContinue | ForEach-Object { try { $_.PriorityClass = 'Normal' } catch {} }
}

# 3. Stop Windows Explorer so it unlocks the corrupted icon cache databases
Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 600

# 4. Delete corrupted/blank Windows IconCache*.db & thumbcache*.db files (fixes black/dark desktop icons!)
$localExplorer = Join-Path $env:LOCALAPPDATA 'Microsoft\Windows\Explorer'
if (Test-Path -LiteralPath $localExplorer) {
  Get-ChildItem -LiteralPath $localExplorer -Filter 'iconcache*.db' -Force -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
  Get-ChildItem -LiteralPath $localExplorer -Filter 'thumbcache*.db' -Force -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
}
$legacyIconCache = Join-Path $env:LOCALAPPDATA 'IconCache.db'
if (Test-Path -LiteralPath $legacyIconCache) {
  Remove-Item -LiteralPath $legacyIconCache -Force -ErrorAction SilentlyContinue
}

# 5. Restart Windows Explorer in the interactive desktop session and force SHChangeNotify (ie4uinit -show)
Start-ScheduledTask -TaskName 'CreateExplorerShellUnelevatedTask' -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 900
if (-not (Get-Process -Name explorer -ErrorAction SilentlyContinue)) {
  Invoke-WmiMethod -Class Win32_Process -Name Create -ArgumentList 'C:\Windows\explorer.exe' | Out-Null
  Start-Sleep -Milliseconds 900
}
& "$env:WINDIR\System32\ie4uinit.exe" -show 2>$null

# 6. Ensure God's Eye View Dev Server (127.0.0.1:4173) is alive
$watcher = 'D:\Tools\repos\gods-eye-view\scripts\watch-gev-dev-server.ps1'
$oneShot = 'D:\Tools\repos\gods-eye-view\scripts\keep-gev-dev-server.ps1'
if (Test-Path -LiteralPath $oneShot) {
  Start-Process -FilePath "$env:WINDIR\System32\WindowsPowerShell\v1.0\powershell.exe" -ArgumentList @('-NoProfile', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-File', $oneShot) -WindowStyle Hidden
}
$existingWatchdog = Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'powershell.exe' -and $_.CommandLine -like '*watch-gev-dev-server.ps1*' }
if (-not $existingWatchdog -and (Test-Path -LiteralPath $watcher)) {
  Start-Process -FilePath "$env:WINDIR\System32\WindowsPowerShell\v1.0\powershell.exe" -ArgumentList @('-NoProfile', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-File', $watcher) -WindowStyle Hidden
}
