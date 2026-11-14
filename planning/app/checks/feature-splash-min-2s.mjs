// check: oneoff owner=feature-splash-min-2s retire-after=never
// FEATURE-splash-on-every-launch-min-2s: real picker process started WITHOUT test hooks (a real launch).
// Samples every top-level window of this run's electron processes every ~15 ms (Win32 EnumWindows, sampler text reused from
// fix-seamless-handoff.mjs) and PASSES only if:
//   - a small splash-sized window is visible for >= 2000 ms from the first window,
//   - the picker window then appears at once (no gap of no visible window between splash and picker),
//   - the picker window is larger than the splash (real picker), and the splash is gone afterwards.
// Screenshots: splash at +500 ms is not capturable by CDP (script-free, no port), so the picker is shot after the reveal.
// Run after `npm run build`: node planning/app/checks/feature-splash-min-2s.mjs <label>   (isolated %TEMP%\mm-sp-* folders)
import '../../../test/ts-hooks.mjs'
import { spawn, spawnSync, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const label = process.argv[2] || 'run'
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
setTimeout(() => { console.log('FAIL hard timeout'); killOrphans(); process.exit(2) }, 120000).unref()

const { ProfileRegistry } = await import('../../../src/main/profileRegistry.ts')
const require = createRequire(import.meta.url)
const electron = require(path.resolve('node_modules/electron'))
const repo = path.resolve('.')
const root = path.join(os.tmpdir(), 'mm-sp-' + Date.now())
const regRoot = path.join(root, 'reg')
const fam = path.join(root, 'fam')
fs.mkdirSync(fam, { recursive: true })
const reg = new ProfileRegistry(regRoot)
await reg.init()
for (const n of ['Nicole', 'Ann']) {
  const loc = path.join(root, 'data-' + n)
  fs.mkdirSync(loc, { recursive: true })
  await reg.addVisible({ displayName: n, location: loc, isAdmin: n === 'Nicole' })
}
// No MM_TEST_HOOKS and no window mode: this is the real-launch path (splash enabled). Isolated folders only.
const env = { ...process.env, MONTAGE_USER_DATA: fam, MM_PROFILES_ROOT: regRoot, MM_PROFILES_TEST: '1', MM_ENABLE_LOCK: '1' }
delete env.ELECTRON_RUN_AS_NODE
delete env.MM_TEST_HOOKS
delete env.MM_TEST_WINDOW_MODE
delete env.MM_TEST_WINDOW_SIZE

// Reuse the Win32 sampler text from the seamless hand-off check.
const src = fs.readFileSync(path.resolve('planning/app/checks/fix-seamless-handoff.mjs'), 'utf8')
const a = src.indexOf('const SAMPLER = `')
const b = src.indexOf('\n`\n', a)
const SAMPLER = src.slice(a + 'const SAMPLER = `'.length, b).replace(/\\\\/g, '\\')
const SAMPLE_MS = 7000
const p = spawn('powershell', ['-NoProfile', '-EncodedCommand', Buffer.from(SAMPLER, 'utf16le').toString('base64')], { env: { ...process.env, MM_SAMPLE_MS: String(SAMPLE_MS) }, stdio: ['ignore', 'pipe', 'pipe'] })
const lines = []
let buf = ''
p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l.startsWith('{')) { try { lines.push(JSON.parse(l)) } catch { /* partial */ } } } })
let err = ''
p.stderr.on('data', (d) => { err += d })
const done = new Promise((r) => p.on('exit', () => r()))
await wait(1500) // sampler compile time
const picker = spawn(electron, ['.', '--mm-picker'], { cwd: repo, env, stdio: 'ignore' })
await done
spawnSync('taskkill', ['/PID', String(picker.pid), '/T', '/F'], { stdio: 'ignore' })
killOrphans()

try {
  if (!lines.length) console.log('sampler stderr:', err.slice(0, 600))
  const vis = (w) => w.vis && !w.cl && !w.min && w.w > 100
  const rows = lines.map((s) => ({ t: s.t, wins: s.w.filter(vis) })).filter((r) => r.wins.length)
  log('sampler produced samples with a visible app window', rows.length > 10, { samples: lines.length, withWindow: rows.length })
  const t0 = rows[0]?.t ?? 0
  // Splash: the small window (<= 600 px wide); picker: a larger one.
  const isSplash = (w) => w.w <= 600
  const splashRows = rows.filter((r) => r.wins.some(isSplash))
  const splashMs = splashRows.length ? splashRows.at(-1).t - splashRows[0].t : 0
  const first = rows[0]?.wins[0]
  log('first visible window is the splash (small)', !!first && isSplash(first), first)
  log('splash visible for >= 2000 ms (ms from first splash frame to last)', splashMs >= 1950, { splashMs, fromFirstWindowMs: splashRows[0] ? splashRows[0].t - t0 : null })
  const pickerRows = rows.filter((r) => r.wins.some((w) => !isSplash(w)))
  log('picker window appears after the splash', pickerRows.length > 0 && pickerRows[0].t >= splashRows[0]?.t + 1950, { pickerAtMs: pickerRows[0] ? pickerRows[0].t - t0 : null })
  // No gap: between the first window and the last sample with any window, every sample has a visible window.
  const lastT = rows.at(-1).t
  const gaps = lines.filter((s) => s.t >= t0 && s.t <= lastT && !s.w.some(vis)).length
  log('no gap (no sample without a visible window between splash and picker)', gaps === 0, { gaps })
  const pk = pickerRows[0]?.wins.find((w) => !isSplash(w))
  const sp = splashRows[0]?.wins.find(isSplash)
  log('picker window is larger than the splash', !!pk && !!sp && pk.w > sp.w && pk.ht > sp.ht, { pk: pk && [pk.w, pk.ht], sp: sp && [sp.w, sp.ht] })
  const lastRow = rows.at(-1)
  log('splash is gone once the picker has settled', !lastRow.wins.some(isSplash), { winsAtEnd: lastRow.wins.map((w) => [w.w, w.ht]) })
} catch (e) {
  log('check ran', false, String(e).slice(0, 300))
}
try { fs.rmSync(root, { recursive: true, force: true }) } catch { /* in use */ }
const failed = out.filter((x) => !x.pass).length
console.log(failed ? `${failed} FAILED` : `ALL PASS (${out.length})`, label)
process.exit(failed ? 1 : 0)
