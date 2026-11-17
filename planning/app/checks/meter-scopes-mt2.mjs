// check: oneoff owner=R12b-meter-prefader-signal retire-after=never
// R12b meters with a real signal: an audio track plays a generated multi-tone WAV (temp copy, never a shared fixture) through
// the null device to the master. Asserts: Pre-fader switch disabled with a reason until the engine reports pre levels, then
// enabled; strip meter shownL >= peakL; with the fader at -12 dB pre-fader reads ~12 dB above post-fader; Mastering scopes show a
// K-meter number, more than one spectrum band, a correlation number; Ctrl K finds Meter options and Mastering: loudness and scopes.
// Shots: options + scopes in mirage, light and high contrast (live values).
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/meter-scopes-mt2.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

// 40 s stereo 16-bit 48 kHz: 220 Hz + 1 kHz + 6 kHz (several 1/3-octave bands), right channel slightly different (not mono).
const dir = path.join(os.tmpdir(), 'mm-meter-signal')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'multitone.wav')
{
  const sr = 48000
  const frames = sr * 40
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const t = i / sr
    const l = 0.3 * Math.sin(2 * Math.PI * 220 * t) + 0.15 * Math.sin(2 * Math.PI * 1000 * t) + 0.08 * Math.sin(2 * Math.PI * 6000 * t)
    const r = 0.3 * Math.sin(2 * Math.PI * 220 * t + 0.4) + 0.12 * Math.sin(2 * Math.PI * 1000 * t) + 0.08 * Math.sin(2 * Math.PI * 6000 * t + 1)
    buf.writeInt16LE(Math.round(l * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(r * 32767), 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const results = []
const out = {}
function check(name, pass, detail) { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const THEMES = [{ id: 'mirage', skin: 'mirage' }, { id: 'light', skin: 'light' }, { id: 'hc', skin: 'mirage', contrast: true }]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const pickMode = (v) => `const s = document.querySelector('[data-testid="meter-mode"]'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`
const click = (id) => `document.querySelector('[data-testid="${id}"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`
const strip = `const m = document.querySelector('[data-testid="mixer-strip-meters"]'); return m ? { mode: m.dataset.mode, tap: m.dataset.tap, bars: m.querySelectorAll('.mu-meter').length, kinds: [...m.querySelectorAll('.mu-meter')].map((e) => [...e.classList].find((c) => c.startsWith('k-'))), hold: m.dataset.hold, peakL: m.dataset.peakL, prePeakL: m.dataset.prePeakL, shownL: m.dataset.shownL, avg: m.dataset.avg, readout: m.querySelector('[data-testid="mixer-peak-readout"]')?.textContent } : null`
const preSwitch = `const s = document.querySelector('[data-testid="meter-tap-pre"]'); const t = s?.closest('[title],[data-tip]'); return { disabled: s?.disabled, checked: s?.getAttribute('aria-checked') ?? String(s?.checked), tip: t?.getAttribute('title') ?? t?.getAttribute('data-tip') }`
const typedDb = (value) => `const s = document.querySelector('[data-testid="mixer-db"]').closest('[data-testid="mixer-strip"]'); s.querySelector('[data-testid="mixer-db"]').click(); await new Promise((r) => setTimeout(r, 400));
  const i = document.querySelector('[data-testid="mixer-db-input"]'); if (!i) return false; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(value)}); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`
const ctrlK = (q) => `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 500));
  const inp = document.querySelector('[role="dialog"] input, [role="combobox"]'); if (!inp) return 'no search';
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, ${JSON.stringify(q)}); inp.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 400));
  return [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.trim()).slice(0, 6)`
const escape = `document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`
const num = (s) => (s === undefined || s === null || s === '' ? NaN : Number(s))

const app = await startFresh({ port: 9431, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: '1366x768' } })
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  // Null device: real-time clock, no sound out of the PC's speakers.
  out.dev = await app.ev(`await window.api.audio.close(); const d = await window.api.audio.debugNull(2, { realtime: true }); return d`)
  await app.ev(`const b = document.querySelector('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]'); b?.click(); await new Promise((r) => setTimeout(r, 3500)); return !!b`)
  out.strips = await app.ev(`return document.querySelectorAll('[data-testid="mixer-strip"]').length`)
  check('audio track with a mixer strip', out.strips >= 1, out.strips)
  await app.ev(`const d = document.querySelector('[data-testid="mixer-tools"]'); if (d) d.open = true; await new Promise((r) => setTimeout(r, 1000)); return true`)

  // Options panel before any report: pre-fader not offered yet (fresh profile).
  out.title = await app.ev(`return document.querySelector('[data-testid="mixer-tools"] summary')?.textContent`)
  check('Tools title names meters', /meters/i.test(out.title ?? ''), out.title)
  out.preBefore = await app.ev(preSwitch)
  check('pre-fader switch disabled with a reason before the engine reported pre levels', out.preBefore.disabled === true && /play the song once/i.test(out.preBefore.tip ?? ''), out.preBefore)
  out.default = await app.ev(strip)
  check('default Peak + RMS: two peak bars + RMS + GR', out.default?.mode === 'peakRms' && out.default.bars === 4, out.default)
  await app.ev(pickMode('k14'))
  out.k14 = await app.ev(strip)
  check('K-14: RMS bar only (+GR), K readout', out.k14?.mode === 'k14' && out.k14.bars === 2 && /K-14/.test(out.k14.readout ?? ''), out.k14)
  await app.ev(pickMode('peakRms'))

  // Live signal
  await app.ev(`document.querySelector('[data-testid="transport-play"]')?.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  await wait(2000)
  out.live = await app.ev(strip)
  check('strip meter shows a live level', num(out.live?.peakL) > -30, out.live)
  check('strip meter shownL >= peakL (ballistics never below the report)', num(out.live?.shownL) >= num(out.live?.peakL) - 0.01, out.live)
  out.preAfter = await app.ev(preSwitch)
  check('pre-fader switch enabled once the engine reported pre levels', out.preAfter.disabled === false, out.preAfter)
  check('engine reports pre-fader levels', Number.isFinite(num(out.live?.prePeakL)), out.live?.prePeakL)

  // Fader at -12 dB: post drops 12 dB, pre stays; with the tap on Pre-fader the strip shows the pre level.
  await app.ev(typedDb('-12'))
  await app.ev(click('meter-tap-pre'))
  await wait(2000)
  out.fader12 = await app.ev(strip)
  const diff = num(out.fader12?.prePeakL) - num(out.fader12?.peakL)
  check('fader -12 dB: pre-fader reads 12 dB above post-fader (±0.5)', Math.abs(diff - 12) <= 0.5, { diff, ...out.fader12 })
  check('Pre-fader tap: strip bars and peak readout show the pre level', out.fader12?.tap === 'pre' && num(out.fader12?.shownL) >= num(out.fader12?.prePeakL) - 0.01 && Math.abs(parseFloat(out.fader12?.readout ?? '') - num(out.fader12?.prePeakL)) <= 1, out.fader12)
  out.stored = await app.ev(`return { opts: JSON.parse(localStorage.getItem('mm.meterBridge')), pre: localStorage.getItem('mm.meterBridge.preFader') }`)
  check('options + capability stored per profile', out.stored?.opts?.tap === 'pre' && out.stored.pre === '1', out.stored)

  // Scopes with the live master
  await app.ev(`document.querySelector('[data-testid="mastering-scopes"]').scrollIntoView({ block: 'start' }); await new Promise((r) => setTimeout(r, 300)); return true`)
  await app.ev(click('mastering-scopes-on'))
  await wait(3000)
  const readScopes = `const q = (id) => document.querySelector('[data-testid="' + id + '"]'); return { on: q('mastering-scopes-on')?.getAttribute('aria-checked'), err: q('mastering-scopes-error')?.textContent ?? null, k: q('scopes-k-readout')?.textContent, corr: q('scopes-correlation')?.dataset.value, corrText: q('scopes-correlation')?.textContent, ms: q('scopes-midside')?.textContent, bands: Math.max(0, (q('scopes-spectrum')?.querySelectorAll('rect').length ?? 0) - 1), dots: q('scopes-gonio')?.querySelectorAll('circle').length }`
  out.scopes = await app.ev(readScopes)
  check('scopes switch on, no error', out.scopes.on === 'true' && !out.scopes.err, out.scopes)
  check('K-meter shows a number', /K-14 [+-]?\d/.test(out.scopes.k ?? ''), out.scopes.k)
  check('spectrum draws more than one band', out.scopes.bands > 1, out.scopes.bands)
  check('correlation is a number', out.scopes.corr !== undefined && out.scopes.corr !== '' && Number.isFinite(Number(out.scopes.corr)), out.scopes.corrText)
  check('goniometer drawn from the engine reading', out.scopes.dots > 0, out.scopes.dots)

  // Ctrl K
  out.cmdMeters = await app.ev(ctrlK('meter options'))
  check('Ctrl K finds Meter options', Array.isArray(out.cmdMeters) && out.cmdMeters.some((c) => /meter options/i.test(c)), out.cmdMeters)
  await app.ev(escape)
  out.cmdScopes = await app.ev(ctrlK('loudness and scopes'))
  check('Ctrl K finds Mastering: loudness and scopes', Array.isArray(out.cmdScopes) && out.cmdScopes.some((c) => /loudness and scopes/i.test(c)), out.cmdScopes)
  // Run it: the scopes switch turns off, the reading clears.
  await app.ev(`const o = [...document.querySelectorAll('[role="option"]')].find((x) => /loudness and scopes/i.test(x.textContent)); o?.click(); await new Promise((r) => setTimeout(r, 1000)); return !!o`)
  out.viaCmd = await app.ev(`return document.querySelector('[data-testid="mastering-scopes-on"]')?.getAttribute('aria-checked')`)
  check('Ctrl K Mastering: loudness and scopes toggles the analysis off', out.viaCmd === 'false', out.viaCmd)
  await app.ev(`const o = document.querySelector('[data-testid="mastering-scopes-on"]'); o?.click(); await new Promise((r) => setTimeout(r, 2500)); return true`)

  // Shots: no lingering focus tooltip; the section heading a little below the panel's top edge.
  const showSection = (id) => `document.activeElement?.blur?.(); document.body.dispatchEvent(new MouseEvent('mousemove', { clientX: 5, clientY: 700, bubbles: true }));
    const el = document.querySelector('[data-testid="${id}"]'); el.scrollIntoView({ block: 'start' });
    let p = el.parentElement; while (p && p.scrollHeight <= p.clientHeight) p = p.parentElement; if (p) p.scrollTop -= 24;
    await new Promise((r) => setTimeout(r, 700)); return true`
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.ev(showSection('mastering-scopes'))
    await app.shot(path.join(shotsDir, `meters-scopes-${t.id}-1366x768.png`))
    await app.ev(showSection('meter-options'))
    await app.shot(path.join(shotsDir, `meters-options-${t.id}-1366x768.png`))
  }
  out.scopesLate = await app.ev(readScopes)
  check('scopes still live during the shots', /K-14 [+-]?\d/.test(out.scopesLate.k ?? '') && out.scopesLate.bands > 1, out.scopesLate)
  await app.ev(look(THEMES[0]))
  await app.ev(`document.querySelector('[data-testid="transport-play"]')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  await app.ev(click('mastering-scopes-on'))
  await wait(800)
  out.off = await app.ev(`return document.querySelector('[data-testid="mastering-scopes-on"]')?.getAttribute('aria-checked')`)
  check('scopes switch off again', out.off === 'false', out.off)
} catch (error) { check('check completed', false, String(error?.stack ?? error)) }
finally { await app.stop() }
console.log(JSON.stringify(out, null, 1).slice(0, 4000))
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
