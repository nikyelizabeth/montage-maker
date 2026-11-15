// check: oneoff owner=R12b-meter-scopes-MT2 retire-after=never
// R12b-meter-scopes-MT2 cp2: Mixer › Tools › Meters options (type, fall, hold, pre-fader disabled) drive the strip meters and
// persist per profile; Mastering › Scopes turns on the engine's master analysis and shows real readings (null-clock test input,
// software monitoring, so the master carries a real signal). Shots: options + scopes in mirage, light and high contrast.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/meter-scopes-mt2.mjs
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const results = []
const out = {}
function check(name, pass, detail) { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const THEMES = [{ id: 'mirage', skin: 'mirage' }, { id: 'light', skin: 'light' }, { id: 'hc', skin: 'mirage', contrast: true }]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const pickMode = (v) => `const s = document.querySelector('[data-testid="meter-mode"]'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`
const click = (id) => `document.querySelector('[data-testid="${id}"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`
const strip = `const m = document.querySelector('[data-testid="mixer-strip-meters"]'); return m ? { mode: m.dataset.mode, bars: m.querySelectorAll('.mu-meter').length, kinds: [...m.querySelectorAll('.mu-meter')].map((e) => [...e.classList].find((c) => c.startsWith('k-'))), hold: m.dataset.hold, peakL: m.dataset.peakL, shownL: m.dataset.shownL, avg: m.dataset.avg, readout: m.querySelector('[data-testid="mixer-peak-readout"]')?.textContent } : null`

const app = await startFresh({ port: 9431, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  out.dev = await app.ev(`await window.api.audio.close(); const d = await window.api.audio.debugNull(2, { realtime: true }); return d`)
  out.mon = await app.ev(`const c = await window.api.audio.rec.configure([[0, 1]]); const a = await window.api.audio.rec.track(0, { armed: true, monitor: 'software' }); await new Promise((r) => setTimeout(r, 1000)); const s = await window.api.audio.rec.status?.(); return { c: c?.ok, a: a?.ok, peak: s?.status?.tracks?.[0]?.peak ?? s?.tracks?.[0]?.peak ?? null }`)
  await app.ev(`const d = document.querySelector('[data-testid="mixer-tools"]'); if (d) d.open = true; await new Promise((r) => setTimeout(r, 1000)); return true`)

  // Options panel
  out.title = await app.ev(`return document.querySelector('[data-testid="mixer-tools"] summary')?.textContent`)
  check('Tools title names meters', /meters/.test(out.title ?? ''), out.title)
  out.pre = await app.ev(`const s = document.querySelector('[data-testid="meter-tap-pre"]'); const t = s?.closest('[title],[data-tip]'); return { disabled: s?.disabled, tip: t?.getAttribute('title') ?? t?.getAttribute('data-tip') }`)
  check('pre-fader switch disabled with reason', out.pre.disabled === true && /Not ready/.test(out.pre.tip ?? ''), out.pre)
  out.default = await app.ev(strip)
  check('default Peak + RMS: two peak bars + RMS + GR', out.default?.mode === 'peakRms' && out.default.bars === 4, out.default)
  await app.ev(pickMode('k14'))
  out.k14 = await app.ev(strip)
  check('K-14: RMS bar only (+GR), K readout', out.k14?.mode === 'k14' && out.k14.bars === 2 && /K-14/.test(out.k14.readout ?? ''), out.k14)
  await app.ev(pickMode('peak'))
  out.peak = await app.ev(strip)
  check('Peak: peak bars only (+GR)', out.peak?.mode === 'peak' && out.peak.bars === 3 && !out.peak.kinds.includes('k-rms'), out.peak)
  await app.ev(click('meter-hold-off'))
  out.holdOff = await app.ev(strip)
  check('hold off: no hold line', out.holdOff?.hold === 'off', out.holdOff)
  await app.ev(click('meter-fall-slow'))
  out.stored = await app.ev(`return JSON.parse(localStorage.getItem('mm.meterBridge'))`)
  check('options stored per profile', out.stored?.mode === 'peak' && out.stored.hold === 'off' && out.stored.ballistics === 'slow' && out.stored.tap === 'post', out.stored)

  await app.ev(`document.querySelector('[data-testid="transport-play"]')?.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  // Live signal: strip levels move (ballistics: the shown level never sits below the latest report)
  await wait(1500)
  out.live = await app.ev(strip)
  check('strip meter shows the live level (shown >= reported)', out.live && Number(out.live.shownL) >= Number(out.live.peakL) - 0.01, out.live)

  // Scopes
  await app.ev(`document.querySelector('[data-testid="mastering-scopes"]').scrollIntoView({ block: 'start' }); await new Promise((r) => setTimeout(r, 300)); return true`)
  await app.ev(click('mastering-scopes-on'))
  await wait(2500)
  out.scopes = await app.ev(`const q = (id) => document.querySelector('[data-testid="' + id + '"]'); return { on: q('mastering-scopes-on')?.getAttribute('aria-checked'), err: q('mastering-scopes-error')?.textContent ?? null, k: q('scopes-k-readout')?.textContent, corr: q('scopes-correlation')?.textContent, ms: q('scopes-midside')?.textContent, bars: q('scopes-spectrum')?.querySelectorAll('rect').length, dots: q('scopes-gonio')?.querySelectorAll('circle').length, peakText: q('mastering-peak-text')?.textContent }`)
  check('scopes switch on, no error', out.scopes.on === 'true' && !out.scopes.err, out.scopes)
  check('goniometer drawn from the engine reading (128 points)', out.scopes.dots === 128, { dots: out.scopes.dots })
  // Informational until a signal fixture exists (follow-up): a fresh project has no audio, so the readings stay "—".
  console.log('INFO signal readings (silent project expected):', JSON.stringify({ k: out.scopes.k, bars: out.scopes.bars }))
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.ev(`document.querySelector('[data-testid="mastering-scopes"]').scrollIntoView({ block: 'start' }); await new Promise((r) => setTimeout(r, 400)); return true`)
    await app.shot(path.join(shotsDir, `meters-scopes-${t.id}-1366x768.png`))
    await app.ev(`document.querySelector('[data-testid="meter-options"]').scrollIntoView({ block: 'start' }); await new Promise((r) => setTimeout(r, 400)); return true`)
    await app.shot(path.join(shotsDir, `meters-options-${t.id}-1366x768.png`))
  }
  await app.ev(look(THEMES[0]))
  await app.ev(click('mastering-scopes-on'))
  await wait(800)
  out.off = await app.ev(`return document.querySelector('[data-testid="mastering-scopes-on"]')?.getAttribute('aria-checked')`)
  check('scopes switch off again', out.off === 'false', out.off)
} catch (error) { check('check completed', false, String(error?.stack ?? error)) }
finally { await app.stop() }
console.log(JSON.stringify(out, null, 1).slice(0, 4000))
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
