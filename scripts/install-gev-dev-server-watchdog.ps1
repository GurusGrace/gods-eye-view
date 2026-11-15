$ErrorActionPreference = 'Stop'
$startup = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Startup'
$shortcutPath = Join-Path $startup 'Gods Eye local server watchdog.lnk'
$powershell = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
$watcher = 'D:\Tools\repos\gods-eye-view\scripts\watch-gev-dev-server.ps1'

New-Item -ItemType Directory -Path $startup -Force | Out-Null
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $powershell
$shortcut.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$watcher`""
$shortcut.WorkingDirectory = 'D:\Tools\repos\gods-eye-view'
$shortcut.WindowStyle = 7
$shortcut.Description = 'Keep the local Gods Eye development server available'
$shortcut.Save()

$existing = Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'powershell.exe' -and $_.CommandLine -like '*watch-gev-dev-server.ps1*' }
if (-not $existing) {
  Start-Process -FilePath $powershell -ArgumentList $shortcut.Arguments -WorkingDirectory $shortcut.WorkingDirectory -WindowStyle Hidden | Out-Null
}

Write-Output "Installed startup watchdog: $shortcutPath"
