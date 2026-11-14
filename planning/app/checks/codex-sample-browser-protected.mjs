// check: oneoff owner=codex-sample-browser-protected retire-after=never
// DAW-D13c2 cp5. Run with: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codex-sample-browser-protected.mjs
// Real app, Music Studio on, a protected Library folder holding one audio sample (deterministic WAV). The sample browser row shows
// "Locked (protected)"; dropping it on the sampler adds one zone; no file under the isolated data folder holds the sample's PCM bytes
// in plaintext (so no plaintext copy and no shared-cache entry).
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const tmp = process.env.TEMP ?? '.'
const wavName = `mm-prot-${Date.now()}.wav`
const wav = path.join(tmp, wavName)
let pcm
function sine(file, hz) {
  const rate = 48000, n = rate, buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * hz * i / rate) * 0.25 * 32767), 44 + i * 2)
  writeFileSync(file, buf)
  pcm = buf.subarray(44 + 4000, 44 + 4000 + 2048)
}
sine(wav, 233)
const app = await startFresh({ port: 9393, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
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
const zones = async () => (await wait(800), await app.ev(`return await window.api.getSession()`)).project.music.tracks.find((t) => t.id === 'inst1')?.instrument?.sampler?.zones ?? []
try {
  const file = await app.makeProject({ name: 'sample-protected', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const music = {
    ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Sampler', gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [{ id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [],
      notes: [48, 52, 55, 60].map((pitch, i) => ({ id: 'n' + i, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })) }] }
  }
  const project = JSON.parse(readFileSync(file, 'utf8')); project.music = music
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { (document.querySelector('button[aria-label="Studio"]') ?? [...document.querySelectorAll('button')].find((x) => /switch Studio\\)$/.test(x.getAttribute('aria-label') ?? '')))?.click(); await new Promise((r) => setTimeout(r, 300)); b = document.querySelector('[data-studio="music"]') ?? [...document.querySelectorAll('[role^="menuitem"]')].find((i) => /Music/.test(i.textContent) && !/Combined/.test(i.textContent)); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
  await wait(1500)
  check('the Sampler editor is shown', await app.ev(`return !!document.querySelector('[data-testid="sampler-editor"]')`))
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
  check('the browser row shows Locked (protected)', await app.ev(`return /Locked \\(protected\\)/.test(document.querySelector('[data-testid="sample-lock-${item.id}"]')?.textContent ?? '')`))
  await app.ev(`const row = document.querySelector('[data-testid="sample-row-${item.id}"]'); const target = document.querySelector('[data-testid="sampler-editor"]'); const dt = new DataTransfer();
    row.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })); return true`)
  await wait(2500)
  const z = await zones()
  check('dropping the protected row adds one zone', z.length === 1, z.length)
  await app.ev(`document.querySelector('[data-testid="sample-browser"]')?.scrollIntoView({ block: 'start' }); return true`)
  await wait(600)
  check('the Index pack button is shown in the sample browser', await app.ev(`return !!document.querySelector('[data-testid="pack-index-start"]')`))
  await app.shot(path.join(shotsDir, 'sample-browser-protected.png'))
  await app.ev(`return await window.api.library.protectLockAll()`)
  await wait(1500)
  const hits = scan(app.data)
  check('no plaintext copy of the protected sample under the data folder (library, cache, scratch)', hits.length === 0, hits.slice(0, 5))
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'sample-browser-protected-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((x) => x.pass).length}/${results.length} passed`)
process.exit(results.every((x) => x.pass) ? 0 : 1)
