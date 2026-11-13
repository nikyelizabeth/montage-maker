// check: oneoff owner=3499uhcb-FIX-legacy-popup-ui-scale retire-after=3499uhcb
// Legacy components/Popup panels under the root-zoom UI scale: File and Edit menus from the menu row, the Edit > Mixer
// flyout (Music Studio) and a legacy right-click menu (arrangement track header) at 100 / 125 / 150 %. Each panel's rect
// (window px) vs its anchor: inside the window, near = within 40 window px of where it should hang. Fresh isolated profile.
// Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/legacy-popup-zoom.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const dir = path.join(os.tmpdir(), 'mm-legacy-popup-zoom')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000
  const frames = sr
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

const tag = 'legacy-popup-zoom'
const zoom = (s) => `document.documentElement.style.zoom = ${s === 100 ? "''" : `'${s / 100}'`}; await new Promise((x) => setTimeout(x, 600)); return true`
const app = await startFresh({ port: 9391, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size } })
const out = { size }
const click = (sel) => app.ev(`const e = document.querySelector('${sel}'); if (!e) return false; e.focus(); e.click(); await new Promise((r) => setTimeout(r, 500)); return true`)

const helpers = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };
  const box = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), r: Math.round(r.right), b: Math.round(r.bottom) } };
  const inside = (m) => m.x >= 0 && m.y >= 0 && m.r <= innerWidth + 1 && m.b <= innerHeight + 1;
  const menuBtn = (name) => [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.replace(/\\s/g, '').startsWith(name));`
const closeMenus = `for (let i = 0; i < 4 && document.querySelector('[role="menu"]'); i++) { (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 200)) } return !document.querySelector('[role="menu"]')`
// A top-level menu hangs under its button: top-left within 40 px of the button's bottom-left.
const barMenu = (name) => `${helpers}
  const b = menuBtn(${JSON.stringify(name)}); if (!b) return { btn: false }; clk(b); await new Promise((r) => setTimeout(r, 600));
  const m = document.querySelector('[role="menu"]'); if (!m) return { open: false };
  const mb = box(m), bb = box(b);
  return { menu: mb, anchor: bb, inside: inside(mb), near: Math.abs(mb.x - bb.x) <= 40 && Math.abs(mb.y - bb.b) <= 40, vw: innerWidth, vh: innerHeight }`
// Edit > Mixer flyout beside its row: left edge at the row's right (or right edge at the row's left), top near the row top.
const flyout = `${helpers}
  const e = menuBtn('Edit'); if (!e) return { edit: false }; clk(e); await new Promise((r) => setTimeout(r, 600));
  const row = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((x) => /^Mixer/.test(x.textContent.trim())); if (!row) return { mixer: false };
  row.focus(); row.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await new Promise((r) => setTimeout(r, 500));
  const menus = [...document.querySelectorAll('[role="menu"]')]; if (menus.length < 2) return { sub: false };
  const fb = box(menus.at(-1)), rb = box(row);
  return { menu: fb, anchor: rb, inside: inside(fb), near: (Math.abs(fb.x - rb.r) <= 40 || Math.abs(fb.r - rb.x) <= 40) && Math.abs(fb.y - rb.y) <= 40, focus: document.activeElement?.getAttribute('role') }`
// Right-click on the first arrangement track header (legacy components/ContextMenu at the pointer).
const ctx = `${helpers}
  const h = document.querySelector('[data-testid="music-lane"] [data-testid="arr-header"]'); if (!h) return { header: false };
  const hr = h.getBoundingClientRect(); const x = Math.round(hr.x + hr.width / 2), y = Math.round(hr.y + hr.height / 2);
  h.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 })); await new Promise((r) => setTimeout(r, 600));
  const m = document.querySelector('[role="menu"]'); if (!m) return { open: false };
  const mb = box(m);
  return { menu: mb, point: [x, y], inside: inside(mb), near: (Math.abs(mb.x - x) <= 40 || Math.abs(mb.r - x) <= 40) && (Math.abs(mb.y - y) <= 40 || Math.abs(mb.b - y) <= 40) }`

try {
  await wait(1500)
  await click('[data-hub="new-music"]')
  await click('[data-testid="nm-create"]')
  await wait(2000)
  await click('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')
  await wait(3500)
  for (const z of [100, 125, 150]) {
    await app.ev(zoom(z))
    out[`file${z}`] = await app.ev(barMenu('File'))
    if (z === 150) await app.shot(path.join(shotsDir, `${tag}-file-150-${size}.png`))
    await app.ev(closeMenus)
    out[`edit${z}`] = await app.ev(barMenu('Edit'))
    await app.ev(closeMenus)
    out[`editMixer${z}`] = await app.ev(flyout)
    if (z === 150) await app.shot(path.join(shotsDir, `${tag}-edit-mixer-150-${size}.png`))
    await app.ev(closeMenus)
    out[`ctx${z}`] = await app.ev(ctx)
    if (z === 150) await app.shot(path.join(shotsDir, `${tag}-ctx-150-${size}.png`))
    await app.ev(closeMenus)
  }
  await app.ev(zoom(100))
  const summary = Object.fromEntries(Object.entries(out).filter(([k]) => k !== 'size').map(([k, v]) => [k, v && 'inside' in v ? `${v.inside ? 'inside' : 'OUTSIDE'}/${v.near ? 'near' : 'FAR'}` : JSON.stringify(v)]))
  console.log(JSON.stringify({ summary, out }, null, 1))
} finally {
  await app.stop()
}
