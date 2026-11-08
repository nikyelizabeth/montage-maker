# Usage: p-acc2-close-guest.ps1 -Id <guest id> [-Kill]
# Finds the main process of the test guest session (command line holds the guest id, no --type=) and either
# closes its window like the X button (CloseMainWindow) or, with -Kill, kills the whole process tree (a crash).
param([Parameter(Mandatory = $true)][string]$Id, [switch]$Kill)
$procs = Get-CimInstance Win32_Process -Filter "Name='electron.exe'" | Where-Object { $_.CommandLine -like "*$Id*" -and $_.CommandLine -notlike '*--type=*' }
if (-not $procs) { Write-Output "no main process for $Id"; exit 1 }
foreach ($p in $procs) {
  if ($Kill) { & taskkill /PID $p.ProcessId /T /F | Out-Null; Write-Output "killed tree of $($p.ProcessId)" }
  else {
    $gp = Get-Process -Id $p.ProcessId
    Write-Output "main pid $($p.ProcessId) window '$($gp.MainWindowTitle)' handle $($gp.MainWindowHandle)"
    $ok = $gp.CloseMainWindow()
    Write-Output "CloseMainWindow -> $ok"
  }
}
