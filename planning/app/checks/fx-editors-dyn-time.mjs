// check: oneoff owner=UI-builtin-fx-editors-dynamics-time-cp4 retire-after=1.6.11
// Dynamics and time editors docked in "Effects on <track>": compressor (transfer curve + GR meter empty state), gate, limiter in
// true-peak mode (Ceiling dBTP), delay synced to the tempo (Time inactive, readout after Note value), chorus synced, flanger,
// reverb with a 2 s decay (cuts Off), saturation, utility (knob row + switch row). Every editor in all 7 themes;
// keyboard walk (every knob, segmented control and switch is a Tab stop; Left/Right moves the segmented choice).
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/fx-editors-dyn-time.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const dir = path.join(os.tmpdir(), 'mm-fx-editors-dyn-time')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000
  const frames = sr * 2
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * 0.5 * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const tag = 'fx-dyn-time'

const app = await startFresh({ port: 9388, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size } })
const out = { size }
const click = (sel) => app.ev(`const e = document.querySelector('${sel}'); if (!e) return false; e.focus(); e.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
const pick = (sel, value) => app.ev(`const s = document.querySelector('${sel}'); if (!s) return false;
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(value)});
  s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return true`)
// apply a factory preset of the open editor through its Presets menu
const preset = (name) => app.ev(`const b = [...document.querySelectorAll('[data-testid="fx-editor"] button')].find((x) => /Presets/.test(x.textContent)); if (!b) return 'no presets button'; b.click(); await new Promise((r) => setTimeout(r, 400));
  const it = [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].find((x) => x.textContent.trim() === ${JSON.stringify(name)}); if (!it) return 'no preset ' + ${JSON.stringify(name)}; it.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
// editor state: geometry, visuals present, readouts, kinds of controls
const state = `const e = document.querySelector('[data-testid="fx-editor"]'); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); await new Promise((r) => setTimeout(r, 200));
  const r = e.getBoundingClientRect(); const kids = [...e.querySelectorAll('[data-testid="fx-param"], svg, button')].map((k) => k.getBoundingClientRect());
  const t = (s) => e.querySelector(s)?.textContent?.trim() ?? null; const a = (s) => e.querySelector(s)?.getAttribute('aria-label') ?? null;
  return { type: e.dataset.insertType, w: Math.round(r.width), h: Math.round(r.height), widthInside: r.x >= 0 && r.right <= innerWidth + 1, clipped: kids.filter((k) => k.width > 0 && (k.right > r.right + 1 || k.left < r.left - 1)).length,
    knobs: e.querySelectorAll('[data-testid="fx-param"] [role="slider"]').length, segmented: e.querySelectorAll('[data-testid="fx-param"] [role="tablist"]').length, switches: e.querySelectorAll('[data-testid="fx-param"] [role="switch"], [data-testid="fx-param"] input[type="checkbox"]').length, selects: e.querySelectorAll('[data-testid="fx-param"] select').length,
    transfer: a('[data-testid="fx-transfer"]'), gr: t('[data-testid="fx-gr"]'), grLive: e.querySelector('[data-testid="fx-gr"]')?.dataset.live ?? null, decay: a('[data-testid="fx-decay"]'), decayNone: t('[data-testid="fx-decay-none"]'), sync: t('[data-testid="fx-sync"]'),
    selected: [...e.querySelectorAll('[data-testid="fx-param"] [role="tab"][aria-selected="true"]')].map((x) => x.textContent.trim()),
    // FIX-...-review: value texts (dBTP / Off), inactive knobs + their tooltip, readout cell after Note value, utility rows, grid boxes
    vt: Object.fromEntries([...e.querySelectorAll('[data-testid="fx-param"] [role="slider"]')].map((x) => [x.closest('[data-key]').dataset.key, x.getAttribute('aria-valuetext')])),
    inactive: [...e.querySelectorAll('[data-testid="fx-param"][data-inactive]')].map((x) => ({ key: x.dataset.key, title: x.title, opacity: getComputedStyle(x).opacity, tab: x.querySelector('[role="slider"]')?.tabIndex })),
    syncAfterNote: e.querySelector('[data-key="note"] + .fx-sync-cell [data-testid="fx-sync"]') !== null,
    switchRow: (() => { const row = e.querySelector('[data-testid="fx-switch-row"]'); if (!row) return null; const items = [...row.children].map((x) => x.getBoundingClientRect()); return { n: items.length, rows: new Set(items.map((b) => Math.round(b.top))).size, maxH: Math.max(...items.map((b) => Math.round(b.height))) } })(),
    knobRow: (() => { const row = e.querySelector('[data-testid="fx-knob-row"]'); return row ? new Set([...row.children].map((x) => Math.round(x.getBoundingClientRect().top))).size : null })(),
    tabs: [...e.querySelectorAll('[data-testid="fx-param"] [role="tab"]')].map((x) => ({ t: x.textContent.trim(), h: Math.round(x.getBoundingClientRect().height) })),
    grid: [...e.querySelectorAll('.fx-params > *')].map((x) => { const b = x.getBoundingClientRect(); return (x.dataset.key ?? x.className) + '@' + Math.round(b.left - r.left) + ',' + Math.round(b.top - r.top) + '/' + Math.round(b.height) }) }`
// keyboard: every parameter control has a Tab stop (tabindex >= 0, enabled) in document order; Left/Right on each segmented control
const keys = `const e = document.querySelector('[data-testid="fx-editor"]'); if (!e) return null;
  const tabbable = (x) => !x.disabled && x.tabIndex >= 0 && (x.offsetParent !== null || x instanceof SVGElement);
  const params = [...e.querySelectorAll('[data-testid="fx-param"]')];
  const missing = params.filter((p) => ![...p.querySelectorAll('button, [tabindex], select, input')].some(tabbable)).map((p) => p.dataset.key);
  const stops = [...e.querySelectorAll('button, [tabindex], select, input')].filter(tabbable).map((x) => (x.getAttribute('role') || x.tagName.toLowerCase()) + ':' + (x.getAttribute('aria-label') || x.textContent.trim()).slice(0, 24));
  const seg = [];
  for (const tl of e.querySelectorAll('[data-testid="fx-param"] [role="tablist"]')) {
    const sel = () => [...tl.querySelectorAll('[role="tab"]')].findIndex((x) => x.getAttribute('aria-selected') === 'true');
    const start = sel(); const cur = () => [...document.querySelector('[data-testid="fx-editor"]').querySelectorAll('[role="tablist"]')].find((x) => x.getAttribute('aria-label') === tl.getAttribute('aria-label'));
    cur().querySelector('[role="tab"][tabindex="0"]').focus(); document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await new Promise((r) => setTimeout(r, 400));
    const idx = (x) => [...x.querySelectorAll('[role="tab"]')].findIndex((y) => y.getAttribute('aria-selected') === 'true');
    const right = idx(cur()); const focusOnTab = document.activeElement?.getAttribute('role') === 'tab';
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); await new Promise((r) => setTimeout(r, 400));
    seg.push({ label: tl.getAttribute('aria-label'), start, right, back: idx(cur()), focusOnTab });
  }
  return { params: params.length, missing, stops: stops.length, first: stops.slice(0, 6), seg }`
const shoot = async (name) => {
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.ev(`document.querySelector('[data-testid="fx-editor"]')?.scrollIntoView({ block: 'nearest' }); return true`)
    await app.shot(path.join(shotsDir, `${tag}-${name}-${t.id}-${size}.png`))
  }
  await app.ev(look(THEMES[0]))
}
// nudge the reverb decay knob with the keyboard until it reads at least 2 s (one key per step, committed on key up)
const decayTo2 = `const k = document.querySelector('[data-testid="fx-editor"] [data-key="decay"] [role="slider"]'); if (!k) return 'no decay knob'; k.focus();
  const read = () => parseFloat((document.querySelector('[data-testid="fx-editor"] [data-key="decay"] [role="slider"]').getAttribute('aria-valuetext') ?? '').replace(/[^0-9.]/g, ''));
  for (let i = 0; i < 60 && !(read() >= 2); i++) { const el = document.activeElement; el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })); await new Promise((r) => setTimeout(r, 60)); el.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowUp', bubbles: true })); await new Promise((r) => setTimeout(r, 120)) }
  return read()`
// turn a switch of the open editor on (chorus Rate sync), one click
const switchOn = (key) => `const s = document.querySelector('[data-testid="fx-editor"] [data-key="${key}"] [role="switch"]'); if (!s) return 'no ${key} switch'; if (s.getAttribute('aria-checked') !== 'true') s.click(); await new Promise((r) => setTimeout(r, 600)); return document.querySelector('[data-testid="fx-editor"] [data-key="${key}"] [role="switch"]').getAttribute('aria-checked')`
const EFFECTS = [
  { type: 'compressor', preset: 'Drum bus glue' },
  { type: 'gate', preset: null },
  { type: 'limiter', preset: 'Master limiter -1 dBTP' },
  { type: 'delay', preset: 'Quarter echo' },
  { type: 'chorus', preset: null, after: switchOn('sync') },
  { type: 'flanger', preset: null },
  { type: 'reverb', preset: 'Plate-ish', after: decayTo2 },
  { type: 'saturation', preset: null },
  { type: 'utility', preset: null }
]
try {
  await wait(1500)
  await click('[data-hub="new-music"]')
  await click('[data-testid="nm-create"]')
  await wait(2000)
  await click('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')
  await wait(3500)
  out.opened = await click('[data-testid="mixer-strip"] [data-testid="mixer-chip-add"]')
  for (const fx of EFFECTS) {
    const r = { added: await pick('[data-testid="strip-slots"] [data-testid="insert-add"]', fx.type) }
    if (fx.preset) r.preset = await preset(fx.preset)
    if (fx.after) r.after = await app.ev(fx.after)
    r.state = await app.ev(state)
    r.keys = await app.ev(keys)
    r.stateAfterKeys = (await app.ev(state))?.selected
    await shoot(fx.type)
    // a strip holds MAX_INSERTS (6): remove this one before the next type (also keeps one editor open at a time)
    r.removed = await click(`[data-testid="insert-item"][data-insert-type="${fx.type}"] button[aria-label^="Remove"]`)
    out[fx.type] = r
  }
  console.log(JSON.stringify(out, null, 1))
} finally {
  await app.stop()
}
