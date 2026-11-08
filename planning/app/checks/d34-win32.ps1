Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices; using System.Collections.Generic;
public class W { public delegate bool CB(IntPtr h, IntPtr l);
 [DllImport("user32.dll")] public static extern bool EnumWindows(CB cb, IntPtr l);
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
 [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr h, uint c);
 [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
 public static List<string> Dump(HashSet<uint> pids){ var r=new List<string>(); EnumWindows((h,l)=>{ uint p; GetWindowThreadProcessId(h,out p); if(pids.Contains(p)&&IsWindowVisible(h)){ var s=new StringBuilder(256); GetWindowText(h,s,256); if(s.Length>0){ int ex=GetWindowLong(h,-20); r.Add(s+" | owner="+(GetWindow(h,4)!=IntPtr.Zero)+" | toolwindow="+((ex&0x80)!=0)+" | appwindow="+((ex&0x40000)!=0)); } } return true;}, IntPtr.Zero); return r; } }
"@
$pids = New-Object 'System.Collections.Generic.HashSet[uint32]'
Get-CimInstance Win32_Process -Filter "Name='electron.exe'" | Where-Object { $_.CommandLine -match 'remote-debugging-port=9333' } | ForEach-Object { [void]$pids.Add([uint32]$_.ProcessId) }
[W]::Dump($pids)
