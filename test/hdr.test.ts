import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { COLOR_VERSION } from '../src/shared/color'
import { stepsNeeded, PREP_VERSION, type Asset } from '../src/shared/library'
import { colorOf, hdrField, isHdr, needsColorProbe, needsConversion, previewKeySuffix, segmentKeyPart, TONEMAP_VERSION, toSdr, type ColorInfo } from '../src/main/hdr'
import { FFMPEG, hdrFilters, probeMedia } from '../src/main/ffmpeg'

const sdr: ColorInfo = { transfer: 'sdr', wide: false, bits: 8, range: 'tv' }
const pq: ColorInfo = { transfer: 'pq', wide: true, bits: 10, range: 'tv' }
const hlg: ColorInfo = { transfer: 'hlg', wide: true, bits: 10, range: 'tv' }

test('colorOf reads the transfer, primaries, depth and range from the stream', () => {
  assert.deepEqual(colorOf({ pix_fmt: 'yuv420p', color_transfer: 'bt709', color_primaries: 'bt709', color_range: 'tv' }), sdr)
  assert.deepEqual(colorOf({ pix_fmt: 'yuv420p10le', color_transfer: 'smpte2084', color_primaries: 'bt2020', color_range: 'tv' }), pq)
  assert.deepEqual(colorOf({ pix_fmt: 'yuv420p10le', color_transfer: 'arib-std-b67', color_primaries: 'bt2020' }), hlg)
  assert.equal(colorOf({ pix_fmt: 'yuv420p10le', color_transfer: 'arib-std-b67', color_range: 'pc' }).range, 'pc')
  assert.equal(colorOf({ pix_fmt: 'yuv420p', bits_per_raw_sample: '10' }).bits, 10)
})

test('untagged files are never treated as HDR', () => {
  for (const s of [{}, { pix_fmt: 'yuv420p10le' }, { color_transfer: 'unknown', color_primaries: 'unknown' }, { color_transfer: 'bt709' }]) {
    const c = colorOf(s)
    assert.equal(isHdr(c), false)
    assert.equal(toSdr(c), '')
    assert.equal(segmentKeyPart(c), '')
    assert.equal(previewKeySuffix(c), '')
  }
  assert.equal(toSdr(undefined), '')
  assert.deepEqual(hdrField(undefined), {})
  assert.deepEqual(hdrField(sdr), {})
  assert.deepEqual(hdrField(hlg), { hdr: 'hlg' })
})

test('BT.2020 SDR is converted for gamut only; HDR gets the tone-mapping chain', () => {
  const wide = colorOf({ color_transfer: 'bt709', color_primaries: 'bt2020' })
  assert.equal(isHdr(wide), false)
  assert.equal(needsConversion(wide), true)
  assert.ok(toSdr(wide).startsWith('zscale=') && !toSdr(wide).includes('tonemap'))
  assert.match(segmentKeyPart(wide), /^tm:\d+,sdr,w$/)
  for (const c of [pq, hlg]) {
    const f = toSdr(c)
    assert.ok(f.includes('npl=203') && f.includes('tonemap=tonemap=mobius:desat=0'))
    assert.ok(f.includes(`tin=${c.transfer === 'pq' ? 'smpte2084' : 'arib-std-b67'}`))
    assert.ok(f.endsWith('setparams=color_primaries=unknown:color_trc=unknown:colorspace=unknown'))
    assert.equal(segmentKeyPart(c), `tm:${TONEMAP_VERSION},${c.transfer},w`)
    assert.equal(previewKeySuffix(c), `|tm${TONEMAP_VERSION}`)
  }
  assert.ok(toSdr({ ...pq, range: 'pc' }).includes('rin=pc'))
})

test('HDR10 and Dolby Vision details', () => {
  const frame = {
    side_data_list: [
      { side_data_type: 'Mastering display metadata', min_luminance: '50/10000', max_luminance: '10000000/10000' },
      { side_data_type: 'Content light level metadata', max_content: 1000, max_average: 400 }
    ]
  }
  const c = colorOf({ color_transfer: 'smpte2084', color_primaries: 'bt2020' }, frame)
  assert.deepEqual(c.mastering, { maxLum: 1000, minLum: 0.005 })
  assert.equal(c.maxCll, 1000)
  // Only PQ reads the first frame.
  assert.equal(colorOf({ color_transfer: 'arib-std-b67' }, frame).mastering, undefined)
  // Profile 8.4 (HLG base) is HLG; profile 5 has no usable base and is flagged, not converted.
  const dv84 = colorOf({ codec_tag_string: 'dvh1', color_transfer: 'arib-std-b67', color_primaries: 'bt2020' })
  assert.equal(dv84.transfer, 'hlg')
  assert.equal(dv84.dolbyVision, true)
  const dv5 = colorOf({ codec_tag_string: 'dvhe', pix_fmt: 'yuv420p10le' })
  assert.equal(dv5.transfer, 'sdr')
  assert.equal(dv5.dvNoBase, true)
  assert.equal(toSdr(dv5), '')
})

test('older metadata entries are probed once more, Library items read their details again', () => {
  const entry = { size: 1, mtime: 1, kind: 'video' as const, duration: 1, width: 1, height: 1, orientation: 1, hasAudio: false, hasAlpha: false }
  assert.equal(needsColorProbe(entry), true)
  assert.equal(needsColorProbe({ ...entry, kind: 'gif' }), true)
  assert.equal(needsColorProbe({ ...entry, colorV: COLOR_VERSION }), false)
  assert.equal(needsColorProbe({ ...entry, kind: 'image' }), false)
  assert.equal(needsColorProbe({ ...entry, kind: 'audio' }), false)
  assert.equal(needsColorProbe({ ...entry, failed: true }), false)
  const asset = {
    kind: 'video',
    storage: { type: 'reference', path: 'C:/a.mp4' },
    size: 5,
    mtimeMs: 6,
    version: 1,
    hasAudio: true,
    originalName: 'a.mp4',
    prepared: { v: PREP_VERSION, steps: ['meta', 'thumb'], source: '5|6', version: 1 }
  } as unknown as Asset
  const before = stepsNeeded('basic', asset)
  assert.deepEqual(before, ['meta'])
  assert.deepEqual(stepsNeeded('basic', { ...asset, colorV: COLOR_VERSION }), [])
})

// ---- real FFmpeg ----

const run = (args: string[]): { ok: boolean; out: Buffer } => {
  const r = spawnSync(FFMPEG, ['-v', 'error', '-hide_banner', ...args], { maxBuffer: 1 << 26 })
  return { ok: r.status === 0, out: r.stdout ?? Buffer.alloc(0) }
}

/** 8-bit Y of a 2x2 patch of the first frame, and U, V, after `vf`. */
function patch(input: string[], vf: string): [number, number, number] {
  const r = run([...input, '-vf', `${vf},crop=2:2:20:20,format=yuv420p`, '-frames:v', '1', '-f', 'rawvideo', '-'])
  assert.ok(r.ok && r.out.length >= 6, 'the patch could be read')
  return [r.out[0], r.out[4], r.out[5]]
}

test('this FFmpeg build has the filters HDR conversion needs', async () => {
  assert.equal(await hdrFilters(), true)
})

test('real clips: tone-mapped HDR lands on the SDR colours where today\'s chain washes them out', async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-hdr-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const patches = { grey: '0x808080', red: '0xc03030' }
  const results: Record<string, { ref: number[]; fixed: number[]; today: number[] }> = {}
  for (const transfer of ['pq', 'hlg'] as const) {
    for (const [name, rgb] of Object.entries(patches)) {
      const src = ['-f', 'lavfi', '-i', `color=c=${rgb}:s=64x64:r=25:d=0.4`]
      const trc = transfer === 'pq' ? 'smpte2084' : 'arib-std-b67'
      const file = path.join(dir, `${name}-${transfer}.mp4`)
      const made = run([
        ...src, '-vf', `zscale=rin=pc:pin=709:tin=709:min=709:p=2020:t=${trc}:m=2020_ncl:r=tv:npl=203,format=yuv420p10le`,
        '-c:v', 'libx265', '-x265-params', 'log-level=error', '-pix_fmt', 'yuv420p10le',
        '-color_primaries', 'bt2020', '-color_trc', trc, '-colorspace', 'bt2020nc', '-y', file
      ])
      assert.ok(made.ok, `made ${file}`)
      const info = await probeMedia(file)
      assert.equal(info.color?.transfer, transfer)
      assert.equal(info.color?.wide, true)
      assert.equal(info.color?.bits, 10)
      assert.ok(isHdr(info.color ?? undefined))
      const ref = patch(src, 'scale=in_range=full:out_range=tv:out_color_matrix=bt709')
      const fixed = patch(['-i', file], toSdr(info.color!))
      const today = patch(['-i', file], 'format=yuv420p')
      results[`${name}-${transfer}`] = { ref, fixed, today }
    }
  }
  for (const [k, r] of Object.entries(results)) {
    const err = (v: number[]): number => Math.max(...v.map((x, i) => Math.abs(x - r.ref[i])))
    assert.ok(err(r.fixed) <= 8, `${k}: converted ${r.fixed} should be near ${r.ref}`)
    // The test must fail on today's chain: it is clearly further off.
    assert.ok(err(r.today) >= 12 && err(r.today) > err(r.fixed) + 6, `${k}: today's chain ${r.today} should be washed out against ${r.ref}`)
  }
})

test('tone-mapped output is untagged exactly like an SDR encode', async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-hdr-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const hdrFile = path.join(dir, 'hdr.mp4')
  assert.ok(
    run([
      '-f', 'lavfi', '-i', 'color=c=0x808080:s=64x64:r=25:d=0.4', '-vf', 'zscale=rin=pc:pin=709:tin=709:min=709:p=2020:t=smpte2084:m=2020_ncl:r=tv:npl=203,format=yuv420p10le',
      '-c:v', 'libx265', '-x265-params', 'log-level=error', '-pix_fmt', 'yuv420p10le', '-color_primaries', 'bt2020', '-color_trc', 'smpte2084', '-colorspace', 'bt2020nc', '-y', hdrFile
    ]).ok
  )
  const info = await probeMedia(hdrFile)
  const encode = (input: string[], vf: string, out: string): void => {
    assert.ok(run([...input, '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-y', out]).ok)
  }
  const tm = path.join(dir, 'tm.mp4')
  const plain = path.join(dir, 'plain.mp4')
  encode(['-i', hdrFile], toSdr(info.color!), tm)
  encode(['-f', 'lavfi', '-i', 'color=c=0x808080:s=64x64:r=25:d=0.4'], 'format=yuv420p', plain)
  const a = await probeMedia(tm)
  const b = await probeMedia(plain)
  assert.equal(a.color?.transfer, 'sdr')
  assert.equal(a.pixFmt, 'yuv420p')
  assert.equal(b.color?.transfer, 'sdr')
  assert.equal(a.color?.wide, b.color?.wide)
  assert.equal(a.color?.wide, false)
})
