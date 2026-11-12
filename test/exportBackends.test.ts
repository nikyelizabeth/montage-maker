// Export harness per backend (ARCH-codec-backends-packaging-and-wiring cp4): encodes 1 s with every implemented,
// user-facing backend whose encoder is inside vendor/ffmpeg on this PC, using the app's own encoder arguments, and
// checks the codec FFprobe reports. CPU backends always run; NVENC / Quick Sync / AMF only when a 1-frame H.264
// hardware test on this machine passes. Every skip is named.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CODEC_BACKENDS, parseEncoderList, type CodecBackend } from '../src/shared/codecBackends'
import { EXPORT_FORMATS } from '../src/shared/exportFormats'
import { J2K_DEFAULTS, j2kEncodeArgs, j2kMuxArgs, j2kVideoFilter } from '../src/shared/jpeg2000'
import { containerArgs, formatEncodeArgs, getAv1CpuEncoder, PROBE_NAMES, qsvDeviceArgs, setAv1CpuEncoder, type Av1CpuEncoder } from '../src/main/encoderArgs'
import type { EncoderRef } from '../src/shared/perf'

const root = join(import.meta.dirname, '..')
const ffmpeg = join(root, 'vendor/ffmpeg/ffmpeg.exe')
const ffprobe = join(root, 'vendor/ffmpeg/ffprobe.exe')
const have = existsSync(ffmpeg) && existsSync(ffprobe)
const present = have ? new Set(parseEncoderList(execFileSync(ffmpeg, ['-hide_banner', '-encoders'], { encoding: 'utf8', windowsHide: true }))) : new Set<string>()

const exportable = (b: CodecBackend): boolean => b.status === 'implemented' && !b.internal && b.os.includes('win') && b.allowed.private.includes('win')
const VIDEO = CODEC_BACKENDS.filter((b) => b.kind === 'video' && exportable(b))
const AUDIO = CODEC_BACKENDS.filter((b) => b.kind === 'audio' && exportable(b))

const refFor = (b: CodecBackend): EncoderRef =>
  b.encoderKind === 'x264' ? { kind: 'x264', device: 0, testId: null, gpuName: null } : { kind: b.encoderKind, device: b.encoderKind === 'qsv' ? -1 : 0, testId: `${b.encoderKind}:0`, gpuName: null }

const hwCache = new Map<string, string | null>()
/** null = the H.264 hardware test passed; otherwise the reason it is skipped. */
function hwSkip(kind: string): string | null {
  if (kind === 'x264') return null
  if (!hwCache.has(kind)) {
    const enc = `h264_${kind}`
    if (!present.has(enc)) hwCache.set(kind, `${enc} not in this FFmpeg build`)
    else {
      const pre = kind === 'qsv' ? qsvDeviceArgs(-1) : []
      const r = spawnSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', ...pre, '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30', '-frames:v', '1', '-c:v', enc, ...(kind === 'qsv' ? ['-pix_fmt', 'nv12'] : ['-pix_fmt', 'yuv420p']), '-f', 'null', '-'], { encoding: 'utf8', windowsHide: true, timeout: 30_000 })
      hwCache.set(kind, r.status === 0 ? null : `${enc} hardware test failed on this PC (${(r.stderr || 'no output').trim().split(/\r?\n/).pop()?.slice(0, 120)})`)
    }
  }
  return hwCache.get(kind)!
}

const probe = (file: string, stream: 'v' | 'a'): string =>
  execFileSync(ffprobe, ['-v', 'error', '-select_streams', `${stream}:0`, '-show_entries', 'stream=codec_name', '-of', 'csv=p=0', file], { encoding: 'utf8', windowsHide: true }).trim()

const dir = mkdtempSync(join(tmpdir(), 'mm-backends-'))
test.after(() => rmSync(dir, { recursive: true, force: true }))

test('harness covers every implemented export backend on Windows', () => {
  assert.ok(VIDEO.some((b) => b.encoder === 'libx264') && AUDIO.some((b) => b.encoder === 'aac'))
})

for (const b of VIDEO) {
  const reason = !have ? 'no vendor ffmpeg/ffprobe' : !present.has(b.encoder) ? `${b.encoder} not in vendor/ffmpeg -encoders` : hwSkip(b.encoderKind)
  if (b.codec === 'jpeg2000') {
    // JPEG 2000 master: the pipeline writes an FFV1 intermediate (PROBE_NAMES) and the master step encodes with this backend.
    test(`video backend ${b.encoder} (jpeg2000 master step) encodes 1 s into MXF and probes as jpeg2000`, { skip: reason ?? false, timeout: 120_000 }, () => {
      const f = EXPORT_FORMATS.find((x) => x.video === b.codec)!
      assert.equal(formatEncodeArgs(f, refFor(b), { quality: 'standard', preset: 'veryfast', threads: 2 }, false).codec[1], 'ffv1')
      const o = { ...J2K_DEFAULTS, wrapper: 'mxf' as const }
      const enc = j2kEncodeArgs(o)
      assert.equal(enc[enc.indexOf('-c:v') + 1], b.encoder, 'the master step routes this backend to its encoder')
      const out = join(dir, `${b.encoder}.mxf`)
      execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=25', '-vf', j2kVideoFilter(o), ...enc, '-an', '-t', '1', ...j2kMuxArgs(o), out], { windowsHide: true, timeout: 110_000, stdio: 'pipe' })
      assert.equal(probe(out, 'v'), 'jpeg2000')
    })
    continue
  }
  test(`video backend ${b.encoder} (${b.codec}) encodes 1 s and probes as ${PROBE_NAMES[b.codec]}`, { skip: reason ?? false, timeout: 120_000 }, () => {
    const f = EXPORT_FORMATS.find((x) => x.video === b.codec)!
    const before = getAv1CpuEncoder()
    if (b.codec === 'av1' && b.encoderKind === 'x264') setAv1CpuEncoder(b.encoder as Av1CpuEncoder)
    try {
      const e = formatEncodeArgs(f, refFor(b), { quality: 'standard', preset: 'veryfast', threads: 2 }, false)
      assert.equal(e.codec[e.codec.indexOf('-c:v') + 1], b.encoder, 'the app routes this backend to its encoder')
      const out = join(dir, `${b.encoder}${f.ext}`)
      execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...e.pre, '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30', ...(e.filterSuffix ? ['-vf', e.filterSuffix.slice(1)] : []), ...e.codec, '-an', '-t', '1', ...containerArgs(f), out], { windowsHide: true, timeout: 110_000, stdio: 'pipe' })
      assert.equal(probe(out, 'v'), PROBE_NAMES[b.codec])
    } finally {
      setAv1CpuEncoder(before)
    }
  })
}

const AUDIO_PROBE: Record<string, string> = { aac: 'aac', libopus: 'opus', libmp3lame: 'mp3', flac: 'flac' }
for (const b of AUDIO) {
  const reason = !have ? 'no vendor ffmpeg/ffprobe' : !present.has(b.encoder) ? `${b.encoder} not in vendor/ffmpeg -encoders` : null
  test(`audio backend ${b.encoder} (${b.codec}) encodes 1 s and probes as ${AUDIO_PROBE[b.encoder] ?? b.encoder}`, { skip: reason ?? false }, () => {
    const out = join(dir, `${b.encoder}.mka`)
    execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000', '-t', '1', '-ac', '2', '-c:a', b.encoder, out], { windowsHide: true, stdio: 'pipe' })
    assert.equal(probe(out, 'a'), AUDIO_PROBE[b.encoder] ?? b.encoder)
  })
}
