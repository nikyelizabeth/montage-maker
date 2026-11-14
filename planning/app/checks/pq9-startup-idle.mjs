// check: oneoff owner=pq9-startup-idle retire-after=never
// PQ-9 cp2: startup, idle RAM/CPU and process list of the built app (isolated data under %TEMP%). Run via planning/hw.ps1 check.
// Output: planning/app/shots/pq9-startup-idle.json. Needs `npm run build` first.
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const repo = process.cwd()
const port = 9461
const exe = path.join(repo, 'node_modules', 'electron', 'dist', 'electron.exe')

const tree = (rootPid) => {
  const ps = `$all = Get-CimInstance Win32_Process; $cmds = @{}; $all | ForEach-Object { $cmds[[int]$_.ProcessId] = $_.CommandLine }; $ids = @(${rootPid}); $n = 0; do { $n = $ids.Count; $ids = @($all | Where-Object { $ids -contains $_.ProcessId -or $ids -contains $_.ParentProcessId } | ForEach-Object { $_.ProcessId }) | Sort-Object -Unique } while ($ids.Count -gt $n); Get-Process -Id $ids -ErrorAction SilentlyContinue | ForEach-Object { [pscustomobject]@{ pid = $_.Id; name = $_.ProcessName; wsMiB = [math]::Round($_.WorkingSet64/1MB,1); privMiB = [math]::Round($_.PrivateMemorySize64/1MB,1); cpuS = [math]::Round($_.CPU,3); cmd = $cmds[[int]$_.Id] } } | ConvertTo-Json -Compress`
  const r = spawnSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8' })
  const j = JSON.parse(r.stdout || '[]')
  return Array.isArray(j) ? j : [j]
}
const typeOf = (cmd = '') => (/--type=([a-z-]+)/.exec(cmd)?.[1] ?? 'browser')

async function launchTimed(data) {
  const env = { ...process.env, MONTAGE_USER_DATA: data, MM_TEST_HOOKS: '1' }
  const t0 = performance.now()
  const child = spawn(exe, ['.', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1'], { cwd: repo, env, stdio: 'ignore' })
  for (let i = 0; i < 600; i++) {
    try {
      const ts = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(1000) })).json()
      const p = ts.find((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('text-worker'))
      if (p) {
        const ws = new WebSocket(p.webSocketDebuggerUrl)
        await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
        const ok = await new Promise((resolve) => {
          ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id === 1) resolve(m.result?.result?.value) }
          ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: "typeof window.api?.getSettings === 'function' && document.body.innerText.length > 20", returnByValue: true } }))
        })
        ws.close()
        if (ok) return { child, ms: Math.round(performance.now() - t0) }
      }
    } catch { /* not up */ }
    await wait(50)
  }
  throw new Error('app did not become ready')
}
const stopTree = (child) => spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })

const out = { measuredAt: new Date().toISOString(), runs: [] }
let app
try {
  app = await startFresh({ port })
  const data = app.data
  await app.makeLibrary(['images/photo01.png'])
  await wait(1000)
  await app.stop()
  await wait(2000)
  for (let i = 0; i < 3; i++) {
    const { child, ms } = await launchTimed(data)
    await wait(8000) // settle
    const a = tree(child.pid)
    await wait(10000)
    const b = tree(child.pid)
    const cpuDelta = b.reduce((s, p) => s + p.cpuS, 0) - a.reduce((s, p) => s + (a.find((x) => x.pid === p.pid)?.cpuS ?? p.cpuS), 0)
    const cores = 20
    out.runs.push({
      run: i + 1, readyMs: ms, processCount: b.length,
      totalWorkingSetMiB: +b.reduce((s, p) => s + p.wsMiB, 0).toFixed(1),
      totalPrivateMiB: +b.reduce((s, p) => s + p.privMiB, 0).toFixed(1),
      idleCpuPercentOfOneCore: +((cpuDelta / 10) * 100).toFixed(2), idleCpuPercentOfAllCores: +((cpuDelta / 10 / cores) * 100).toFixed(3),
      processes: b.map((p) => ({ name: p.name, type: typeOf(p.cmd), wsMiB: p.wsMiB }))
    })
    stopTree(child)
    await wait(3000)
  }
} catch (e) { out.error = String(e.message ?? e) } finally {
  mkdirSync(shotsDir, { recursive: true })
  writeFileSync(path.join(shotsDir, 'pq9-startup-idle.json'), JSON.stringify(out, null, 1))
  if (app) await app.stop()
  console.log(JSON.stringify(out.runs.map(({ processes, ...r }) => r)), out.error ?? '')
  console.log(JSON.stringify(out.runs[0]?.processes ?? []))
}
