// check: oneoff owner=pq9b-vram-idle retire-after=never
// PQ-9b item 2: idle VRAM of the built app's process tree (Windows "GPU Process Memory" counters, per pid).
// Run via planning/hw.ps1 check. Output: planning/app/shots/pq9b-vram-idle.json. Needs `npm run build` first.
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const sample = (rootPid) => {
  const ps = `$all = Get-CimInstance Win32_Process; $ids = @(${rootPid}); $n = 0; do { $n = $ids.Count; $ids = @($all | Where-Object { $ids -contains $_.ProcessId -or $ids -contains $_.ParentProcessId } | ForEach-Object { $_.ProcessId }) | Sort-Object -Unique } while ($ids.Count -gt $n); $c = (Get-Counter '\\GPU Process Memory(*)\\Dedicated Usage').CounterSamples | Where-Object { $_.InstanceName -match 'pid_(\\d+)' -and ($ids -contains [int]$Matches[1]) }; $c | Group-Object { ($_.InstanceName -split '_')[1] } | ForEach-Object { [pscustomobject]@{ pid = $_.Name; dedicatedMiB = [math]::Round(($_.Group | Measure-Object CookedValue -Sum).Sum/1MB,1) } } | ConvertTo-Json -Compress`
  const r = spawnSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8' })
  const j = JSON.parse(r.stdout || '[]')
  return Array.isArray(j) ? j : [j]
}

const out = { measuredAt: new Date().toISOString(), samples: [] }
let app
try {
  app = await startFresh({ port: 9462 })
  await app.makeLibrary(['images/photo01.png'])
  await wait(8000)
  for (let i = 0; i < 3; i++) {
    const rp = spawnSync('powershell', ['-NoProfile', '-Command', "(Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'remote-debugging-port=9462' -and $_.CommandLine -notmatch '--type=' } | Select-Object -First 1).ProcessId"], { encoding: 'utf8' })
    const s = sample(Number(rp.stdout.trim()))
    out.samples.push({ perPid: s, totalDedicatedMiB: +s.reduce((a, p) => a + p.dedicatedMiB, 0).toFixed(1) })
    await wait(2000)
  }
} catch (e) { out.error = String(e.message ?? e) } finally {
  mkdirSync(shotsDir, { recursive: true })
  writeFileSync(path.join(shotsDir, 'pq9b-vram-idle.json'), JSON.stringify(out, null, 1))
  if (app) await app.stop()
  console.log(JSON.stringify(out))
}
