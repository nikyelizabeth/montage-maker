// UIREVIEW-DAW-E8b (reviewer evidence only, no product change): Controller mapping dialog after 3575c, in every theme,
// with a seeded profile table (Play bound, a hidden-Record binding, an orphan volume binding) plus the armed state and a
// keyboard walk (initial focus, Tab wrap, Escape, focus return). Fresh isolated profile.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e8b.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const open = `const b = document.querySelector('[data-testid="mixer-midi-map"]'); const d = b && b.closest('details'); if (d) d.open = true; await new Promise((r) => setTimeout(r, 300)); if (!b) return false; b.focus(); b.click(); await new Promise((r) => setTimeout(r, 800)); return !!document.querySelector('[role="dialog"]')`

const app = await startFresh({ port: 9384, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
const out = {}
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  out.seed = await app.ev(`return await window.api.audio.midiControl.set({ bindings: [
    { id: 'rv-play', source: { kind: 'note', channel: 0, number: 36 }, target: { kind: 'transport', action: 'play' } },
    { id: 'rv-rec', source: { kind: 'note', channel: 0, number: 38 }, target: { kind: 'transport', action: 'record' } },
    { id: 'rv-orphan', source: { kind: 'cc', channel: 0, number: 7 }, target: { kind: 'trackVolume', trackId: 'track-from-other-project' } }
  ] })`)
  out.opened = await app.ev(open)
  out.focusOnOpen = await app.ev(`const a = document.activeElement; return a ? (a.getAttribute('data-testid') || a.textContent) : null`)
  out.geom = await app.ev(`const d = document.querySelector('[role="dialog"]'); const r = d.getBoundingClientRect(); const body = d.querySelector('.ui-dialog-body'); return { x: r.x, y: r.y, w: r.width, h: r.height, bodyScroll: body ? [body.scrollHeight, body.clientHeight] : null, rows: [...d.querySelectorAll('[data-testid="midi-learn-row"],[data-testid="midi-learn-extra-row"],[data-testid="midi-learn-other-heading"]')].map((li) => li.textContent) }`)
  out.rowCols = await app.ev(`return [...document.querySelectorAll('[data-testid="midi-learn-row"]')].slice(0, 6).map((li) => [...li.children].map((c) => Math.round(c.getBoundingClientRect().x)))`)
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.shot(path.join(shotsDir, `uireview-daw-e8b-${t.id}-1366x768.png`))
  }
  await app.ev(look(THEMES[0]))
  // Keyboard: Tab from the last focusable wraps to the first.
  out.tabWrap = await app.ev(`const d = document.querySelector('[role="dialog"]'); const f = [...d.querySelectorAll('button:not(:disabled)')]; f[f.length - 1].focus(); d.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })); await new Promise((r) => setTimeout(r, 100)); return { last: f[f.length - 1].textContent, now: document.activeElement?.textContent, first: f[0].textContent }`)
  // Armed state.
  out.armed = await app.ev(`const b = document.querySelector('[data-testid="midi-learn-start"][aria-label="Learn Stop"]'); b.click(); await new Promise((r) => setTimeout(r, 400)); return { cancel: !!document.querySelector('[data-testid="midi-learn-cancel"]'), live: document.querySelector('[aria-live]')?.outerHTML?.slice(0, 120) ?? null, focus: document.activeElement?.textContent }`)
  await app.shot(path.join(shotsDir, 'uireview-daw-e8b-armed-mirage-1366x768.png'))
  // Escape closes (while armed) and focus returns to the opener.
  out.escape = await app.ev(`const d = document.querySelector('[role="dialog"]'); d.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return { closed: !document.querySelector('[role="dialog"]'), focus: document.activeElement?.getAttribute('data-testid') || document.activeElement?.textContent }`)
  // Ctrl K reach: does command search find it?
  out.ctrlK = await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 500)); const i = document.querySelector('input[type="search"], [role="combobox"], .cmdk input, input[placeholder*="earch"]'); if (!i) return 'no search input'; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'controller'); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); const items = [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.slice(0, 60)); return items.length ? items : 'no results'`)
  console.log(JSON.stringify(out, null, 1))
} finally {
  await app.stop()
}
