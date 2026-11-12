// DAW-GAP-MT1: offline cross-check with FFmpeg's ebur128 filter (QA only; FFmpeg is never linked into the audio service).
// The same synthesised EBU Tech 3341 / 3342 / true-peak cases the native meter is tested on (native/audio-service/test/
// loudness_test.cpp) are written as float WAVs and measured by the bundled FFmpeg; both must meet the same published
// expectations. Agreement is within tolerance, not bit-identity (different gating bins and true-peak filters).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import ffmpegPath from 'ffmpeg-static'

const FFMPEG = ffmpegPath as unknown as string
const skip = FFMPEG && fs.existsSync(FFMPEG) ? false : 'ffmpeg-static binary not present'

type Seg = [seconds: number, db: number]
function sine(fs_: number, hz: number, segs: Seg[], phase0 = 0, fadeSec = 0): Float32Array {
  const total = segs.reduce((n, [s]) => n + Math.round(s * fs_), 0)
  const out = new Float32Array(total * 2)
  let ph = phase0, k = 0
  const inc = (2 * Math.PI * hz) / fs_
  for (const [s, db] of segs) {
    const a = 10 ** (db / 20)
    for (let i = 0, n = Math.round(s * fs_); i < n; i++, k++) {
      const fade = fadeSec > 0 && k < fadeSec * fs_ ? 0.5 - 0.5 * Math.cos((Math.PI * k) / (fadeSec * fs_)) : 1
      const v = a * Math.sin(ph) * fade
      out[2 * k] = v
      out[2 * k + 1] = v
      ph += inc
      if (ph > 2 * Math.PI) ph -= 2 * Math.PI
    }
  }
  return out
}
function wav(file: string, rate: number, lr: Float32Array): void {
  const data = Buffer.from(lr.buffer, lr.byteOffset, lr.byteLength)
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8)
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22)
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34)
  h.write('data', 36); h.writeUInt32LE(data.length, 40)
  fs.writeFileSync(file, Buffer.concat([h, data]))
}
function ebur128(file: string): { I: number; LRA: number; peak: number } {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', timeout: 60000 })
  const err = r.stderr ?? ''
  const summary = err.slice(err.lastIndexOf('Summary:'))
  const num = (re: RegExp): number => { const m = re.exec(summary); assert.ok(m, `ffmpeg summary has ${re}: ${summary}`); return Number(m![1]) }
  return { I: num(/I:\s+(-?[\d.]+) LUFS/), LRA: num(/LRA:\s+(-?[\d.]+) LU/), peak: num(/Peak:\s+(-?[\d.]+|-inf) dBFS/) }
}

test('ffmpeg ebur128 meets the same Tech 3341/3342/true-peak expectations as the native meter', { skip, timeout: 120000 }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-loudness-xcheck-'))
  try {
    const rows: string[] = []
    // FFmpeg prints one decimal: its value can be up to 0.05 off its own measurement, so that rounding is added to the tolerance
    // (e.g. 3341-4: native -23.055 LUFS, ffmpeg prints -23.1).
    const ROUND = 0.05 + 1e-9
    const check = (name: string, what: string, got: number, want: number, lo: number, hi: number): void => {
      const row = `${name} ${what}: ffmpeg ${got.toFixed(1)} expected ${want.toFixed(1)} error ${(got - want).toFixed(1)}`
      rows.push(row)
      assert.ok(got - want >= -lo - ROUND && got - want <= hi + ROUND, row)
    }
    const cases: { name: string; segs: Seg[]; I?: number; LRA?: number }[] = [
      { name: '3341-1', segs: [[20, -23]], I: -23 },
      { name: '3341-2', segs: [[20, -33]], I: -33 },
      { name: '3341-3', segs: [[10, -36], [60, -23], [10, -36]], I: -23 },
      { name: '3341-4', segs: [[10, -72], [10, -36], [20, -23], [10, -36], [10, -72]], I: -23 },
      { name: '3341-5', segs: [[20, -26], [20.1, -20], [20, -26]], I: -23 },
      { name: '3342-1', segs: [[20, -20], [20, -30]], LRA: 10 },
      { name: '3342-2', segs: [[20, -20], [20, -15]], LRA: 5 },
      { name: '3342-3', segs: [[20, -40], [20, -20]], LRA: 20 },
      { name: '3342-4', segs: [[20, -50], [20, -35], [20, -20], [20, -35], [20, -50]], LRA: 15 }
    ]
    for (const c of cases) {
      const f = path.join(dir, `${c.name}.wav`)
      wav(f, 48000, sine(48000, 1000, c.segs))
      const r = ebur128(f)
      if (c.I !== undefined) check(c.name, 'I', r.I, c.I, 0.1, 0.1)
      if (c.LRA !== undefined) check(c.name, 'LRA', r.LRA, c.LRA, 1, 1)
    }
    // True peak: fs/4 at 45 degrees (sample peak 3 dB under the crest), 20 ms fade-in as in the native case.
    const f = path.join(dir, 'tp.wav')
    wav(f, 48000, sine(48000, 12000, [[1, -6]], Math.PI / 4, 0.02))
    check('TP 12 kHz @ 48 kHz', 'dBTP', ebur128(f).peak, -6, 0.4, 0.2)
    console.log(rows.map((r) => `  ${r}`).join('\n'))
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
