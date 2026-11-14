// check: oneoff owner=p4-sweep retire-after=never
// P4: real-path (no MONTAGE_USER_DATA) sweep check. Instances use throwaway profile ids under the DEV registry root
// (%APPDATA%\Montage Maker Dev Profiles\<id>, never the Stable folder), removed at the end.
// Run: node planning/app/checks/p4-sweep.mjs   (after npm run build)
import { spawn, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const electron = require(path.resolve('node_modules/electron'))
const repo = path.resolve('.')
const appData = process.env.APPDATA
if (!appData || /stable/i.test(appData)) throw new Error('bad APPDATA')
const profilesRoot = path.join(appData, 'Montage Maker Dev Profiles')
const ID = (c) => c.repeat(16)
const workBase = path.join(os.tmpdir(), 'montage-maker-work-dev')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const results = {}
const procs = []
const existedBefore = fs.existsSync(profilesRoot)

function launch(name, id, port) {
  const env = { ...process.env }
  delete env.MONTAGE_USER_DATA
  delete env.ELECTRON_RUN_AS_NODE
  const p = spawn(electron, ['.', `--mm-profile=${id}`, `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1'], { cwd: repo, env, stdio: 'ignore' })
  const o = { name, p, exited: false }
  p.on('exit', () => { o.exited = true })
  procs.push(o)
  return o
}
async function up(o, port, ms = 30000) {
  const t = Date.now()
  while (Date.now() - t < ms) {
    if (o.exited) return false
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(1500) })
      if ((await r.json()).some((x) => x.type === 'page')) return true
    } catch {}
    await sleep(500)
  }
  return false
}
const kill = (o) => { if (!o.exited) { try { execFileSync('taskkill', ['/PID', String(o.p.pid), '/T', '/F'], { stdio: 'ignore' }) } catch {} } }
const wa = `${workBase}-${ID('a')}`, wb = `${workBase}-${ID('b')}`, wc = `${workBase}-${ID('c')}`

try {
  const A = launch('A', ID('a'), 9421)
  results.A_up = await up(A, 9421)
  const B = launch('B', ID('b'), 9422)
  results.B_up = await up(B, 9422)
  for (const w of [wa, wb, wc]) { fs.mkdirSync(w, { recursive: true }); fs.writeFileSync(path.join(w, 'marker.txt'), 'x') }
  const D = launch('D', ID('d'), 9423)
  results.D_up = await up(D, 9423)
  await sleep(3000)
  results.sweep = {
    deadOwnerFolderRemoved: !fs.existsSync(wc),
    liveA_kept: fs.existsSync(path.join(wa, 'marker.txt')),
    liveB_kept: fs.existsSync(path.join(wb, 'marker.txt'))
  }
  // second process on A's folder id while A lives is refused (guard pipe, real paths)
  const E = launch('E', ID('a'), 9424)
  const t = Date.now()
  while (!E.exited && Date.now() - t < 20000) await sleep(250)
  results.sameFolderSecondRefused = E.exited
  kill(D)
  await sleep(1500)
  results.after_D_closed = { A_alive: !A.exited, B_alive: !B.exited, markerA: fs.existsSync(path.join(wa, 'marker.txt')), markerB: fs.existsSync(path.join(wb, 'marker.txt')) }
} finally {
  for (const o of procs) kill(o)
  await sleep(2000)
  for (const c of ['a', 'b', 'c', 'd']) {
    fs.rmSync(`${workBase}-${ID(c)}`, { recursive: true, force: true })
    fs.rmSync(path.join(profilesRoot, ID(c)), { recursive: true, force: true })
  }
  if (!existedBefore) { try { fs.rmdirSync(profilesRoot) } catch {} }
}
console.log(JSON.stringify(results, null, 2))
