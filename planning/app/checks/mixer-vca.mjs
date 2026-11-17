// check: regression owner=R12b-G4-VCA-macros retire-after=1.6.14
// VCA groups in the real app: Add VCA in the mixer, put "Left" in it from the VCA menu, pull the VCA fader down: the saved
// faders do not move, the exported mix has Left lowered by the VCA level (dB printed) and Right unchanged (no summing);
// one Ctrl Z takes the whole drag back. Spill shows only Left (banner, Esc shows all). Fold to faders writes the level
// into Left's fader and sets the VCA to 0 dB: the next export is the same level. Shots of the VCA strip + menu in 7 themes
// (menu panel opaque and inside the window; VCA dB/M/S/Spill/⋯ inside the docked board with Activity open). Keyboard walk with
// real keys: Tab fader → M → S → Spill → ⋯ with focus rings, arrows move the fader, Enter/Esc on ⋯, Esc ends Spill.
// Material: one stereo WAV (left 300 Hz, right 1 kHz, both -12 dBFS) on two tracks: Left panned hard left, Right hard right.
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mixer-vca.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-mixer-vca-'))
const wav = path.join(scratch, 'left-right.wav')
const projectFile = path.join(scratch, 'vca.montage.json')
const mixFile = path.join(scratch, 'Mix vca.wav')
const SR = 48000
{
  const frames = SR * 4
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 300 * i) / SR) * 0.25 * 32767), 44 + i * 4)
    buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 1000 * i) / SR) * 0.25 * 32767), 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

/** RMS in dBFS of one channel (0 left, 1 right) of a PCM 16/24-bit or float WAV between two times (s). */
function rmsDb(file, ch, from, to) {
  const b = readFileSync(file)
  let p = 12, fmt = null, data = null
  while (p + 8 <= b.length) {
    const id = b.toString('latin1', p, p + 4), len = b.readUInt32LE(p + 4)
    if (id === 'fmt ') fmt = { format: b.readUInt16LE(p + 8), channels: b.readUInt16LE(p + 10), rate: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) }
    if (id === 'data') data = { at: p + 8, len }
    p += 8 + len + (len & 1)
  }
  if (!fmt || !data) return null
  const bps = fmt.bits / 8, frame = bps * fmt.channels
  const read = (o) => (fmt.format === 3 ? b.readFloatLE(o) : fmt.bits === 24 ? b.readIntLE(o, 3) / 8388608 : b.readInt16LE(o) / 32768)
  let s = 0, n = 0
  for (let i = Math.floor(from * fmt.rate); i < Math.floor(to * fmt.rate) && (i + 1) * frame <= data.len; i++, n++) { const v = read(data.at + i * frame + ch * bps); s += v * v }
  return n ? 10 * Math.log10(s / n + 1e-30) : null
}
const levels = (f) => ({ left: rmsDb(f, 0, 1, 3), right: rmsDb(f, 1, 1, 3) })

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: projectFile, MM_TEST_SAVE_WAV: mixFile, MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop' }
const app = await startFresh({ port: size === '1366x768' ? 9405 : 9406, env })
const out = { size, shots: [] }
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 500)) }
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }
async function saved() {
  const was = existsSync(projectFile) ? readFileSync(projectFile, 'utf8') : null
  await app.ev(`document.activeElement?.blur?.(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })); return true`)
  for (let i = 0; i < 60; i++) {
    await wait(300)
    if (!existsSync(projectFile)) continue
    const now = readFileSync(projectFile, 'utf8')
    if (now !== was) { try { return JSON.parse(now) } catch { /* still being written */ } }
  }
  return was ? JSON.parse(was) : null
}
const setSelect = (sel, v) => app.ev(`const s = document.querySelector(${JSON.stringify(sel)}); if (!s) return null; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return s.value`)
const FINAL = new Set(['done', 'completed', 'succeeded', 'failed', 'cancelled'])
const renderJobs = () => app.ev(`return (await window.api.jobs.list()).filter((x) => x.type === 'audio-render').map((x) => x.status + (x.error ? ': ' + x.error : ''))`)
const nullClock = () => app.ev(`await window.api.audio.close(); return await window.api.audio.debugNull(2, { realtime: true })`).catch((e) => String(e))
async function exportMix(copyTo) {
  await nullClock()
  await wait(800)
  const before = (await renderJobs()).length
  await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === 'File'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => e.getAttribute('role') === 'menuitem' && (e.textContent || '').trim().startsWith('Export') && (e.textContent || '').includes('▸')); b.click(); b.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').trim().startsWith('Mix as')); if (!b) throw new Error('no Mix as menu item'); b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  if (!(await poll(`return !!document.querySelector('[data-testid="render-mix-dialog"]')`, 5000))) return { error: 'mix dialog did not open' }
  await app.ev(`document.querySelector('[data-testid="export-view-advanced"]')?.click(); await new Promise((r) => setTimeout(r, 200)); return true`)
  await setSelect('[data-testid="render-stems"]', 'mix')
  await setSelect('[data-testid="render-bits"]', 'wav24')
  await app.ev(`document.querySelector('[data-testid="render-start"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  for (let i = 0; i < 90; i++) {
    const s = await renderJobs()
    if (s.length > before && s.slice(before).every((x) => FINAL.has(x.split(':')[0]))) {
      const ok = s.slice(before).every((x) => x === 'done') && existsSync(mixFile)
      if (ok) copyFileSync(mixFile, copyTo)
      return { jobs: s.slice(before), ok }
    }
    await wait(500)
  }
  return { error: 'render did not finish' }
}
const VCA = '[data-testid="mixer-vca"]'
const vcaOf = (p) => p?.music?.vcas?.[0] ?? null
const trk = (p, id) => p?.music?.tracks.find((t) => t.id === id)
const visibleStrips = `return [...document.querySelectorAll('[data-testid="mixer-strip"]')].map((e) => e.dataset.trackId)`
// The open menu panel is portaled (DetailsMenu): its controls live under [data-testid="mixer-vca-menu-panel"].
const PANEL = '[data-testid="mixer-vca-menu-panel"]'
// Waits until the details is open AND the portaled panel is placed (visibility visible), so a shot never catches only the tooltip.
const openMenu = `const d = document.querySelector('${VCA} [data-testid="mixer-vca-menu"]'); if (!d) return false;
  const ready = () => { const p = document.querySelector('${PANEL}'); return d.open && p && getComputedStyle(p).visibility === 'visible' && p.getBoundingClientRect().height > 0 };
  for (let n = 0; n < 3 && !ready(); n++) { if (!d.open) d.querySelector('summary')?.click(); for (let i = 0; i < 20 && !ready(); i++) await new Promise((r) => setTimeout(r, 100)) }
  await new Promise((r) => setTimeout(r, 300)); return ready()`
// Panel surface and placement: opaque background, a border, inside the window, not over the strip it belongs to.
const panelInfo = `const p = document.querySelector('${PANEL}'); const t = p?.querySelector('.mx-vca-tools'); if (!p || !t) return null;
  const cs = getComputedStyle(t); const r = t.getBoundingClientRect(); const bg = cs.backgroundColor;
  const opaque = bg !== 'transparent' && !/rgba\\([^)]*,\\s*0\\)$/.test(bg);
  return { bg, opaque, border: cs.borderTopWidth + ' ' + cs.borderTopStyle, width: Math.round(r.width), inWindow: r.left >= 0 && r.top >= 0 && r.right <= document.documentElement.clientWidth && r.bottom <= document.documentElement.clientHeight,
    foldRow: (() => { const f = t.querySelector('.mx-vca-fold'); const a = t.querySelector('[data-testid="mixer-vca-attr-solo"]')?.closest('.ui-field'); return !!f && !!a && f.getBoundingClientRect().top >= a.getBoundingClientRect().bottom - 0.5 })() }`
// VCA strip controls inside the visible docked board (no scrolling needed).
const stripFit = `const b = document.querySelector('[data-testid="mixer"] .mx-board'); const v = document.querySelector('${VCA}'); if (!b || !v) return null; b.scrollTop = 0; await new Promise((r) => setTimeout(r, 200));
  const br = b.getBoundingClientRect(); const fr = v.querySelector('.mu-fader-row').getBoundingClientRect();
  const parts = { db: '[data-testid="mixer-vca-db"]', m: '[data-testid="mixer-vca-mute"]', s: '[data-testid="mixer-vca-solo"]', spill: '[data-testid="mixer-vca-spill"]', menu: '[data-testid="mixer-vca-menu"] > summary' };
  const out = { board: Math.round(br.height), fader: Math.round(fr.height) };
  for (const [k, sel] of Object.entries(parts)) { const r = v.querySelector(sel)?.getBoundingClientRect(); out[k] = !!r && r.height > 0 && r.top >= br.top - 0.5 && r.bottom <= br.bottom + 0.5 }
  out.all = ['db', 'm', 's', 'spill', 'menu'].every((k) => out[k]); return out`
const closeMenu = `const d = document.querySelector('${VCA} [data-testid="mixer-vca-menu"]'); if (d?.open) d.querySelector('summary')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`
// Real key presses through DevTools (Input.dispatchKeyEvent) in the app window, so Tab moves focus and :focus-visible applies.
async function keys() {
  const ts = await (await fetch(`http://127.0.0.1:${app.port}/json`)).json()
  const page = ts.find((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker') && !/picker|#view|#popout|[?&]view=/i.test(t.url))
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r) => (ws.onopen = r))
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  const press = async (key, code, vk, shift = false) => {
    const modifiers = shift ? 8 : 0
    // Enter needs a keyDown with text so a focused button / summary is activated (rawKeyDown alone sends no click).
    await send('Input.dispatchKeyEvent', key === 'Enter' ? { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, text: '\r', unmodifiedText: '\r' } : { type: 'rawKeyDown', key, code, windowsVirtualKeyCode: vk, modifiers })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, modifiers })
    await wait(150)
  }
  return { press, close: () => ws.close() }
}
async function faderDown(n) {
  for (let i = 0; i < n; i++) {
    await app.ev(`const s = document.querySelector('${VCA} .mu-fader-row [role="slider"]'); s.focus(); s.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 150)); return true`)
  }
  await wait(600)
}

try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]')?.click(); await new Promise((r) => setTimeout(r, 2000)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')?.click(); return true`)
  await wait(4000)
  const project = await saved()
  const src = project?.music?.tracks.find((t) => (t.clips ?? []).length > 0)
  check('the stereo WAV is imported and the project saved', !!src)
  project.music.tracks = [
    { ...src, id: 'vl', name: 'Left', pan: -1, gainDb: 0 },
    { ...src, id: 'vr', name: 'Right', pan: 1, gainDb: 0, clips: src.clips.map((c) => ({ ...c, id: `${c.id}-r` })) }
  ]
  writeFileSync(projectFile, JSON.stringify(project))
  await app.open(projectFile, { music: true })
  await wait(1500)
  await nullClock()
  if (!(await app.ev(`return !!document.querySelector('[data-testid="mixer-strip"][data-track-id="vl"]')`))) {
    await app.ev(`document.querySelector('[data-testid="music-view-mix"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  }
  check('both strips in the mixer', await poll(`return document.querySelectorAll('[data-testid="mixer-strip"]').length === 2`, 10000))
  const base = await exportMix(path.join(scratch, 'base.wav'))
  out.base = base.ok ? levels(path.join(scratch, 'base.wav')) : base
  check('baseline export', base.ok, out.base)

  // Add VCA (no selection: no members), then Left from its menu.
  await app.ev(`document.querySelector('[data-testid="mixer-add-vca"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  const added = await poll(`return !!document.querySelector('${VCA}')`, 5000)
  if (!added) {
    const p0 = await saved()
    out.addDiag = await app.ev(`const m = document.querySelector('[data-testid="mixer"]'); return { docked: m?.dataset.docked, mixers: document.querySelectorAll('[data-testid="mixer"]').length, addBtn: !!document.querySelector('[data-testid="mixer-add-vca"]'), vcas: ${JSON.stringify(p0?.music?.vcas ?? null)} }`)
  }
  check('Add VCA puts a VCA strip in the mixer', added, out.addDiag)
  check('VCA menu opens', await app.ev(openMenu))
  out.memberPick = await app.ev(`const i = [...document.querySelectorAll('${PANEL} [data-testid="mixer-vca-member"]')].find((e) => (e.parentElement?.textContent || '').includes('Left')); if (!i) return null; i.click(); await new Promise((r) => setTimeout(r, 700)); return i.checked`)
  let p = await saved()
  check('Left is a member; the VCA is saved at 0 dB', JSON.stringify(vcaOf(p)?.members) === '["vl"]' && vcaOf(p)?.gainDb === 0, vcaOf(p))
  // Close the Activity panel the export opened (it squeezes the docked mixer), then shoot the open menu in every theme.
  await app.ev(`const b = [...document.querySelectorAll('button')].find((e) => /^(Close|Hide) activity$/i.test(e.getAttribute('aria-label') || '')); b?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  out.menuOpenByTheme = {}
  out.panelByTheme = {}
  for (const t of THEMES) {
    await app.ev(look(t))
    out.menuOpenByTheme[t.id] = await app.ev(openMenu)
    out.panelByTheme[t.id] = await app.ev(panelInfo)
    const f = path.join(shotsDir, `mixer-vca-menu-${t.id}-${size}.png`)
    await app.shot(f); out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
  check('menu panel open for the shot in every theme', Object.values(out.menuOpenByTheme).every(Boolean), out.menuOpenByTheme)
  check('menu panel opaque, bordered, inside the window, Fold on its own row (every theme)', Object.values(out.panelByTheme).every((x) => x?.opaque && x.inWindow && x.foldRow && x.border.startsWith('1px')), out.panelByTheme)
  await app.ev(closeMenu)

  // Pull the VCA fader down; the members' own faders stay; one Ctrl Z takes the whole drag back.
  await faderDown(3)
  p = await saved()
  const vdb = vcaOf(p)?.gainDb
  out.vcaDb = vdb
  check('VCA level below 0 dB, Left and Right faders unchanged', typeof vdb === 'number' && vdb < -1 && trk(p, 'vl')?.gainDb === 0 && trk(p, 'vr')?.gainDb === 0, { vdb, l: trk(p, 'vl')?.gainDb })
  const moved = await exportMix(path.join(scratch, 'vca.wav'))
  out.vca = moved.ok ? levels(path.join(scratch, 'vca.wav')) : moved
  const dl = out.vca?.left - out.base?.left, dr = out.vca?.right - out.base?.right
  check('export: Left lowered by the VCA level, Right unchanged (no summing)', moved.ok && Math.abs(dl - vdb) < 0.1 && Math.abs(dr) < 0.05, { dl, dr, vdb })
  // The export re-opened Activity, which squeezes the docked mixer: the VCA dB, M/S, Spill and ⋯ must still be in view.
  out.stripFit = await app.ev(stripFit)
  check('VCA dB, M, S, Spill, ⋯ inside the visible docked board (Activity open)', out.stripFit?.all, out.stripFit)
  for (const t of THEMES) {
    await app.ev(look(t))
    const f = path.join(shotsDir, `mixer-vca-strip-${t.id}-${size}.png`)
    await app.shot(f); out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
  await app.ev(`document.activeElement?.blur?.(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return true`)
  p = await saved()
  check('one Ctrl Z takes the whole fader move back', vcaOf(p)?.gainDb === 0 && JSON.stringify(vcaOf(p)?.members) === '["vl"]', vcaOf(p))

  // Spill: only Left is shown; Esc shows both again.
  await app.ev(`document.querySelector('${VCA} [data-testid="mixer-vca-spill"]').click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  out.spill = await app.ev(visibleStrips)
  const banner = await app.ev(`return !!document.querySelector('[data-testid="mixer-spill-banner"]')`)
  check('Spill shows only the VCA members (banner shown)', JSON.stringify(out.spill) === '["vl"]' && banner, out.spill)
  { const f = path.join(shotsDir, `mixer-vca-spill-mirage-${size}.png`); await app.shot(f); out.shots.push(f) }
  await app.ev(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); await new Promise((r) => setTimeout(r, 500)); return true`)
  out.unspill = await app.ev(visibleStrips)
  check('Esc shows every strip again', (out.unspill ?? []).length === 2, out.unspill)

  // Fold to faders: same mix, level now on Left's fader, VCA back at 0 dB.
  await faderDown(3)
  p = await saved()
  const v2 = vcaOf(p)?.gainDb
  await app.ev(openMenu)
  await app.ev(`document.querySelector('${PANEL} [data-testid="mixer-vca-fold"]').click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  p = await saved()
  check('Fold to faders: Left fader = VCA level, VCA at 0 dB', vcaOf(p)?.gainDb === 0 && Math.abs((trk(p, 'vl')?.gainDb ?? 99) - v2) < 1e-9, { v2, left: trk(p, 'vl')?.gainDb })
  await app.ev(closeMenu)
  const folded = await exportMix(path.join(scratch, 'fold.wav'))
  out.fold = folded.ok ? levels(path.join(scratch, 'fold.wav')) : folded
  check('export after fold: Left lowered by the same amount', folded.ok && Math.abs(out.fold.left - out.base.left - v2) < 0.1 && Math.abs(out.fold.right - out.base.right) < 0.05, { dl: out.fold?.left - out.base?.left, v2 })

  // Keyboard walk with real key presses: Tab order fader → M → S → Spill → ⋯ with a visible focus ring; arrows move the fader;
  // Enter on ⋯ opens the panel, Esc closes it and focus returns to ⋯; Esc ends Spill.
  const k = await keys()
  try {
    // Start on the control before the VCA fader in tab order: focus the fader, then Shift+Tab (a real key press) steps back.
    await app.ev(`document.querySelector('${VCA} .mu-fader-row [role="slider"]').focus(); return true`)
    await k.press('Tab', 'Tab', 9, true)
    out.tabStart = await app.ev(`const a = document.activeElement; return { tag: a?.tagName, label: (a?.getAttribute('aria-label') ?? a?.textContent ?? '').trim().slice(0, 30), inVca: !!a?.closest('${VCA}') }`)
    const want = [['fader', '.mu-fader-row [role="slider"]'], ['M', '[data-testid="mixer-vca-mute"]'], ['S', '[data-testid="mixer-vca-solo"]'], ['Spill', '[data-testid="mixer-vca-spill"]'], ['⋯', '[data-testid="mixer-vca-menu"] > summary']]
    out.tabWalk = []
    for (const [name, sel] of want) {
      await k.press('Tab', 'Tab', 9)
      const f = await app.ev(`const a = document.activeElement; const cs = getComputedStyle(a); return { on: a === document.querySelector('${VCA} ${sel}'), ring: (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (!!cs.boxShadow && cs.boxShadow !== 'none'), label: (a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 30) }`)
      out.tabWalk.push({ name, ...f })
      check(`Tab reaches VCA ${name} with a visible focus ring`, f?.on && f.ring, f)
    }
    const val = `return Number(document.querySelector('${VCA} .mu-fader-row [role="slider"]').getAttribute('aria-valuenow'))`
    await app.ev(`document.querySelector('${VCA} .mu-fader-row [role="slider"]').focus(); return true`)
    const v0 = await app.ev(val)
    await k.press('ArrowUp', 'ArrowUp', 38)
    const v1 = await app.ev(val)
    await k.press('ArrowDown', 'ArrowDown', 40)
    await k.press('ArrowDown', 'ArrowDown', 40)
    const v2k = await app.ev(val)
    check('ArrowUp / ArrowDown move the VCA fader', v1 > v0 && v2k < v1, { v0, v1, v2: v2k })
    await app.ev(`document.querySelector('${VCA} [data-testid="mixer-vca-menu"] > summary').focus(); return true`)
    await k.press('Enter', 'Enter', 13)
    await wait(400)
    const opened = await app.ev(`return !!document.querySelector('${VCA} [data-testid="mixer-vca-menu"]').open && !!document.querySelector('${PANEL}')`)
    check('Enter on ⋯ opens the VCA panel', opened)
    await k.press('Escape', 'Escape', 27)
    await wait(300)
    const closed = await app.ev(`const d = document.querySelector('${VCA} [data-testid="mixer-vca-menu"]'); return { closed: !d.open && !document.querySelector('${PANEL}'), focusOnMenu: document.activeElement === d.querySelector('summary') }`)
    check('Esc closes the panel and focus returns to ⋯', closed?.closed && closed.focusOnMenu, closed)
    await app.ev(`document.querySelector('${VCA} [data-testid="mixer-vca-spill"]').focus(); return true`)
    await k.press('Enter', 'Enter', 13)
    await wait(400)
    const spilled = await app.ev(`return !!document.querySelector('[data-testid="mixer-spill-banner"]')`)
    await k.press('Escape', 'Escape', 27)
    await wait(400)
    const unspilled = await app.ev(`return { banner: !!document.querySelector('[data-testid="mixer-spill-banner"]'), strips: document.querySelectorAll('[data-testid="mixer-strip"]').length }`)
    check('Enter on Spill spills, Esc ends Spill', spilled && !unspilled?.banner && unspilled?.strips === 2, { spilled, ...unspilled })
  } finally { k.close() }
} catch (e) {
  check('no exception', false, String(e?.stack ?? e))
} finally {
  out.passAll = results.every((r) => r.pass)
  out.results = results
  writeFileSync(path.join(shotsDir, `mixer-vca-${size}.json`), JSON.stringify(out, null, 2))
  console.log(out.passAll ? 'passAll' : 'FAILED', JSON.stringify({ base: out.base, vca: out.vca, fold: out.fold, vcaDb: out.vcaDb }))
  await app.stop()
}
process.exit(out.passAll ? 0 : 1)
