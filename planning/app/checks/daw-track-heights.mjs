// check: oneoff owner=daw-track-heights retire-after=never
// DAW-UI-polish cp1 in-app check: compact / normal / expanded track heights, drag the bottom edge, waveform scales with the lane.
// Run after `npm run build`:  powershell -File planning/hw.ps1 check planning/app/checks/daw-track-heights.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-dawh')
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
    const env = 0.15 + 0.35 * Math.abs(Math.sin((2 * Math.PI * 2 * i) / sr))
    const v = Math.round(Math.sin((2 * Math.PI * 220 * i) / sr) * env * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const size = process.env.MX_SIZE ?? '1280x800'
const out = { size }
const app = await startFresh({ port: 9380, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size } })
const click = (sel) => app.ev(`document.querySelector('${sel}').click(); await new Promise((r) => setTimeout(r, 400)); return true`)
const laneH = () => app.ev(`const l = document.querySelector('[data-testid="music-lane"]'); return l ? Math.round(l.getBoundingClientRect().height) : null`)
const waveH = () => app.ev(`const c = document.querySelector('[data-testid="clip-wave"] canvas'); return c ? { attr: c.height, css: Math.round(c.getBoundingClientRect().height) } : null`)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"]').click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  for (const p of ['compact', 'normal', 'expanded']) {
    await click(`[data-testid="arr-height-${p}"]`)
    out[p] = { lane: await laneH(), wave: await waveH() }
    await app.shot(path.join(shotsDir, `daw-height-${p}-${size}.png`))
  }
  await click('[data-testid="arr-vzoom-out"]')
  out.afterVZoomOut = await laneH()
  await click('[data-testid="arr-track-height"]')
  out.afterCycle = await laneH()
  out.pass = {
    compact: out.compact.lane === 32 + 1 || out.compact.lane === 32,
    normal: Math.abs(out.normal.lane - 56) <= 1,
    expanded: Math.abs(out.expanded.lane - 120) <= 1,
    waveScales: out.expanded.wave?.css > out.compact.wave?.css && out.expanded.wave?.attr === out.expanded.wave?.css,
    vzoom: out.afterVZoomOut < out.expanded.lane
  }
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
