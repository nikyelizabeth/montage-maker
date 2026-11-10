// HDR export, B1: settings, the format/encoder matrix, refusals, encoder arguments and cache tags.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cleanHdr, type HdrSettings } from '../src/shared/color'
import { exportFormat, hdrOf, hdrRefusal, EXPORT_FORMATS } from '../src/shared/exportFormats'
import { CPU_ENCODER, type EncoderRef } from '../src/shared/perf'
import { formatEncodeArgs, hdrEncoderFor, hdrSegmentEncoder, segmentCacheTag, segmentEncodeArgs } from '../src/main/encoderArgs'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'

const hlg: HdrSettings = { transfer: 'hlg', refWhite: 203 }
const pq: HdrSettings = { transfer: 'pq', refWhite: 203 }
const nvenc: EncoderRef = { kind: 'nvenc', testId: 'nvenc:0', device: 0, gpuName: 'GPU' }
const qsv: EncoderRef = { kind: 'qsv', testId: 'qsv:0', device: 0, gpuName: null }
const opts = { quality: 'standard' as const, preset: 'veryfast' as const, threads: 4 }
const val = (a: string[], k: string): string | undefined => a[a.indexOf(k) + 1]

test('the setting is off by default and malformed values read as SDR', () => {
  assert.equal(hdrOf(DEFAULT_RENDER_SETTINGS), null)
  assert.equal(hdrOf({ hdr: null }), null)
  assert.equal(hdrOf({ hdr: { transfer: 'dolby' } as never }), null)
  assert.deepEqual(hdrOf({ hdr: { transfer: 'pq', refWhite: 150, meta: { maxLum: 1, minLum: 1, maxCll: 1, maxFall: 1 } } }), { transfer: 'pq', refWhite: 150 })
  assert.equal(cleanHdr({ transfer: 'hlg', refWhite: 'x' })?.refWhite, 203)
})

test('formats: HEVC, ProRes and (HLG) AV1 take HDR; H.264 and VP9 are refused with a reason', () => {
  const ok = ['mp4-hevc', 'mkv-hevc', 'mov-prores']
  for (const f of EXPORT_FORMATS) {
    for (const h of [hlg, pq]) {
      const r = hdrRefusal(f, h)
      if (ok.includes(f.id) || (f.id === 'mp4-av1' && h.transfer === 'hlg')) assert.equal(r, null, `${f.id} ${h.transfer}`)
      else assert.ok(r && r.length > 20, `${f.id} ${h.transfer}`)
    }
  }
  assert.equal(hdrRefusal(exportFormat('mp4-h264'), hlg), "H.264 can't carry HDR here. Choose HEVC, AV1 or Edit master.")
  assert.throws(() => formatEncodeArgs(exportFormat('mp4-h264'), CPU_ENCODER, opts, false, hlg), /H\.264 can't carry HDR/)
  assert.throws(() => formatEncodeArgs(exportFormat('webm-vp9'), CPU_ENCODER, opts, false, pq), /VP9/)
  assert.throws(() => formatEncodeArgs(exportFormat('mp4-av1'), nvenc, opts, false, pq), /HLG/)
})

test('final encode arguments: 10-bit with explicit tags; PQ HEVC writes the HDR10 data on the CPU', () => {
  const hevc = exportFormat('mp4-hevc')
  const x = formatEncodeArgs(hevc, CPU_ENCODER, opts, false, { ...pq, meta: { maxLum: 4000, minLum: 0.005, maxCll: 3000, maxFall: 400 } }).codec
  assert.equal(val(x, '-c:v'), 'libx265')
  assert.equal(val(x, '-pix_fmt'), 'yuv420p10le')
  assert.equal(val(x, '-color_primaries'), 'bt2020')
  assert.equal(val(x, '-color_trc'), 'smpte2084')
  assert.equal(val(x, '-colorspace'), 'bt2020nc')
  assert.equal(val(x, '-color_range'), 'tv')
  const params = val(x, '-x265-params')!
  assert.ok(params.includes('pools=4') && params.includes('hdr10=1') && params.includes('L(40000000,50)') && params.includes('max-cll=3000,400'))
  // HLG on x265: tags, no HDR10 data
  const h = formatEncodeArgs(hevc, CPU_ENCODER, opts, false, hlg).codec
  assert.equal(val(h, '-color_trc'), 'arib-std-b67')
  assert.ok(!val(h, '-x265-params')!.includes('hdr10'))
  // NVENC HLG: Main10 p010
  const n = formatEncodeArgs(hevc, nvenc, opts, false, hlg).codec
  assert.equal(val(n, '-c:v'), 'hevc_nvenc')
  assert.equal(val(n, '-profile:v'), 'main10')
  assert.equal(val(n, '-pix_fmt'), 'p010le')
  assert.equal(val(n, '-color_trc'), 'arib-std-b67')
  // NVENC PQ would lack the metadata: the arguments are x265's and the scheduler is told to use the CPU
  assert.equal(val(formatEncodeArgs(hevc, nvenc, opts, false, pq).codec, '-c:v'), 'libx265')
  assert.deepEqual(hdrEncoderFor(hevc, nvenc, pq), CPU_ENCODER)
  assert.deepEqual(hdrEncoderFor(hevc, nvenc, hlg), nvenc)
  assert.deepEqual(hdrEncoderFor(exportFormat('mp4-av1'), nvenc, hlg), nvenc)
  // AV1 HLG and ProRes
  const a = formatEncodeArgs(exportFormat('mp4-av1'), nvenc, opts, false, hlg).codec
  assert.equal(val(a, '-c:v'), 'av1_nvenc')
  assert.equal(val(a, '-pix_fmt'), 'p010le')
  const p = formatEncodeArgs(exportFormat('mov-prores'), CPU_ENCODER, opts, false, pq).codec
  assert.equal(val(p, '-c:v'), 'prores_ks')
  assert.equal(val(p, '-pix_fmt'), 'yuv422p10le')
  assert.equal(val(p, '-color_trc'), 'smpte2084')
})

test('intermediate segments: x264 High 10 or NVENC Main10, same tags as the file; Quick Sync and AMF use the CPU', () => {
  const c = segmentEncodeArgs(CPU_ENCODER, 3, hlg).codec
  assert.equal(val(c, '-c:v'), 'libx264')
  assert.equal(val(c, '-pix_fmt'), 'yuv420p10le')
  assert.equal(val(c, '-crf'), '18')
  assert.equal(val(c, '-color_trc'), 'arib-std-b67')
  const g = segmentEncodeArgs(nvenc, 3, pq).codec
  assert.equal(val(g, '-c:v'), 'hevc_nvenc')
  assert.equal(val(g, '-profile:v'), 'main10')
  assert.equal(val(g, '-pix_fmt'), 'p010le')
  assert.deepEqual(hdrSegmentEncoder(qsv), CPU_ENCODER)
  assert.deepEqual(hdrSegmentEncoder({ ...qsv, kind: 'amf' }), CPU_ENCODER)
  assert.deepEqual(hdrSegmentEncoder(nvenc), nvenc)
  // SDR arguments are the ones before (the full set is in encoder-args.json)
  assert.equal(val(segmentEncodeArgs(CPU_ENCODER, 3).codec, '-pix_fmt'), 'yuv420p')
  assert.equal(val(segmentEncodeArgs(nvenc, 3).codec, '-c:v'), 'h264_nvenc')
})

test('cache tags: SDR tags are unchanged; HDR tags differ by encoder, transfer and reference white', () => {
  assert.equal(segmentCacheTag(CPU_ENCODER), '')
  assert.equal(segmentCacheTag(CPU_ENCODER, null), '')
  const tags = [segmentCacheTag(CPU_ENCODER, hlg), segmentCacheTag(CPU_ENCODER, pq), segmentCacheTag(CPU_ENCODER, { ...hlg, refWhite: 150 }), segmentCacheTag(nvenc, hlg), segmentCacheTag(nvenc), segmentCacheTag(CPU_ENCODER)]
  assert.equal(new Set(tags).size, tags.length)
  assert.ok(tags[0].startsWith('hdr1:hlg,203'))
  // the device number is not part of it, as for SDR
  assert.equal(segmentCacheTag({ ...nvenc, device: 1 }, hlg), segmentCacheTag(nvenc, hlg))
  // run-time metadata does not change the tag
  assert.equal(segmentCacheTag(CPU_ENCODER, { ...pq, meta: { maxLum: 1, minLum: 0, maxCll: 1, maxFall: 1 } }), segmentCacheTag(CPU_ENCODER, pq))
})

test('QA: SDR tags are pinned per encoder, tags differ from HDR, and the HDR10 metadata does not depend on map order', async () => {
  const qsv2: EncoderRef = { kind: 'qsv', testId: 'qsv:0', device: 0, gpuName: null }
  assert.equal(segmentCacheTag(CPU_ENCODER, undefined), '')
  for (const e of [nvenc, qsv2, { ...qsv2, kind: 'amf' as const }]) {
    assert.ok(segmentCacheTag(e).startsWith(`${e.kind}|`))
    assert.ok(!segmentCacheTag(e).includes('hdr'))
  }
  const { hdrMetaFor } = await import('../src/main/hdr')
  const a = { transfer: 'pq' as const, wide: true, bits: 10, range: 'tv' as const, maxCll: 500, mastering: { maxLum: 1000, minLum: 0.01 } }
  const b = { ...a, maxCll: 900, mastering: { maxLum: 4000, minLum: 0.005 } }
  assert.deepEqual(hdrMetaFor([a, b]), hdrMetaFor([b, a]))
})
