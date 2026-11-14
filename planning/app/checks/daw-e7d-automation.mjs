// check: oneoff owner=daw-e7d-automation retire-after=never
// DAW-E7d cp4 in-app check (isolated test instance, startFresh = temp MM_DATA; project files only in the run's temp folders).
// The test-only Mirage Stub Gain VST3 (wet = 0.5 x dry) is scanned and inserted on an audio track playing a tone. Its slot menu
// "Automate dry/wet" creates the lane under the track; a double-click on the lane draws a ramp (1 -> about 0). The strip's
// automation mode button (mixer) and the track header button show one state. Mix as WAV renders twice through the real
// dialog: strip in Read (the ramp) and strip in Off (lane ignored: static fully wet). From the Off render w = 0.5 d, so the
// Read render must equal d + (w - d) * m(i) per sample with m = snapshotValueAt(the lane's compiled snapshot) (24-bit, <= 3 LSB).
// Screens: mixer + lane with the mode in Touch in all 7 themes at 1366x768, plus the open mode menu (Mirage).
// Needs: npm run build, npm run build:native. Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-e7d-automation.mjs
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { buildAutomationSnapshot, snapshotValueAt } = await import('../../../src/shared/music/automationSnapshot.ts')
const { TempoMap } = await import('../../../src/shared/music/timebase.ts')

const repo = process.cwd()
const stub = path.join(repo, 'native', 'audio-service', 'build', 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3')
const publicDocs = process.env.PUBLIC ? path.join(process.env.PUBLIC, 'Documents') : os.tmpdir()
const folder = path.join(publicDocs, 'MM Test VST3 E7d')
rmSync(folder, { recursive: true, force: true })
mkdirSync(folder, { recursive: true })
cpSync(stub, path.join(folder, 'MirageStubGain.vst3'), { recursive: true })

const dir = path.join(os.tmpdir(), 'mm-e7d')
rmSync(dir, { recursive: true, force: true })
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
const out = path.join(dir, 'mix.wav')
const outRead = path.join(dir, 'mix-read.wav')
const outOff = path.join(dir, 'mix-off.wav')
{
  const sr = 48000, frames = sr * 6
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) { const v = Math.round(Math.sin((2 * Math.PI * 220 * i) / sr) * 0.4 * 32767); buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4) }
  writeFileSync(wav, buf)
}

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 600)) }
const size = '1366x768'
const app = await startFresh({ port: 9441, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder, MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVE_WAV: out } })
const poll = async (body, n = 80) => { for (let i = 0; i < n; i++) { const v = await app.ev(body).catch(() => null); if (v) return v; await wait(200) } return null }
const menu = (top, re) => app.ev(`
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const t = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((e) => e.textContent.trim() === ${JSON.stringify(top)})
  if (!t) return 'no top menu'
  t.click(); await wait(300)
  const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => new RegExp(${JSON.stringify(re)}).test(e.textContent.trim()))
  if (!it) { const seen = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((e) => e.textContent.trim()); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'no item: ' + seen.join(' | ') }
  it.click(); await wait(500)
  return 'clicked'`, 15000)
const closeDialog = () => app.ev(`[...document.querySelectorAll('[role="dialog"] .ui-dialog-actions button')].find((b) => b.textContent.trim() === 'Close')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
const openSlots = async () => { await app.ev(`document.querySelector('[data-testid="mixer-chips"][data-plugins]')?.click(); return true`); return poll(`return !!document.querySelector('[data-testid="plugin-slots"]')`, 30) }
/** Opens a menu button inside `scope` and clicks the entry whose text matches. */
const pick = (scope, re) => app.ev(`
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const b = document.querySelector(${JSON.stringify(scope)} + ' button[aria-haspopup="menu"]')
  if (!b) return 'no menu button'
  b.click(); await wait(300)
  const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => new RegExp(${JSON.stringify(re)}).test(e.textContent.trim()))
  if (!it) { const seen = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((e) => e.textContent.trim()); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'no item: ' + seen.join(' | ') }
  it.click(); await wait(400)
  return 'clicked'`, 15000)
const modes = () => app.ev(`return { mixer: document.querySelector('[data-testid="mixer-automation-mode"]')?.dataset.mode ?? null, header: document.querySelector('[data-testid="arr-automation-mode"]')?.dataset.mode ?? null, text: document.querySelector('[data-testid="mixer-automation-mode"]')?.innerText.trim() ?? null }`)
// the recovery session carries the live project (written up to the autosave interval after an edit)
const music = (points) => poll(`const s = await window.api.getSession(); const m = s?.project?.music; const c = m?.automation?.find((x) => x.prop === 'pluginMix'); return c && c.points.length === ${points} ? m : null`, 450)
async function renderMix(copyTo) {
  rmSync(out, { force: true })
  await app.ev(`document.querySelector('[data-testid="export-mix-btn"]')?.click(); return true`)
  if (!(await poll(`return !!document.querySelector('[data-testid="render-mix-dialog"]')`, 30))) return { error: 'no dialog' }
  const before = await app.ev(`return (await window.api.jobs.list()).filter((j) => j.type === 'audio-render').length`)
  await app.ev(`document.querySelector('[data-testid="render-start"]').click(); return true`)
  let job = null
  for (let i = 0; i < 240; i++) {
    await wait(500)
    const jobs = await app.ev(`return (await window.api.jobs.list()).filter((j) => j.type === 'audio-render').map((j) => ({ id: j.id, status: j.status, error: j.error ?? null }))`)
    job = jobs.length > before ? jobs[jobs.length - 1] : null
    if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
  }
  if (job?.status === 'done' && existsSync(out)) copyFileSync(out, copyTo)
  return job
}
/** Left channel of a 24-bit PCM WAV as numbers in [-1, 1). */
function readLeft(file) {
  const b = readFileSync(file)
  let p = 12, fmt = null, data = null
  while (p + 8 <= b.length) {
    const id = b.toString('latin1', p, p + 4), n = b.readUInt32LE(p + 4)
    if (id === 'fmt ') fmt = { ch: b.readUInt16LE(p + 10), bits: b.readUInt16LE(p + 22) }
    if (id === 'data') { data = { at: p + 8, n: Math.min(n, b.length - p - 8) }; break }
    p += 8 + n + (n & 1)
  }
  if (!fmt || !data || fmt.bits !== 24) return { fmt, left: null }
  const frame = 3 * fmt.ch, frames = Math.floor(data.n / frame), left = new Float64Array(frames)
  for (let i = 0; i < frames; i++) left[i] = b.readIntLE(data.at + i * frame, 3) / 8388608
  return { fmt, left }
}
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  check('Add audio... (test pick) clicked', await app.ev(`const b = document.querySelector('[data-testid="music-empty-add-audio"]'); b?.click(); await new Promise((r) => setTimeout(r, 3500)); return !!b`))
  check('clip placed', await poll(`return document.querySelector('[data-testid="music-empty"]')?.dataset.state === 'content'`, 40))
  const m1 = await menu('Tools', '^Plugins')
  check('Tools > Plugins... opens', m1 === 'clicked' && await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`), m1)
  await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
  check('scan lists the stub', !!(await poll(`const r = [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].map((x) => x.innerText).find((x) => /Stub ?Gain/i.test(x)); return r && /\\bFound\\b/.test(r) ? r : null`, 150)))
  await closeDialog()
  check('Plugins dialog opens', await openSlots())
  const opts = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); return sel ? [...sel.options].map((o) => ({ v: o.value, t: o.textContent })) : null`)
  const row = (opts ?? []).find((o) => /Stub ?Gain/i.test(o.t))
  if (row) await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s.tagName === 'SELECT' ? s : s.querySelector('select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, ${JSON.stringify(row?.v ?? '')}); sel.dispatchEvent(new Event('change', { bubbles: true })); return true`)
  check('stub inserted, status ok', await poll(`return document.querySelector('[data-testid="plugin-slot"]')?.dataset.status === 'ok'`, 30))

  // cp3: the slot menu creates the dry/wet lane
  const auto = await pick('[data-testid="plugin-slot-menu"]', '^Automate dry/wet$')
  check('slot menu: Automate dry/wet', auto === 'clicked', auto)
  await closeDialog()
  check('dry/wet lane shown under the track', await poll(`return !!document.querySelector('[data-testid="arr-automation-lane"][data-prop="pluginMix"]')`, 30))

  // cp1: one mode for the mixer strip and the track header
  check('both buttons start in Read', JSON.stringify(await modes()) === JSON.stringify({ mixer: 'read', header: 'read', text: 'Read' }), await modes())
  const t1 = await pick('[data-testid="mixer-automation-mode"]', '^Touch$')
  const afterTouch = await modes()
  check('mixer strip menu -> Touch; the track header shows Touch', t1 === 'clicked' && afterTouch.mixer === 'touch' && afterTouch.header === 'touch', { t1, afterTouch })
  const t2 = await pick('[data-testid="arr-automation-mode"]', '^Read$')
  const afterRead = await modes()
  check('track header menu -> Read; the mixer strip shows Read', t2 === 'clicked' && afterRead.mixer === 'read' && afterRead.header === 'read', { t2, afterRead })

  // draw the ramp: double-click near the bottom of the lane, ahead of the first point
  const dbl = await app.ev(`
    const lane = document.querySelector('[data-testid="arr-automation-lane"][data-prop="pluginMix"]')
    const head = lane.querySelector('.arr-head').getBoundingClientRect()
    const r = lane.getBoundingClientRect()
    const x = head.right + 220, y = r.bottom - 3
    const el = document.elementFromPoint(x, y)
    el?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 2 }))
    await new Promise((res) => setTimeout(res, 600))
    return { tag: el?.tagName, cls: String(el?.className?.baseVal ?? el?.className ?? ''), diamonds: lane.querySelectorAll('[data-testid="kf-diamond"], .kf-diamond').length }`)
  const sec = await music(2)
  const lane = sec?.automation?.find((c) => c.prop === 'pluginMix')
  check('ramp drawn: two points, 1 -> about 0', lane?.points?.length === 2 && lane.points[0].v === 1 && lane.points[1].v < 0.2, { dbl, points: lane?.points })

  // Mix as WAV: Read (the ramp), then Off (lane ignored)
  const jr = await renderMix(outRead)
  check('Mix as WAV (Read) finished', jr?.status === 'done' && existsSync(outRead), jr)
  const off = await pick('[data-testid="mixer-automation-mode"]', '^Off$')
  check('mixer strip -> Off', off === 'clicked' && (await modes()).mixer === 'off', await modes())
  const jo = await renderMix(outOff)
  check('Mix as WAV (Off) finished', jo?.status === 'done' && existsSync(outOff), jo)
  if (existsSync(outRead) && existsSync(outOff) && lane) {
    const a = readLeft(outRead), b = readLeft(outOff)
    const tempo = new TempoMap({ tempo: sec.tempoMap, sig: sec.timeSigMap }, sec.sampleRate)
    const snap = buildAutomationSnapshot(sec, { gen: 0, tempo })
    const pts = snap.lanes.find((l) => l.kind === 'pluginMix')?.pts
    let bad = 0, first = -1, maxErr = 0, n = 0
    const LSB = 1 / 8388608
    if (a.left && b.left && pts) {
      n = Math.min(a.left.length, b.left.length)
      for (let i = 0; i < n; i++) {
        const w = b.left[i], d = 2 * w, m = Math.min(1, Math.max(0, snapshotValueAt(pts, i)))
        const err = Math.abs(a.left[i] - (d + (w - d) * m))
        if (err > maxErr) maxErr = err
        if (err > 3 * LSB) { bad++; if (first < 0) first = i }
      }
    }
    check('Read render = snapshotValueAt ramp per sample (24-bit, <= 3 LSB)', n > 48000 && bad === 0, { n, bad, first, maxErrLsb: maxErr / LSB, pts: pts?.slice(0, 9), fmt: a.fmt })
    const end = pts ? pts[pts.length - 3] : 0
    const at = (arr, i) => Math.abs(arr[i])
    const peak = (arr, from, len) => { let p = 0; for (let i = from; i < from + len && i < arr.length; i++) p = Math.max(p, at(arr, i)); return p }
    if (a.left && b.left) check('the ramp is audible: wet at the start, dry after it (twice the level)', Math.abs(peak(a.left, 0, 2400) / peak(b.left, 0, 2400) - 1) < 0.05 && Math.abs(peak(a.left, end + 4800, 4800) / peak(b.left, end + 4800, 4800) - 2) < 0.1, { start: peak(a.left, 0, 2400) / peak(b.left, 0, 2400), after: peak(a.left, end + 4800, 4800) / peak(b.left, end + 4800, 4800) })
  }

  // screens: the mode in Touch (accent) in all 7 themes, plus the open menu
  await pick('[data-testid="mixer-automation-mode"]', '^Touch$')
  await app.ev(`document.activeElement?.blur(); await new Promise((r) => setTimeout(r, 300)); return true`)
  const THEMES = [
    { id: 'mirage', skin: 'mirage', theme: 'dark' }, { id: 'studio', skin: 'studio', theme: 'dark' }, { id: 'hardware', skin: 'hardware', theme: 'dark' },
    { id: 'light', skin: 'mirage', theme: 'light' }, { id: 'gray', skin: 'gray', theme: 'dark' }, { id: 'pink', skin: 'pink', theme: 'dark' }, { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' },
  ]
  for (const t of THEMES) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : 'delete r.dataset.contrast'}; await new Promise((x) => setTimeout(x, 500)); return true`)
    await app.shot(path.join(shotsDir, `daw-e7d-automation-${t.id}-${size}.png`))
  }
  await app.ev(`const r = document.documentElement; r.dataset.skin = 'mirage'; r.dataset.theme = 'dark'; delete r.dataset.contrast; return true`)
  await app.ev(`document.querySelector('[data-testid="mixer-automation-mode"] button[aria-haspopup="menu"]')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.shot(path.join(shotsDir, `daw-e7d-automation-menu-mirage-${size}.png`))
  check('mode menu lists the six modes, Touch checked', await app.ev(`const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')]; return it.length === 6 && it.find((e) => e.getAttribute('aria-checked') === 'true')?.textContent.trim() === 'Touch'`))
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true`)
  check('app responsive', (await app.ev('return 1 + 1')) === 2)
} catch (error) {
  check('harness completed', false, { error: String(error?.stack ?? error) })
  await app.shot(path.join(shotsDir, 'daw-e7d-failure.png')).catch(() => {})
} finally {
  await app.stop()
  await wait(1000)
  try { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }) } catch (e) { console.log('NOTE test folder not removed yet:', String(e)) }
}
const failed = results.filter((r) => !r.pass)
console.log(`daw-e7d-automation: ${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
