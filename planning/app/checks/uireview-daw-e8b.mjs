// check: oneoff owner=uireview-daw-e8b retire-after=never
// UIREVIEW-DAW-E8b + FIX-DAW-E8b: Controller mapping dialog in every theme, with a seeded profile table (Play bound, a
// hidden-Record binding, an orphan volume binding), the open Tools panel (opener height), column alignment, the armed state
// (highlight, focus on Cancel, polite live region), focus back on Learn after Cancel, Clear all confirmation (cancel keeps the
// bindings), keyboard walk (initial focus, Tab wrap, Escape, focus return) and Ctrl K "controller". Fresh isolated profile.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e8b.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const openTools = `const b = document.querySelector('[data-testid="mixer-midi-map"]'); const d = b && b.closest('details'); if (d) d.open = true; await new Promise((r) => setTimeout(r, 300)); b?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 200)); const r = b?.getBoundingClientRect(); return r ? { w: Math.round(r.width), h: Math.round(r.height) } : null`
const open = `const b = document.querySelector('[data-testid="mixer-midi-map"]'); if (!b) return false; b.focus(); b.click(); await new Promise((r) => setTimeout(r, 800)); return !!document.querySelector('[role="dialog"]')`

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
  // #1: the opener in the open Tools panel keeps normal button height.
  out.opener = await app.ev(openTools)
  await app.shot(path.join(shotsDir, 'uireview-daw-e8b-tools-mirage-1366x768.png'))
  out.opened = await app.ev(open)
  out.focusOnOpen = await app.ev(`const a = document.activeElement; return a ? (a.getAttribute('data-testid') || a.textContent) : null`)
  out.geom = await app.ev(`const d = document.querySelector('[role="dialog"]'); const r = d.getBoundingClientRect(); const body = d.querySelector('.ui-dialog-body'); return { x: r.x, y: r.y, w: r.width, h: r.height, bodyScroll: body ? [body.scrollHeight, body.clientHeight] : null, rows: [...d.querySelectorAll('[data-testid="midi-learn-row"],[data-testid="midi-learn-extra-row"],[data-testid="midi-learn-unavailable-heading"],[data-testid="midi-learn-other-heading"]')].map((li) => li.textContent) }`)
  // #2: x of label / status / first action per row; status and Learn must line up on every row.
  out.rowCols = await app.ev(`return [...document.querySelectorAll('[data-testid="midi-learn-row"],[data-testid="midi-learn-extra-row"]')].map((li) => [li.querySelector('.midi-learn-label'), li.querySelector('.midi-learn-status'), li.querySelector('.midi-learn-actions button')].map((c) => Math.round(c.getBoundingClientRect().x)))`)
  out.colsAligned = new Set(out.rowCols.map((c) => c.join(','))).size === 1
  // #3: unbound status muted, bound status in the text colour.
  out.statusColors = await app.ev(`const s = [...document.querySelectorAll('.midi-learn-status')]; const c = (el) => el && getComputedStyle(el).color; return { bound: c(s.find((x) => x.classList.contains('is-bound'))), unbound: c(s.find((x) => !x.classList.contains('is-bound'))) }`)
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.shot(path.join(shotsDir, `uireview-daw-e8b-${t.id}-1366x768.png`))
  }
  await app.ev(look(THEMES[0]))
  out.widthStable = await app.ev(`return Math.round(document.querySelector('[role="dialog"]').getBoundingClientRect().width)`)
  // Keyboard: Tab from the last focusable wraps to the first.
  out.tabWrap = await app.ev(`const d = document.querySelector('[role="dialog"]'); const f = [...d.querySelectorAll('button:not(:disabled)')]; f[f.length - 1].focus(); d.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })); await new Promise((r) => setTimeout(r, 100)); return { last: f[f.length - 1].textContent, now: document.activeElement?.textContent, first: f[0].textContent }`)
  // #4/#5: armed state after a real focus + click on Learn Stop.
  out.armed = await app.ev(`const b = document.querySelector('[data-testid="midi-learn-start"][aria-label="Learn Stop"]'); b.focus(); b.click(); await new Promise((r) => setTimeout(r, 400)); const row = document.querySelector('.midi-learn-row.is-armed'); const live = document.querySelector('[role="dialog"] [aria-live="polite"]'); return { cancel: !!document.querySelector('[data-testid="midi-learn-cancel"]'), focus: document.activeElement?.getAttribute('data-testid'), armedRow: row?.querySelector('.midi-learn-label')?.textContent ?? null, rowBg: row ? getComputedStyle(row).backgroundColor : null, live: live ? live.textContent : null }`)
  await app.shot(path.join(shotsDir, 'uireview-daw-e8b-armed-mirage-1366x768.png'))
  out.afterCancel = await app.ev(`document.querySelector('[data-testid="midi-learn-cancel"]').click(); await new Promise((r) => setTimeout(r, 300)); const a = document.activeElement; return { focus: a?.getAttribute('data-testid'), label: a?.getAttribute('aria-label'), live: document.querySelector('[data-testid="midi-learn-live"]')?.textContent }`)
  // #6: Clear all asks first; Cancel (autofocused) keeps every binding.
  out.clear = await app.ev(`document.querySelector('[data-testid="midi-learn-clear"]').click(); await new Promise((r) => setTimeout(r, 400)); const q = document.querySelector('[data-testid="midi-learn-clear-confirm"]')?.textContent ?? null; const focus = document.activeElement?.getAttribute('data-testid'); return { q, focus }`)
  await app.shot(path.join(shotsDir, 'uireview-daw-e8b-clear-confirm-mirage-1366x768.png'))
  out.clearCancel = await app.ev(`document.querySelector('[data-testid="midi-learn-clear-cancel"]').click(); await new Promise((r) => setTimeout(r, 400)); const m = await window.api.audio.midiControl.get(); return { confirmGone: !document.querySelector('[data-testid="midi-learn-clear-confirm"]'), dialogOpen: !!document.querySelector('[data-testid="midi-learn-list"]'), bindings: (m?.map?.bindings ?? m?.bindings ?? []).length, focus: document.activeElement?.getAttribute('data-testid') }`).catch((e) => String(e))
  // Help "?" popover.
  out.help = await app.ev(`document.querySelector('[data-testid="midi-learn-help"]').click(); await new Promise((r) => setTimeout(r, 300)); const p = document.querySelector('.midi-learn-help-text')?.textContent ?? null; document.querySelector('[data-testid="midi-learn-help"]').click(); await new Promise((r) => setTimeout(r, 200)); return p`)
  // Escape closes and focus returns to the opener.
  out.escape = await app.ev(`const d = document.querySelector('[role="dialog"]'); d.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return { closed: !document.querySelector('[role="dialog"]'), focus: document.activeElement?.getAttribute('data-testid') || document.activeElement?.textContent }`)
  // #11: Ctrl K "controller" finds the command, Enter opens the same dialog (Tools collapsed first).
  out.ctrlK = await app.ev(`const d = document.querySelector('[data-testid="mixer-tools"]'); if (d) d.open = false; document.body.focus(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 500)); const i = document.querySelector('input[role="combobox"]'); if (!i) return 'no search input'; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'controller'); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); const items = [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.slice(0, 60)); const idx = items.findIndex((t) => /Controller mapping/.test(t)); if (idx < 0) return { items }; for (let k = 0; k < idx; k++) i.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await new Promise((r) => setTimeout(r, 100)); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await new Promise((r) => setTimeout(r, 800)); return { items: items.slice(0, 5), opened: !!document.querySelector('[data-testid="midi-learn-list"]') }`)
  console.log(JSON.stringify(out, null, 1))
} finally {
  await app.stop()
}
