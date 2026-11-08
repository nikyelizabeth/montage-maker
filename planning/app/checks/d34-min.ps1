param([string]$Mode)
Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices; using System.Collections.Generic;
public class M { public delegate bool CB(IntPtr h, IntPtr l);
 [DllImport("user32.dll")] public static extern bool EnumWindows(CB cb, IntPtr l);
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
 [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
 [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
 public static Dictionary<string,IntPtr> Find(HashSet<uint> pids){ var r=new Dictionary<string,IntPtr>(); EnumWindows((h,l)=>{ uint p; GetWindowThreadProcessId(h,out p); if(pids.Contains(p)){ var s=new StringBuilder(256); GetWindowText(h,s,256); if(s.Length>0) r[s.ToString()]=h; } return true;}, IntPtr.Zero); return r; } }
"@
$pids = New-Object 'System.Collections.Generic.HashSet[uint32]'
Get-CimInstance Win32_Process -Filter "Name='electron.exe'" | Where-Object { $_.CommandLine -match 'remote-debugging-port=9333' } | ForEach-Object { [void]$pids.Add([uint32]$_.ProcessId) }
$w = [M]::Find($pids)
$ed = ($w.Keys | Where-Object { $_ -like 'Montage Maker Dev*' } | Select-Object -First 1)
$tl = ($w.Keys | Where-Object { $_ -like 'Timeline*' } | Select-Object -First 1)
[void][M]::ShowWindow($w[$ed], 6); Start-Sleep 1
"$Mode after minimising editor: timeline visible=$([M]::IsWindowVisible($w[$tl])) iconic=$([M]::IsIconic($w[$tl]))"
[void][M]::ShowWindow($w[$ed], 9)
