// check: regression owner=3715c1b-insert-editor-device-backend-rate retire-after=1.6.16
// 3715c1b: the hardware insert editor learns the open device's backend + rate from `audio:state` (no ping needed). The null
// device opened by the audio:debugNull test hook is reported as an open wasapi-shared device at 48 kHz: the shared-mode
// warning icon must show next to Ping BEFORE any ping, and the stored 44.1 kHz round trip must get the "measured at another
// rate" warning. The icon is focused (tooltip visible) and shot in Mirage, Light and High contrast. Never pings, never opens
// a real device on purpose (debugNull closes any open device first).
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/hw-insert-shared-warning.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { newInsert, fullParams } = await import('../../../src/shared/audioInserts.ts')

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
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

const THEMES = [{ id: 'mirage', skin: 'mirage' }, { id: 'light', skin: 'light' }, { id: 'hc', skin: 'mirage', contrast: true }]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: projectFile, MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop' }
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
const editorState = `const ed = document.querySelector('[data-testid="fx-editor"][data-insert-type="hardware"]'); if (!ed) return null;
  const icon = ed.querySelector('[data-testid="fx-hw-shared-warning"]');
  return { icon: icon ? { label: icon.getAttribute('aria-label'), tabindex: icon.getAttribute('tabindex') } : null,
    warning: ed.querySelector('[data-testid="fx-hw-warning"]')?.textContent ?? null, readout: ed.querySelector('[data-testid="fx-hw-roundtrip-value"]')?.textContent ?? null,
    status: ed.querySelector('[data-testid="fx-hw-status"]')?.textContent ?? null }`
const focusIcon = `const i = document.querySelector('[data-testid="fx-hw-shared-warning"]'); if (!i) return null; i.scrollIntoView({ block: 'center' }); i.blur(); await new Promise((r) => setTimeout(r, 200)); i.focus();
  const find = () => [...document.querySelectorAll('[role="tooltip"]')].find((t) => /Shared mode/.test(t.textContent) && t.getClientRects().length > 0);
  let tip = null; for (let k = 0; k < 15 && !tip; k++) { await new Promise((r) => setTimeout(r, 200)); tip = find() } await new Promise((r) => setTimeout(r, 300)); if (!tip) return { focused: document.activeElement === i, tip: null };
  const b = tip.getBoundingClientRect(); return { focused: document.activeElement === i, tip: tip.textContent, inView: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight }`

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

  for (const t of THEMES) {
    await app.ev(look(t))
    const f = await app.ev(focusIcon)
    const file = path.join(shotsDir, `hw-insert-shared-warning-${t.id}-${size}.png`)
    await app.shot(file)
    out.shots.push(file)
    // the first focus in a not-yet-focused window can land only once the window is captured: read the tooltip again
    const after = await app.ev(`const tip = [...document.querySelectorAll('[role="tooltip"]')].find((t) => /Shared mode/.test(t.textContent) && t.getClientRects().length > 0); if (!tip) return null; const b = tip.getBoundingClientRect(); return { tip: tip.textContent, inView: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight }`)
    const seen = f?.tip ? f : after
    check(`${t.id}: icon focused, tooltip visible in view`, f?.focused && /Shared mode/.test(seen?.tip ?? '') && seen?.inView, { before: f, afterShot: after })
  }
  await app.ev(look(THEMES[0]))
  check('3 theme shots', out.shots.length === 3 && out.shots.every((f) => existsSync(f)))
} catch (e) {
  check('check ran to the end', false, String(e).slice(0, 400))
} finally {
  await app.ev(`await window.api.audio.close(); return true`).catch(() => null)
  await app.stop()
}
out.passAll = results.length > 0 && results.every((r) => r.pass)
console.log(JSON.stringify({ size, passAll: out.passAll, editor: out.editor, shots: out.shots.map((f) => path.basename(f)) }, null, 1))
process.exit(out.passAll ? 0 : 1)
