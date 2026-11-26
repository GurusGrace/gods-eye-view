$ErrorActionPreference = 'Stop'
$powershell = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
$refreshScript = 'D:\Tools\repos\gods-eye-view\scripts\refresh-explorer.ps1'
$daemonScript  = 'D:\Tools\repos\gods-eye-view\scripts\explorer-hotkey-daemon.ps1'
$shell = New-Object -ComObject WScript.Shell

# 1. Desktop shortcut with Ctrl+Alt+R hotkey
$desktopLnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Refresh Windows Explorer.lnk'
$sc = $shell.CreateShortcut($desktopLnk)
$sc.TargetPath = $powershell
$sc.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$refreshScript`""
$sc.WorkingDirectory = 'D:\Tools\repos\gods-eye-view'
$sc.WindowStyle = 7
$sc.Hotkey = 'Ctrl+Alt+R'
$sc.Description = 'Restart Windows Explorer and ensure Gods Eye View server is running (Ctrl+Alt+R)'
$sc.Save()

# 2. Startup shortcut for the out-of-process Hotkey Daemon
$startupDir = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Startup'
$startupLnk = Join-Path $startupDir 'Explorer Refresh Hotkey Daemon.lnk'
$sc2 = $shell.CreateShortcut($startupLnk)
$sc2.TargetPath = $powershell
$sc2.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$daemonScript`""
$sc2.WorkingDirectory = 'D:\Tools\repos\gods-eye-view'
$sc2.WindowStyle = 7
$sc2.Description = 'Out-of-process Ctrl+Alt+R / Ctrl+Shift+F5 hotkey listener to refresh Windows Explorer even when frozen'
$sc2.Save()

# 3. Launch the out-of-process daemon right now via WMI so it outlives this shell
$existing = Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'powershell.exe' -and $_.CommandLine -like '*explorer-hotkey-daemon.ps1*' }
if (-not $existing) {
  Invoke-WmiMethod -Class Win32_Process -Name Create -ArgumentList "powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$daemonScript`"" | Out-Null
}
Write-Output "Installed Desktop shortcut ($desktopLnk) + Startup daemon ($startupLnk)"
