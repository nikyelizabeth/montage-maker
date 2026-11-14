// check: oneoff owner=ai-v2-17-procs retire-after=never
// V2: after a quit, are there electron.exe processes left that belong to the isolated test instance (data folder fresh-20261103-023918 or port 9333)?
import { execFileSync } from 'node:child_process'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(Number(process.argv[2] ?? 8000))
const ps = "Get-CimInstance Win32_Process -Filter \"Name='electron.exe'\" | Where-Object { $_.CommandLine -match 'remote-debugging-port=9333' -or $_.CommandLine -match 'fresh-20261103-023918' -or $_.CommandLine -match 'node.mojom.NodeService' } | ForEach-Object { \"$($_.ProcessId) $($_.CommandLine.Substring(0, [Math]::Min(150, $_.CommandLine.Length)))\" }"
const txt = execFileSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8' })
console.log(txt.trim() === '' ? 'NO electron processes of the test instance remain' : txt)
