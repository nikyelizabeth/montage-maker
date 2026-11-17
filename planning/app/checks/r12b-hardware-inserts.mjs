// check: regression owner=R12b-hardware-inserts retire-after=1.6.14
// Hardware insert in the real app: "+ Insert" offers "Hardware insert"; a saved track with one (send 3-4, return 1-2, not
// measured) shows the "HW" strip chip and its editor: Send to / Return from pickers, Round trip "Not measured" with the
// warning, Ping, Send level / Return level / Channels / Dry/wet. Ping on the null clock (no cable) answers "No signal came
// back" and changes nothing; picking another send is one undo step (Ctrl Z gives 3 back). Real-device ping needs the owner (Scarlett,
// cable through outboard gear) and is not part of this check. Shots in Mirage, Light and High contrast.
// Material: one generated stereo WAV (440 Hz, 4 s), imported once; the saved project gets the insert and is reopened.
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-hardware-inserts.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { newInsert, fullParams } = await import('../../../src/shared/audioInserts.ts')

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-hwinsert-'))
const wav = path.join(scratch, 'guitar.wav')
const projectFile = path.join(scratch, 'hardware.montage.json')
const SR = 48000
{
  const frames = SR * 4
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
const app = await startFresh({ port: size === '1366x768' ? 9403 : 9404, env })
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
const hwOf = (p) => p?.music?.tracks.find((t) => t.id === 'hw-gtr')?.inserts?.[0]
const setSelect = (sel, v) => app.ev(`const s = document.querySelector(${JSON.stringify(sel)}); if (!s) return null; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return s.value`)
const editorState = `const ed = document.querySelector('[data-testid="fx-editor"][data-insert-type="hardware"]'); if (!ed) return null;
  const r = ed.getBoundingClientRect(); const d = ed.closest('.ui-dialog')?.getBoundingClientRect();
  const sel = (id) => { const s = ed.querySelector('[data-testid="' + id + '"]'); return s ? { value: s.value, label: s.selectedOptions[0]?.textContent ?? null, options: s.options.length } : null };
  const ping = ed.querySelector('[data-testid="fx-hw-ping"]');
  return { send: sel('fx-hw-send'), ret: sel('fx-hw-return'), readout: ed.querySelector('[data-testid="fx-hw-roundtrip-value"]')?.textContent ?? null,
    warning: ed.querySelector('[data-testid="fx-hw-warning"]')?.textContent ?? null, ping: ping ? { disabled: ping.disabled, title: ping.title, text: ping.textContent.trim() } : null,
    knobs: [...ed.querySelectorAll('[data-testid="fx-param"]')].map((p) => p.dataset.key ?? p.textContent.trim().slice(0, 16)), mix: !!ed.querySelector('[data-testid="fx-mix"]'),
    status: ed.querySelector('[data-testid="fx-hw-status"]')?.textContent ?? null,
    inside: !!(d && r.left >= d.left - 1 && r.right <= d.right + 1), overflowX: ed.scrollWidth > ed.clientWidth + 1 }`

try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]')?.click(); await new Promise((r) => setTimeout(r, 2000)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')?.click(); return true`)
  await wait(4000)
  const project = await saved()
  const src = project?.music?.tracks.find((t) => (t.clips ?? []).length > 0)
  check('the WAV is imported onto a track and the project saved', !!src)

  const ins = newInsert('hw1', 'hardware')
  ins.params = fullParams('hardware', ins.params)
  project.music.tracks = [{ ...src, id: 'hw-gtr', name: 'Guitar', pan: 0, gainDb: 0, inserts: [ins] }]
  writeFileSync(projectFile, JSON.stringify(project))
  await app.open(projectFile, { music: true })
  await wait(1500)
  if (!(await app.ev(`return !!document.querySelector('[data-testid="mixer-strip"][data-track-id="hw-gtr"]')`))) {
    await app.ev(`document.querySelector('[data-testid="music-view-mix"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  }
  check('Guitar strip shown in the mixer', await poll(`return !!document.querySelector('[data-testid="mixer-strip"][data-track-id="hw-gtr"]')`, 10000))
  out.chip = await app.ev(`return document.querySelector('[data-testid="mixer-strip"][data-track-id="hw-gtr"] [data-testid="mixer-chip"]')?.textContent.trim() ?? null`)
  check('the strip chip reads "HW"', /^HW\b/.test(out.chip ?? ''), out.chip)

  await app.ev(`document.querySelector('[data-testid="mixer-strip"][data-track-id="hw-gtr"] [data-testid="mixer-chip-open"]')?.click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  if (!(await poll(editorState, 3000))) await app.ev(`document.querySelector('[data-testid="insert-item"][data-insert-type="hardware"] [data-testid="insert-open"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  out.editor = await poll(editorState, 8000)
  check('editor: Send to Outputs 3-4, Return from Inputs 1-2, 16 pairs each', out.editor?.send?.label === 'Outputs 3-4' && out.editor?.ret?.label === 'Inputs 1-2' && out.editor?.send?.options === 16 && out.editor?.ret?.options === 16, out.editor)
  check('editor: Round trip "Not measured" with the not-compensated warning, Ping enabled', out.editor?.readout === 'Not measured' && /Not compensated/.test(out.editor?.warning ?? '') && out.editor?.ping && !out.editor.ping.disabled, out.editor)
  check('editor: Send level, Return level, Channels + Dry/wet; no raw round-trip knob', out.editor?.knobs.length === 3 && out.editor?.mix, out.editor?.knobs)
  check('editor inside the dialog, no horizontal overflow', out.editor?.inside && !out.editor?.overflowX, { inside: out.editor?.inside, overflowX: out.editor?.overflowX })
  out.addMenu = await app.ev(`return [...document.querySelectorAll('[data-testid="insert-add"] option')].map((o) => o.textContent.trim())`)
  check('"+ Insert" offers "Hardware insert"', (out.addMenu ?? []).includes('Hardware insert'), out.addMenu)

  for (const t of THEMES) {
    await app.ev(look(t))
    await app.ev(`document.querySelector('[data-testid="fx-hw-params"]')?.scrollIntoView({ block: 'center' }); return true`)
    const f = path.join(shotsDir, `r12b-hardware-inserts-${t.id}-${size}.png`)
    await app.shot(f)
    out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))

  // Ping through the real service on the null clock (never a real device, so no click can reach hardware from this check):
  // nothing comes back without a cable, the reason is shown and nothing changes in the project.
  out.nullClock = await app.ev(`await window.api.audio.close(); return await window.api.audio.debugNull(2, { realtime: true })`).catch((e) => String(e))
  await wait(800)
  const before = JSON.stringify(hwOf(await saved()))
  await app.ev(`document.querySelector('[data-testid="fx-hw-ping"]')?.click(); return true`)
  out.pinged = await poll(`const s = document.querySelector('[data-testid="fx-hw-status"]')?.textContent; return s || null`, 15000)
  const afterPing = JSON.stringify(hwOf(await saved()))
  check('Ping on the null clock (no cable): "No signal came back…" naming outputs 3-4 / inputs 1-2, insert unchanged',
    /^No signal came back\. Check that outputs 3-4 .* inputs 1-2\.$/.test(out.pinged ?? '') && before === afterPing, { status: out.pinged, nullClock: out.nullClock })
  const fPing = path.join(shotsDir, `r12b-hardware-inserts-ping-refused-${size}.png`)
  await app.shot(fPing)
  out.shots.push(fPing)

  // Another send: one change (send 5, round trip cleared), Ctrl Z gives send 3 back.
  out.picked = await setSelect('[data-testid="fx-hw-send"]', '5')
  const p5 = hwOf(await saved())
  check('Send to Outputs 5-6 stored', p5 && fullParams('hardware', p5.params)[0] === 5, p5 && p5.params)
  await app.ev(`document.activeElement?.blur?.(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 900)); return true`)
  const u = hwOf(await saved())
  out.undo = await app.ev(editorState)
  check('Ctrl Z: Outputs 3-4 again (one undo step)', u && fullParams('hardware', u.params)[0] === 3 && out.undo?.send?.value === '3', { params: u && u.params })
  check('3 theme shots + ping shot', out.shots.length === 4 && out.shots.every((f) => existsSync(f)))
} catch (e) {
  check('check ran to the end', false, String(e).slice(0, 400))
} finally {
  await app.stop()
}
out.passAll = results.length > 0 && results.every((r) => r.pass)
console.log(JSON.stringify({ size, passAll: out.passAll, editor: out.editor, pinged: out.pinged, shots: out.shots.map((f) => path.basename(f)) }, null, 1))
process.exit(out.passAll ? 0 : 1)
