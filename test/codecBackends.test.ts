import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  ALL_OS,
  CODEC_BACKENDS,
  INTERNAL_ENCODER_USES,
  allowedEncoders,
  auditEncoderList,
  backendById,
  capabilityTable,
  configureEncoderName,
  cpuEncoderOrder,
  parseEncoderList,
  pickCpuEncoder,
  resolveBackend,
  type OsId
} from '../src/shared/codecBackends'
import { EXPORT_FORMATS, exportFormat, formatBackends, workflowCategory, WORKFLOW_CATEGORY_LABELS } from '../src/shared/exportFormats'
import { av1CpuArgs, av1CpuOrder, formatEncodeArgs, losslessTempArgs, pickAv1CpuEncoder, segmentCacheTag, segmentEncodeArgs } from '../src/main/encoderArgs'
import { CPU_ENCODER } from '../src/shared/perf'
// @ts-expect-error plain .mjs build helper without types
import * as profilesMjs from '../scripts/ffmpeg/profiles.mjs'

const root = join(import.meta.dirname, '..')
const nvenc = { kind: 'nvenc' as const, device: 0, testId: 'nvenc:0', gpuName: null }

test('registry: ids unique, every backend has OS + licence + profile entries', () => {
  const ids = CODEC_BACKENDS.map((b) => b.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const b of CODEC_BACKENDS) {
    assert.ok(b.os.length, b.id)
    for (const os of b.allowed.private) assert.ok(b.os.includes(os), `${b.id} private ${os}`)
    for (const os of b.allowed['public-safe']) assert.ok(b.os.includes(os), `${b.id} public ${os}`)
  }
})

test('private profile resolves exactly today\'s CPU encoders for every export format (defaults unchanged)', () => {
  for (const f of EXPORT_FORMATS) {
    const r = formatBackends(f, { profile: 'private', os: 'win', present: null })
    assert.ok(r.video.backend, `${f.id} video: ${r.video.reason}`)
    assert.ok(r.audio.backend, `${f.id} audio: ${r.audio.reason}`)
    const args = formatEncodeArgs(f, CPU_ENCODER, { quality: 'standard', preset: 'medium', threads: 2 }, false)
    // JPEG 2000 master: the pipeline writes its FFV1 intermediate; the master step uses the jpeg2000 backend (jpeg2000Export.test.ts).
    assert.equal(args.codec[args.codec.indexOf('-c:v') + 1], f.video === 'jpeg2000' ? 'ffv1' : r.video.backend!.encoder, f.id)
  }
  assert.equal(resolveBackend('aac', { profile: 'private', os: 'win', present: null }).backend?.encoder, 'aac')
  assert.equal(resolveBackend('pcm', { profile: 'private', os: 'win', present: null }).backend?.codec, 'pcm')
})

test('private profile: hardware kind picks the matching backend; NVENC args match', () => {
  for (const id of ['mp4-h264', 'mp4-hevc', 'mp4-av1'] as const) {
    const f = exportFormat(id)
    const r = resolveBackend(f.video, { profile: 'private', os: 'win', present: null, kind: 'nvenc' })
    const args = formatEncodeArgs(f, nvenc, { quality: 'standard', preset: 'medium', threads: 2 }, false)
    assert.equal(args.codec[args.codec.indexOf('-c:v') + 1], r.backend?.encoder, id)
    assert.equal(r.fellBack, false)
  }
})

test('capability fallback: missing encoder falls back to the CPU path, then to libaom; nothing present → plain reason', () => {
  const present = new Set(['libx264', 'libaom-av1', 'aac'])
  const h264 = resolveBackend('h264', { profile: 'private', os: 'win', present, kind: 'nvenc' })
  assert.equal(h264.backend?.encoder, 'libx264')
  assert.equal(h264.fellBack, true)
  assert.equal(resolveBackend('av1', { profile: 'private', os: 'win', present }).backend?.encoder, 'libaom-av1')
  const none = resolveBackend('vp9', { profile: 'private', os: 'win', present })
  assert.equal(none.backend, null)
  assert.match(none.reason!, /no encoder for it was found/)
})

test('public-safe Windows: royalty-free + Windows encoders; H.264 via h264_mf, AAC via aac_mf; HEVC/Edit master/MP3 and FFmpeg AAC not in the build', () => {
  const ctx = { profile: 'public-safe' as const, os: 'win' as OsId, present: null }
  assert.equal(resolveBackend('h264', ctx).backend?.encoder, 'h264_mf')
  assert.equal(resolveBackend('aac', ctx).backend?.encoder, 'aac_mf')
  assert.ok(allowedEncoders('public-safe', 'win').includes('aac_mf'))
  assert.ok(!allowedEncoders('public-safe', 'win').includes('aac'))
  for (const c of ['hevc', 'prores', 'mp3'] as const) {
    const r = resolveBackend(c, ctx)
    assert.equal(r.backend, null, c)
    assert.match(r.reason!, /isn't included in this build/)
  }
  assert.equal(resolveBackend('av1', ctx).backend?.encoder, 'libsvtav1')
  assert.equal(resolveBackend('vp9', ctx).backend?.encoder, 'libvpx-vp9')
  assert.equal(resolveBackend('opus', ctx).backend?.encoder, 'libopus')
  assert.equal(resolveBackend('flac', ctx).backend?.encoder, 'flac')
  // Consistent with the existing hevcEncode flag: no HEVC backend allowed in public-safe anywhere.
  for (const os of ALL_OS) assert.equal(CODEC_BACKENDS.some((b) => b.codec === 'hevc' && b.allowed['public-safe'].includes(os)), false)
})

test('public-safe Linux (fake probe): AV1 + Opus default, H.264 via GPU where available', () => {
  const present = new Set(['h264_nvenc', 'libsvtav1', 'libopus'])
  const ctx = { profile: 'public-safe' as const, os: 'linux' as OsId, present }
  assert.equal(resolveBackend('av1', ctx).backend?.encoder, 'libsvtav1')
  assert.equal(resolveBackend('opus', ctx).backend?.encoder, 'libopus')
  assert.equal(resolveBackend('h264', { ...ctx, kind: 'nvenc' }).backend?.encoder, 'h264_nvenc')
  assert.equal(resolveBackend('h264', { ...ctx, present: new Set(['libsvtav1']) }).backend, null)
})

test('macOS (fake probe): VideoToolbox/AudioToolbox registered as preferred but planned; private still resolves CPU', () => {
  for (const id of ['h264_videotoolbox', 'hevc_videotoolbox', 'prores_videotoolbox', 'aac_at']) {
    const b = backendById(id)!
    assert.deepEqual([...b.os], ['mac'])
    assert.equal(b.status, 'planned')
    assert.ok(b.rank < 0, `${id} preferred`)
  }
  assert.equal(resolveBackend('h264', { profile: 'private', os: 'mac', present: new Set(['libx264', 'h264_videotoolbox']) }).backend?.encoder, 'libx264')
})

test('AV1 CPU order comes from the registry (SVT-AV1 then libaom), as before', () => {
  assert.deepEqual(av1CpuOrder('private', 'win'), ['libsvtav1', 'libaom-av1'])
  assert.deepEqual(cpuEncoderOrder('av1', 'public-safe', 'linux'), ['libsvtav1', 'libaom-av1'])
})

test('backend probe: fake -encoders list without SVT-AV1 picks libaom; unprobed keeps the preferred; none present → null', () => {
  const list = parseEncoderList(' V....D libx264              libx264 H.264\n V....D libaom-av1           libaom AV1\n A....D aac                  AAC\n')
  assert.deepEqual(list, [], 'no header line → not parsed (guards against mis-parsing)')
  const text = 'Encoders:\n V..... = Video\n ------\n V....D libx264              libx264 H.264\n V....D libaom-av1           libaom AV1\n A....D aac                  AAC\n'
  const present = new Set(parseEncoderList(text))
  assert.equal(pickAv1CpuEncoder(present, 'private', 'win'), 'libaom-av1')
  assert.equal(pickCpuEncoder('av1', 'private', 'win', present), 'libaom-av1')
  assert.equal(pickAv1CpuEncoder(new Set(['libsvtav1', 'libaom-av1']), 'private', 'win'), 'libsvtav1')
  assert.equal(pickAv1CpuEncoder(null, 'private', 'win'), 'libsvtav1')
  assert.equal(pickAv1CpuEncoder(new Set(['libx264']), 'private', 'win'), null)
  // The AV1 args follow the picked encoder.
  assert.equal(av1CpuArgs({ quality: 'standard', preset: 'medium', threads: 2 }, 'yuv420p', [], 'libaom-av1')[1], 'libaom-av1')
})

test('workflow categories: labels only', () => {
  assert.equal(workflowCategory(exportFormat('mov-prores')), 'edit-master')
  assert.equal(workflowCategory(exportFormat('j2k-master')), 'lossless-master')
  for (const f of EXPORT_FORMATS.filter((x) => x.id !== 'mov-prores' && x.id !== 'j2k-master')) assert.equal(workflowCategory(f), 'delivery')
  assert.equal(WORKFLOW_CATEGORY_LABELS['lossless-master'], 'Lossless master')
})

const SAMPLE = ` Encoders:
 V..... = Video
 ------
 V....D libx264              libx264 H.264 / AVC / MPEG-4 AVC (codec h264)
 V....D libsvtav1            SVT-AV1(Scalable Video Technology for AV1) encoder (codec av1)
 A....D libopus              libopus Opus (codec opus)
 A....D flac                 FLAC (Free Lossless Audio Codec)
`

test('packaging audit: parse -encoders, public-safe fails on GPL encoders/flags, private passes', () => {
  const list = parseEncoderList(SAMPLE)
  assert.deepEqual(list, ['libx264', 'libsvtav1', 'libopus', 'flac'])
  assert.deepEqual(profilesMjs.parseEncoderList(SAMPLE), list)
  const bad = auditEncoderList(list, 'configuration: --enable-gpl --enable-libx264', 'public-safe', 'win')
  assert.equal(bad.ok, false)
  assert.deepEqual(bad.disallowed, ['libx264'])
  assert.deepEqual(bad.badFlags, ['--enable-gpl', '--enable-libx264'])
  assert.deepEqual(profilesMjs.auditEncoders(list, 'configuration: --enable-gpl --enable-libx264', 'public-safe', 'win'), bad)
  assert.equal(auditEncoderList(['libsvtav1', 'libopus', 'flac'], '--enable-version3', 'public-safe', 'win').ok, true)
  assert.equal(auditEncoderList(list, '--enable-gpl', 'private', 'win').ok, true)
})

test('scripts/ffmpeg/profiles.json mirrors the registry allow-lists', () => {
  const json = JSON.parse(readFileSync(join(root, 'scripts/ffmpeg/profiles.json'), 'utf8'))
  for (const os of ALL_OS) assert.deepEqual([...json['public-safe'].allowedEncoders[os]].sort(), allowedEncoders('public-safe', os).sort(), os)
  assert.equal(profilesMjs.configureEncoderName('libvpx'), configureEncoderName('libvpx'))
})

test('build flags: private = versions.json unchanged; public-safe drops GPL libs and enables only allowed encoders', () => {
  const versions = JSON.parse(readFileSync(join(root, 'scripts/ffmpeg/versions.json'), 'utf8'))
  assert.deepEqual(profilesMjs.configureFlagsFor('private', 'win'), versions.configureFlags)
  const pub: string[] = profilesMjs.configureFlagsFor('public-safe', 'win')
  for (const f of ['--enable-gpl', '--enable-libx264', '--enable-libx265']) assert.ok(!pub.includes(f), f)
  assert.ok(pub.includes('--disable-encoders'))
  const enabled = pub.filter((f) => f.startsWith('--enable-encoder=')).map((f) => f.slice('--enable-encoder='.length)).sort()
  assert.deepEqual(enabled, allowedEncoders('public-safe', 'win').map(configureEncoderName).sort())
  assert.equal(pub[pub.length - 1], '--extra-version=montage-mirage')
  // Media Foundation (h264_mf / aac_mf) only in the public-safe Windows build; private flags stay exactly versions.json.
  assert.ok(pub.includes('--enable-mediafoundation'))
  assert.ok(!profilesMjs.configureFlagsFor('public-safe', 'linux').includes('--enable-mediafoundation'))
  assert.ok(!profilesMjs.configureFlagsFor('private', 'win').includes('--enable-mediafoundation'))
})

test('inventory: every literal encoder name in src/main and src/shared is in the registry', () => {
  const names = new Set<string>()
  const walk = (dir: string): void => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else if (p.endsWith('.ts')) for (const m of readFileSync(p, 'utf8').matchAll(/'-c:[va]',\s*'([a-z0-9_-]+)'/g)) names.add(m[1])
    }
  }
  walk(join(root, 'src/main'))
  walk(join(root, 'src/shared'))
  names.delete('copy')
  const missing = [...names].filter((n) => !backendById(n))
  assert.deepEqual(missing, [])
  for (const u of INTERNAL_ENCODER_USES) assert.ok(backendById(u.encoder), u.encoder)
})

test('capability table covers Windows, macOS and Linux for every backend', () => {
  const rows = capabilityTable()
  assert.equal(rows.length, CODEC_BACKENDS.length)
  for (const r of rows) for (const os of ALL_OS) assert.ok(['private+public-safe', 'private', '-'].includes(r.byOs[os]))
  assert.equal(rows.find((r) => r.encoder === 'libx264')!.byOs.win, 'private')
  assert.equal(rows.find((r) => r.encoder === 'libsvtav1')!.byOs.linux, 'private+public-safe')
})

test('docs/legal/DISTRIBUTION-PROFILES.md lists every registered encoder', () => {
  const doc = readFileSync(join(root, 'docs/legal/DISTRIBUTION-PROFILES.md'), 'utf8')
  const missing = CODEC_BACKENDS.map((b) => b.encoder).filter((e) => !new RegExp(`(^|[|, ]\\s*)${e.replace(/[-_]/g, '[-_]')}(\\s*[|,])`, 'm').test(doc))
  assert.deepEqual(missing, [])
})

const vendorFfmpeg =join(root, 'vendor/ffmpeg/ffmpeg.exe')
test('real binary on this PC: private build passes private, fails public-safe (libx264 inside)', { skip: !existsSync(vendorFfmpeg) && 'no vendor/ffmpeg/ffmpeg.exe' }, () => {
  const text = execFileSync(vendorFfmpeg, ['-hide_banner', '-encoders'], { encoding: 'utf8', windowsHide: true })
  const list = parseEncoderList(text)
  assert.ok(list.includes('libx264'))
  assert.equal(auditEncoderList(list, '', 'private', 'win').ok, true)
  const pub = auditEncoderList(list, '', 'public-safe', 'win')
  assert.equal(pub.ok, false)
  assert.ok(pub.disallowed.includes('libx264') && pub.disallowed.includes('libx265'))
  // Every registered backend marked implemented for Windows that this build has must resolve.
  const present = new Set(list)
  for (const f of EXPORT_FORMATS) {
    if (f.video === 'av1' && !present.has('libsvtav1') && !present.has('libaom-av1')) continue
    assert.ok(formatBackends(f, { profile: 'private', os: 'win', present }).video.backend, f.id)
  }
})

test('public-safe lossless temp uses FFV1; private intermediate args unchanged', () => {
  assert.deepEqual(losslessTempArgs('public-safe'), ['-c:v', 'ffv1', '-level', '3'])
  // Private: exactly the arguments used before this task.
  assert.deepEqual(losslessTempArgs('private'), ['-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '0'])
  assert.deepEqual(segmentEncodeArgs(CPU_ENCODER, 4, null).codec, ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-threads', '4'])
  assert.equal(segmentCacheTag(CPU_ENCODER, null), '')
  assert.equal(segmentEncodeArgs(nvenc, 4, null).codec[1], 'h264_nvenc')
  // Every public route named in the inventory for render/segments is FFV1 and allowed in public-safe.
  for (const u of INTERNAL_ENCODER_USES.filter((x) => x.file === 'src/main/render.ts' || x.purpose.includes('segments'))) assert.equal(u.publicRoute, 'ffv1')
  assert.ok(allowedEncoders('public-safe', 'win').includes('ffv1'))
})

const vendorProbe = join(root, 'vendor/ffmpeg/ffprobe.exe')
test('real FFV1 round trip on this PC: lossless temp (.mkv) pixel-exact; FFV1 in .mp4 muxes on the 9.0.2 build', { skip: !(existsSync(vendorFfmpeg) && existsSync(vendorProbe)) && 'no vendor ffmpeg/ffprobe' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-ffv1-'))
  try {
    const probe = (file: string): string => execFileSync(vendorProbe, ['-v', 'error', '-count_packets', '-show_entries', 'stream=codec_name,width,height,nb_read_packets', '-of', 'csv=p=0', file], { encoding: 'utf8', windowsHide: true }).trim()
    const src = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=30', '-t', '1']
    // Lossless temp: FFV1 in MKV, decoded back pixel-exact against the source (SSIM 1).
    const mkv = join(dir, 'reference.mkv')
    execFileSync(vendorFfmpeg, [...src, ...losslessTempArgs('public-safe'), '-pix_fmt', 'yuv420p', mkv], { windowsHide: true })
    assert.equal(probe(mkv), 'ffv1,320,240,30')
    const md5s = (args: string[]): string[] =>
      execFileSync(vendorFfmpeg, ['-hide_banner', '-loglevel', 'error', ...args, '-f', 'framemd5', '-'], { encoding: 'utf8', windowsHide: true })
        .split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split(',').pop()!.trim())
    const decoded = md5s(['-i', mkv])
    assert.equal(decoded.length, 30)
    assert.deepEqual(decoded, md5s(['-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=30,format=yuv420p', '-t', '1']), 'FFV1 decode is pixel-exact')
    // Public-safe segments use .mov (segmentExt). FFmpeg 6.1 could not mux FFV1 into .mp4; the 9.0.2 build can (seen
    // 2026-11-14), so that is no longer asserted: .mov stays the container, it is the one the lane tests exercise.
    const mp4 = join(dir, 'seg.mp4')
    execFileSync(vendorFfmpeg, [...src, '-c:v', 'ffv1', '-pix_fmt', 'yuv420p', mp4], { windowsHide: true, stdio: 'pipe' })
    assert.equal(probe(mp4), 'ffv1,320,240,30')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
