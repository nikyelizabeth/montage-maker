// check: regression owner=R12b-strip-sidechain-finish retire-after=1.6.14
// Sidechain key in the real app: a music track's compressor picks "Voice" as Key source in "Effects on Music" (one undo step,
// Key input switches to External, K mark on the thumbnail); the exported mix has the music ducked under the voice (dB printed);
// Ctrl Z takes the pick back and a second export is not ducked (the graph has no key). Shots of the picker in all 7 themes.
// Material: one stereo WAV (left = a voice-like 300 Hz tone from 3 s, right = a quiet 1 kHz music tone throughout) imported
// once; the saved project is then given two tracks on that clip: "Music" panned hard right (its compressor, threshold -30 dB,
// ratio 8, no key yet) and "Voice" panned hard left, so the export's right channel is the music alone.
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/strip-sidechain-key.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { INSERT_PARAMS, newInsert, fullParams } = await import('../../../src/shared/audioInserts.ts')

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-sidechain-key-'))
const wav = path.join(scratch, 'voice-and-music.wav')
const projectFile = path.join(scratch, 'sidechain.montage.json')
const mixFile = path.join(scratch, 'Mix sidechain.wav')
const SR = 48000
const SECONDS = 6
const VOICE_FROM = 3
{
  const frames = SR * SECONDS
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const voice = i >= VOICE_FROM * SR ? Math.sin((2 * Math.PI * 300 * i) / SR) * 0.5 : 0
    const music = Math.sin((2 * Math.PI * 1000 * i) / SR) * 0.02
    buf.writeInt16LE(Math.round(voice * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(music * 32767), 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

/** Right-channel RMS in dBFS of a PCM 16/24-bit or float WAV between two times (s). */
function rightRmsDb(file, from, to) {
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
  for (let i = Math.floor(from * fmt.rate); i < Math.floor(to * fmt.rate) && (i + 1) * frame <= data.len; i++, n++) {
    const v = read(data.at + i * frame + bps)
    s += v * v
  }
  return n ? 10 * Math.log10(s / n + 1e-30) : null
}

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const KEY_INPUT = INSERT_PARAMS.compressor.findIndex((p) => p.key === 'keySource')

const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: projectFile, MM_TEST_SAVE_WAV: mixFile, MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop' }
const app = await startFresh({ port: size === '1366x768' ? 9395 : 9396, env })
const out = { size, shots: [] }
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 500)) }
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }
/** Ctrl S (Save As answered by MM_TEST_SAVEAS_PATH the first time) and the saved project once the file changed. */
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
const compOf = (p) => p?.music?.tracks.find((t) => t.id === 'sc-music')?.inserts?.[0]
const setSelect = (sel, v) => app.ev(`const s = document.querySelector(${JSON.stringify(sel)}); if (!s) return null; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return s.value`)
const FINAL = new Set(['done', 'completed', 'succeeded', 'failed', 'cancelled'])
const renderJobs = () => app.ev(`return (await window.api.jobs.list()).filter((x) => x.type === 'audio-render').map((x) => x.status + (x.error ? ': ' + x.error : ''))`)
const nullClock = () => app.ev(`await window.api.audio.close(); return await window.api.audio.debugNull(2, { realtime: true })`).catch((e) => String(e))
async function exportMix(copyTo) {
  out.nullBeforeExport = await nullClock()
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
const pickerState = `const box = document.querySelector('[data-testid="fx-key-source"]'); const s = box?.querySelector('select'); if (!s) return null;
  const thumb = document.querySelector('[data-testid="strip-slots"] [data-testid="insert-item"][data-insert-type="compressor"] [data-testid="strip-thumb"]');
  const keyInput = document.querySelector('[data-testid="fx-editor"] [data-key="keySource"] [role="tab"][aria-selected="true"]')?.textContent.trim() ?? null;
  const prev = box.previousElementSibling?.dataset.key ?? null; const r = box.getBoundingClientRect(); const d = box.closest('.ui-dialog')?.getBoundingClientRect();
  return { value: s.value, options: [...s.options].map((o) => o.textContent), title: s.title, plays: box.hasAttribute('data-plays'), keyInput, afterKeyInput: prev === 'keySource',
    mark: !!thumb?.querySelector('[data-testid="strip-thumb-key"]'), thumbLabel: thumb?.getAttribute('title') ?? null, inside: !!(d && r.left >= d.left && r.right <= d.right && r.bottom <= d.bottom + 1) }`

try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]')?.click(); await new Promise((r) => setTimeout(r, 2000)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')?.click(); return true`)
  await wait(4000)
  const project = await saved()
  const src = project?.music?.tracks.find((t) => (t.clips ?? []).length > 0)
  out.projectRate = project?.music?.sampleRate
  check('the stereo WAV is imported onto a track and the project saved', !!src, { rate: out.projectRate })

  // Two tracks on the one clip: Music (hard right, compressor without a key) before Voice (hard left) in stored order.
  const comp = newInsert('sckey1', 'compressor')
  comp.params[INSERT_PARAMS.compressor.findIndex((p) => p.key === 'threshold')] = -30
  comp.params[INSERT_PARAMS.compressor.findIndex((p) => p.key === 'ratio')] = 8
  const voice = { ...src, id: 'sc-voice', name: 'Voice', pan: -1, gainDb: 0, inserts: undefined }
  const musicT = { ...src, id: 'sc-music', name: 'Music', pan: 1, gainDb: 0, clips: src.clips.map((c) => ({ ...c, id: `${c.id}-m` })), inserts: [comp] }
  project.music.tracks = [musicT, voice]
  writeFileSync(projectFile, JSON.stringify(project))
  await app.open(projectFile, { music: true })
  await wait(1500)
  // The relaunch opens the PC's output device (its rate may differ from the 48 kHz project); the null clock runs at 48 kHz.
  out.nullDevice = await nullClock()
  if (!(await app.ev(`return !!document.querySelector('[data-testid="mixer-strip"][data-track-id="sc-music"]')`))) {
    await app.ev(`document.querySelector('[data-testid="music-view-mix"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  }
  check('Music strip shown in the mixer', await poll(`return !!document.querySelector('[data-testid="mixer-strip"][data-track-id="sc-music"]')`, 10000))

  // Open "Effects on Music" at the compressor and pick Voice as Key source.
  await app.ev(`document.querySelector('[data-testid="mixer-strip"][data-track-id="sc-music"] [data-testid="mixer-chip-open"]')?.click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  out.before = await poll(pickerState, 8000)
  check('Key source picker next to Key input: None, Voice (not Music itself)', out.before?.afterKeyInput && JSON.stringify(out.before.options) === JSON.stringify(['None', 'Voice']) && out.before.value === '' && !out.before.mark, out.before)
  out.picked = await setSelect('[data-testid="fx-key-source"] select', 'sc-voice')
  await wait(600)
  out.after = await app.ev(pickerState)
  const ins = compOf(await saved())
  check('pick: keyFrom = Voice and Key input = External in the project; K mark on the thumbnail', ins?.keyFrom === 'sc-voice' && fullParams('compressor', ins.params)[KEY_INPUT] === 1 && out.after?.keyInput === 'External' && out.after?.mark && /key from Voice/.test(out.after?.thumbLabel ?? '') && out.after?.plays, { after: out.after, keyFrom: ins?.keyFrom })
  check('picker inside the dialog', out.after?.inside)
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.ev(`document.querySelector('[data-testid="fx-key-source"]')?.scrollIntoView({ block: 'nearest' }); return true`)
    const f = path.join(shotsDir, `strip-sidechain-key-picker-${t.id}-${size}.png`)
    await app.shot(f)
    out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
  check('7 theme shots of the picker', out.shots.length === 7 && out.shots.every((f) => existsSync(f)))

  // Close the effects dialog, export the mix with the key.
  await app.ev(`const d = document.querySelector('[data-testid="strip-slots"]'); const c = d?.closest('.ui-dialog')?.querySelector('[aria-label^="Close"]'); if (c) c.click(); else (d ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return true`)
  const keyedWav = path.join(scratch, 'keyed.wav')
  out.exportKeyed = await exportMix(keyedWav)
  check('mix export with the key done', out.exportKeyed.ok, { ...out.exportKeyed, nullClock: out.nullBeforeExport })

  // Ctrl Z takes back the pick (one step): no key in the project, Key input back to Self; then export again.
  await app.ev(`document.querySelector('[data-testid="render-mix-dialog"]')?.closest('.ui-dialog')?.querySelector('[aria-label^="Close"]')?.click(); document.activeElement?.blur?.(); await new Promise((r) => setTimeout(r, 400));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 900)); return true`)
  const uIns = compOf(await saved())
  check('Ctrl Z: no key, Key input back to Self (one undo step)', uIns && uIns.keyFrom === undefined && fullParams('compressor', uIns.params)[KEY_INPUT] === 0, { keyFrom: uIns?.keyFrom, keyInput: uIns && fullParams('compressor', uIns.params)[KEY_INPUT] })
  const plainWav = path.join(scratch, 'unkeyed.wav')
  out.exportPlain = await exportMix(plainWav)
  check('mix export after Ctrl Z done', out.exportPlain.ok, out.exportPlain)

  // The music channel (right): before the voice [0.5, 2.8] s and under it [3.5, 5.8] s.
  if (out.exportKeyed.ok && out.exportPlain.ok) {
    const lv = (f) => ({ before: rightRmsDb(f, 0.5, 2.8), under: rightRmsDb(f, 3.5, 5.8) })
    const k = lv(keyedWav), u = lv(plainWav)
    out.levels = { keyed: k, unkeyed: u, duckKeyed: k.before - k.under, duckUnkeyed: u.before - u.under, keyEffect: u.under - k.under }
    console.log(`music (right) with the key: ${k.before.toFixed(2)} dBFS before the voice, ${k.under.toFixed(2)} dBFS under it: ducked ${(k.before - k.under).toFixed(2)} dB; after Ctrl Z: ${u.before.toFixed(2)} / ${u.under.toFixed(2)} dBFS (${(u.before - u.under).toFixed(2)} dB)`)
    check('exported music is ducked under the voice (> 10 dB) with the key', out.levels.duckKeyed > 10, out.levels)
    check('after Ctrl Z the export is not ducked (within 1 dB): the graph has no key', Math.abs(out.levels.duckUnkeyed) < 1, out.levels)
  }
} catch (e) {
  check('check ran to the end', false, String(e).slice(0, 400))
} finally {
  await app.stop()
}
out.passAll = results.length > 0 && results.every((r) => r.pass)
console.log(JSON.stringify({ size, passAll: out.passAll, levels: out.levels, shots: out.shots.map((f) => path.basename(f)) }, null, 1))
process.exit(out.passAll ? 0 : 1)
