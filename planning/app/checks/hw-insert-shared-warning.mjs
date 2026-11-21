// check: regression owner=3715c1b-insert-editor-device-backend-rate retire-after=1.6.16
// 3715c1b: the hardware insert editor learns the open device's backend + rate from `audio:state` (no ping needed). The null
// device opened by the audio:debugNull test hook is reported as an open wasapi-shared device at 48 kHz: the shared-mode
// warning icon must show next to Ping BEFORE any ping, and the stored 44.1 kHz round trip must get the "measured at another
// rate" warning. The icon is focused (tooltip visible) and shot in Mirage, Light and High contrast. Never pings, never opens
// a real device on purpose (debugNull closes any open device first). 3715c1b1aa gates D3 (tooltip above the icon, not over
// the rate warning) and D6 (warn text >= 4.5:1) in every theme.
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/hw-insert-shared-warning.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { newInsert, fullParams } = await import('../../../src/shared/audioInserts.ts')

// 3715c1b1a: optional scale (e.g. `1366x768 1.5` or `1366x768 150`) through MM_TEST_DPR, the harness pattern of b9e-run / CE-jl-cuts.
const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const scaleArg = Number(process.argv[3] ?? 1)
const dpr = scaleArg >= 50 ? scaleArg / 100 : scaleArg > 0 ? scaleArg : 1
const tag = dpr === 1 ? size : `${size}-${Math.round(dpr * 100)}`
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-hwshared-'))
const wav = path.join(scratch, 'guitar.wav')
const projectFile = path.join(scratch, 'hardware.montage.json')
const SR = 48000
{
  const frames = SR * 2
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const s = Math.round(Math.sin((2 * Math.PI * 440 * i) / SR) * 0.3 * 32767)
    buf.writeInt16LE(s, 44 + i * 4); buf.writeInt16LE(s, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

// 3715c1b1aa: Gray (its own --state-warning-text mix) and Pink added for the all-themes rule.
const THEMES = [{ id: 'mirage', skin: 'mirage' }, { id: 'light', skin: 'light' }, { id: 'hc', skin: 'mirage', contrast: true }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: projectFile, MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop', MM_TEST_DPR: String(dpr) }
const app = await startFresh({ port: (size === '1366x768' ? 9405 : 9406) + (dpr === 1 ? 0 : 10), env })
const out = { size, dpr, shots: [], measure: {} }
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
const editorState = `const ed = document.querySelector('[data-testid="fx-editor"][data-insert-type="hardware"]'); if (!ed) return null;
  const icon = ed.querySelector('[data-testid="fx-hw-shared-warning"]');
  return { icon: icon ? { label: icon.getAttribute('aria-label'), tabindex: icon.getAttribute('tabindex') } : null,
    warning: ed.querySelector('[data-testid="fx-hw-warning"]')?.textContent ?? null, readout: ed.querySelector('[data-testid="fx-hw-roundtrip-value"]')?.textContent ?? null,
    status: ed.querySelector('[data-testid="fx-hw-status"]')?.textContent ?? null }`
const focusIcon = `const i = document.querySelector('[data-testid="fx-hw-shared-warning"]'); if (!i) return null; i.scrollIntoView({ block: 'center' }); i.blur(); await new Promise((r) => setTimeout(r, 200)); i.focus();
  const find = () => [...document.querySelectorAll('[role="tooltip"]')].find((t) => /Shared mode/.test(t.textContent) && t.getClientRects().length > 0);
  let tip = null; for (let k = 0; k < 15 && !tip; k++) { await new Promise((r) => setTimeout(r, 200)); tip = find() } await new Promise((r) => setTimeout(r, 300)); if (!tip) return { focused: document.activeElement === i, tip: null };
  const b = tip.getBoundingClientRect(); return { focused: document.activeElement === i, tip: tip.textContent, inView: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight }`
// 3715c1b1a D2: icon focus box >= --hit-target-min, and the Ping row keeps the height it has without the icon (icon hidden in
// the same run = the asio/exclusive layout, which renders no icon). D3: does the open tooltip cover the rate warning? D5: the
// warning stays inside the editor. D6: warn text contrast against the first opaque background behind it.
const measure = `const ed = document.querySelector('[data-testid="fx-editor"][data-insert-type="hardware"]'); const i = ed?.querySelector('[data-testid="fx-hw-shared-warning"]');
  const row = ed?.querySelector('[data-testid="fx-hw-roundtrip"]'); const w = ed?.querySelector('[data-testid="fx-hw-warning"]'); if (!i || !row || !w) return null;
  const rr = (e) => { const b = e.getBoundingClientRect(); return { l: +b.left.toFixed(1), t: +b.top.toFixed(1), r: +b.right.toFixed(1), b: +b.bottom.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) } };
  const tip = [...document.querySelectorAll('[role="tooltip"]')].find((t) => /Shared mode/.test(t.textContent) && t.getClientRects().length > 0);
  const tb = tip ? rr(tip) : null; const wb = rr(w); const eb = rr(ed);
  const icon = rr(i); const rowWith = rr(row).h; const anchor = i.parentElement; anchor.style.display = 'none'; const rowWithout = rr(row).h; anchor.style.display = '';
  const overlap = tb ? !(tb.r <= wb.l || tb.l >= wb.r || tb.b <= wb.t || tb.t >= wb.b) : null;
  const parse = (c) => { const m = c.match(/rgba?\\(([^)]+)\\)/); if (m) { const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0] / 255, g: p[1] / 255, b: p[2] / 255, a: p[3] ?? 1 } }
    const s = c.match(/color\\(srgb ([^)]+)\\)/); if (s) { const p = s[1].split(/[ /]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 } } return null };
  const lum = (x) => { const f = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(x.r) + 0.7152 * f(x.g) + 0.0722 * f(x.b) };
  const fg = parse(getComputedStyle(w).color); let bgEl = w; let bg = null;
  for (; bgEl; bgEl = bgEl.parentElement) { const c = parse(getComputedStyle(bgEl).backgroundColor); if (c && c.a > 0.95) { bg = c; break } }
  const ratio = fg && bg ? +((Math.max(lum(fg), lum(bg)) + 0.05) / (Math.min(lum(fg), lum(bg)) + 0.05)).toFixed(2) : null;
  return { icon, rowWith, rowWithout, tip: tb, warning: wb, overlap, warnInEditor: wb.l >= eb.l - 0.5 && wb.r <= eb.r + 0.5 && w.scrollWidth <= w.clientWidth + 1,
    fg: getComputedStyle(w).color, bg: bgEl ? getComputedStyle(bgEl).backgroundColor : null, bgOf: bgEl ? (bgEl.className || bgEl.tagName) : null, ratio }`

try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]')?.click(); await new Promise((r) => setTimeout(r, 2000)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')?.click(); return true`)
  await wait(4000)
  const project = await saved()
  const src = project?.music?.tracks.find((t) => (t.clips ?? []).length > 0)
  check('the WAV is imported onto a track and the project saved', !!src)

  // a round trip stored at 44.1 kHz (812 samples): the device at 48 kHz must make the "measured at another rate" warning fire
  const ins = newInsert('hw1', 'hardware')
  const p = fullParams('hardware', ins.params)
  p[0] = 3; p[1] = 1; p[2] = 812; p[6] = 44100
  ins.params = p
  project.music.tracks = [{ ...src, id: 'hw-gtr', name: 'Guitar', pan: 0, gainDb: 0, inserts: [ins] }]
  writeFileSync(projectFile, JSON.stringify(project))
  // the null device first (reported open, wasapi-shared, 48 kHz): no real device is used for the shots
  out.nullClock = await app.ev(`await window.api.audio.close(); return await window.api.audio.debugNull(2)`).catch((e) => String(e))
  check('null device adopted through the test hook', out.nullClock?.ok === true, out.nullClock)
  await app.open(projectFile, { music: true })
  await wait(1500)
  if (!(await app.ev(`return !!document.querySelector('[data-testid="mixer-strip"][data-track-id="hw-gtr"]')`))) {
    await app.ev(`document.querySelector('[data-testid="music-view-mix"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  }
  check('Guitar strip shown in the mixer', await poll(`return !!document.querySelector('[data-testid="mixer-strip"][data-track-id="hw-gtr"]')`, 10000))
  // re-broadcast in case the workspace's own setup replaced the held state while the project opened
  out.nullClock2 = await app.ev(`return await window.api.audio.debugNull(2)`).catch((e) => String(e))
  await wait(800)
  await app.ev(`document.querySelector('[data-testid="mixer-strip"][data-track-id="hw-gtr"] [data-testid="mixer-chip-open"]')?.click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  if (!(await poll(editorState, 3000))) await app.ev(`document.querySelector('[data-testid="insert-item"][data-insert-type="hardware"] [data-testid="insert-open"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  out.editor = await poll(`const s = (() => { ${editorState} })(); return s && s.icon ? s : null`, 8000) ?? await app.ev(editorState)
  check('shared-mode icon next to Ping before any ping (no ping status yet)', !!out.editor?.icon && /Shared mode can shift the round trip/.test(out.editor.icon.label ?? '') && !out.editor.status, out.editor)
  check('"Measured at 44.1 kHz; the device runs at 48 kHz" warning in the app', /Measured at 44\.1 kHz; the device runs at 48 kHz/.test(out.editor?.warning ?? ''), out.editor?.warning)

  // 3715c1b1aa: focus emulation starts with the first capture; without it the first theme's tooltip never opened at measure
  // time (read as null in Mirage). A throwaway capture into the temp scratch folder turns it on before any measure.
  await app.shot(path.join(scratch, 'warmup.png'))
  for (const t of THEMES) {
    await app.ev(look(t))
    let f = await app.ev(focusIcon)
    let m = await app.ev(measure)
    // 3715c1b1aa: the 3715c1b1a run read the Mirage tooltip as null at measure time: re-focus and measure again (up to 3x)
    for (let k = 0; k < 3 && m && !m.tip; k++) { f = await app.ev(focusIcon); m = await app.ev(measure) }
    out.measure[t.id] = m
    await app.ev(focusIcon) // hiding the icon for the row measure dropped focus: show the tooltip again for the shot
    const file = path.join(shotsDir, `hw-insert-shared-warning-${t.id}-${tag}.png`)
    await app.shot(file)
    out.shots.push(file)
    check(`${t.id}: icon focus box >= 24x24 (hit target)`, m && m.icon.w >= 24 && m.icon.h >= 24, m?.icon)
    check(`${t.id}: Ping row height unchanged by the icon`, m && Math.abs(m.rowWith - m.rowWithout) < 0.5, { with: m?.rowWith, without: m?.rowWithout })
    check(`${t.id}: rate warning inside the editor, not clipped`, m?.warnInEditor, m?.warning)
    // 3715c1b1aa D3: the tooltip opens above the icon (side="above") and never covers the rate warning; D6: warn text >= 4.5:1
    check(`${t.id}: tooltip does not cover the rate warning`, m?.tip && m.overlap === false && m.tip.b <= m.icon.t + 0.5, { tip: m?.tip, warning: m?.warning, icon: m?.icon })
    check(`${t.id}: warn text contrast >= 4.5:1`, m?.ratio >= 4.5, `${m?.ratio}:1 (${m?.fg} on ${m?.bg} of ${m?.bgOf})`)
    // the first focus in a not-yet-focused window can land only once the window is captured: read the tooltip again
    const after = await app.ev(`const tip = [...document.querySelectorAll('[role="tooltip"]')].find((t) => /Shared mode/.test(t.textContent) && t.getClientRects().length > 0); if (!tip) return null; const b = tip.getBoundingClientRect(); return { tip: tip.textContent, inView: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight }`)
    const seen = f?.tip ? f : after
    check(`${t.id}: icon focused, tooltip visible in view`, f?.focused && /Shared mode/.test(seen?.tip ?? '') && seen?.inView, { before: f, afterShot: after })
  }
  await app.ev(look(THEMES[0]))
  check(`${THEMES.length} theme shots`, out.shots.length === THEMES.length &&out.shots.every((f) => existsSync(f)))
} catch (e) {
  check('check ran to the end', false, String(e).slice(0, 400))
} finally {
  await app.ev(`await window.api.audio.close(); return true`).catch(() => null)
  await app.stop()
}
out.passAll = results.length > 0 && results.every((r) => r.pass)
console.log(JSON.stringify({ size, dpr, passAll: out.passAll, editor: out.editor, measure: out.measure, shots: out.shots.map((f) => path.basename(f)) }, null, 1))
process.exit(out.passAll ? 0 : 1)
