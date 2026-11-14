// check: oneoff owner=MX5c1-UIREVIEW-MX5c-strip-insert-send-slots-ui retire-after=MX5c1
// UIREVIEW of MX5c: the "Effects on <track>" dialog (insert + send) and the mixer strip chips/send bar in every theme, at
// 100/125/150 % root zoom (the app's uiScale) at 1366x768, dialog geometry (inside the window, footer reachable), focus on
// open, Escape focus return, chip/send-bar hit sizes and Ctrl K "Effects and sends". Fresh isolated profile.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-mx5c.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-uireview-mx5c')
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
const zoom = (s) => `document.documentElement.style.zoom = ${s === 100 ? "''" : `'${s / 100}'`}; await new Promise((x) => setTimeout(x, 600)); return true`
const tag = 'uireview-mx5c'

const app = await startFresh({ port: 9386, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: '1366x768' } })
const out = {}
const click = (sel) => app.ev(`const e = document.querySelector('${sel}'); if (!e) return false; e.focus(); e.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
const pick = (sel, value) => app.ev(`const s = document.querySelector('${sel}'); if (!s) return false;
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(value)});
  s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
const geom = `const d = document.querySelector('[data-testid="strip-slots"]')?.closest('[role="dialog"]'); if (!d) return null; const r = d.getBoundingClientRect();
  // rects of a zoomed root are already in viewport px (the dialog width grows with zoom), so compare with innerWidth/Height
  const vw = innerWidth, vh = innerHeight;
  const btn = (t) => { const b = [...d.querySelectorAll('button')].find((x) => x.textContent.trim() === t); if (!b) return null; const q = b.getBoundingClientRect(); return { y: Math.round(q.y), bottom: Math.round(q.bottom), visible: q.bottom <= r.bottom + 1 && q.bottom <= vh + 1 } };
  const sc = [...d.querySelectorAll('*')].filter((x) => x.scrollHeight > x.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(x).overflowY)).map((x) => (x.className || x.tagName).toString().slice(0, 40) + ':' + x.scrollHeight + '/' + x.clientHeight);
  return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), vw: Math.round(vw), vh: Math.round(vh), inside: r.x >= 0 && r.y >= 0 && r.right <= vw + 1 && r.bottom <= vh + 1, close: btn('Close'), plugins: btn('Plugins…') ?? btn('Plugins...'), scrollers: sc }`
const stripGeom = `const s = document.querySelector('[data-testid="mixer-strip"]'); if (!s) return null; const r = (e) => { if (!e) return null; const q = e.getBoundingClientRect(); return { w: Math.round(q.width), h: Math.round(q.height) } };
  return { strip: r(s), chip: r(s.querySelector('[data-testid="mixer-chip"]')), add: r(s.querySelector('[data-testid="mixer-chip-add"]')), sendbar: r(s.querySelector('[data-testid="mixer-sendbar"]')),
    chipLabel: s.querySelector('[data-testid="mixer-chip"]')?.getAttribute('aria-label') ?? s.querySelector('[data-testid="mixer-chip"]')?.title ?? null,
    sendbarLabel: s.querySelector('[data-testid="mixer-sendbar"]')?.getAttribute('aria-label') ?? s.querySelector('[data-testid="mixer-sendbar"]')?.title ?? null,
    addLabel: s.querySelector('[data-testid="mixer-chip-add"]')?.getAttribute('aria-label') ?? s.querySelector('[data-testid="mixer-chip-add"]')?.title ?? null }`
const esc = `const d = document.querySelector('[data-testid="strip-slots"]')?.closest('[role="dialog"]'); (d ?? document).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return { closed: !document.querySelector('[data-testid="strip-slots"]'), focus: document.activeElement?.getAttribute('data-testid') || document.activeElement?.tagName }`
try {
  await wait(1500)
  await click('[data-hub="new-music"]')
  await click('[data-testid="nm-create"]')
  await wait(2000)
  await click('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')
  await wait(3500)
  out.returnAdded = await click('[data-testid="mixer-add-return"]')
  // a second return keeps "Add send" in the dialog after the first send, so the refusal can be injected through it
  out.return2Added = await click('[data-testid="mixer-add-return"]')
  out.stripBefore = await app.ev(stripGeom)
  out.opened = await click('[data-testid="mixer-strip"] [data-testid="mixer-chip-add"]')
  out.focusOnOpen = await app.ev(`const a = document.activeElement; return a ? (a.getAttribute('data-testid') || a.getAttribute('aria-label') || a.textContent.slice(0, 40)) : null`)
  out.addedInsert = await pick('[data-testid="strip-slots"] [data-testid="insert-add"]', 'compressor')
  out.addedSend = await pick('[data-testid="strip-slots"] [data-testid="send-add"]', await app.ev(`return document.querySelector('[data-testid="send-add"] option:nth-child(2)')?.value ?? null`))
  out.postLabel = await app.ev(`const r = document.querySelector('[data-testid="send-row"]'); if (!r) return null; return [...r.querySelectorAll('button')].map((b) => ({ t: b.textContent.trim(), pressed: b.getAttribute('aria-pressed'), title: b.title || b.getAttribute('aria-label') }))`)
  out.dialog100 = await app.ev(geom)
  // refusal with the compressor editor open and the body scrolled to the bottom (where Sends is): a send to a return that
  // does not exist (an option added for the check)
  out.refusal = await app.ev(`const s = document.querySelector('[data-testid="strip-slots"] [data-testid="send-add"] select, [data-testid="strip-slots"] select[data-testid="send-add"]'); if (!s) return 'no send-add';
    const body = s.closest('.ui-dialog-body'); body.scrollTop = body.scrollHeight; await new Promise((r) => setTimeout(r, 200));
    const scrolledTo = Math.round(body.scrollTop);
    const o = document.createElement('option'); o.value = 'missing-return'; o.textContent = 'x'; s.appendChild(o);
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, 'missing-return'); s.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 500)); o.remove();
    const p = document.querySelector('[data-testid="strip-slots-refused"]'); if (!p) return 'no refusal';
    const b = p.closest('.ui-dialog-body').getBoundingClientRect(), q = p.getBoundingClientRect();
    return { text: p.textContent.slice(0, 80), scrolledTo, scrollTopAfter: Math.round(body.scrollTop), onScreen: q.top >= b.top - 1 && q.bottom <= b.bottom + 1 }`)
  await app.shot(path.join(shotsDir, `${tag}-dialog-refusal-mirage-1366x768.png`))
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.shot(path.join(shotsDir, `${tag}-dialog-${t.id}-1366x768.png`))
  }
  await app.ev(look(THEMES[0]))
  for (const s of [125, 150]) {
    await app.ev(zoom(s))
    out[`dialog${s}`] = await app.ev(geom)
    await app.shot(path.join(shotsDir, `${tag}-dialog-mirage-${s}-1366x768.png`))
  }
  await app.ev(zoom(100))
  out.escape = await app.ev(esc)
  out.stripAfter = await app.ev(stripGeom)
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.shot(path.join(shotsDir, `${tag}-strip-${t.id}-1366x768.png`))
  }
  await app.ev(look(THEMES[0]))
  for (const s of [125, 150]) {
    await app.ev(zoom(s))
    out[`strip${s}`] = await app.ev(stripGeom)
    await app.shot(path.join(shotsDir, `${tag}-strip-mirage-${s}-1366x768.png`))
  }
  await app.ev(zoom(100))
  // chip focus ring (inset, not clipped by the row) in mirage / light / hc
  for (const t of [THEMES[0], THEMES[3], THEMES[6]]) {
    await app.ev(look(t))
    out[`chipRing-${t.id}`] = await app.ev(`const b = document.querySelector('[data-testid="mixer-strip"] [data-testid="mixer-chip-open"]'); if (!b) return null; b.focus(); await new Promise((r) => setTimeout(r, 200)); const cs = getComputedStyle(b); return { focusVisible: b.matches(':focus-visible'), outline: cs.outlineStyle + ' ' + cs.outlineWidth, offset: cs.outlineOffset }`)
    await app.shot(path.join(shotsDir, `${tag}-chipring-${t.id}-1366x768.png`))
  }
  await app.ev(look(THEMES[0]))
  // a chip opens the dialog focused on that insert's row
  await click('[data-testid="mixer-strip"] [data-testid="mixer-chip-open"]')
  out.chipFocusOnOpen = await app.ev(`const a = document.activeElement; return a ? (a.getAttribute('data-testid') || '') + ':' + (a.closest('[data-testid="insert-item"]')?.getAttribute('data-insert-type') ?? '') : null`)
  out.chipEscape = await app.ev(esc)
  // send bar: opens the dialog with that send's slider focused; Escape returns focus to the bar
  await click('[data-testid="mixer-strip"] [data-testid="mixer-sendbar"]')
  out.sendFocus = await app.ev(`const a = document.activeElement; return a ? a.type + ':' + (a.getAttribute('aria-label') || '') : null`)
  out.sendEscape = await app.ev(esc)
  // Ctrl K "Effects and sends" opens the selected track's dialog
  out.ctrlK = await app.ev(`document.body.focus(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 500)); const i = document.querySelector('input[role="combobox"]'); if (!i) return 'no search input'; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'effects and sends'); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); const items = [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.slice(0, 70)); const idx = items.findIndex((t) => /Effects and sends/.test(t)); if (idx < 0) return { items }; for (let k = 0; k < idx; k++) i.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await new Promise((r) => setTimeout(r, 100)); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await new Promise((r) => setTimeout(r, 800)); return { items: items.slice(0, 4), opened: !!document.querySelector('[data-testid="strip-slots"]'), title: document.querySelector('[data-testid="strip-slots"]')?.closest('[role="dialog"]')?.querySelector('h2,h1,[class*="title"]')?.textContent ?? null }`)
  await app.shot(path.join(shotsDir, `${tag}-ctrlk-mirage-1366x768.png`))
  console.log(JSON.stringify(out, null, 1))
} finally {
  await app.stop()
}
