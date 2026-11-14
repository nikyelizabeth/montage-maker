// check: oneoff owner=codex-sample-slices-audition-protected retire-after=never
// DAW-D13b4 cp2. Run with: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codex-sample-slices-audition-protected.mjs
// Real app, Music Studio on, a protected Library folder holding one audio sample (deterministic WAV). The sample is dropped on the sampler,
// cut into 4 slices, slice 2 is auditioned (plain <audio> over media://), then the data folder is scanned for the sample's PCM bytes in
// plaintext. A positive control (a temp copy of the wav inside the scanned folder) proves the scan can detect a leak.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { readFileSync, readdirSync, statSync, writeFileSync, rmSync, copyFileSync } from 'node:fs'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const tmp = process.env.TEMP ?? '.'
const wav = path.join(tmp, `mm-slaudp-${Date.now()}.wav`)
let pcm
{
  const rate = 48000, n = rate, buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 241 * i / rate) * 0.25 * 32767), 44 + i * 2)
  writeFileSync(wav, buf)
  pcm = buf.subarray(44 + 4000, 44 + 4000 + 2048)
}
const app = await startFresh({ port: 9394, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
function scan(dir, hits = []) {
  let entries = []
  try { entries = readdirSync(dir) } catch { return hits }
  for (const name of entries) {
    const p = path.join(dir, name)
    let st; try { st = statSync(p) } catch { continue }
    if (st.isDirectory()) { scan(p, hits); continue }
    if (st.size > 256 * 1024 * 1024) continue
    let buf; try { buf = readFileSync(p) } catch { continue }
    if (buf.includes(pcm)) hits.push(p)
  }
  return hits
}
const setNum = (testid, v) => app.ev(`const el = document.querySelector('[data-testid="${testid}"]'); if (!el) return false; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '${v}'); el.dispatchEvent(new Event('input', { bubbles: true })); return true`)
const audio = () => app.ev(`const a = document.querySelector('[data-testid="slice-audio-0"]'); return a ? { paused: a.paused, t: a.currentTime, err: a.error ? a.error.code : null, src: (a.currentSrc || a.src || '').slice(0, 40) } : null`)
const zones = async () => (await wait(800), await app.ev(`return await window.api.getSession()`)).project.music.tracks.find((t) => t.id === 'inst1')?.instrument?.sampler?.zones ?? []
const control = path.join(app.data, 'positive-control.wav')
try {
  const file = await app.makeProject({ name: 'slice-aud-prot', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const p = JSON.parse(readFileSync(file, 'utf8'))
  p.music = {
    ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Sampler', gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [{ id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [],
      notes: [48, 52, 55, 60].map((pitch, i) => ({ id: 'n' + i, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })) }] }
  }
  writeFileSync(file, JSON.stringify(p))
  await app.open(file, { music: true })
  await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { (document.querySelector('button[aria-label="Studio"]') ?? [...document.querySelectorAll('button')].find((x) => /switch Studio\\)$/.test(x.getAttribute('aria-label') ?? '')))?.click(); await new Promise((r) => setTimeout(r, 300)); b = document.querySelector('[data-studio="music"]') ?? [...document.querySelectorAll('[role^="menuitem"]')].find((i) => /Music/.test(i.textContent) && !/Combined/.test(i.textContent)); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
  await wait(1500)
  await app.makeLibrary(['images/photo01.png'])
  const made = await app.ev(`
try {
  await window.api.library.protectSetup('Testpass-12345', false);
  const id = await window.api.library.newProtectedFolder('Secret', null);
  const n = await window.api.library.import([${JSON.stringify(wav)}], 'copy', id, false, 'keep');
  await new Promise((r) => setTimeout(r, 5000));
  const s = await window.api.library.snapshot();
  return { id, n, audio: s.assets.filter((a) => a.kind === 'audio').map((a) => ({ id: a.id, src: a.src })) };
} catch (e) { return { error: String(e.message ?? e) } }`, 90000)
  check('a protected folder holds one audio sample', !made.error && made.audio?.length === 1, made)
  const item = made.audio?.[0]
  if (!item) throw new Error('no protected audio item')
  await app.ev(`const d = document.querySelector('[data-testid="sampler-editor"]'); if (d) d.open = true; return true`)
  await wait(600)
  await app.ev(`const row = document.querySelector('[data-testid="sample-row-${item.id}"]'); const target = document.querySelector('[data-testid="sampler-editor"]'); const dt = new DataTransfer();
    row.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })); return true`)
  await wait(2500)
  check('dropping the protected row adds one zone', (await zones()).length === 1)
  await app.ev(`const d = document.querySelector('[data-testid="sampler-slices-0"]'); if (d) d.open = true; return !!d`)
  await wait(400)
  await setNum('slice-count-0', 4); await wait(200)
  await app.ev(`document.querySelector('[data-testid="slice-equal-0"]')?.click(); return true`)
  await wait(1000)
  await app.ev(`document.querySelector('[data-testid="slice-editor-0"]')?.scrollIntoView({ block: 'center' }); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="slice-audition-0-1"]')?.click(); return true`)
  await wait(150)
  const during = await audio()
  check('slice audition plays for the protected sample (inside slice 2)', during && during.paused === false && during.err === null && during.t >= 0.25 && during.t < 0.5, during)
  await app.shot(path.join(shotsDir, 'sample-slices-audition-protected.png'))
  await wait(800)
  const after = await audio()
  check('audition stops by itself at the slice end', after && after.paused === true && after.err === null, after)
  const hits = scan(app.data)
  check('no plaintext copy of the protected sample under the data folder (library, cache, scratch)', hits.length === 0, hits.slice(0, 5))
  copyFileSync(wav, control)
  const ctl = scan(app.data)
  check('positive control: a plaintext copy placed in the data folder is detected by the scan', ctl.includes(control), ctl.slice(0, 5))
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'sample-slices-audition-protected-failure.png')).catch(() => {})
} finally { try { rmSync(control, { force: true }) } catch {} await app.stop() }
console.log(`${results.filter((x) => x.pass).length}/${results.length} passed`)
process.exit(results.every((x) => x.pass) ? 0 : 1)
