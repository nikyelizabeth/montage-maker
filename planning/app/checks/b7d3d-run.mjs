// check: oneoff owner=b7d3d-run retire-after=never
// DAW-B7d3d in-app check: "Add audio..." (file dialog answered by MM_TEST_PICK_AUDIO) puts a clip on the first audio track, the
// waveform is drawn from the peak cache, play streams audio (output meter moves, playhead advances), a loop wraps, the ruler
// locates. Generates its own WAV (3 s stereo, 48 kHz, rising/falling level). Run after `npm run build`:
//   node planning/app/checks/b7d3d-run.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-b7d3d')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000
  const frames = sr * 3
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const env = 0.15 + 0.6 * Math.abs(Math.sin((i / frames) * Math.PI * 3))
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * env * 32767)
    buf.writeInt16LE(v, 44 + i * 4)
    buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const out = {}
const app = await startFresh({ port: 9375, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav } })
const pos = `Number(document.querySelector('[data-testid="transport"]')?.getAttribute('data-position'))`
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  out.before = await app.ev(`return { clips: document.querySelectorAll('[data-testid="music-clip"]').length, lanes: document.querySelectorAll('[data-testid="music-lane"]').length, add: !!document.querySelector('[data-testid="music-add-audio"]'), addDisabled: document.querySelector('[data-testid="music-add-audio"]')?.disabled ?? null, status: document.querySelector('[data-testid="audio-status"]')?.getAttribute('data-state') ?? null }`)

  // Import through the command (the button runs `music.addAudio`).
  await app.ev(`document.querySelector('[data-testid="music-add-audio"]').click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  out.imported = await app.ev(`
    const wave = document.querySelector('[data-testid="clip-wave"]')
    const c = wave?.querySelector('canvas')
    let ink = 0
    if (c) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) ink++ }
    return { clips: document.querySelectorAll('[data-testid="music-clip"]').length, wave: wave?.getAttribute('data-state') ?? null, ink, canvas: c ? [c.width, c.height] : null,
      note: document.querySelector('[data-testid="music-empty"]')?.textContent?.slice(0, 80) ?? null, syncError: document.querySelector('[data-testid="sync-error"]')?.textContent ?? null }`)
  await app.shot(path.join(shotsDir, 'b7d3d-imported.png'))

  // Play from the start: the playhead advances and the output meter moves (sampled for 2 s).
  await app.ev(`document.querySelector('[data-testid="transport-start"]')?.click(); await new Promise((r) => setTimeout(r, 600)); document.querySelector('[data-testid="transport-play"]')?.click(); return true`)
  const peaks = []
  const poss = []
  for (let i = 0; i < 10; i++) {
    await wait(200)
    peaks.push(await app.ev(`return Number(document.querySelector('[data-testid="output-meter"]')?.getAttribute('data-peak') ?? 0)`))
    poss.push(await app.ev(`return ${pos}`))
  }
  out.play = { maxMeter: Math.max(...peaks), first: poss[0], last: poss[poss.length - 1], advanced: poss[poss.length - 1] > poss[0], syncError: await app.ev(`return document.querySelector('[data-testid="sync-error"]')?.textContent ?? null`) }
  await app.shot(path.join(shotsDir, 'b7d3d-playing.png'))
  await app.ev(`document.querySelector('[data-testid="transport-stop"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)

  // Loop 0..~1 s (ruler click at 1/60 of the width = 1 s), then play 2.5 s: the position must wrap (never past ~1.3 s, and drop at least once).
  await app.ev(`document.querySelector('[data-testid="transport-start"]').click(); await new Promise((r) => setTimeout(r, 500)); document.querySelector('[data-testid="loop-in"]').click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  await app.ev(`const r = document.querySelector('[data-testid="transport-ruler"]'); const b = r.getBoundingClientRect(); r.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: b.left + b.width / 60 })); await new Promise((x) => setTimeout(x, 500)); return true`)
  out.locate = await app.ev(`return { pos: ${pos}, time: document.querySelector('[data-testid="transport-time"]')?.textContent ?? null }`)
  await app.ev(`document.querySelector('[data-testid="loop-out"]').click(); await new Promise((r) => setTimeout(r, 300)); document.querySelector('[data-testid="loop-toggle"]').click(); await new Promise((r) => setTimeout(r, 400)); document.querySelector('[data-testid="transport-start"]').click(); await new Promise((r) => setTimeout(r, 500)); document.querySelector('[data-testid="transport-play"]').click(); return true`)
  const lp = []
  for (let i = 0; i < 25; i++) {
    await wait(100)
    lp.push(await app.ev(`return ${pos}`))
  }
  const sr = 48000
  let wrapped = false
  for (let i = 1; i < lp.length; i++) if (lp[i] < lp[i - 1] - sr * 0.3) wrapped = true
  out.loop = { max: Math.max(...lp) / sr, wrapped, samples: lp.map((x) => +(x / sr).toFixed(2)) }
  await app.shot(path.join(shotsDir, 'b7d3d-loop.png'))
  await app.ev(`document.querySelector('[data-testid="transport-stop"]')?.click(); return true`)
} catch (e) {
  out.error = String(e)
} finally {
  await app.stop()
}
console.log(JSON.stringify(out, null, 1))
