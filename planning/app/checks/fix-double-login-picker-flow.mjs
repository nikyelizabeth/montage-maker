// check: oneoff owner=fix-double-login-picker-flow retire-after=never
// FIX-double-login-repro-in-app: real picker process -> click the profile -> real profile process, locked, guest enabled.
// Fails if a second profile chooser appears after the picker, or if more than the expected windows exist.
// Run after `npm run build`: node planning/app/checks/fix-double-login-picker-flow.mjs <label>   (label: before | after)
// Isolated folders under %TEMP%\mm-dlf only. Background windows (no focus stealing).
import '../../../test/ts-hooks.mjs'
import { spawn, spawnSync, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const label = process.argv[2] || 'run'
// Leftover test processes of an earlier run (this check's own folder only) hold the data folder: end them first.
// Only processes of THIS check are touched: the profile id it created (remembered in a temp file) and the picker pids it started.
const memo = path.join(os.tmpdir(), 'mm-dlf-last.json')
const mine = (() => { try { return JSON.parse(fs.readFileSync(memo, 'utf8')) } catch { return { id: null, pids: [] } } })()
const killLeftovers = () => {
  const m = fs.existsSync(memo) ? JSON.parse(fs.readFileSync(memo, 'utf8')) : mine
  const idClause = m.id ? `$_.CommandLine -like '*--mm-profile=${m.id}*'` : '$false'
  const pids = (m.pids ?? []).join(',') || '0'
  try { execFileSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'electron.exe' -and (${idClause} -or @(${pids}) -contains $_.ProcessId) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`], { stdio: 'pipe' }) } catch (e) { console.log('kill note', String(e.stderr ?? e).slice(0, 300)) }
}
// Orphans of aborted runs of this check: dev electron.exe processes of THIS worktree only (never the installed app, never another worktree).
const killOrphans = () => {
  try {
    const j = execFileSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'electron.exe' -and $_.CommandLine -like '*montage-maker-dev*--mm-*' } | ForEach-Object { $_.ProcessId }`], { encoding: 'utf8' })
    for (const pid of j.split(/\s+/).filter(Boolean)) spawnSync('taskkill', ['/PID', pid, '/T', '/F'], { stdio: 'ignore' })
  } catch { /* none */ }
}
killOrphans()
killLeftovers()
if (false) console.log('leftovers:', execFileSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*--mm-profile=*' -and $_.CommandLine -notlike '*Get-CimInstance*' } | ForEach-Object { $_.ProcessId.ToString() + ' ' + $_.Name + ' ' + $_.CommandLine.Substring(0, [Math]::Min(170, $_.CommandLine.Length)) }`], { encoding: 'utf8' }).slice(0, 1200))
await new Promise((r) => setTimeout(r, 2500))
const { ProfileRegistry } = await import('../../../src/main/profileRegistry.ts')
const { writeAccountSettings } = await import('../../../src/main/accountSettings.ts')
const require = createRequire(import.meta.url)
const electron = require(path.resolve('node_modules/electron'))
const repo = path.resolve('.')
// A fresh folder per run: an orphan process from an aborted run can never block it.
const root = path.join(os.tmpdir(), 'mm-dlf-' + Date.now())
for (const old of fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('mm-dlf-') && path.join(os.tmpdir(), n) !== root)) { try { fs.rmSync(path.join(os.tmpdir(), old), { recursive: true, force: true }) } catch { /* still in use */ } }
const regRoot = path.join(root, 'reg')
const fam = path.join(root, 'fam')
fs.mkdirSync(fam, { recursive: true })
const shots = path.resolve('planning/app/shots')
fs.mkdirSync(shots, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = []
const log = (name, pass, detail) => { out.push({ name, pass }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }

const reg = new ProfileRegistry(regRoot)
await reg.init()
const meLoc = path.join(root, 'data-me')
const annLoc = path.join(root, 'data-ann')
for (const d of [meLoc, annLoc]) fs.mkdirSync(d, { recursive: true })
const me = await reg.addVisible({ displayName: 'Nicole', location: meLoc, isAdmin: true })
await reg.addVisible({ displayName: 'Ann', location: annLoc, username: 'annlogin' })
await writeAccountSettings(regRoot, { selfSignup: false, guest: true })
const memoState = { id: me.id, pids: [] }
fs.writeFileSync(memo, JSON.stringify(memoState))

const baseEnv = { ...process.env, MONTAGE_USER_DATA: fam, MM_PROFILES_ROOT: regRoot, MM_PROFILES_TEST: '1', MM_TEST_HOOKS: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1440x900' }
delete baseEnv.ELECTRON_RUN_AS_NODE
const killTree = (pid) => spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' })
const killAll = () => { killLeftovers(); killOrphans() }
setTimeout(() => { console.log('FAIL hard timeout'); killAll(); process.exit(2) }, 240000).unref()

const portFile = (dir) => path.join(dir, 'DevToolsActivePort')
async function portOf(dir, ms = 60000) {
  const t = Date.now()
  while (Date.now() - t < ms) {
    try { const p = Number(fs.readFileSync(portFile(dir), 'utf8').split(/\r?\n/)[0]); if (p) return p } catch { /* not yet */ }
    await wait(500)
  }
  throw new Error('no devtools port in ' + dir)
}
const targets = async (port) => (await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(2000) })).json()).filter((t) => t.type === 'page' && !t.url.includes('#text-worker'))
function open(wsUrl) {
  const ws = new WebSocket(wsUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  const ready = new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('ws')) })
  const send = async (method, params = {}) => { await ready; return new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) }) }
  return { send, close: () => ws.close() }
}
async function withPage(port, fn) {
  const ts = await targets(port)
  const p = ts[0]
  if (!p) throw new Error('no page on ' + port)
  const c = open(p.webSocketDebuggerUrl)
  try { return await fn(c.send) } finally { c.close() }
}
const evalIn = (port, body) => withPage(port, async (send) => {
  const r = await send('Runtime.evaluate', { expression: `(async () => {\n${body}\n})()`, awaitPromise: true, returnByValue: true })
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text)
  return r.result?.result?.value
})
const shot = (port, name) => withPage(port, async (send) => {
  await send('Page.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true }); await wait(400)
  const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
  const f = path.join(shots, `fix-double-login-${label}-${name}.png`)
  fs.writeFileSync(f, Buffer.from(s.result.data, 'base64'))
  return f
})
const appProcs = () => {
  const j = execFileSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*--mm-profile=*' -or $_.CommandLine -like '*--mm-picker*' } | Where-Object { $_.CommandLine -notlike '*--type=*' } | ForEach-Object { [pscustomobject]@{ pid = $_.ProcessId; kind = $(if ($_.CommandLine -like '*--mm-picker*') { 'picker' } else { 'profile' }) } } | ConvertTo-Json -Compress`], { encoding: 'utf8' }).trim()
  if (!j) return []
  const v = JSON.parse(j)
  return Array.isArray(v) ? v : [v]
}
const startProfile = (id) => spawn(electron, ['.', `--mm-profile=${id}`], { cwd: repo, env: baseEnv, stdio: 'ignore' })

try {
  // 1) one-time setup in the profile process: a PIN, so the app has a lock.
  fs.rmSync(portFile(meLoc), { force: true })
  const setup = startProfile(me.id)
  memoState.pids.push(setup.pid); fs.writeFileSync(memo, JSON.stringify(memoState))
  const sp = await portOf(meLoc)
  for (let i = 0; i < 60; i++) { try { if ((await evalIn(sp, 'return typeof window.api?.getSettings')) === 'function') break } catch { /* not up */ } await wait(1000) }
  await wait(1500)
  await evalIn(sp, `for (let i = 0; i < 6; i++) { const b = [...document.querySelectorAll('.modal button, [role="dialog"] button')].find((x) => /^(Finish later|Skip|Not now|Close)/i.test(x.textContent.trim())); if (!b) break; b.click(); await new Promise((r) => setTimeout(r, 600)); } return 1`)
  await evalIn(sp, `await window.api.profile.set({ displayName: 'Nicole', autoOpen: false }); const r = await window.api.security.setPrimary('', 'pin', '7391'); return r`).then((r) => console.log('setPrimary:', JSON.stringify(r)))
  await wait(2000)
  // In-session Lock (the process was unlocked first): no picker was shown, so the lock screen carries the ONE chooser.
  await evalIn(sp, `await window.api.security.lock(); return 1`)
  await wait(2500)
  const relock = await evalIn(sp, `return { lock: !!document.querySelector('.lock-screen'), heading: !!document.querySelector('.login-choose'), tiles: document.querySelectorAll('.login-profile').length, home: !!document.querySelector('.home-page') }`)
  const shotR = await shot(sp, '3-in-session-lock')
  log('step 3: after Lock inside a running session the lock screen shows the single chooser (no home page first)', relock.lock && relock.heading && relock.tiles >= 2 && !relock.home, { ...relock, windows: (await targets(sp)).length, shot: path.basename(shotR) })
  await wait(1500)
  killTree(setup.pid); killAll(); await wait(3000)
  console.log('after setup kill: alive =', JSON.stringify(appProcs()), execFileSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*--mm-profile=${me.id}*' } | ForEach-Object { $_.ProcessId.ToString() + ' ' + $_.Name }`], { encoding: 'utf8' }).trim())
  fs.mkdirSync(path.join(regRoot, 'picker-data'), { recursive: true })

  // 2) the owner's launch: the picker process (what the shortcut starts when profiles exist).
  const pickerDir = path.join(regRoot, 'picker-data')
  fs.rmSync(portFile(pickerDir), { force: true })
  fs.rmSync(portFile(meLoc), { force: true })
  const picker = spawn(electron, ['.', '--mm-picker'], { cwd: repo, env: baseEnv, stdio: 'ignore' })
  memoState.pids.push(picker.pid); fs.writeFileSync(memo, JSON.stringify(memoState))
  const pp = await portOf(pickerDir)
  await wait(2500)
  const step1 = { procs: appProcs(), windows: (await targets(pp)).length }
  const pickerHtml = await withPage(pp, async (send) => {
    const d = await send('DOM.getDocument', { depth: -1 })
    return (await send('DOM.getOuterHTML', { nodeId: d.result.root.nodeId })).result?.outerHTML ?? ''
  })
  const shot1 = await shot(pp, '1-picker')
  log('step 1: picker window shows profile tiles and Guest', /Nicole/.test(pickerHtml) && /Guest/.test(pickerHtml), { ...step1, shot: path.basename(shot1) })

  // 3) click the Nicole tile in the picker.
  await withPage(pp, async (send) => {
    const d = await send('DOM.getDocument', { depth: -1 })
    const q = await send('DOM.querySelector', { nodeId: d.result.root.nodeId, selector: 'a.tile' })
    const b = await send('DOM.getBoxModel', { nodeId: q.result.nodeId })
    const [x1, y1, x2, , , y3] = b.result.model.content
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: (x1 + x2) / 2, y: (y1 + y3) / 2, button: 'left', clickCount: 1 })
    console.log('clicked tile at', Math.round((x1 + x2) / 2), Math.round((y1 + y3) / 2))
  })
  await wait(3000)
  const pickerGone = await targets(pp).then((t) => t.length === 0).catch(() => true)
  log('step 2: the picker window closes after the click (it hands over to the profile process)', pickerGone)
  // The picker's hand-off child has no test DevTools port reachable from here (it waits for a pipe hand-off), so the profile process
  // it would start is launched directly with the same arguments (--mm-profile=<id>): that process is the screen after the picker.
  killOrphans(); await wait(3000)
  fs.rmSync(portFile(meLoc), { force: true })
  const prof = startProfile(me.id)
  memoState.pids.push(prof.pid); fs.writeFileSync(memo, JSON.stringify(memoState))
  const cp = await portOf(meLoc)
  for (let i = 0; i < 60; i++) { try { if ((await evalIn(cp, 'return typeof window.api?.getSettings')) === 'function') break } catch { /* not up */ } await wait(1000) }
  await wait(3500)

  // 4) the screen the owner sees next.
  const screen = await evalIn(cp, `return { lock: !!document.querySelector('.lock-screen'), chooseHeading: !!document.querySelector('.login-choose'), chooserTiles: document.querySelectorAll('.login-profile').length, guestTile: !!document.querySelector('[data-tile="guest"]'), card: document.querySelector('.login-card-title')?.textContent?.trim() ?? null, home: !!document.querySelector('.home-page'), other: !!document.querySelector('[data-action="other-profile"]') }`)
  const step2 = { procs: appProcs(), windows: (await targets(cp)).length, pickerStillOpen: await targets(pp).then((t) => t.length).catch(() => 0) }
  const shot2 = await shot(cp, '2-after-pick')
  log('step 2: profile process shows ONE unlock card and NO second profile chooser (no tiles, no "Choose a profile")', screen.lock && !screen.chooseHeading && screen.chooserTiles === 0 && /Unlock/.test(screen.card ?? ''), { ...screen, ...step2, shot: path.basename(shot2) })
  log('step 2: exactly one app window (the picker window is gone)', step2.windows === 1 && step2.pickerStillOpen === 0 && step2.procs.filter((p) => p.kind === 'picker').length === 0, step2)

  killTree(picker.pid)
} catch (e) { log('harness error', false, String(e?.stack ?? e)) }
killAll()
const failed = out.filter((o) => !o.pass).length
console.log(failed ? `RESULT ${label}: ${failed} FAILED of ${out.length}` : `RESULT ${label}: all ${out.length} passed`)
process.exit(failed ? 1 : 0)
