// ME-6: resampler quality. Real FFmpeg decodes a 96 kHz tone file to 48 kHz; passband ripple and alias rejection are measured
// with a Goertzel filter against the known tone frequency. 'highest' must beat 'fast', and both must stay within stated limits.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { decodeArgs, decodeToStereo } from '../src/main/audioDecode'
import { FFMPEG } from '../src/main/ffmpeg'
import { DEFAULT_SRC_QUALITY, SRC_QUALITIES, resampleFilter } from '../src/shared/srcQuality'

const IN_RATE = 96000, OUT_RATE = 48000

test('filters: default is the long-standing high-quality filter; unknown falls back to it; fast is shorter', () => {
  assert.equal(DEFAULT_SRC_QUALITY, 'highest')
  assert.equal(resampleFilter(undefined), 'aresample=resampler=swr:filter_size=64:phase_shift=14:cutoff=0.97')
  assert.equal(resampleFilter('bogus' as never), resampleFilter('highest'))
  assert.match(resampleFilter('fast'), /filter_size=16/)
  const input = { path: 'x.wav' }
  assert.ok(decodeArgs({ input, sampleRate: 48000, sourceChannels: 2 }).includes(resampleFilter('highest')))
  assert.ok(decodeArgs({ input, sampleRate: 48000, sourceChannels: 2, quality: 'fast' }).includes(resampleFilter('fast')))
  assert.deepEqual([...SRC_QUALITIES], ['fast', 'highest'])
})

function toneWav(freq: number, seconds: number): Buffer {
  const n = IN_RATE * seconds
  const data = Buffer.alloc(n * 4)
  for (let i = 0; i < n; i++) data.writeFloatLE(0.5 * Math.sin((2 * Math.PI * freq * i) / IN_RATE), i * 4)
  const h = Buffer.alloc(44)
  h.write('RIFF', 0, 'latin1'); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8, 'latin1')
  h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(IN_RATE, 24)
  h.writeUInt32LE(IN_RATE * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(32, 34); h.write('data', 36, 'latin1'); h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
}

/** Amplitude of the component at `freq` in the middle half of the left channel. */
function amplitude(left: Float32Array, freq: number): number {
  const a = Math.floor(left.length / 4), b = Math.floor((left.length * 3) / 4)
  const w = (2 * Math.PI * freq) / OUT_RATE
  let re = 0, im = 0
  for (let i = a; i < b; i++) { re += left[i]! * Math.cos(w * i); im += left[i]! * Math.sin(w * i) }
  return (2 * Math.hypot(re, im)) / (b - a)
}

async function decodeLeft(file: string, quality: 'fast' | 'highest'): Promise<Float32Array> {
  const out: number[] = []
  for await (const c of decodeToStereo({ bin: FFMPEG, input: { path: file }, sampleRate: OUT_RATE, sourceChannels: 1, quality })) {
    for (let i = 0; i < c.samples.length; i += 2) out.push(c.samples[i]!)
  }
  return Float32Array.from(out)
}

const db = (x: number): number => 20 * Math.log10(Math.max(x, 1e-12))

test('passband ripple and alias rejection of both qualities against the known tone (96 -> 48 kHz)', { timeout: 120000 }, async (t) => {
  if (!fs.existsSync(FFMPEG) && FFMPEG.includes(path.sep)) return t.skip('ffmpeg binary not found')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-src-'))
  try {
    const res: Record<string, { pass: number[]; alias: number }> = {}
    for (const quality of ['fast', 'highest'] as const) {
      const pass: number[] = []
      for (const f of [1000, 10000, 18000]) {
        const file = path.join(dir, `t${f}.wav`)
        fs.writeFileSync(file, toneWav(f, 2))
        pass.push(db(amplitude(await decodeLeft(file, quality), f) / 0.5))
      }
      // 30 kHz is above the 24 kHz output Nyquist: it must not fold back to 18 kHz
      const file = path.join(dir, 't30000.wav')
      fs.writeFileSync(file, toneWav(30000, 2))
      res[quality] = { pass, alias: db(amplitude(await decodeLeft(file, quality), 18000) / 0.5) }
    }
    console.log('SRC quality measurements (dB):', JSON.stringify(res))
    for (const g of res['highest']!.pass) assert.ok(Math.abs(g) < 0.1, `highest passband ripple ${g} dB`)
    for (const g of res['fast']!.pass) assert.ok(Math.abs(g) < 1, `fast passband ripple ${g} dB`)
    assert.ok(res['highest']!.alias < -90, `highest alias ${res['highest']!.alias} dB`)
    assert.ok(res['fast']!.alias < -60, `fast alias ${res['fast']!.alias} dB`)
    assert.ok(Math.abs(res['highest']!.pass[2]!) < Math.abs(res['fast']!.pass[2]!), 'highest keeps the top of the passband flatter than fast (18 kHz)')
    assert.ok(res['highest']!.alias <= res['fast']!.alias, 'highest rejects aliasing at least as well as fast')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
