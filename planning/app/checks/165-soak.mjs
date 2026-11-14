// check: oneoff owner=165-soak retire-after=1.6.5
// QA-1.6.5b: 10-minute playback soak with the real audio service. Run after `npm run build`:  node planning/app/checks/165-soak.mjs [minutes]
// Samples every 30 s: playhead, device-setup xruns, working set of mm-audio-service.exe and of all electron.exe (tasklist).
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync, createWriteStream } from 'node:fs'
import { execFileSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'

const minutes = Number(process.argv[2] ?? 10)
const dir = path.join(os.tmpdir(), 'mm-soak')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'long.wav')
{
  const sr = 48000
  const frames = sr * 60 * (minutes + 2)
  const hdr = Buffer.alloc(44)
  hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + frames * 4, 4); hdr.write('WAVEfmt ', 8); hdr.writeUInt32LE(16, 16)
  hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(2, 22); hdr.writeUInt32LE(sr, 24); hdr.writeUInt32LE(sr * 4, 28); hdr.writeUInt16LE(4, 32); hdr.writeUInt16LE(16, 34)
  hdr.write('data', 36); hdr.writeUInt32LE(frames * 4, 40)
  const chunk = Buffer.alloc(sr * 4)
  for (let i = 0; i < sr; i++) { const v = Math.round(Math.sin((2 * Math.PI * 220 * i) / sr) * 0.05 * 32767); chunk.writeInt16LE(v, i * 4); chunk.writeInt16LE(v, i * 4 + 2) }
  const ws = createWriteStream(wav)
  ws.write(hdr)
  for (let s = 0; s < frames / sr; s++) ws.write(chunk)
  await new Promise((r) => ws.end(r))
}

const mem = (image) => {
  try {
    const out = execFileSync('tasklist', ['/FI', `IMAGENAME eq ${image}`, '/FO', 'CSV', '/NH'], { encoding: 'utf8' })
    let kb = 0, n = 0
    for (const line of out.split('\n')) { const m = /^"[^"]+","(\d+)","[^"]*","[^"]*","([\d,]+) K"/.exec(line.trim()); if (m) { kb += Number(m[2].replace(/,/g, '')); n++ } }
    return { n, mb: Math.round(kb / 1024) }
  } catch { return { n: 0, mb: 0 } }
}

const app = await startFresh({ port: 9379, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav } })
const samples = []
let result = { ok: false }
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"]').click(); await new Promise((r) => setTimeout(r, 6000)); return true`)
  const clips = await app.ev(`return document.querySelectorAll('[data-testid="music-clip"]').length`)
  const opened = await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Open device setup')); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 800)); return !!document.querySelector('[data-testid="audio-xruns"]')`)
  await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); await new Promise((r) => setTimeout(r, 1000)); return true`)
  const read = () => app.ev(`return { pos: Number(document.querySelector('[data-testid="transport"]')?.getAttribute('data-position') ?? -1), playing: document.querySelector('[data-testid="transport"]')?.getAttribute('data-playing'), xruns: document.querySelector('[data-testid="audio-xruns"]')?.textContent ?? null, err: document.querySelector('[data-testid="transport-error"]')?.textContent ?? null }`)
  const t0 = Date.now()
  const end = t0 + minutes * 60_000
  while (Date.now() < end) {
    const r = await read()
    const s = { t: Math.round((Date.now() - t0) / 1000), ...r, svc: mem('mm-audio-service.exe'), electron: mem('electron.exe') }
    samples.push(s)
    console.log(JSON.stringify(s))
    await wait(30_000)
  }
  const last = await read()
  await app.shot(path.join(shotsDir, '165-qa-soak-end.png'))
  const first = samples[0], lastS = samples[samples.length - 1]
  result = {
    ok: true, clips, dialogOpened: opened, minutes, samples: samples.length, last,
    posAdvanced: last.pos - first.pos, expectedSamples: Math.round(minutes * 60 * 48000),
    xrunsFirst: first.xruns, xrunsLast: last.xruns,
    svcMbFirst: first.svc.mb, svcMbLast: lastS.svc.mb, svcMbMax: Math.max(...samples.map((s) => s.svc.mb)),
    electronMbFirst: first.electron.mb, electronMbLast: lastS.electron.mb, electronMbMax: Math.max(...samples.map((s) => s.electron.mb)),
  }
} catch (e) {
  result = { ok: false, error: String(e?.stack ?? e), samples: samples.length }
} finally {
  console.log('RESULT ' + JSON.stringify(result))
  writeFileSync(path.join(dir, 'result.json'), JSON.stringify({ result, samples }, null, 1))
  await app.stop()
  await wait(200)
  process.exit(0)
}
