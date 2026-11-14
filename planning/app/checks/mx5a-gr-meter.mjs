// check: oneoff owner=MX5a-strip-gain-reduction-meters retire-after=MX5a
// MX-5a in-app check: a mixer strip shows the gain-reduction meter (role=meter "gain reduction") reading 0 dB with no compressor
// on the track. Shot at MX_SIZE (default 1280x800) -> planning/app/shots/mx5a-gr-meter-<size>.png.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mx5a-gr-meter.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-mx5a')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000
  const frames = sr * 2
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * 0.5 * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const size = process.env.MX_SIZE || '1280x800'
const app = await startFresh({ port: 9382, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size } })
const click = (sel) => app.ev(`const e = document.querySelector('${sel}'); if (!e) return false; e.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
const out = { size }
try {
  await wait(1500)
  await click('[data-hub="new-music"]')
  await wait(500)
  await click('[data-testid="nm-create"]')
  await wait(2200)
  await click('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')
  await wait(3500)
  out.strips = await app.ev(`return document.querySelectorAll('[data-testid="mixer-strip"]').length`)
  out.grMeters = await app.ev(`return document.querySelectorAll('[data-testid="mixer-strip-meters"] .mu-meter.k-gr[role="meter"]').length`)
  out.grLabel = await app.ev(`const m = document.querySelector('[data-testid="mixer-strip-meters"] .mu-meter.k-gr'); return m ? m.getAttribute('aria-label') + ' = ' + m.getAttribute('aria-valuetext') : null`)
  out.dataGr = await app.ev(`return document.querySelector('[data-testid="mixer-strip-meters"]')?.dataset.gr ?? null`)
  await app.shot(path.join(shotsDir, `mx5a-gr-meter-${size}.png`))
} finally {
  console.log(JSON.stringify(out, null, 1))
  await app.close()
}
