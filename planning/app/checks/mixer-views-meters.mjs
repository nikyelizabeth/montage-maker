// check: oneoff owner=R12b-mixer-views-meters retire-after=never
// Meter-bridge loudness card + saved mixer views. An audio track plays a generated multi-tone WAV (temp copy) through the null
// device. Asserts: the LUFS card shows "—" and no live state before the analysis runs; Measure turns on the same analysis as
// Mixer > Tools > Scopes; with signal the card shows M/S/I/TP numbers that agree with the Mastering panel's integrated reading;
// a saved view (narrow strips + K-14 meters + loudness card off) is recalled exactly after changing the mixer back, the Views
// button names the active view, the list survives in the profile, Delete removes it. Shots: card + Views menu in 3 themes.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mixer-views-meters.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const dir = path.join(os.tmpdir(), 'mm-mixer-views-signal')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'multitone.wav')
{
  const sr = 48000
  const frames = sr * 60
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const t = i / sr
    const l = 0.3 * Math.sin(2 * Math.PI * 220 * t) + 0.15 * Math.sin(2 * Math.PI * 1000 * t)
    const r = 0.3 * Math.sin(2 * Math.PI * 220 * t + 0.4) + 0.12 * Math.sin(2 * Math.PI * 1000 * t)
    buf.writeInt16LE(Math.round(l * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(r * 32767), 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const results = []
const out = {}
function check(name, pass, detail) { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const THEMES = [{ id: 'mirage', skin: 'mirage' }, { id: 'light', skin: 'light' }, { id: 'hc', skin: 'mirage', contrast: true }]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const click = (id) => `const e = document.querySelector('[data-testid="${id}"]'); if (!e) return false; e.click(); await new Promise((r) => setTimeout(r, 500)); return true`
const card = `const c = document.querySelector('[data-testid="mixer-loudness"]'); if (!c) return null; const v = (id) => c.querySelector('[data-testid="mixer-loudness-' + id + '"] dd')?.textContent ?? null;
  const b = c.getBoundingClientRect(); return { live: c.dataset.live, target: c.dataset.target, m: v('momentary'), s: v('short'), i: v('integrated'), lra: v('lra'), tp: v('truepeak'), delta: c.querySelector('[data-testid="mixer-loudness-delta"]')?.textContent, spoken: c.querySelector('[data-testid="mixer-loudness-spoken"]')?.textContent, w: b.width, right: b.right, vw: innerWidth }`
const openViews = `const d = document.querySelector('[data-testid="mixer-views"]'); if (!d.open) d.querySelector('summary').click(); await new Promise((r) => setTimeout(r, 700)); return d.open`
const closeViews = `const d = document.querySelector('[data-testid="mixer-views"]'); if (d.open) d.querySelector('summary').click(); await new Promise((r) => setTimeout(r, 400)); return !d.open`
const typeName = (v) => `const i = document.querySelector('[data-testid="mixer-view-name"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(v)}); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return i.value`
const pickMode = (v) => `const s = document.querySelector('[data-testid="meter-mode"]'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`
const state = `return { wide: document.querySelector('[data-testid="mixer"]').dataset.wide, mode: document.querySelector('[data-testid="meter-mode"]')?.value, card: !!document.querySelector('[data-testid="mixer-loudness"]'), summary: document.querySelector('[data-testid="mixer-views"] > summary')?.textContent.trim(), items: [...document.querySelectorAll('[data-testid="mixer-view-item"]')].map((li) => ({ name: li.querySelector('.mixsnap-name')?.textContent, active: li.dataset.active })), stored: JSON.parse(localStorage.getItem('mm.mixerViews') ?? 'null') }`
const num = (s) => (s === null || s === undefined || s === '—' ? NaN : Number(s))

const app = await startFresh({ port: 9433, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: '1366x768' } })
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  out.dev = await app.ev(`await window.api.audio.close(); const d = await window.api.audio.debugNull(2, { realtime: true }); return d`)
  await app.ev(`const b = document.querySelector('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]'); b?.click(); await new Promise((r) => setTimeout(r, 3500)); return !!b`)
  out.strips = await app.ev(`return document.querySelectorAll('[data-testid="mixer-strip"]').length`)
  check('audio track with a mixer strip', out.strips >= 1, out.strips)
  await app.ev(`const d = document.querySelector('[data-testid="mixer-tools"]'); if (d) d.open = true; await new Promise((r) => setTimeout(r, 800)); return true`)

  // 1. Loudness card before any analysis: nothing invented.
  out.before = await app.ev(card)
  check('loudness card beside the Master strip, not live, every value "—"', out.before && out.before.live === 'false' && [out.before.m, out.before.s, out.before.i, out.before.lra, out.before.tp].every((x) => x === '—') && out.before.delta === '-14 LUFS', out.before)
  check('card inside the window', out.before && out.before.right <= out.before.vw, out.before)

  // 2. Live: play + Measure (runs the same analysis as Tools > Scopes).
  await app.ev(`document.querySelector('[data-testid="transport-play"]')?.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  await app.ev(click('mixer-loudness-measure'))
  await wait(5000)
  out.scopesOn = await app.ev(`return document.querySelector('[data-testid="mastering-scopes-on"]')?.getAttribute('aria-checked')`)
  check('Measure turns on the Scopes analysis (one switch)', out.scopesOn === 'true', out.scopesOn)
  out.live = await app.ev(card)
  check('card live with M / S / I / TP numbers', out.live?.live === 'true' && [out.live.m, out.live.s, out.live.i, out.live.tp].every((x) => Number.isFinite(num(x))), out.live)
  out.panel = await app.ev(`return document.querySelector('[data-testid="mastering-peak-text"]')?.textContent`)
  const panelI = Number(/Integrated (-?\d+\.\d) LUFS/.exec(out.panel ?? '')?.[1])
  check('card integrated agrees with the Mastering panel (±0.2 LU)', Math.abs(num(out.live?.i) - panelI) <= 0.2, { card: out.live?.i, panel: out.panel })
  const expDelta = Math.round((num(out.live?.i) + 14) * 10) / 10
  check('delta = integrated - target (-14)', Math.abs(parseFloat(out.live?.delta ?? '') - expDelta) <= 0.11, { delta: out.live?.delta, expDelta })
  check('steady tone: true peak above integrated, M close to S', num(out.live?.tp) > num(out.live?.i) && Math.abs(num(out.live?.m) - num(out.live?.s)) < 1.5, out.live)

  // Tools collapsed so the board (strips, Master, loudness card) is in view.
  await app.ev(`const d = document.querySelector('[data-testid="mixer-tools"]'); if (d) d.open = false; await new Promise((r) => setTimeout(r, 500)); return true`)
  out.cardBox = await app.ev(`document.activeElement?.blur?.(); const c = document.querySelector('[data-testid="mixer-loudness"]'); c.scrollIntoView({ block: 'start', inline: 'nearest' }); let p = c.parentElement; while (p && p.scrollHeight <= p.clientHeight) p = p.parentElement; if (p) p.scrollTop -= 60; await new Promise((r) => setTimeout(r, 700)); const b = c.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, vh: innerHeight }`)
  check('card fully on screen for the shots', out.cardBox.top >= 0 && out.cardBox.bottom <= out.cardBox.vh && out.cardBox.right <= 1366, out.cardBox)
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.ev(`await new Promise((r) => setTimeout(r, 700)); return true`)
    await app.shot(path.join(shotsDir, `mixer-loudness-${t.id}-1366x768.png`))
  }
  await app.ev(look(THEMES[0]))
  await app.ev(`const d = document.querySelector('[data-testid="mixer-tools"]'); if (d) d.open = true; await new Promise((r) => setTimeout(r, 500)); return true`)

  // 3. Saved views: narrow + K-14 + card off -> save "Tracking"; back to wide + Peak+RMS + card on; Show "Tracking" restores it.
  out.wideBefore = await app.ev(state)
  if (out.wideBefore.wide === 'true') await app.ev(click('mixer-width'))
  await app.ev(pickMode('k14'))
  await app.ev(openViews)
  await app.ev(click('mixer-loudness-shown'))
  await app.ev(typeName('Tracking'))
  await app.ev(click('mixer-view-save'))
  out.saved = await app.ev(state)
  check('saved view stored in the profile and marked active', out.saved.stored?.length === 1 && out.saved.stored[0].name === 'Tracking' && out.saved.stored[0].view.wide === false && out.saved.stored[0].meterMode === 'k14' && out.saved.stored[0].loudness === false && out.saved.items[0]?.active === 'true', out.saved)
  check('loudness card hidden by the checkbox', out.saved.card === false, out.saved.card)
  await app.ev(click('mixer-loudness-shown'))
  await app.ev(closeViews)
  await app.ev(click('mixer-width'))
  await app.ev(pickMode('peakRms'))
  out.changed = await app.ev(state)
  check('mixer changed back (wide, Peak + RMS, card on), no view active', out.changed.wide === 'true' && out.changed.mode === 'peakRms' && out.changed.card === true && out.changed.summary?.startsWith('Views'), out.changed)
  await app.ev(openViews)
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.ev(`await new Promise((r) => setTimeout(r, 400)); return true`)
    await app.shot(path.join(shotsDir, `mixer-views-menu-${t.id}-1366x768.png`))
  }
  await app.ev(look(THEMES[0]))
  await app.ev(click('mixer-view-recall'))
  await app.ev(closeViews)
  out.recalled = await app.ev(state)
  check('Show "Tracking" restores narrow strips, K-14 meters and hides the card', out.recalled.wide === 'false' && out.recalled.mode === 'k14' && out.recalled.card === false, out.recalled)
  check('Views button names the active view', out.recalled.summary?.startsWith('Tracking'), out.recalled.summary)
  out.trackGain = await app.ev(`return document.querySelector('[data-testid="mixer-db"]')?.textContent`)
  check('recalling a view changes no level (fader still 0.0 dB)', /^\+?0(\.0)? ?dB/.test((out.trackGain ?? '').trim()), out.trackGain)

  // 4. Delete.
  await app.ev(openViews)
  await app.ev(click('mixer-view-delete'))
  out.deleted = await app.ev(state)
  check('Delete removes the view, mixer stays as it is', out.deleted.stored?.length === 0 && out.deleted.items.length === 0 && out.deleted.wide === 'false', out.deleted)
  await app.ev(closeViews)
  await app.ev(`document.querySelector('[data-testid="transport-play"]')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  await app.ev(click('mastering-scopes-on'))
} catch (error) { check('check completed', false, String(error?.stack ?? error)) }
finally { await app.stop() }
console.log(JSON.stringify(out, null, 1).slice(0, 5000))
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
