// check: oneoff owner=pq9b-open-export-cache retire-after=never
// PQ-9b items 1 and 3: project open time (open -> project loaded) and cache/data size after a fixture export.
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/pq9b-open-export-cache.mjs
import { readdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'

function size(dir) {
  let total = 0
  let entries = []
  try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return 0 }
  for (const e of entries) {
    const p = path.join(dir, e.name)
    try { total += e.isDirectory() ? size(p) : statSync(p).size } catch { /* in use */ }
  }
  return total
}
const breakdown = (dir) => {
  const out = {}
  try { for (const e of readdirSync(dir, { withFileTypes: true })) out[e.name] = e.isDirectory() ? size(path.join(dir, e.name)) : statSync(path.join(dir, e.name)).size } catch { /* none */ }
  return out
}
const mib = (n) => +(n / 1048576).toFixed(2)

let app
try {
  const data = path.join(tmpdir(), 'mm-h1', `pq9b-oec-${Date.now()}`)
  app = await startFresh({ port: 9377, data })
  const file = await app.makeProject({ name: 'pq9boec', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 6 } }] })
  const t0 = Date.now()
  await app.open(file)
  const openMs = Date.now() - t0 // includes waitLoaded in app.open
  await wait(1500)
  const before = size(data)
  console.log(JSON.stringify({ openMs }))
  const out = await app.exportClip('pq9boec')
  await wait(1500)
  const after = size(data)
  const parts = breakdown(data)
  console.log(JSON.stringify({ openMs, exportFile: out ?? null, dataMiBBefore: mib(before), dataMiBAfter: mib(after), breakdownMiB: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, mib(v)])) }))
  console.log(typeof out === 'string' && out ? 'PASS  open + export measured' : 'CHECK export produced no file')
} catch (e) {
  console.log('FAIL', String(e.message ?? e).slice(0, 400))
} finally {
  await app?.stop()
  process.exit(0)
}
