// check: oneoff owner=mx1-cp2-strip-meters retire-after=never
// MX-1 cp2 in-app check: the track strips show post-fader peak / RMS from the real native service while playing.
// Fixture: 8 s stereo 440 Hz tone, envelope 0.15..0.75 (peak 0.75 = -2.5 dBFS), track fader at 0 dB, centre pan.
// Run after `npm run build`:  powershell -File planning/hw.ps1 check planning/app/checks/mx1-cp2-strip-meters.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-mx1')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000
  const frames = sr * 8
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const env = 0.15 + 0.6 * Math.abs(Math.sin((i / frames) * Math.PI * 4))
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * env * 32767)
    buf.writeInt16LE(v, 44 + i * 4)
    buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const size = process.env.MX_SIZE ?? '1280x800'
const dpr = Number(process.env.MX_DPR ?? 1)
const tag = `${size}-dpr${dpr}`
const out = { size, dpr }
const app = await startFresh({ port: 9378, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size, MM_TEST_DPR: String(dpr) } })
const meters = () => app.ev(`return [...document.querySelectorAll('[data-testid="mixer-strip"]')].map((s) => { const m = s.querySelector('[data-testid="mixer-strip-meters"]'); return m ? { l: Number(m.dataset.peakL), r: Number(m.dataset.peakR), rms: Number(m.dataset.rms), clip: m.dataset.clip, hold: s.querySelector('[data-testid="mixer-peak-readout"]')?.textContent } : null })`)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"]').click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  out.idle = await meters()
  await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  const samples = []
  for (let i = 0; i < 20; i++) { samples.push((await meters())[0]); await wait(150) }
  out.samples = samples.filter(Boolean).length
  const peaks = samples.filter(Boolean).map((s) => Math.max(s.l, s.r)).filter(Number.isFinite)
  out.maxPeakDb = Math.max(...peaks)
  out.rmsDb = samples.filter(Boolean).map((s) => s.rms).filter(Number.isFinite).slice(-1)[0] ?? null
  await app.shot(path.join(shotsDir, `mx1-cp2-meters-${tag}.png`))
  // Click the indicator: the peak hold is cleared.
  await app.ev(`document.querySelector('[data-testid="mixer-clip"]').click(); await new Promise((r) => setTimeout(r, 50)); return true`)
  out.afterReset = (await meters())[0]
  await app.ev(`document.querySelector('[data-testid="transport-stop"]').click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  out.stopped = (await meters())[0]
  out.pass = {
    peakNearFixture: out.maxPeakDb > -3.5 && out.maxPeakDb < -1.5,
    rmsBelowPeak: out.rmsDb !== null && out.rmsDb < out.maxPeakDb && out.rmsDb > -20,
    silentWhenStopped: out.stopped && out.stopped.l === -Infinity || out.stopped?.l < -100 || String(out.stopped?.l) === 'NaN' || out.stopped?.l === null,
    noClipAtMinusTwoPointFive: out.stopped?.clip === 'false'
  }
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
