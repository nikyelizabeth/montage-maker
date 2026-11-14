// check: oneoff owner=fix-seamless-handoff retire-after=never
// FIX-seamless-picker-to-keypad-handoff: real picker process -> click Nicole -> real profile process (spawned BY the picker).
// Samples every top-level window of this run's processes every ~15 ms (Win32 EnumWindows: bounds, visible, cloaked, maximized,
// taskbar-eligible) from before the click until the swap is over, and fails on:
//   - a window gap (no visible app window) of more than one sample after the click,
//   - the profile window's bounds differing from the picker window's by more than 1 px, or its maximized state differing,
//   - more than one taskbar-eligible app window outside the swap moment, or the profile not on its keypad stage.
// FIX-seamless-handoff-review adds: the hand-over page vs the keypad screen by element rects (lockup, mark, avatar centre, name,
// status line, footer: <= 2 px), the name/wordmark computed font (same family, fonts loaded), the background colour at fixed points
// (picker, hand-over and keypad within a small tolerance), and with --paths the way back (Choose another profile -> picker in place,
// no gap) and the error path (start refused -> notice on the tiles, picker stays).
// Run after `npm run build`: node planning/app/checks/fix-seamless-handoff.mjs <label> [--size=1440x900] [--look=mirage|light|hc] [--paths]
//   --look=light emulates Windows light mode, --look=hc emulates Windows high contrast (forced colours) on every page.
// Isolated folders under %TEMP%\mm-sh-* only. Background windows (no focus stealing).
import '../../../test/ts-hooks.mjs'
import { spawn, spawnSync, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const argv = process.argv.slice(2)
const opt = (k) => argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? null
const size = opt('size')
const look = opt('look') ?? 'mirage'
const withPaths = argv.includes('--paths')
const label = [argv.find((a) => !a.startsWith('--')) || 'run', size, look === 'mirage' ? null : look].filter(Boolean).join('-')
const sharp = (await import('sharp')).default
const EMULATE = { mirage: [], light: [{ name: 'prefers-color-scheme', value: 'light' }], hc: [{ name: 'forced-colors', value: 'active' }, { name: 'prefers-contrast', value: 'more' }] }[look]
if (!EMULATE) throw new Error('--look must be mirage, light or hc')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = []
const log = (name, pass, detail) => { out.push({ name, pass }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const killOrphans = () => {
  try {
    const j = execFileSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'electron.exe' -and $_.CommandLine -like '*montage-maker-dev*--mm-*' } | ForEach-Object { $_.ProcessId }`], { encoding: 'utf8' })
    for (const pid of j.split(/\s+/).filter(Boolean)) spawnSync('taskkill', ['/PID', pid, '/T', '/F'], { stdio: 'ignore' })
  } catch { /* none */ }
}
killOrphans()
setTimeout(() => { console.log('FAIL hard timeout'); killOrphans(); process.exit(2) }, 240000).unref()

const { ProfileRegistry } = await import('../../../src/main/profileRegistry.ts')
const { writeAccountSettings } = await import('../../../src/main/accountSettings.ts')
const require = createRequire(import.meta.url)
const electron = require(path.resolve('node_modules/electron'))
const repo = path.resolve('.')
const root = path.join(os.tmpdir(), 'mm-sh-' + Date.now())
for (const old of fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('mm-sh-') && path.join(os.tmpdir(), n) !== root)) { try { fs.rmSync(path.join(os.tmpdir(), old), { recursive: true, force: true }) } catch { /* in use */ } }
const regRoot = path.join(root, 'reg')
const fam = path.join(root, 'fam')
fs.mkdirSync(fam, { recursive: true })
const shotsDir = path.resolve('planning/app/shots')
fs.mkdirSync(shotsDir, { recursive: true })
const reg = new ProfileRegistry(regRoot)
await reg.init()
const meLoc = path.join(root, 'data-me')
const annLoc = path.join(root, 'data-ann')
for (const d of [meLoc, annLoc]) fs.mkdirSync(d, { recursive: true })
const me = await reg.addVisible({ displayName: 'Nicole', location: meLoc, isAdmin: true })
await reg.addVisible({ displayName: 'Ann', location: annLoc })
await writeAccountSettings(regRoot, { selfSignup: false, guest: true })
const env = { ...process.env, MONTAGE_USER_DATA: fam, MM_PROFILES_ROOT: regRoot, MM_PROFILES_TEST: '1', MM_TEST_HOOKS: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_MODE: 'background' }
delete env.ELECTRON_RUN_AS_NODE
delete env.MM_TEST_WINDOW_SIZE

const portFile = (dir) => path.join(dir, 'DevToolsActivePort')
async function portOf(dir, ms = 60000) {
  const t = Date.now()
  while (Date.now() - t < ms) {
    try { const p = Number(fs.readFileSync(portFile(dir), 'utf8').split(/\r?\n/)[0]); if (p) return p } catch { /* not yet */ }
    await wait(300)
  }
  return null
}
const targets = async (port) => (await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(2000) })).json()).filter((t) => t.type === 'page' && !t.url.includes('#text-worker') && !/^https?:/.test(t.url))
function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  const ready = new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('ws')) })
  const send = async (method, params = {}) => { await ready; return new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) }) }
  return { send, close: () => ws.close() }
}
async function withPage(port, fn) { const p = (await targets(port))[0]; if (!p) throw new Error('no page'); const c = cdp(p.webSocketDebuggerUrl); try { return await fn(c.send) } finally { c.close() } }
const evalIn = (port, body) => withPage(port, async (send) => (await send('Runtime.evaluate', { expression: `(async () => {\n${body}\n})()`, awaitPromise: true, returnByValue: true })).result?.result?.value)
const shot = (port, name) => withPage(port, async (send) => { await send('Page.enable'); const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true }); const f = path.join(shotsDir, `seamless-handoff-${label}-${name}.png`); fs.writeFileSync(f, Buffer.from(s.result.data, 'base64')); return f })
// A session that stays open (media emulation lasts as long as the session), on the window's page target.
async function session(port) {
  const p = (await targets(port))[0]
  if (!p) throw new Error('no page')
  const c = cdp(p.webSocketDebuggerUrl)
  if (EMULATE.length) await c.send('Emulation.setEmulatedMedia', { features: EMULATE })
  const ev = async (body) => (await c.send('Runtime.evaluate', { expression: `(async () => {\n${body}\n})()`, awaitPromise: true, returnByValue: true })).result?.result?.value
  const snap = async (name) => { const s = await c.send('Page.captureScreenshot', { format: 'png', fromSurface: true }); const f = path.join(shotsDir, `seamless-handoff-${label}-${name}.png`); fs.writeFileSync(f, Buffer.from(s.result.data, 'base64')); return f }
  return { send: c.send, ev, snap, close: c.close }
}
// Element rects and fonts of the login look; works on the picker's hand-over page and on the profile's keypad screen (same classes).
const MEASURE = `
await document.fonts.ready
const q = (s) => document.querySelector(s)
const r = (s) => { const e = q(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) } }
const cs = (s, p) => { const e = q(s); return e ? getComputedStyle(e)[p] : null }
const pb = q('.login-pad-body')
let natural = null
if (pb) { const old = pb.style.minHeight; pb.style.minHeight = '0px'; natural = +pb.getBoundingClientRect().height.toFixed(1); pb.style.minHeight = old }
return {
  vw: innerWidth, vh: innerHeight, stage: q('[data-login-stage]')?.getAttribute('data-login-stage') ?? q('[data-picker-stage]')?.getAttribute('data-picker-stage') ?? null,
  lockup: r('.login-brand-compact .brand-lockup'), mark: r('.login-brand-compact .brand-mark'), wordmark: r('.login-brand-compact .brand-wordmark'),
  avatar: r('.login-who .profile-avatar'), title: r('.login-who .login-card-title'), kind: r('.login-who .login-card-kind'),
  card: r('.login-card'), padBody: r('.login-pad-body'), padBodyNatural: natural, footer: r('.login-footer'), actions: r('.login-actions'), pill: r('.login-actions .login-pill'),
  nameFont: cs('.login-who .login-card-title', 'fontFamily'), nameWeight: cs('.login-who .login-card-title', 'fontWeight'), nameSize: cs('.login-who .login-card-title', 'fontSize'),
  wordFont: cs('.login-brand .brand-wordmark', 'fontFamily'), footerFont: cs('.login-footer', 'fontFamily'),
  interLoaded: document.fonts.check('600 18px Inter'), groteskLoaded: document.fonts.check('700 13px "Space Grotesk"'),
  avatarText: q('.login-who .profile-avatar')?.textContent ?? null
}`
const centre = (b) => b && { x: b.x + b.w / 2, y: b.y + b.h / 2 }
// Background colour at fixed points away from the content (relative to the page size).
const BG_POINTS = [[0.05, 0.12], [0.95, 0.12], [0.05, 0.5], [0.95, 0.5], [0.2, 0.75], [0.8, 0.75], [0.25, 0.3], [0.75, 0.3]]
async function bgSamples(file) {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true })
  return BG_POINTS.map(([fx, fy]) => { const x = Math.round(fx * (info.width - 1)), y = Math.round(fy * (info.height - 1)); const i = (y * info.width + x) * info.channels; return [data[i], data[i + 1], data[i + 2]] })
}
const maxDiff = (a, b) => Math.max(...a.flatMap((p, i) => p.map((v, k) => Math.abs(v - b[i][k]))))
const BG_TOL = 6
const procs = () => {
  const j = execFileSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'electron.exe' -and ($_.CommandLine -like '*--mm-profile=*' -or $_.CommandLine -like '*--mm-picker*') -and $_.CommandLine -notlike '*--type=*' } | ForEach-Object { [pscustomobject]@{ pid = $_.ProcessId; kind = $(if ($_.CommandLine -like '*--mm-picker*') { 'picker' } else { 'profile' }) } } | ConvertTo-Json -Compress`], { encoding: 'utf8' }).trim()
  if (!j) return []
  const v = JSON.parse(j)
  return Array.isArray(v) ? v : [v]
}

// Win32 window sampler: one JSON line per sample with every top-level window of electron.exe processes.
const SAMPLER = `
Add-Type -TypeDefinition @'
using System; using System.Text; using System.Runtime.InteropServices; using System.Collections.Generic; using System.Diagnostics;
public static class MmWin {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
  public struct RECT { public int L, T, R, B; }
  static Dictionary<uint, bool> isApp = new Dictionary<uint, bool>();
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll", CharSet=CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, int flags, StringBuilder name, ref int size);
  static bool App(uint pid) {
    bool b; if (isApp.TryGetValue(pid, out b)) return b;
    b = false;
    IntPtr p = OpenProcess(0x1000, false, pid);
    if (p != IntPtr.Zero) { var sb = new StringBuilder(1024); int n = 1024; if (QueryFullProcessImageName(p, 0, sb, ref n)) b = sb.ToString().ToLower().EndsWith("\\\\electron.exe"); CloseHandle(p); }
    isApp[pid] = b; return b;
  }
  public static string Snap() {
    var sb = new StringBuilder("[");
    bool first = true;
    EnumWindows((h, l) => {
      uint pid; GetWindowThreadProcessId(h, out pid);
      if (!App(pid)) return true;
      RECT r; GetWindowRect(h, out r);
      int cloaked = 0; DwmGetWindowAttribute(h, 14, out cloaked, 4);
      int ex = GetWindowLong(h, -20);
      bool owned = GetWindow(h, 4) != IntPtr.Zero;
      bool vis = IsWindowVisible(h);
      if (!vis && (r.R - r.L) < 50) return true;
      if (!first) sb.Append(","); first = false;
      sb.AppendFormat("{{\\"pid\\":{0},\\"h\\":{1},\\"x\\":{2},\\"y\\":{3},\\"w\\":{4},\\"ht\\":{5},\\"vis\\":{6},\\"cl\\":{7},\\"min\\":{8},\\"max\\":{9},\\"tb\\":{10}}}",
        pid, h.ToInt64(), r.L, r.T, r.R - r.L, r.B - r.T, vis ? 1 : 0, cloaked != 0 ? 1 : 0, IsIconic(h) ? 1 : 0, IsZoomed(h) ? 1 : 0, (vis && cloaked == 0 && !owned && (ex & 0x80) == 0) ? 1 : 0);
      return true;
    }, IntPtr.Zero);
    return sb.Append("]").ToString();
  }
}
'@
$end = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() + [int]$env:MM_SAMPLE_MS
while ([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() -lt $end) {
  $t = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
  [Console]::Out.WriteLine('{"t":' + $t + ',"w":' + [MmWin]::Snap() + '}')
  Start-Sleep -Milliseconds 12
}
`
function startSampler(ms) {
  const p = spawn('powershell', ['-NoProfile', '-EncodedCommand', Buffer.from(SAMPLER, 'utf16le').toString('base64')], { env: { ...process.env, MM_SAMPLE_MS: String(ms) }, stdio: ['ignore', 'pipe', 'pipe'] })
  const lines = []
  let buf = ''
  p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l.startsWith('{')) { try { lines.push(JSON.parse(l)) } catch { /* partial */ } } } })
  let err = ''
  p.stderr.on('data', (d) => { err += d })
  const done = new Promise((r) => p.on('exit', () => r()))
  return { lines, done, err: () => err }
}

try {
  // 1) one-time setup: Nicole gets a PIN, so her process opens on the lock screen.
  fs.rmSync(portFile(meLoc), { force: true })
  const setup = spawn(electron, ['.', `--mm-profile=${me.id}`], { cwd: repo, env: { ...env, MM_TEST_WINDOW_SIZE: '1440x900' }, stdio: 'ignore' })
  const sp = await portOf(meLoc)
  if (!sp) throw new Error('setup profile has no devtools port')
  for (let i = 0; i < 60; i++) { try { if ((await evalIn(sp, 'return typeof window.api?.getSettings')) === 'function') break } catch { /* not up */ } await wait(1000) }
  await wait(1500)
  await evalIn(sp, `for (let i = 0; i < 8; i++) { const b = [...document.querySelectorAll('button')].find((x) => /^(Skip setup|Finish later|Skip|Not now|Close)$/i.test(x.textContent.trim())); if (!b) break; b.click(); await new Promise((r) => setTimeout(r, 700)); } return 1`)
  console.log('setup targets:', JSON.stringify((await targets(sp)).map((t) => t.url.slice(0, 80))))
  console.log('setPrimary:', JSON.stringify(await withPage(sp, async (send) => (await send('Runtime.evaluate', { expression: `(async () => { try { await window.api.profile.set({ displayName: 'Nicole', autoOpen: false }); return JSON.stringify(await window.api.security.setPrimary('', 'pin', '7391')) } catch (e) { return 'ERR ' + String(e) } })()`, awaitPromise: true, returnByValue: true })).result)))
  await wait(1500)
  spawnSync('taskkill', ['/PID', String(setup.pid), '/T', '/F'], { stdio: 'ignore' })
  killOrphans()
  await wait(3000)

  // 2) the picker, as the shortcut starts it.
  const pickerDir = path.join(regRoot, 'picker-data')
  fs.mkdirSync(pickerDir, { recursive: true })
  fs.rmSync(portFile(pickerDir), { force: true })
  fs.rmSync(portFile(meLoc), { force: true })
  const picker = spawn(electron, ['.', '--mm-picker'], { cwd: repo, env: { ...env, ...(size ? { MM_TEST_PICKER_SIZE: size } : {}) }, stdio: 'ignore' })
  const pp = await portOf(pickerDir)
  if (!pp) throw new Error('picker has no devtools port')
  await wait(1500)
  const pks = await session(pp)
  await wait(1000)
  const pickerShot = await pks.snap('0-picker')
  const pickerLook = await pks.ev(MEASURE)
  const sampler = startSampler(9000)
  await wait(1200)
  const clickAt = Date.now()
  await withPage(pp, async (send) => {
    const d = await send('DOM.getDocument', { depth: -1 })
    // Nicole's tile (the list is sorted by last use, so it is not always the first one).
    const all = (await send('DOM.querySelectorAll', { nodeId: d.result.root.nodeId, selector: 'a.tile' })).result.nodeIds
    let nodeId = null
    for (const n of all) if (/Nicole/.test((await send('DOM.getOuterHTML', { nodeId: n })).result.outerHTML)) nodeId = n
    if (nodeId === null) throw new Error('no Nicole tile')
    const b = await send('DOM.getBoxModel', { nodeId })
    const [x1, y1, x2, , , y3] = b.result.model.content
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: (x1 + x2) / 2, y: (y1 + y3) / 2, button: 'left', clickCount: 1 })
  })
  await wait(320)
  const handover = await pks.ev(MEASURE).catch((e) => ({ error: String(e).slice(0, 80) }))
  const handoverShot = await pks.snap('0b-handover').catch((e) => 'none: ' + String(e).slice(0, 80))
  console.log('handover shot:', path.basename(String(handoverShot)), 'measured:', JSON.stringify(handover))
  pks.close()
  await sampler.done
  const ps = procs()
  const pickerPid = picker.pid
  const profilePid = ps.find((p) => p.kind === 'profile')?.pid ?? null
  if (!sampler.lines.length) console.log('sampler stderr:', sampler.err().slice(0, 800))
  const kind = (pid) => (pid === pickerPid ? 'picker' : pid === profilePid ? 'profile' : 'other')
  const shown = (w) => w.vis && !w.cl && !w.min && w.w > 300
  const rows = sampler.lines.map((s) => ({ t: s.t - clickAt, wins: s.w.filter((w) => kind(w.pid) !== 'other') }))
  const before = rows.filter((r) => r.t < 0).at(-1)
  const pickerWin = before?.wins.find((w) => kind(w.pid) === 'picker' && shown(w))
  const after = rows.filter((r) => r.t >= 0)
  const gaps = after.filter((r) => !r.wins.some(shown))
  // longest run of consecutive gap samples
  let run = 0, maxRun = 0
  for (const r of after) { run = r.wins.some(shown) ? 0 : run + 1; maxRun = Math.max(maxRun, run) }
  const firstProfile = after.find((r) => r.wins.some((w) => kind(w.pid) === 'profile' && shown(w)))
  const profWin = firstProfile?.wins.find((w) => kind(w.pid) === 'profile' && shown(w))
  const pickerGoneAt = after.find((r) => !r.wins.some((w) => kind(w.pid) === 'picker' && shown(w)))?.t ?? null
  const tbCounts = after.map((r) => r.wins.filter((w) => w.tb).length)
  const overlapMs = firstProfile && pickerGoneAt !== null ? pickerGoneAt - firstProfile.t : null
  const strip = [100, 300, 600, 1000, 2000, 4000].map((ms) => {
    const r = after.find((x) => x.t >= ms)
    return { at: ms, sampleT: r?.t ?? null, visible: r ? r.wins.filter(shown).map((w) => `${kind(w.pid)} ${w.x},${w.y} ${w.w}x${w.ht}${w.max ? ' max' : ''}`) : null }
  })
  console.log('samples:', rows.length, 'interval ~', rows.length > 1 ? Math.round((rows.at(-1).t - rows[0].t) / (rows.length - 1)) : null, 'ms')
  console.log('picker window before click:', JSON.stringify(pickerWin), 'profile window first shown:', JSON.stringify(profWin), 'at +', firstProfile?.t, 'ms; picker hidden at +', pickerGoneAt, 'ms')
  console.log('strip:', JSON.stringify(strip))
  // Every change of the visible app windows (P picker, F profile; v visible, c cloaked, m minimized), relative to the click.
  let prevState = ''
  for (const r of rows) {
    const s = r.wins.filter((w) => w.w > 300).map((w) => `${kind(w.pid) === 'picker' ? 'P' : 'F'}${w.vis ? 'v' : '-'}${w.cl ? 'c' : ''}${w.min ? 'm' : ''}${w.tb ? 't' : ''}@${w.x},${w.y},${w.w}x${w.ht}`).join(' ')
    if (s !== prevState) console.log('  t=' + r.t + 'ms', s || '(none)')
    prevState = s
  }
  fs.writeFileSync(path.join(shotsDir, `seamless-handoff-${label}-samples.json`), JSON.stringify({ clickAt, pickerPid, profilePid, rows }, null, 0))
  log('picker window was visible before the click', !!pickerWin, pickerWin)
  log('profile window appeared (spawned by the picker)', !!profWin, { profilePid, at: firstProfile?.t })
  log('no window gap after the click (no run of more than 1 sample without a visible app window)', after.length > 20 && maxRun <= 1, { samplesAfterClick: after.length, gapSamples: gaps.length, longestRun: maxRun })
  log('profile window bounds = picker window bounds (±1 px), same maximized state', !!(pickerWin && profWin && Math.abs(pickerWin.x - profWin.x) <= 1 && Math.abs(pickerWin.y - profWin.y) <= 1 && Math.abs(pickerWin.w - profWin.w) <= 1 && Math.abs(pickerWin.ht - profWin.ht) <= 1 && pickerWin.max === profWin.max), { picker: pickerWin && [pickerWin.x, pickerWin.y, pickerWin.w, pickerWin.ht, pickerWin.max], profile: profWin && [profWin.x, profWin.y, profWin.w, profWin.ht, profWin.max] })
  log('picker window goes only after the profile window is shown (overlap >= 0 ms)', overlapMs !== null && overlapMs >= 0, { overlapMs })
  log('taskbar-eligible app windows: 1 except during the swap overlap (max 2, both under one AppUserModelId)', tbCounts.filter((c) => c > 1).length <= Math.max(2, Math.ceil(((overlapMs ?? 0) + 50) / 15)) && Math.max(...tbCounts) <= 2, { max: Math.max(...tbCounts), samplesWith2: tbCounts.filter((c) => c > 1).length })
  // 3) the screen in the profile window: the keypad stage, no second chooser.
  const cp = await portOf(meLoc, 15000)
  if (cp) {
    const ks = await session(cp)
    await wait(900)
    const screen = await ks.ev(`return { stage: document.querySelector('[data-login-stage]')?.getAttribute('data-login-stage') ?? null, choose: !!document.querySelector('.login-choose') }`)
    const keypad = await ks.ev(MEASURE)
    const s = await ks.snap('1-keypad')
    console.log('keypad measured:', JSON.stringify(keypad))
    log('profile window shows the keypad stage (no second chooser)', screen?.stage === 'pad' && !screen.choose, { ...screen, shot: path.basename(s) })
    // Checkpoint 1: the hand-over page puts brand, avatar, name, status line and footer where the keypad screen does (<= 2 px).
    const d = (a, b) => (a && b ? Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) : Infinity)
    const dy = (a, b) => (a && b ? Math.abs(a.y - b.y) : Infinity)
    const dd = (a, b) => (a && b ? Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.w - b.w), Math.abs(a.h - b.h)) : Infinity)
    const h = handover ?? {}
    const geo = {
      lockup: dd(h.lockup, keypad.lockup), mark: dd(h.mark, keypad.mark), wordmark: dd(h.wordmark, keypad.wordmark),
      avatarCentre: d(centre(h.avatar), centre(keypad.avatar)), avatarSize: Math.abs((h.avatar?.w ?? 0) - (keypad.avatar?.w ?? 99)),
      nameCentre: d(centre(h.title), centre(keypad.title)), statusLine: dy(h.kind, keypad.kind), footer: dy(h.footer, keypad.footer)
    }
    log('hand-over vs keypad: lockup, mark, wordmark, avatar centre/size, name, status line and footer within 2 px', Object.values(geo).every((v) => v <= 2), { size: `${keypad.vw}x${keypad.vh}`, geo, padBodyNatural: keypad.padBodyNatural, padBody: keypad.padBody?.h })
    log('hand-over vs keypad: same name font (family, weight, size), wordmark and footer font; app fonts loaded on both', !!(h.nameFont && h.nameFont === keypad.nameFont && h.nameWeight === keypad.nameWeight && h.nameSize === keypad.nameSize && h.wordFont === keypad.wordFont && h.footerFont === keypad.footerFont && h.interLoaded && h.groteskLoaded && keypad.interLoaded && keypad.groteskLoaded), { handover: [h.nameFont, h.nameWeight, h.nameSize, h.wordFont, h.interLoaded, h.groteskLoaded], keypad: [keypad.nameFont, keypad.nameWeight, keypad.nameSize, keypad.wordFont, keypad.interLoaded, keypad.groteskLoaded] })
    log('picker page uses the app fonts too (wordmark, footer)', pickerLook?.footerFont === keypad.footerFont && pickerLook?.interLoaded && pickerLook?.groteskLoaded, { picker: [pickerLook?.footerFont, pickerLook?.interLoaded, pickerLook?.groteskLoaded] })
    log('same initials on the hand-over and the keypad avatar', h.avatarText === keypad.avatarText, { handover: h.avatarText, keypad: keypad.avatarText })
    // Checkpoint 2: background colour at fixed points, picker / hand-over / keypad.
    if (typeof handoverShot === 'string' && !handoverShot.startsWith('none')) {
      const [bp, bh, bk] = await Promise.all([bgSamples(pickerShot), bgSamples(handoverShot), bgSamples(s)])
      log(`background: picker and hand-over match the keypad at ${BG_POINTS.length} points (max channel difference <= ${BG_TOL})`, maxDiff(bp, bk) <= BG_TOL && maxDiff(bh, bk) <= BG_TOL, { look, pickerVsKeypad: maxDiff(bp, bk), handoverVsKeypad: maxDiff(bh, bk), keypad: bk.slice(0, 3), handover: bh.slice(0, 3), picker: bp.slice(0, 3) })
    } else log('background compared', false, { handoverShot })
    if (withPaths) await paths(ks, cp)
    ks.close()
  } else {
    const found = fs.readdirSync(root, { recursive: true }).filter((f) => String(f).endsWith('DevToolsActivePort'))
    log('profile window shows the keypad stage (no second chooser)', false, { note: 'no devtools port for the handed-off profile process', portFiles: found, procs: procs() })
  }
  console.log('shots:', path.basename(pickerShot))
} catch (e) { log('harness error', false, String(e?.stack ?? e)) }

// The way back (Choose another profile -> a new picker at the profile window's place, no gap) and the error path
// (a start the picker refuses -> its message on the tiles, the picker window stays and no profile window appears).
async function paths(ks, profilePort) {
  const pickerDir = path.join(regRoot, 'picker-data')
  const before = procs()
  const profilePid = before.find((p) => p.kind === 'profile')?.pid ?? null
  fs.rmSync(portFile(pickerDir), { force: true })
  const sampler = startSampler(8000)
  await wait(800)
  const clickAt = Date.now()
  const clicked = await ks.ev(`const b = document.querySelector('[data-action="other-profile"]'); if (!b) return false; b.click(); return true`).catch(() => 'gone')
  await sampler.done
  const shown = (w) => w.vis && !w.cl && !w.min && w.w > 300
  const rows = sampler.lines.map((x) => ({ t: x.t - clickAt, wins: x.w.filter(shown) }))
  const prof = rows.filter((r) => r.t < 0).at(-1)?.wins.find((w) => w.pid === profilePid)
  const after = rows.filter((r) => r.t >= 0)
  let run = 0, maxRun = 0
  for (const r of after) { run = r.wins.length ? 0 : run + 1; maxRun = Math.max(maxRun, run) }
  const back = after.find((r) => r.wins.some((w) => w.pid !== profilePid))?.wins.find((w) => w.pid !== profilePid)
  const profileGone = after.some((r) => !r.wins.some((w) => w.pid === profilePid))
  console.log('way back: clicked', clicked, 'profile window', JSON.stringify(prof), 'picker window', JSON.stringify(back))
  fs.writeFileSync(path.join(shotsDir, `seamless-handoff-${label}-back-samples.json`), JSON.stringify({ clickAt, profilePid, rows }, null, 0))
  log('way back: "Choose another profile" opens the picker at the profile window\'s place (±1 px), no gap, profile window goes', clicked === true && !!prof && !!back && Math.abs(prof.x - back.x) <= 1 && Math.abs(prof.y - back.y) <= 1 && Math.abs(prof.w - back.w) <= 1 && Math.abs(prof.ht - back.ht) <= 1 && maxRun <= 1 && profileGone, { profile: prof && [prof.x, prof.y, prof.w, prof.ht], picker: back && [back.x, back.y, back.w, back.ht], longestGapRun: maxRun, samplesAfter: after.length, profileGone })
  const bp = await portOf(pickerDir, 15000)
  if (!bp) return log('way back: picker page reachable', false, { note: 'no devtools port for the new picker' })
  const ps = await session(bp)
  await wait(800)
  const stage = await ps.ev(`return document.querySelector('[data-picker-stage]')?.getAttribute('data-picker-stage') ?? null`)
  const backShot = await ps.snap('2-back-picker')
  log('way back: the picker shows its tiles', stage === 'tiles', { stage, shot: path.basename(backShot) })
  // Error path: Guest is turned off after the tiles were drawn, then the Guest tile is clicked: the start is refused.
  await writeAccountSettings(regRoot, { selfSignup: false, guest: false })
  const s2 = startSampler(3500)
  await wait(600)
  const t0 = Date.now()
  await ps.ev(`document.querySelector('#guest-account')?.click(); return 1`)
  await wait(1500)
  const notice = await ps.ev(`const n = document.querySelector('[data-picker-notice]'); return n ? { text: n.textContent, role: n.getAttribute('role'), stage: document.querySelector('[data-picker-stage]')?.getAttribute('data-picker-stage') } : null`)
  const errShot = await ps.snap('3-error-notice')
  await s2.done
  const pickerPid = procs().find((p) => p.kind === 'picker')?.pid ?? null
  const rows2 = s2.lines.filter((x) => x.t >= t0).map((x) => x.w.filter(shown))
  const pickerAlways = rows2.length > 20 && rows2.every((ws) => ws.some((w) => w.pid === pickerPid))
  const otherWindow = rows2.some((ws) => ws.some((w) => w.pid !== pickerPid))
  log('error path: refused start shows its message on the tiles (role=alert), the picker window stays, no other window', !!notice && /turned off/i.test(notice.text) && notice.role === 'alert' && notice.stage === 'tiles' && pickerAlways && !otherWindow, { notice, samples: rows2.length, pickerAlways, otherWindow, shot: path.basename(errShot) })
  ps.close()
}
killOrphans()
const failed = out.filter((o) => !o.pass).length
console.log(failed ? `RESULT ${label}: ${failed} FAILED of ${out.length}` : `RESULT ${label}: all ${out.length} passed`)
process.exit(failed ? 1 : 0)
