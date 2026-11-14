import { test } from 'node:test'
import assert from 'node:assert/strict'
import { routeLicensedEncoder, mfVideoArgs, mfAudioArgs } from '../src/shared/osEncoders'
import { formatEncodeArgs, videoEncodeArgs } from '../src/main/encoderArgs'
import { ENCODER_LABELS } from '../src/shared/perf'

const MF = { kind: 'mf' as const, testId: null, device: 0, gpuName: null }
const opts = { quality: 'standard' as const, preset: 'veryfast' as const, threads: 4 }

test('Windows routes H.264/HEVC/AAC to the Media Foundation encoders by default', () => {
  const all = new Set(['h264_mf', 'hevc_mf', 'aac_mf'])
  assert.equal(routeLicensedEncoder({ codec: 'h264', os: 'win', available: all }).osEncoder, 'h264_mf')
  assert.equal(routeLicensedEncoder({ codec: 'hevc', os: 'win', available: all }).osEncoder, 'hevc_mf')
  assert.equal(routeLicensedEncoder({ codec: 'aac', os: 'win', available: null }).osEncoder, 'aac_mf')
})

test('extract.ts precise cut no longer uses libx264 and routes through the OS encoders', async () => {
  const { readFileSync } = await import('node:fs')
  const src = readFileSync(new URL('../src/main/extract.ts', import.meta.url), 'utf8')
  assert.ok(!src.includes('libx264'))
  assert.ok(src.includes("routeOsEncoder('h264')") && src.includes('mfVideoArgs'))
})

test('a missing OS encoder gives a notice, never a silent non-OS fallback', () => {
  const r = routeLicensedEncoder({ codec: 'hevc', os: 'win', available: new Set(['h264_mf']) })
  assert.equal(r.route, 'none')
  assert.equal(r.osEncoder, null)
  assert.match(r.notice ?? '', /HEVC Video Extensions/)
  assert.match(r.notice ?? '', /AV1/)
})

test('Linux has no OS encoder: notice points to AV1', () => {
  const r = routeLicensedEncoder({ codec: 'h264', os: 'linux', available: null })
  assert.equal(r.route, 'none')
  assert.match(r.notice ?? '', /AV1/)
})

test('GPU / software choice only counts in Advanced and when allowed', () => {
  const base = { codec: 'h264' as const, os: 'win' as const, available: null, choice: 'gpu' as const }
  assert.equal(routeLicensedEncoder({ ...base }).route, 'os')
  assert.equal(routeLicensedEncoder({ ...base, advanced: true }).route, 'os')
  assert.equal(routeLicensedEncoder({ ...base, advanced: true, advancedAllowed: true }).route, 'gpu')
  assert.equal(routeLicensedEncoder({ ...base, choice: 'software', advanced: true, advancedAllowed: true }).route, 'software')
})

test('MF argument builders', () => {
  const v = mfVideoArgs('h264', 'high')
  assert.deepEqual(v.slice(0, 2), ['-c:v', 'h264_mf'])
  assert.ok(v.includes('-quality') && v[v.indexOf('-quality') + 1] === '85')
  assert.equal(mfVideoArgs('hevc', 'small')[1], 'hevc_mf')
  assert.deepEqual(mfAudioArgs('standard'), ['-c:a', 'aac_mf', '-b:a', '160k'])
})

test('encoderArgs uses the mf kind for H.264 and HEVC and never libx264/libx265', () => {
  const h264 = videoEncodeArgs(MF, opts, false).codec
  assert.equal(h264[1], 'h264_mf')
  const hevc = formatEncodeArgs({ id: 'mp4-hevc', video: 'hevc' } as never, MF, opts, false).codec
  assert.equal(hevc[1], 'hevc_mf')
  assert.ok(![...h264, ...hevc].some((a) => /^libx26[45]$/.test(a)))
  assert.equal(ENCODER_LABELS.mf, 'Windows encoder')
})
