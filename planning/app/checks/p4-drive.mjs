// check: oneoff owner=p4-drive retire-after=never
// P4 in-app checks: several real instances of the built app with the lock enabled (MM_ENABLE_LOCK=1) on throwaway
// folders under %TEMP%\mm-p4. Run: node planning/app/checks/p4-drive.mjs   (after npm run build)
// Never touches stable data or the user's dev data.
import { spawn, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const electron = require(path.resolve('node_modules/electron'))
const repo = path.resolve('.')
const root = path.join(os.tmpdir(), 'mm-p4')
fs.rmSync(root, { recursive: true, force: true })
fs.mkdirSync(root, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const ID = (c) => c.repeat(16)
const workBase = path.join(os.tmpdir(), 'montage-maker-work-dev')
const results = {}
const procs = []

function launch(name, dataDir, port, extra = []) {
  fs.mkdirSync(dataDir, { recursive: true })
  const env = { ...process.env, MONTAGE_USER_DATA: dataDir, MM_ENABLE_LOCK: '1' }
  delete env.ELECTRON_RUN_AS_NODE
  const p = spawn(electron, ['.', `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1', ...extra], { cwd: repo, env, stdio: 'ignore' })
  const o = { name, p, exited: false, code: null }
  p.on('exit', (c) => { o.exited = true; o.code = c })
  procs.push(o)
  return o
}
async function windows(port) {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(1500) })
    return (await r.json()).filter((t) => t.type === 'page').length
  } catch { return -1 }
}
async function waitUp(o, port, ms = 30000) {
  const t = Date.now()
  while (Date.now() - t < ms) {
    if (o.exited) return false
    if ((await windows(port)) > 0) return true
    await sleep(500)
  }
  return false
}
const kill = (o) => { if (!o.exited) { try { execFileSync('taskkill', ['/PID', String(o.p.pid), '/T', '/F'], { stdio: 'ignore' }) } catch {} } }

try {
  // two instances, different folders, same machine: both stay up
  const dA = path.join(root, 'data-a')
  const dB = path.join(root, 'data-b')
  const A = launch('A', dA, 9411, [`--mm-profile=${ID('a')}`])
  results.A_up = await waitUp(A, 9411)
  const B = launch('B', dB, 9412, [`--mm-profile=${ID('b')}`])
  results.B_up = await waitUp(B, 9412)
  await sleep(1500)
  results.both_alive = !A.exited && !B.exited

  // plant markers in each own work folder (A and B) and a dead owner's folder (c)
  const wa = `${workBase}-${ID('a')}`, wb = `${workBase}-${ID('b')}`, wc = `${workBase}-${ID('c')}`
  for (const w of [wa, wb, wc]) { fs.mkdirSync(w, { recursive: true }); fs.writeFileSync(path.join(w, 'marker.txt'), 'x') }
  // a third live instance (D) starts and sweeps: c (dead owner) goes, a and b (live owners) stay
  const D = launch('D', path.join(root, 'data-d'), 9413, [`--mm-profile=${ID('d')}`])
  results.D_up = await waitUp(D, 9413)
  await sleep(3000)
  results.sweep = {
    deadOwnerFolderRemoved: !fs.existsSync(wc),
    liveA_kept: fs.existsSync(path.join(wa, 'marker.txt')),
    liveB_kept: fs.existsSync(path.join(wb, 'marker.txt'))
  }

  // lock bypass attempts on A's data folder: same path, upper case, junction, trailing slash
  const junction = path.join(root, 'junction-a')
  fs.symlinkSync(dA, junction, 'junction')
  results.bypass = {}
  for (const [k, dir] of Object.entries({ same: dA, upper: dA.toUpperCase(), trailing: dA + path.sep, junction })) {
    const t0 = Date.now()
    const E = launch('E-' + k, dir, 9414, [`--mm-profile=${ID('a')}`])
    const t = Date.now()
    while (!E.exited && Date.now() - t < 20000) await sleep(250)
    const refused = E.exited
    const win = refused ? 0 : await windows(9414)
    results.bypass[k] = { refused, ms: Date.now() - t0, windowsOnSecond: win }
    kill(E)
    await sleep(500)
  }
  results.A_still_alive = !A.exited
  results.A_windows = await windows(9411)
  results.B_windows = await windows(9412)

  // cleanup of one does not delete the other's staging: close D, B stays untouched
  kill(D)
  await sleep(2000)
  results.after_D_closed = { B_alive: !B.exited, markerB: fs.existsSync(path.join(wb, 'marker.txt')), markerA: fs.existsSync(path.join(wa, 'marker.txt')) }
  // A closes: its folder is only swept later by a live process, never while A is alive
  results.A_folder_while_alive = fs.existsSync(path.join(wa, 'marker.txt'))
} finally {
  for (const o of procs) kill(o)
  await sleep(1500)
  for (const w of [`${workBase}-${ID('a')}`, `${workBase}-${ID('b')}`, `${workBase}-${ID('c')}`, `${workBase}-${ID('d')}`]) fs.rmSync(w, { recursive: true, force: true })
  fs.rmSync(root, { recursive: true, force: true })
}
console.log(JSON.stringify(results, null, 2))
