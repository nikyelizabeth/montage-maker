// check: oneoff owner=QA-builtin-fx-song-journey-cpu-licences retire-after=never
// Journey: a musician with NO plugins mixes a song with built-in effects and exports it. Fresh isolated profile (temp MM_DATA),
// project files only in the run's temp work folder (never a shared fixture).
//   4 audio tracks + master: vocal = EQ ("Vocal presence") + compressor ("Vocal leveler"), drums = gate + saturation,
//   bus track = synced delay ("Quarter echo") + reverb ("Plate-ish"), master = true-peak limiter (-1 dBTP);
//   one automated EQ band (Show automation lane on the first EQ parameter); save, export the mix (24-bit WAV), reopen.
// Done when: export job succeeds (no 'Saved insert effects' refusal), exported true peak <= ceiling (+0.1 dB measurement
// tolerance of the 4x sinc estimate), reopen restores every insert and the automation lane.
// Run after `npm run build` and `npm run build:native`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/song-with-builtin-fx.mjs
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const dir = path.join(os.tmpdir(), 'mm-song-fx')
rmSync(dir, { recursive: true, force: true })
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'hot.wav')
const out = path.join(dir, 'mix.wav')
const kept = path.join(dir, 'mix-kept.wav')
const proj = path.join(dir, 'song-with-fx.montage.json')
{
  // 6 s stereo: a 220 Hz + 3.3 kHz tone pair with a click every 0.5 s, peak about -0.4 dBFS, so four of them summed are far above the ceiling
  const sr = 48000, frames = sr * 6
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const click = i % (sr / 2) < 40 ? 0.5 : 0
    const v = Math.max(-1, Math.min(1, Math.sin((2 * Math.PI * 220 * i) / sr) * 0.45 + Math.sin((2 * Math.PI * 3300 * i) / sr) * 0.3 + click))
    const s = Math.round(v * 0.95 * 32767)
    buf.writeInt16LE(s, 44 + i * 4); buf.writeInt16LE(s, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 700)) }
const size = '1366x768'
const app = await startFresh({ port: 9452, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVE_WAV: out, MM_TEST_SAVEAS_PATH: proj } })
const poll = async (body, n = 80) => { for (let i = 0; i < n; i++) { const v = await app.ev(body).catch(() => null); if (v) return v; await wait(200) } return null }
const esc = (sel) => app.ev(`document.querySelector(${JSON.stringify(sel)})?.closest('[role="dialog"]')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
/** Opens "Effects on <track>" for the strip at `index` (the master when index is 'master'). */
const openFx = async (index) => {
  const scope = index === 'master' ? '[data-testid="mixer-master"]' : `[data-testid="mixer-strip"]:nth-of-type(${index + 1})`
  const sel = await app.ev(`const strips = [...document.querySelectorAll(${JSON.stringify(index === 'master' ? '[data-testid="mixer-master"]' : '[data-testid="mixer-strip"]')})]; const s = strips[${index === 'master' ? 0 : index}]; if (!s) return null
    s.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const chip = s.querySelector('[data-testid="mixer-chip-add"]') ?? s.querySelector('[data-testid="mixer-chips"][data-plugins]') ?? s.querySelector('[data-testid="mixer-chips"]'); if (!chip) return 'no chip: ' + [...s.querySelectorAll('[data-testid]')].map((x) => x.dataset.testid).join(',')
    chip.focus?.(); chip.click(); for (let i = 0; i < 20 && !document.querySelector('[data-testid="strip-slots"]'); i++) await new Promise((r) => setTimeout(r, 150)); return !!document.querySelector('[data-testid="strip-slots"]') || 'clicked ' + chip.dataset.testid + ' dialogs=' + document.querySelectorAll('[role="dialog"]').length`)
  return { scope, opened: sel }
}
/** Adds an insert by its option label (type name or factory preset name) in the open Effects dialog. */
const addInsert = (label) => app.ev(`const s = document.querySelector('[data-testid="strip-slots"] [data-testid="insert-add"]'); if (!s) return 'no add select'
  const o = [...s.options].find((x) => x.textContent.trim() === ${JSON.stringify(label)}); if (!o) return 'no option: ' + [...s.options].map((x) => x.textContent.trim()).join(' | ')
  const before = document.querySelectorAll('[data-testid="strip-slots"] ol > li').length
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, o.value); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 700))
  return document.querySelectorAll('[data-testid="strip-slots"] ol > li').length - before`)
/** Project music section from the live session. */
const summary = (m) => (m ? { tracks: m.tracks.map((t) => ({ name: t.name, inserts: (t.inserts ?? []).map((i) => i.type) })), master: (m.master?.inserts ?? []).map((i) => i.type), lanes: (m.automation ?? []).filter((c) => c.prop === 'insertParam' || c.prop === 'insertMix').map((c) => ({ prop: c.prop, key: c.param?.key ?? null, target: c.target })) } : null)
/** Save button (the Save As dialog is answered by MM_TEST_SAVEAS_PATH) then the saved file's music section. */
const saveAndRead = async () => {
  rmSync(proj, { force: true })
  const btn = await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => /^Save\\b/.test(x.textContent.trim()) || /^Save\\b/.test(x.getAttribute('aria-label') ?? '')); b?.click(); await new Promise((r) => setTimeout(r, 3000)); return b ? (b.textContent.trim() || b.getAttribute('aria-label')) : null`)
  if (!existsSync(proj)) {
    const m = await app.ev(`const wait = (ms) => new Promise((r) => setTimeout(r, ms))
      const t = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((e) => e.textContent.trim() === 'File'); if (!t) return 'no File menu'
      t.click(); await wait(400)
      const items = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((e) => e.textContent.trim())
      const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => /^Save( as)?\\b/i.test(e.textContent.trim()))
      if (!it) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'no Save item: ' + items.join(' | ') }
      it.click(); await wait(3000); return 'menu: ' + it.textContent.trim()`, 20000)
    console.log('NOTE save fallback:', JSON.stringify({ btn, m }))
  }
  if (!existsSync(proj)) return null
  try { return summary(JSON.parse(readFileSync(proj, 'utf8')).music) } catch (e) { return { error: String(e) } }
}
/** The chain of each strip as the open app shows it (types in the Effects dialog). */
const uiChains = async () => {
  const res = {}
  for (const who of [0, 1, 2, 'master']) {
    await openFx(who)
    res[who] = await app.ev(`return [...document.querySelectorAll('[data-testid="strip-slots"] [data-testid="insert-item"]')].map((x) => x.dataset.insertType)`)
    await esc('[data-testid="strip-slots"]')
  }
  return res
}

/** Peak of a 24-bit WAV (any channel count): sample peak and a 4x windowed-sinc true-peak estimate, in dBFS. */
function measure(file) {
  const b = readFileSync(file)
  let p = 12, fmt = null, data = null
  while (p + 8 <= b.length) {
    const id = b.toString('latin1', p, p + 4), n = b.readUInt32LE(p + 4)
    if (id === 'fmt ') fmt = { ch: b.readUInt16LE(p + 10), rate: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) }
    if (id === 'data') { data = { at: p + 8, n: Math.min(n, b.length - p - 8) }; break }
    p += 8 + n + (n & 1)
  }
  if (!fmt || !data || fmt.bits !== 24) return { fmt, error: 'not 24-bit PCM' }
  const frame = 3 * fmt.ch, frames = Math.floor(data.n / frame)
  const taps = 16 // sinc half-width in input samples, 4 phases
  const kernel = []
  for (let ph = 1; ph < 4; ph++) {
    const k = []
    for (let j = -taps + 1; j <= taps; j++) { const x = j - ph / 4; const sinc = Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x); const w = 0.5 + 0.5 * Math.cos((Math.PI * x) / taps); k.push(sinc * w) }
    kernel.push(k)
  }
  let sample = 0, tp = 0
  for (let c = 0; c < fmt.ch; c++) {
    const x = new Float64Array(frames)
    for (let i = 0; i < frames; i++) x[i] = b.readIntLE(data.at + i * frame + c * 3, 3) / 8388608
    for (let i = 0; i < frames; i++) {
      sample = Math.max(sample, Math.abs(x[i]))
      tp = Math.max(tp, Math.abs(x[i]))
      for (let ph = 0; ph < 3; ph++) {
        let acc = 0
        const k = kernel[ph]
        for (let j = 0; j < k.length; j++) { const idx = i + (j - taps + 1); if (idx >= 0 && idx < frames) acc += x[idx] * k[j] }
        tp = Math.max(tp, Math.abs(acc))
      }
    }
  }
  const db = (v) => (v > 0 ? +(20 * Math.log10(v)).toFixed(3) : -Infinity)
  return { fmt, frames, seconds: +(frames / fmt.rate).toFixed(2), samplePeakDb: db(sample), truePeakDb: db(tp) }
}

async function renderMix() {
  rmSync(out, { force: true })
  await app.ev(`document.querySelector('[data-testid="export-mix-btn"]')?.click(); return true`)
  if (!(await poll(`return !!document.querySelector('[data-testid="render-mix-dialog"]')`, 30))) return { error: 'no dialog' }
  const dialog = await app.ev(`return document.querySelector('[data-testid="render-mix-dialog"]')?.innerText.replace(/\\s+/g, ' ').slice(0, 400)`)
  const before = await app.ev(`return (await window.api.jobs.list()).filter((j) => j.type === 'audio-render').length`)
  await app.ev(`document.querySelector('[data-testid="render-start"]').click(); return true`)
  let job = null
  for (let i = 0; i < 240; i++) {
    await wait(500)
    const jobs = await app.ev(`return (await window.api.jobs.list()).filter((j) => j.type === 'audio-render').map((j) => ({ id: j.id, status: j.status, error: j.error ?? null }))`)
    job = jobs.length > before ? jobs[jobs.length - 1] : null
    if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
  }
  if (job?.status === 'done' && existsSync(out)) copyFileSync(out, kept)
  return { job, dialog }
}

try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  // four audio tracks: each "Add audio..." (test pick) places the same hot clip
  await app.ev(`document.querySelector('[data-testid="music-empty-add-audio"]')?.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  for (let i = 1; i < 4; i++) {
    await app.ev(`const b = document.querySelector('[data-testid="music-add-audio"]') ?? [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Add audio...'); b?.click(); await new Promise((r) => setTimeout(r, 3000)); return !!b`)
  }
  const strips = await app.ev(`return document.querySelectorAll('[data-testid="mixer-strip"]').length`)
  check('4 audio tracks with the hot clip in the mixer', strips >= 4, { strips })
  await app.shot(path.join(shotsDir, `song-fx-1-tracks-${size}.png`))

  // Master limiter first, alone: the four hot clips summed are about +11 dB over the ceiling (stress measurement, see below).
  const masterStep = { who: 'master', name: 'master', add: ['Master limiter -1 dBTP'] }
  const plan = [
    { who: 0, name: 'vocal', add: ['Vocal presence (parametric)', 'Vocal leveler'] },
    { who: 1, name: 'drums', add: ['Noise gate (drums)', 'Gentle warmth'] },
    { who: 2, name: 'bus', add: ['Quarter echo', 'Plate-ish'] }
  ]
  const runStep = async (step) => {
    const o = await openFx(step.who)
    check(`Effects dialog opens for ${step.name}`, o.opened === true, o)
    for (const label of step.add) {
      const added = await addInsert(label)
      check(`${step.name}: add "${label}"`, added === 1, added)
      if (step.who === 0 && label === 'Vocal presence (parametric)') {
        // a preset is added closed: open its editor first
        await app.ev(`document.querySelector('[data-testid="insert-item"][data-insert-type="parametricEq"] [data-testid="insert-open"]')?.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
        // one automated EQ band: "Show automation lane" on the first parameter of the open editor (Shift+F10 menu)
        const lane = await app.ev(`const k = document.querySelector('[data-testid="fx-editor"] [data-testid="fx-param"] [role="slider"]'); if (!k) return 'no editor knob'; k.scrollIntoView({ block: 'nearest' }); k.focus()
          k.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 500))
          const it = [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].find((x) => x.textContent.trim() === 'Show automation lane'); if (!it) return 'no item: ' + [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((x) => x.textContent.trim()).join(' | ')
          it.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
        check('vocal EQ: Show automation lane', lane === true, lane)
        await app.shot(path.join(shotsDir, `song-fx-2-vocal-eq-lane-${size}.png`))
      }
    }
    if (step.who === 'master') await app.shot(path.join(shotsDir, `song-fx-3-master-limiter-${size}.png`))
    await esc('[data-testid="strip-slots"]')
  }
  await runStep(masterStep)
  {
    const s = await renderMix()
    const m = existsSync(kept) ? measure(kept) : null
    // STRESS (informational, reported as a finding when it fails): the limiter alone against a +11 dB overload
    console.log(m && m.truePeakDb <= -0.9 ? 'INFO' : 'FINDING', 'stress: master limiter alone, hot sum ->', JSON.stringify({ job: s.job?.status, ...m }))
    check('stress export (master limiter only) succeeds', s.job?.status === 'done', s.job)
    rmSync(kept, { force: true })
  }
  for (const step of plan) await runStep(step)

  await app.shot(path.join(shotsDir, `song-fx-4-mixer-${size}.png`))
  const before = await saveAndRead()
  check('chains as planned', JSON.stringify(before?.tracks?.slice(0, 3).map((t) => t.inserts)) === JSON.stringify([['parametricEq', 'compressor'], ['gate', 'saturation'], ['delay', 'reverb']]) && JSON.stringify(before.master) === JSON.stringify(['limiter']), before)
  check('automation lane on the EQ is in the saved project', (before?.lanes ?? []).some((l) => l.prop === 'insertParam'), before?.lanes)

  // export the mix
  const r = await renderMix()
  check('export mix succeeds (no "Saved insert effects" refusal)', r.job?.status === 'done' && !/Saved insert effects/i.test(r.job?.error ?? '') && existsSync(kept), r)
  if (existsSync(kept)) {
    const m = measure(kept)
    const ceiling = -1
    check(`exported true peak <= ${ceiling} dBTP (+0.1 dB estimate tolerance)`, m.truePeakDb <= ceiling + 0.1, m)
    check('export is not silent (peak above -30 dBFS)', m.samplePeakDb > -30, m)
  }
  await app.shot(path.join(shotsDir, `song-fx-5-exported-${size}.png`))

  // reopen the saved project
  await app.open(proj, { music: true })
  await wait(2000)
  const chains = await uiChains()
  check('reopen restores every insert (Effects dialogs)', JSON.stringify(Object.values(chains)) === JSON.stringify([['parametricEq', 'compressor'], ['gate', 'saturation'], ['delay', 'reverb'], ['limiter']]), chains)
  // the lane: the recovery session carries the reopened project once autosave has written it
  const lanes = await poll(`const s = await window.api.getSession(); const m = s?.project?.music; if (!m) return null; return (m.automation ?? []).filter((c) => c.prop === 'insertParam').map((c) => c.param?.key)`, 600)
  check('reopen restores the automation lane', Array.isArray(lanes) && lanes.length === (before?.lanes ?? []).filter((l) => l.prop === 'insertParam').length && lanes.length > 0, lanes)
  await app.shot(path.join(shotsDir, `song-fx-6-reopened-${size}.png`))
} catch (error) {
  check('harness completed', false, { error: String(error) })
  await app.shot(path.join(shotsDir, 'song-fx-failure.png')).catch(() => {})
} finally {
  await app.stop()
}
const failed = results.filter((r) => !r.pass)
console.log(`song-with-builtin-fx: ${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
