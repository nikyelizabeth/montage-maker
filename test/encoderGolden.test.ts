// SDR goldens for the encoder arguments (HDR plan §7.3 / B1): with HDR export off they must not change.
// Regenerate on purpose with UPDATE_GOLDEN=1.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { EXPORT_FORMATS } from '../src/shared/exportFormats'
import type { EncoderRef, OutputQuality } from '../src/shared/perf'
import * as enc from '../src/main/encoderArgs'

const GOLDEN = path.join(import.meta.dirname, 'golden', 'encoder-args.json')
const encoders: EncoderRef[] = [
  { kind: 'x264', testId: null, device: 0, gpuName: null },
  { kind: 'nvenc', testId: 'nvenc:0', device: 0, gpuName: 'GPU' },
  { kind: 'qsv', testId: 'qsv:0', device: 0, gpuName: null },
  { kind: 'qsv', testId: 'qsv:-1', device: -1, gpuName: null },
  { kind: 'amf', testId: 'amf:0', device: 0, gpuName: null }
]
const qualities: OutputQuality[] = ['high', 'standard', 'small']

export function capture(m: typeof enc): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  // The JPEG 2000 master (3514mb) is checked in jpeg2000Export.test.ts; the golden keeps proving the others unchanged.
  for (const f of EXPORT_FORMATS.filter((x) => x.id !== 'j2k-master')) {
    out[`container/${f.id}`] = m.containerArgs(f)
    for (const e of encoders) {
      for (const q of qualities) {
        for (const preset of ['veryfast', 'medium'] as const) {
          out[`format/${f.id}/${e.testId}/${q}/${preset}`] = m.formatEncodeArgs(f, e, { quality: q, preset, threads: 4 }, false)
        }
      }
      out[`idr/${f.id}/${e.testId}`] = m.forcedIdrArgs(m.formatEncodeArgs(f, e, { quality: 'standard', preset: 'veryfast', threads: 1 }, false).codec)
    }
  }
  for (const e of encoders) {
    out[`segment/${e.testId}`] = m.segmentEncodeArgs(e, 3)
    out[`segTag/${e.testId}`] = m.segmentCacheTag(e)
    out[`video/${e.testId}`] = m.videoEncodeArgs(e, { quality: 'standard', crf: 17, preset: 'medium', threads: 2 }, false)
  }
  out['suffix'] = m.withSuffix('[0:v]null[v]', ',format=nv12')
  return out
}

test('encoder arguments for SDR are unchanged', () => {
  const now = capture(enc)
  if (process.env['UPDATE_GOLDEN'] || !existsSync(GOLDEN)) {
    writeFileSync(GOLDEN, JSON.stringify(now, null, 1) + '\n')
    return
  }
  const golden = JSON.parse(readFileSync(GOLDEN, 'utf8'))
  assert.deepEqual(JSON.parse(JSON.stringify(now)), golden)
})
