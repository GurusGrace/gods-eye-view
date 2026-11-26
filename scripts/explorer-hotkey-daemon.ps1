# Out-of-process Windows Hotkey Daemon: Ctrl + Alt + R (and Ctrl + Shift + F5)
# Polls GetAsyncKeyState directly via user32.dll so it works even if Windows Explorer (explorer.exe) is frozen or dark!
$ErrorActionPreference = 'SilentlyContinue'

$mutex = [Threading.Mutex]::new($false, 'Global\SapphireExplorerRefreshHotkeyDaemon')
try {
  if (-not $mutex.WaitOne(0)) { exit 0 }
} catch {
  exit 1
}

Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class KeyPoll {
    [DllImport("user32.dll")]
    public static extern short GetAsyncKeyState(int vKey);
}
"@

$VK_CONTROL = 0x11
$VK_MENU    = 0x12 # Alt
$VK_SHIFT   = 0x10
$VK_R       = 0x52
$VK_F5      = 0x74

$refreshScript = 'D:\Tools\repos\gods-eye-view\scripts\refresh-explorer.ps1'
$lastTrigger = [DateTime]::MinValue

try {
  while ($true) {
    $ctrl  = ([KeyPoll]::GetAsyncKeyState($VK_CONTROL) -band 0x8000) -ne 0
    $alt   = ([KeyPoll]::GetAsyncKeyState($VK_MENU)    -band 0x8000) -ne 0
    $shift = ([KeyPoll]::GetAsyncKeyState($VK_SHIFT)   -band 0x8000) -ne 0
    $rKey  = ([KeyPoll]::GetAsyncKeyState($VK_R)       -band 0x8000) -ne 0
    $f5Key = ([KeyPoll]::GetAsyncKeyState($VK_F5)      -band 0x8000) -ne 0

    if (($ctrl -and $alt -and $rKey) -or ($ctrl -and $shift -and $f5Key)) {
      $now = [DateTime]::UtcNow
      if (($now - $lastTrigger).TotalSeconds -ge 4) {
        $lastTrigger = $now
        [Console]::Beep(880, 120)
        Start-Process -FilePath "$env:WINDIR\System32\WindowsPowerShell\v1.0\powershell.exe" -ArgumentList @('-NoProfile', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-File', $refreshScript) -WindowStyle Hidden
      }
    }
    Start-Sleep -Milliseconds 90
  }
} finally {
  $mutex.ReleaseMutex()
  $mutex.Dispose()
}
