// check: regression owner=R12b-strip-core retire-after=1.6.13
// Channel strip core: parametric EQ, compressor and gate on one track in "Effects on <track>"; each row shows its strip
// thumbnail; the compressor's Stereo mode set to Side only (segmented control) puts an "S" tag on its thumbnail; Ctrl Z
// undoes it (one step). Stereo mode keeps its choices on one line at Detector height in the compressor, gate and EQ editors;
// real Tab / Right arrow / Ctrl Z reach and change it. A bypassed gate row draws a grey curve unlike the accent ones.
// Shots: the editors with Stereo mode, the row list with the three thumbnails, and the list with the gate bypassed.
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-strip-core.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const dir = path.join(os.tmpdir(), 'mm-r12b-strip-core')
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
const tag = 'r12b-strip'

const app = await startFresh({ port: 9391, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size } })
const out = { size }
const click = (sel) => app.ev(`const e = document.querySelector('${sel}'); if (!e) return false; e.focus(); e.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
const pick = (sel, value) => app.ev(`const s = document.querySelector('${sel}'); if (!s) return false;
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(value)});
  s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return true`)
// rows: type, thumbnail kind, mid/side tag, thumbnail inside the row and the dialog
const rows = `return [...document.querySelectorAll('[data-testid="strip-slots"] [data-testid="insert-item"]')].map((li) => {
  const t = li.querySelector('[data-testid="strip-thumb"]'); const r = t?.getBoundingClientRect(); const d = li.closest('.ui-dialog')?.getBoundingClientRect();
  return { type: li.dataset.insertType, thumb: t ? t.className.replace('strip-thumb ', '') : null, part: t?.dataset.part ?? null, label: t?.getAttribute('title') ?? null,
    inside: !!(r && d && r.left >= d.left && r.right <= d.right), w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0 } })`
const mode = `const e = document.querySelector('[data-testid="fx-editor"]'); const p = e?.querySelector('[data-testid="fx-param"][data-key="stereoMode"]');
  if (!p) return null; return { tabs: [...p.querySelectorAll('[role="tab"]')].map((x) => x.textContent.trim()), selected: p.querySelector('[role="tab"][aria-selected="true"]')?.textContent.trim() ?? null }`
// Stereo mode layout in the open editor: one text line per choice, the same height as another segmented control's choices
// (Detector / Key input), inside its grid cell, and at least one grid gap before a neighbour on the same row.
const geo = `const e = document.querySelector('[data-testid="fx-editor"]'); const p = e?.querySelector('[data-testid="fx-param"][data-key="stereoMode"]');
  if (!p) return null; const tabs = [...p.querySelectorAll('[role="tab"]')];
  const lines = tabs.map((t) => { const r = document.createRange(); r.selectNodeContents(t); return new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size });
  const h = tabs.map((t) => Math.round(t.getBoundingClientRect().height));
  const other = [...e.querySelectorAll('[data-testid="fx-param"] [role="tab"]')].find((t) => !p.contains(t));
  const list = p.querySelector('[role="tablist"]').getBoundingClientRect(); const cell = p.getBoundingClientRect();
  const gridGap = parseFloat(getComputedStyle(p.parentElement).columnGap) || 0;
  const sib = [...p.parentElement.children].filter((c) => c !== p).map((c) => c.getBoundingClientRect()).filter((r) => r.top < list.bottom && r.bottom > list.top && r.left >= list.right - 1);
  const nextGap = sib.length ? Math.round(Math.min(...sib.map((r) => r.left)) - list.right) : null;
  const otherH = other ? Math.round(other.getBoundingClientRect().height) : null;
  const ok = lines.every((n) => n === 1) && (otherH === null || h.every((x) => Math.abs(x - otherH) <= 1)) && list.right <= cell.right + 0.5 && (nextGap === null || nextGap >= gridGap);
  return { type: e.dataset.insertType ?? null, lines, h, otherH, other: other?.closest('[data-key]')?.dataset.key ?? null, fits: list.right <= cell.right + 0.5, nextGap, gridGap, ok }`
const openEditor = (type) => app.ev(`const li = document.querySelector('[data-testid="strip-slots"] [data-testid="insert-item"][data-insert-type="${type}"]'); const b = li?.querySelector('[data-testid="insert-open"]');
  if (!b) return false; if (b.getAttribute('aria-expanded') !== 'true') b.click(); await new Promise((r) => setTimeout(r, 600)); return document.querySelector('[data-testid="fx-editor"]')?.dataset.insertType ?? true`)
// Real key presses through DevTools (synthetic DOM events do not move focus or trigger default actions).
const KEYS = { Tab: 9, ArrowRight: 39, z: 90 }
const press = async (key, modifiers = 0) => {
  const t = (await app.targets()).find((x) => !/picker|#view|#popout|[?&]view=/i.test(x.url)) ?? (await app.targets())[0]
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r) => { ws.onopen = r })
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  try {
    await send('Emulation.setFocusEmulationEnabled', { enabled: true })
    const code = key.length === 1 ? `Key${key.toUpperCase()}` : key
    const base = { key, code, windowsVirtualKeyCode: KEYS[key], nativeVirtualKeyCode: KEYS[key], modifiers }
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base })
    if (key.length === 1 && !modifiers) await send('Input.dispatchKeyEvent', { type: 'char', ...base, text: key })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base })
  } finally { ws.close() }
  await wait(600)
}
const focusInfo = `const a = document.activeElement; const p = a?.closest('[data-testid="fx-param"]'); return { key: p?.dataset.key ?? null, role: a?.getAttribute('role') ?? null, text: a?.textContent.trim().slice(0, 20) ?? null }`
const shoot = async (name, scrollSel, themes = THEMES) => {
  for (const t of themes) {
    await app.ev(look(t))
    await app.ev(`document.querySelector('${scrollSel}')?.scrollIntoView({ block: 'nearest' }); return true`)
    await app.shot(path.join(shotsDir, `${tag}-${name}-${t.id}-${size}.png`))
  }
  await app.ev(look(THEMES[0]))
}
try {
  await wait(1500)
  await click('[data-hub="new-music"]')
  await click('[data-testid="nm-create"]')
  await wait(2000)
  await click('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')
  await wait(3500)
  out.opened = await click('[data-testid="mixer-strip"] [data-testid="mixer-chip-add"]')
  for (const t of ['parametricEq', 'gate', 'compressor']) out[`add-${t}`] = await pick('[data-testid="strip-slots"] [data-testid="insert-add"]', t)
  // the compressor (added last) has its editor open: choose Side only
  out.modeBefore = await app.ev(mode)
  out.chooseSide = await app.ev(`const tab = [...document.querySelectorAll('[data-testid="fx-editor"] [data-testid="fx-param"][data-key="stereoMode"] [role="tab"]')].find((x) => x.textContent.trim() === 'Side only');
    if (!tab) return false; tab.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  out.modeAfter = await app.ev(mode)
  out.rowsSide = await app.ev(rows)
  out.geoCompressor = await app.ev(geo)
  await shoot('editor-side', '[data-testid="fx-editor"] [data-key="stereoMode"]')
  // undo the mode change: one step back to Stereo
  await app.ev(`document.activeElement?.blur?.(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 800)); return true`)
  out.modeUndone = await app.ev(mode)
  out.rowsUndone = await app.ev(rows)
  // keyboard: Tab from the control before the group lands on the group's selected choice; Right arrow picks Mid only;
  // Ctrl Z (real keys) undoes it in one step
  out.kbFocusBefore = await app.ev(`const e = document.querySelector('[data-testid="fx-editor"]'); const sel = e?.querySelector('[data-key="stereoMode"] [role="tab"][tabindex="0"]');
    const all = [...e.querySelectorAll('button, input, select, textarea, [tabindex]')].filter((x) => x.tabIndex >= 0 && !x.disabled && x.offsetParent !== null);
    const i = all.indexOf(sel); if (i < 1) return null; all[i - 1].focus(); const a = document.activeElement; return { key: a.closest('[data-key]')?.dataset.key ?? null, text: a.textContent.trim().slice(0, 20) }`)
  await press('Tab')
  out.kbAfterTab = await app.ev(focusInfo)
  await press('ArrowRight')
  out.kbAfterRight = { focus: await app.ev(focusInfo), mode: await app.ev(mode) }
  await app.ev(`document.activeElement?.blur?.(); return true`)
  await press('z', 2)
  out.kbAfterUndo = await app.ev(mode)
  out.kbOk = out.kbAfterTab?.key === 'stereoMode' && out.kbAfterTab?.role === 'tab' && out.kbAfterRight.mode?.selected === 'Mid only' && out.kbAfterUndo?.selected === 'Stereo'
  // redo-free: choose Side only again for the row shots, then close the editor so the three rows and thumbnails show together
  await app.ev(`const tab = [...document.querySelectorAll('[data-testid="fx-editor"] [data-testid="fx-param"][data-key="stereoMode"] [role="tab"]')].find((x) => x.textContent.trim() === 'Side only'); tab?.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  // the gate and parametric EQ editors share the grid: same one-line check, shots in mirage / light / high contrast
  const three = THEMES.filter((t) => ['mirage', 'light', 'hc'].includes(t.id))
  out.openGate = await openEditor('gate')
  out.geoGate = await app.ev(geo)
  await shoot('editor-gate', '[data-testid="fx-editor"] [data-key="stereoMode"]', three)
  out.openEq = await openEditor('parametricEq')
  out.geoEq = await app.ev(geo)
  await shoot('editor-eq', '[data-testid="fx-editor"] [data-key="stereoMode"]', three)
  out.closed = await app.ev(`const b = [...document.querySelectorAll('[data-testid="strip-slots"] [data-testid="insert-open"]')].find((x) => x.getAttribute('aria-expanded') === 'true'); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  out.rowsFinal = await app.ev(rows)
  await shoot('rows', '[data-testid="strip-slots"] [data-testid="insert-add"]')
  // bypass the gate: its curve turns grey (still visible) while the others keep the accent
  out.bypassGate = await app.ev(`const li = document.querySelector('[data-testid="strip-slots"] [data-testid="insert-item"][data-insert-type="gate"]'); const b = li?.querySelector('[data-testid="insert-bypass"]');
    if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 600)); return li.classList.contains('bypassed')`)
  out.strokes = {}
  for (const t of THEMES) {
    await app.ev(look(t))
    out.strokes[t.id] = await app.ev(`const s = (ty) => { const l = document.querySelector('[data-testid="strip-slots"] [data-testid="insert-item"][data-insert-type="' + ty + '"] .strip-thumb-line'); return l ? getComputedStyle(l).stroke : null };
      return { gate: s('gate'), compressor: s('compressor') }`)
  }
  await app.ev(look(THEMES[0]))
  await shoot('rows-bypassed', '[data-testid="strip-slots"] [data-testid="insert-add"]')
  const fin = out.rowsFinal ?? []
  out.geoOk = !!(out.geoCompressor?.ok && out.geoGate?.ok && out.geoEq?.ok)
  out.bypassOk = out.bypassGate === true && Object.values(out.strokes).every((s) => s.gate && s.compressor && s.gate !== s.compressor)
  out.passAll = fin.length === 3 && fin.every((r) => r.thumb && r.inside && r.w > 0) &&
    fin.find((r) => r.type === 'compressor')?.part === 'Side only' && fin.filter((r) => r.part).length === 1 &&
    out.modeAfter?.selected === 'Side only' && out.modeUndone?.selected === 'Stereo' &&
    JSON.stringify(out.modeBefore?.tabs) === JSON.stringify(['Stereo', 'Mid only', 'Side only']) &&
    out.geoOk && out.kbOk && out.bypassOk
  console.log(JSON.stringify(out, null, 1))
} finally {
  await app.stop()
}
