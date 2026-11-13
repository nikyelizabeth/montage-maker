// check: oneoff owner=UI-builtin-fx-editors-cp3 retire-after=3499uh1
// Built-in effect editors docked in "Effects on <track>": the parametric EQ editor (curve + band nodes) and the generic
// compressor editor in every theme at 100 % and 150 % root zoom; keyboard walk (Tab order through header, knobs, EQ
// nodes), Shift+F10 parameter menu and Presets menu inside the window and next to their control at 100/125/150 % with
// focus in the menu (3499uhc); Ctrl K "Open effect editor"; Edit > Mixer submenu. Fresh isolated profile.
// Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/fx-editors-cp3.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const dir = path.join(os.tmpdir(), 'mm-fx-editors-cp3')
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
const tag = 'fx-editors-cp3'

const app = await startFresh({ port: 9387, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size } })
const out = { size }
const click = (sel) => app.ev(`const e = document.querySelector('${sel}'); if (!e) return false; e.focus(); e.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
const pick = (sel, value) => app.ev(`const s = document.querySelector('${sel}'); if (!s) return false;
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(value)});
  s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return true`)
// editor geometry: inside the window? scrolled into view? controls not clipped by the editor box
const geom = `const e = document.querySelector('[data-testid="fx-editor"]'); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); await new Promise((r) => setTimeout(r, 200));
  // Chromium reports rects of a root-zoomed page in window px (an editor 495 px wide reads 751 px at 150 %), so compare to the window
  const vw = innerWidth, vh = innerHeight; const r = e.getBoundingClientRect();
  const kids = [...e.querySelectorAll('[data-testid="fx-param"], [data-testid="fx-mix"], svg, button')].map((k) => k.getBoundingClientRect());
  const clipped = kids.filter((k) => k.width > 0 && (k.right > r.right + 1 || k.left < r.left - 1)).length;
  return { type: e.dataset.insertType, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), vw: Math.round(vw), vh: Math.round(vh), widthInside: r.x >= 0 && r.right <= vw + 1, clipped,
    params: e.querySelectorAll('[data-testid="fx-param"]').length, nodes: e.querySelectorAll('[data-testid="fx-eq-node"], [data-testid="fx-eq-pass"]').length }`
const shoot = async (name) => {
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.ev(`document.querySelector('[data-testid="fx-editor"]')?.scrollIntoView({ block: 'nearest' }); return true`)
    await app.shot(path.join(shotsDir, `${tag}-${name}-${t.id}-${size}.png`))
  }
  await app.ev(look(THEMES[0]))
  await app.ev(zoom(150))
  out[`${name}150`] = await app.ev(geom)
  await app.shot(path.join(shotsDir, `${tag}-${name}-mirage-150-${size}.png`))
  await app.ev(look(THEMES[6]))
  await app.shot(path.join(shotsDir, `${tag}-${name}-hc-150-${size}.png`))
  await app.ev(look(THEMES[0]))
  await app.ev(zoom(100))
}
// Tab walk: the focus order inside the editor (first 40 stops), each stop named by role/label
const walk = `const e = document.querySelector('[data-testid="fx-editor"]'); const first = e?.querySelector('button, [tabindex="0"], select, input'); if (!first) return null; first.focus();
  const stops = []; const order = [...document.querySelectorAll('button, [tabindex]:not([tabindex="-1"]), select, input')].filter((x) => !x.disabled && (x.offsetParent !== null || x instanceof SVGElement));
  let i = order.indexOf(first);
  for (let n = 0; n < 40 && i >= 0 && i < order.length; n++, i++) { const x = order[i]; if (!e.contains(x)) break; stops.push((x.getAttribute('role') || x.tagName.toLowerCase()) + ':' + (x.getAttribute('aria-label') || x.textContent.trim()).slice(0, 32)) }
  return stops`
// Escape goes to the focused element (the menu item when focus moved in, else the knob: then the dialog would close).
// near: the menu's top-left is within 40 window px of the control's bottom-left (x) / bottom (y), or above it when flipped.
// The parameter menu hangs under the whole parameter control (knob + readout), so that box is the reference.
const ctxMenu = `const k = document.querySelector('[data-testid="fx-editor"] [data-testid="fx-param"] [role="slider"]'); if (!k) return null; k.scrollIntoView({ block: 'nearest' }); k.focus();
  k.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 400));
  const m = document.querySelector('[role="menu"]'); if (!m) return { open: false };
  const r = m.getBoundingClientRect();
  const kr = k.closest('[data-testid="fx-param"]').getBoundingClientRect(); const res = { rect: [r.x, r.y, r.right, r.bottom].map(Math.round), knob: [kr.x, kr.bottom].map(Math.round), items: [...m.querySelectorAll('[role="menuitem"]')].map((x) => x.textContent.trim()), open: true, inside: r.x >= 0 && r.y >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, near: Math.abs(r.x - kr.x) <= 40 && (Math.abs(r.y - kr.bottom) <= 40 || Math.abs(r.bottom - kr.top) <= 40), focus: document.activeElement?.getAttribute('role') };
  (document.activeElement ?? m).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); res.closed = !document.querySelector('[role="menu"]'); res.focusBack = document.activeElement === k; res.dialogStillOpen = !!document.querySelector('[data-testid="strip-slots"]'); return res`
const presetsMenu = `const b = [...document.querySelectorAll('[data-testid="fx-editor"] button')].find((x) => /Presets/.test(x.textContent)); if (!b) return null; b.scrollIntoView({ block: 'nearest' }); b.focus(); b.click(); await new Promise((r) => setTimeout(r, 400));
  const m = document.querySelector('[role="menu"]'); if (!m) return { open: false }; const r = m.getBoundingClientRect(); const br = b.getBoundingClientRect();
  const res = { open: true, rect: [r.x, r.y, r.right, r.bottom].map(Math.round), button: [br.x, br.bottom].map(Math.round), items: [...m.querySelectorAll('[role="menuitem"]')].map((x) => x.textContent.trim()).slice(0, 12), inside: r.x >= 0 && r.y >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, near: Math.abs(r.x - br.x) <= 40 && (Math.abs(r.y - br.bottom) <= 40 || Math.abs(r.bottom - br.top) <= 40), focus: document.activeElement?.getAttribute('role') };
  (document.activeElement ?? m).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); res.closed = !document.querySelector('[role="menu"]'); res.focusBack = document.activeElement === b; res.dialogStillOpen = !!document.querySelector('[data-testid="strip-slots"]'); return res`
// Edit menu > Mixer submenu (keyboard: focus the Mixer row, ArrowRight opens it)
const editMixer = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };
  const e = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.replace(/\\s/g, '').startsWith('Edit')); if (!e) return { edit: false }; clk(e); await new Promise((r) => setTimeout(r, 600));
  const row = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((x) => /^Mixer/.test(x.textContent.trim())); if (!row) return { edit: true, mixer: false, rows: [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((x) => x.textContent.trim().slice(0, 30)) };
  row.focus(); row.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await new Promise((r) => setTimeout(r, 500));
  const menus = [...document.querySelectorAll('[role="menu"]')]; const sub = menus.at(-1);
  return { edit: true, mixer: true, menus: menus.length, items: [...sub.querySelectorAll('[role^="menuitem"]')].map((x) => x.textContent.trim().slice(0, 40)) }`
const closeMenus = `for (let i = 0; i < 3 && document.querySelector('[role="menu"]'); i++) { (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 200)) } return true`
const ctrlK = (q, label) => `document.querySelector('[data-testid="strip-slots"]')?.closest('[role="dialog"]')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 400));
  document.body.focus(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 500));
  const i = document.querySelector('input[role="combobox"]'); if (!i) return 'no search input'; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(q)}); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 500));
  const items = [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.slice(0, 60)); const idx = items.findIndex((t) => t.includes(${JSON.stringify(label)})); if (idx < 0) return { items };
  for (let k = 0; k < idx; k++) i.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await new Promise((r) => setTimeout(r, 100));
  i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await new Promise((r) => setTimeout(r, 900));
  return { items: items.slice(0, 4), dialog: !!document.querySelector('[data-testid="strip-slots"]'), editor: document.querySelector('[data-testid="fx-editor"]')?.dataset.insertType ?? null }`
try {
  await wait(1500)
  await click('[data-hub="new-music"]')
  await click('[data-testid="nm-create"]')
  await wait(2000)
  await click('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')
  await wait(3500)
  out.opened = await click('[data-testid="mixer-strip"] [data-testid="mixer-chip-add"]')
  out.addedEq = await pick('[data-testid="strip-slots"] [data-testid="insert-add"]', 'parametricEq')
  out.eq = await app.ev(geom)
  out.eqWalk = await app.ev(walk)
  out.eqMenu = await app.ev(ctxMenu)
  out.eqPresets = await app.ev(presetsMenu)
  await shoot('eq')
  out.addedComp = await pick('[data-testid="strip-slots"] [data-testid="insert-add"]', 'compressor')
  out.comp = await app.ev(geom)
  out.compWalk = await app.ev(walk)
  out.compMenu = await app.ev(ctxMenu)
  await app.ev(zoom(150))
  out.compMenu150 = await app.ev(ctxMenu)
  await app.ev(`const k = document.querySelector('[data-testid="fx-editor"] [data-testid="fx-param"] [role="slider"]'); k.focus(); k.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.shot(path.join(shotsDir, `${tag}-comp-menu-mirage-150-${size}.png`))
  await app.ev(`document.querySelector('[role="menu"]')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return true`)
  out.compPresets150 = await app.ev(presetsMenu)
  await app.ev(`const b = [...document.querySelectorAll('[data-testid="fx-editor"] button')].find((x) => /Presets/.test(x.textContent)); b.focus(); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.shot(path.join(shotsDir, `${tag}-comp-presets-mirage-150-${size}.png`))
  await app.ev(closeMenus)
  await app.ev(zoom(125))
  out.compMenu125 = await app.ev(ctxMenu)
  out.compPresets125 = await app.ev(presetsMenu)
  await app.ev(zoom(100))
  await shoot('comp')
  // Ctrl K: with the dialog closed, "Open effect editor" opens the first effect of the selected track (the EQ)
  out.ctrlKOpen = await app.ev(ctrlK('open effect editor', 'Open effect editor'))
  await app.shot(path.join(shotsDir, `${tag}-ctrlk-open-mirage-${size}.png`))
  // Edit > Mixer with the effects dialog closed (Music Studio)
  await app.ev(`document.querySelector('[data-testid="strip-slots"]')?.closest('[role="dialog"]')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  out.editMixer = await app.ev(editMixer)
  await app.shot(path.join(shotsDir, `${tag}-edit-mixer-mirage-${size}.png`))
  await app.ev(closeMenus)
  console.log(JSON.stringify(out, null, 1))
} finally {
  await app.stop()
}
