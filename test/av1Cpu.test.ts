// AV1 CPU option: encoder set, argument mapping per quality, and a real SVT-AV1 encode when the FFmpeg build has it.
import assert from 'node:assert/strict'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { codecEncoders, exportFormat, formatEncoderLabel, qualityDetail } from '../src/shared/exportFormats'
import { checkOutput } from '../src/shared/outputLimits'
import { CPU_ENCODER, type EncoderRef, type OutputQuality } from '../src/shared/perf'
import { av1CpuArgs, formatEncodeArgs, getAv1CpuEncoder, setAv1CpuEncoder } from '../src/main/encoderArgs'
import { FFMPEG, FFPROBE, runCapture } from '../src/main/ffmpeg'
import { spawn } from 'node:child_process'

const nvenc: EncoderRef = { kind: 'nvenc', testId: 'nvenc:0', device: 0, gpuName: 'GPU' }
const av1 = exportFormat('mp4-av1')
const val = (a: string[], k: string): string | undefined => a[a.indexOf(k) + 1]
const run = (bin: string, args: string[]): Promise<{ code: number; out: string }> =>
  new Promise((resolve) => {
    const p = spawn(bin, args)
    let out = ''
    p.stdout.on('data', (d) => (out += d))
    p.stderr.on('data', (d) => (out += d))
    p.on('close', (code) => resolve({ code: code ?? -1, out }))
    p.on('error', () => resolve({ code: -1, out }))
  })

test('AV1 encoders: CPU is available on every PC, NVENC stays an option', () => {
  assert.deepEqual(codecEncoders('av1'), ['x264', 'nvenc'])
  assert.equal(formatEncoderLabel(av1, CPU_ENCODER), 'CPU (SVT-AV1)')
  assert.equal(checkOutput(av1, 'x264', 3840, 2160, 30).sizeProblem, null)
})

test('AV1 with an NVIDIA encoder is unchanged (av1_nvenc); anything else is SVT-AV1 on the CPU', () => {
  assert.equal(val(formatEncodeArgs(av1, nvenc, { quality: 'standard', preset: 'veryfast', threads: 4 }, false).codec, '-c:v'), 'av1_nvenc')
  const cpu = formatEncodeArgs(av1, CPU_ENCODER, { quality: 'standard', preset: 'veryfast', threads: 4 }, false).codec
  assert.equal(val(cpu, '-c:v'), 'libsvtav1')
  assert.equal(val(cpu, '-pix_fmt'), 'yuv420p')
})

test('AV1 CPU arguments: CRF per quality, preset 8 fast / 6 quality, libaom last fallback, 10-bit for HDR', () => {
  const crf: Record<OutputQuality, string> = { high: '27', standard: '32', small: '37' }
  for (const q of ['high', 'standard', 'small'] as const) {
    assert.equal(val(av1CpuArgs({ quality: q, preset: 'veryfast', threads: 4 }, 'yuv420p'), '-crf'), crf[q])
    assert.equal(qualityDetail(av1, q, 'x264'), `SVT-AV1 CRF ${crf[q]}`)
  }
  assert.equal(val(av1CpuArgs({ quality: 'standard', preset: 'veryfast', threads: 4 }, 'yuv420p'), '-preset'), '8')
  assert.equal(val(av1CpuArgs({ quality: 'standard', preset: 'medium', threads: 4 }, 'yuv420p'), '-preset'), '6')
  const aom = av1CpuArgs({ quality: 'standard', preset: 'medium', threads: 4 }, 'yuv420p', [], 'libaom-av1')
  assert.equal(val(aom, '-c:v'), 'libaom-av1')
  assert.equal(val(aom, '-cpu-used'), '6')
  assert.equal(val(aom, '-row-mt'), '1')
  const hdr = formatEncodeArgs(av1, CPU_ENCODER, { quality: 'standard', preset: 'medium', threads: 4 }, false, { transfer: 'hlg', refWhite: 203 }).codec
  assert.equal(val(hdr, '-pix_fmt'), 'yuv420p10le')
  assert.ok(hdr.includes('-color_trc'))
})

test('the CPU AV1 encoder can be switched to libaom and back (used by the format test when SVT-AV1 is missing)', () => {
  assert.equal(getAv1CpuEncoder(), 'libsvtav1')
  setAv1CpuEncoder('libaom-av1')
  try {
    assert.equal(val(formatEncodeArgs(av1, CPU_ENCODER, { quality: 'standard', preset: 'medium', threads: 2 }, false).codec, '-c:v'), 'libaom-av1')
  } finally {
    setAv1CpuEncoder('libsvtav1')
  }
})

test('real encode: libsvtav1 makes a valid AV1 MP4 (skipped when this FFmpeg build has no SVT-AV1)', async (t) => {
  const enc = await run(FFMPEG, ['-hide_banner', '-encoders'])
  if (!/libsvtav1/.test(enc.out)) return t.skip('this FFmpeg build has no libsvtav1')
  const dir = await mkdtemp(path.join(os.tmpdir(), 'av1cpu-'))
  const out = path.join(dir, 'x.mp4')
  try {
    const a = formatEncodeArgs(av1, CPU_ENCODER, { quality: 'standard', preset: 'veryfast', threads: 2 }, false)
    const r = await run(FFMPEG, ['-hide_banner', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=30', ...a.codec, '-t', '1', '-movflags', '+faststart', out])
    assert.equal(r.code, 0, r.out.slice(-600))
    assert.ok((await stat(out)).size > 1000)
    const json = await runCapture(FFPROBE, ['-v', 'error', '-count_packets', '-show_entries', 'stream=codec_name,width,height,nb_read_packets', '-of', 'json', out])
    const v = JSON.parse(json).streams[0]
    assert.equal(v.codec_name, 'av1')
    assert.equal(v.width, 1280)
    assert.equal(v.height, 720)
    assert.ok(Number(v.nb_read_packets) >= 28 && Number(v.nb_read_packets) <= 32)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
