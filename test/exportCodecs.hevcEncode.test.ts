import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { formatEncodeArgs } from '../src/main/encoderArgs'
import { transparencyNote } from '../src/shared/montage/layers'
import {
  EXPORT_FORMATS,
  exportCodecs,
  exportCodecsForProfile,
  exportFormat,
  formatOf,
  offeredExportFormats,
  resolveBuildProfile,
  resolveExportFormatId,
  setExportCodecs,
  HEVC_ENCODE_FALLBACK_NOTICE,
  PRORES_ENCODE_FALLBACK_NOTICE
} from '../src/shared/exportFormats'
import { cleanSplitSettings } from '../src/shared/split'
import { CPU_ENCODER } from '../src/shared/perf'
import type { MediaItem } from '../src/shared/types'

afterEach(() => setExportCodecs(null))

test('build profile: private default keeps hevcEncode on; public-safe turns it off', () => {
  assert.equal(resolveBuildProfile({}), 'private')
  assert.equal(resolveBuildProfile({ MM_BUILD_PROFILE: 'dev' }), 'private')
  assert.equal(resolveBuildProfile({ MM_BUILD_PROFILE: 'public-safe' }), 'public-safe')
  assert.equal(exportCodecsForProfile('private').hevcEncode, true)
  assert.equal(exportCodecsForProfile('public-safe').hevcEncode, false)
  assert.equal(exportCodecs().hevcEncode, true)
})

test('flag on: HEVC encode options stay in offered lists and encode args use x265', () => {
  setExportCodecs({ hevcEncode: true })
  const ids = offeredExportFormats().map((f) => f.id)
  assert.ok(ids.includes('mp4-hevc'))
  assert.ok(ids.includes('mkv-hevc'))
  assert.equal(resolveExportFormatId('mp4-hevc').id, 'mp4-hevc')
  assert.equal(resolveExportFormatId('mp4-hevc').notice, null)
  assert.equal(formatOf({ format: 'mp4-hevc' }).video, 'hevc')
  const args = formatEncodeArgs(exportFormat('mp4-hevc'), CPU_ENCODER, { quality: 'standard', preset: 'veryfast', threads: 2 }, false)
  assert.ok(args.codec.includes('libx265'))
})

test('flag off: HEVC encode options hidden; saved ids fall back to H.264 with notice', () => {
  setExportCodecs({ hevcEncode: false })
  assert.deepEqual(
    offeredExportFormats().map((f) => f.id),
    // Edit master and JPEG 2000 follow hevcEncode unless set on their own (all three are off in public-safe).
    EXPORT_FORMATS.filter((f) => f.video !== 'hevc' && f.video !== 'prores' && f.id !== 'j2k-master').map((f) => f.id)
  )
  assert.ok(!offeredExportFormats().some((f) => /HEVC|H\.265/.test(f.label)))
  const mp4 = resolveExportFormatId('mp4-hevc')
  assert.equal(mp4.id, 'mp4-h264')
  assert.equal(mp4.remappedFromHevc, true)
  assert.equal(mp4.notice, HEVC_ENCODE_FALLBACK_NOTICE)
  const mkv = resolveExportFormatId('mkv-hevc')
  assert.equal(mkv.id, 'mkv-h264')
  assert.equal(formatOf({ format: 'mp4-hevc' }).id, 'mp4-h264')
  assert.equal(formatOf({ format: 'mkv-hevc' }).id, 'mkv-h264')
  // Catalog and raw lookup still know HEVC (code path kept for licensed builds).
  assert.equal(exportFormat('mp4-hevc').video, 'hevc')
})

test('Edit master (prores_ks): offered in private, hidden in public-safe; a saved choice falls back to MP4 H.264 with a notice', () => {
  assert.equal(exportCodecsForProfile('private').proresEncode, true)
  assert.equal(exportCodecsForProfile('public-safe').proresEncode, false)
  assert.ok(offeredExportFormats(exportCodecsForProfile('private')).some((f) => f.id === 'mov-prores'))
  assert.ok(!offeredExportFormats(exportCodecsForProfile('public-safe')).some((f) => f.video === 'prores'))
  assert.equal(resolveExportFormatId('mov-prores', exportCodecsForProfile('private')).id, 'mov-prores')
  const ps = resolveExportFormatId('mov-prores', exportCodecsForProfile('public-safe'))
  assert.equal(ps.id, 'mp4-h264')
  assert.equal(ps.notice, PRORES_ENCODE_FALLBACK_NOTICE)
  setExportCodecs(exportCodecsForProfile('public-safe'))
  assert.equal(formatOf({ format: 'mov-prores' }).id, 'mp4-h264')
  // Explicitly on wins over hevcEncode (a build with ProRes but no HEVC).
  assert.ok(offeredExportFormats({ hevcEncode: false, proresEncode: true }).some((f) => f.id === 'mov-prores'))
})

test('flag off: main encode guard maps HEVC format to H.264 args', () => {
  setExportCodecs({ hevcEncode: false })
  const args = formatEncodeArgs(exportFormat('mp4-hevc'), CPU_ENCODER, { quality: 'standard', preset: 'veryfast', threads: 2 }, false)
  assert.ok(args.codec.includes('libx264'))
  assert.ok(!args.codec.includes('libx265'))
  assert.ok(!args.codec.includes('hevc_nvenc'))
  const mkv = formatEncodeArgs(exportFormat('mkv-hevc'), CPU_ENCODER, { quality: 'high', preset: 'medium', threads: 1 }, false)
  assert.ok(mkv.codec.includes('libx264'))
})

test('flag off: Split settings remaps a saved HEVC output to H.264', () => {
  setExportCodecs({ hevcEncode: false })
  assert.equal(cleanSplitSettings({ output: 'mp4-hevc' }).output, 'mp4-h264')
  assert.equal(cleanSplitSettings({ output: 'mkv-hevc' }).output, 'mkv-h264')
  setExportCodecs({ hevcEncode: true })
  assert.equal(cleanSplitSettings({ output: 'mp4-hevc' }).output, 'mp4-hevc')
})

test('HEVC source decode/import notes unchanged when hevcEncode is off', () => {
  setExportCodecs({ hevcEncode: false })
  const item: MediaItem = {
    id: 'v1',
    path: 'C:/m/clip.mov',
    name: 'clip.mov',
    kind: 'video',
    naturalDuration: 10,
    width: 1920,
    height: 1080,
    durationOverride: null,
    filter: 'inherit',
    panels: [],
    codec: 'hevc'
  }
  assert.match(transparencyNote(item), /HEVC/)
  // Catalog still lists HEVC for licensed private builds / decode identity.
  assert.ok(EXPORT_FORMATS.some((f) => f.id === 'mp4-hevc' && f.video === 'hevc'))
})
