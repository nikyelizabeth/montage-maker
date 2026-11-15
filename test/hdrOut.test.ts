// HDR export, B0 spike results kept as tests (docs/spec/2026-11-01-hdr-plan.md §4): the output-signal chains
// land on the BT.2408 code values, alpha survives zscale, 10-bit compositing filters run, and what the GPU
// encoders can and cannot write is recorded. Real FFmpeg on tiny synthetic clips.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { cleanHdr, DEFAULT_REF_WHITE, type HdrSettings } from '../src/shared/color'
import { FFMPEG, FFPROBE } from '../src/main/ffmpeg'
import { graphicsToOutput, hdrKeyPart, hdrMetaFor, HDR_PIX, outputToSdr, toOutput, x265OutParams, type ColorInfo } from '../src/main/hdr'

const hlg: HdrSettings = { transfer: 'hlg', refWhite: 203 }
const pq: HdrSettings = { transfer: 'pq', refWhite: 203 }
const srcHlg: ColorInfo = { transfer: 'hlg', wide: true, bits: 10, range: 'tv' }
const srcPq: ColorInfo = { transfer: 'pq', wide: true, bits: 10, range: 'tv' }

function ff(args: string[], opts: { raw?: string } = {}): { ok: boolean; out: Buffer; err: string } {
  const r = spawnSync(FFMPEG, ['-v', 'error', '-y', ...args, ...(opts.raw ? ['-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', opts.raw, '-'] : [])], { maxBuffer: 1 << 26 })
  return { ok: r.status === 0, out: r.stdout ?? Buffer.alloc(0), err: (r.stderr ?? '').toString() }
}
/** 10-bit Y of the first pixel after a chain applied to a flat SDR patch (8-bit limited range, as a decoded clip would be). */
function patchY(color: string, chain: string): number {
  const r = ff(['-f', 'lavfi', '-i', `color=c=${color}:s=64x64:r=25,format=yuv420p`, '-vf', chain], { raw: 'yuv420p10le' })
  assert.ok(r.ok, r.err)
  return r.out.readUInt16LE(0)
}
/** Side data types on a file's first frame (HDR10 SEI shows as mastering display / content light level). */
function frameSideData(file: string): string[] {
  const r = spawnSync(FFPROBE, ['-v', 'error', '-read_intervals', '%+#1', '-show_frames', '-of', 'json', file])
  const list = JSON.parse(r.stdout.toString() || '{}').frames?.[0]?.side_data_list ?? []
  return list.map((d: { side_data_type: string }) => d.side_data_type)
}
const pct = (y: number): number => ((y - 64) / 876) * 100

test('SDR white lands at 203 nits: about 58 % PQ and 75 % HLG, and refWhite moves it', () => {
  const white = (h: HdrSettings): number => pct(patchY('white', graphicsToOutput(h)))
  assert.ok(Math.abs(white(pq) - 58) < 1, String(white(pq)))
  assert.ok(Math.abs(white(hlg) - 75) < 1, String(white(hlg)))
  for (const t of ['pq', 'hlg'] as const) {
    const [lo, mid, hi] = [100, 203, 300].map((w) => white({ transfer: t, refWhite: w }))
    assert.ok(lo < mid && mid < hi, `${t}: ${lo} ${mid} ${hi}`)
  }
  // black stays black, mid grey sits between
  assert.ok(Math.abs(pct(patchY('black', graphicsToOutput(pq)))) < 0.5)
  assert.ok(pct(patchY('gray', graphicsToOutput(hlg))) < white(hlg))
})

test('HDR sources: the same transfer passes through exactly; HLG and PQ convert with matching white', () => {
  assert.equal(toOutput(srcPq, pq), `format=${HDR_PIX}`)
  assert.equal(toOutput(srcHlg, hlg), `format=${HDR_PIX}`)
  assert.notEqual(toOutput({ ...srcPq, range: 'pc' }, pq), `format=${HDR_PIX}`)
  // A PQ patch made from SDR white, converted to HLG, equals SDR white made as HLG (and the other way round).
  const asPq = graphicsToOutput(pq)
  const asHlg = graphicsToOutput(hlg)
  const viaHlg = patchY('white', `${asPq},${toOutput(srcPq, hlg)}`)
  const viaPq = patchY('white', `${asHlg},${toOutput(srcHlg, pq)}`)
  assert.ok(Math.abs(viaHlg - patchY('white', asHlg)) <= 3, `${viaHlg}`)
  assert.ok(Math.abs(viaPq - patchY('white', asPq)) <= 3, `${viaPq}`)
  // Bright PQ (MaxCLL 4000) into HLG gets a roll-off and still runs.
  const rolled = toOutput({ ...srcPq, maxCll: 4000 }, hlg)
  assert.ok(rolled.includes('tonemap=tonemap=mobius'))
  assert.ok(patchY('white', `${asPq},${rolled}`) > 64)
})

test('output signal back to SDR is the inverse for graphics (effects that exist only in SDR)', () => {
  for (const h of [pq, hlg, { transfer: 'hlg', refWhite: 150 } as HdrSettings]) {
    const patch = ['-f', 'lavfi', '-i', 'color=c=gray:s=64x64:r=25,format=yuv420p']
    const back = ff([...patch, '-vf', `${graphicsToOutput(h)},${outputToSdr(h)}`], { raw: 'yuv420p' }).out[0]
    const orig = ff(patch, { raw: 'yuv420p' }).out[0]
    assert.ok(Math.abs(back - orig) <= 3, `${h.transfer}/${h.refWhite}: ${back} vs ${orig}`)
  }
})

test('alpha survives the conversion (overlays, text), and an overlay keeps the picture 10-bit', () => {
  const chain = `format=rgba,${graphicsToOutput(pq, 'yuva444p10le')}`
  const r = ff(['-f', 'lavfi', '-i', 'color=c=white@0.5:s=64x64:r=25,format=rgba', '-vf', chain], { raw: 'yuva444p10le' })
  assert.ok(r.ok, r.err)
  const a = r.out.readUInt16LE(64 * 64 * 2 * 3)
  assert.ok(Math.abs(a - 511) < 8, `alpha ${a}`)
  const over = ff(
    [
      '-f', 'lavfi', '-i', `color=c=black:s=128x72:r=25,format=${HDR_PIX}`,
      '-f', 'lavfi', '-i', `color=c=white@0.5:s=64x36:r=25,format=rgba,${chain}`,
      '-filter_complex', `[0:v][1:v]overlay=x=10:y=10:format=yuv420p10,format=${HDR_PIX}[v]`, '-map', '[v]'
    ],
    { raw: 'yuv420p10le' }
  )
  assert.ok(over.ok, over.err)
  // a pixel inside the overlay: between black (64) and the PQ white
  const y = over.out.readUInt16LE((20 * 128 + 20) * 2)
  assert.ok(y > 150 && y < 500, `overlaid Y ${y}`)
})

test('10-bit compositing: black pads, blends and shaped-transition merges keep 10-bit', () => {
  // pad colour black is limited-range black in 10-bit
  const pad = ff(['-f', 'lavfi', '-i', `color=c=white:s=32x32:r=25,format=${HDR_PIX}`, '-vf', 'pad=64:64:16:16:color=black'], { raw: 'yuv420p10le' })
  assert.ok(pad.ok, pad.err)
  assert.equal(pad.out.readUInt16LE(0), 64)
  const merge = ff([
    '-f', 'lavfi', '-i', 'testsrc2=s=128x72:r=25:d=1', '-f', 'lavfi', '-i', 'testsrc2=s=128x72:r=25:d=1,hue=h=90',
    '-f', 'lavfi', '-i', 'gradients=s=128x72:r=25:d=1,format=gray',
    '-filter_complex',
    '[0:v]format=yuv444p10le[a];[1:v]format=yuv444p10le[b];[2:v]format=gray10le,split=3[m0][m1][m2];[m0][m1][m2]mergeplanes=0x001020:yuv444p10le[m];[a][b][m]maskedmerge,format=yuv420p10le[v]',
    '-map', '[v]', '-frames:v', '3', '-f', 'null', '-'
  ])
  assert.ok(merge.ok, merge.err)
  const blend = ff([
    '-f', 'lavfi', '-i', `testsrc2=s=128x72:r=25:d=1,format=${HDR_PIX}`, '-f', 'lavfi', '-i', `testsrc2=s=128x72:r=25:d=1,format=${HDR_PIX}`,
    '-filter_complex', "[0:v][1:v]blend=all_expr='A+(B-A)*N/10',format=yuv420p10le[v]", '-map', '[v]', '-frames:v', '3', '-f', 'null', '-'
  ])
  assert.ok(blend.ok, blend.err)
})

test('PQ metadata: x265 writes mastering display and MaxCLL; hardware encoders do not, so PQ stays on the CPU', (t) => {
  const meta = hdrMetaFor([srcPq, { ...srcPq, mastering: { maxLum: 4000, minLum: 0.005 }, maxCll: 3000 }, srcHlg])
  assert.deepEqual(meta, { maxLum: 4000, minLum: 0.005, maxCll: 3000, maxFall: 400 })
  assert.deepEqual(hdrMetaFor([srcHlg]), { maxLum: 1000, minLum: 0.0001, maxCll: 1000, maxFall: 400 })
  const p = x265OutParams(pq, meta)
  assert.ok(p.includes('master-display=G(8500,39850)B(6550,2300)R(35400,14600)WP(15635,16450)L(40000000,50)') && p.includes('max-cll=3000,400') && p.includes('hdr10=1'))
  assert.equal(x265OutParams(hlg, meta), 'colorprim=bt2020:transfer=arib-std-b67:colormatrix=bt2020nc')
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-hdrout-'))
  try {
    const tags = ['-color_primaries', 'bt2020', '-color_trc', 'smpte2084', '-colorspace', 'bt2020nc']
    const x = path.join(dir, 'x265.mp4')
    const r = ff(['-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=25:d=1', '-vf', graphicsToOutput(pq), '-c:v', 'libx265', '-x265-params', `log-level=error:${p}`, '-pix_fmt', 'yuv420p10le', ...tags, x])
    assert.ok(r.ok, r.err)
    const types = frameSideData(x).join('|')
    assert.ok(/Mastering display/.test(types) && /Content light level/.test(types), `x265 writes the HDR10 SEI: ${types}`)
    const nv = path.join(dir, 'nv.mp4')
    const g = ff(['-i', x, '-c:v', 'hevc_nvenc', '-profile:v', 'main10', '-pix_fmt', 'p010le', ...tags, nv])
    if (!g.ok) return // no NVIDIA encoder on this machine
    // Canary, not a gate: FFmpeg 6.1's NVENC dropped the mastering display data; the FFmpeg 9.0.2 build passes it through
    // from the input frames (seen 2026-11-14). PQ stays on the CPU by design until a product decision moves it to the GPU,
    // so a change here is reported, not failed.
    const nvWrites = /Mastering display/.test(frameSideData(nv).join('|'))
    t.diagnostic(nvWrites ? 'NVENC now writes mastering display data: PQ could move to the GPU (product decision, not done here)' : 'NVENC writes no mastering display data')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('settings: cleanHdr and the cache key part', () => {
  assert.equal(cleanHdr(undefined), null)
  assert.equal(cleanHdr(null), null)
  assert.equal(cleanHdr({ transfer: 'sdr' }), null)
  assert.deepEqual(cleanHdr({ transfer: 'hlg' }), { transfer: 'hlg', refWhite: DEFAULT_REF_WHITE })
  assert.deepEqual(cleanHdr({ transfer: 'pq', refWhite: 5000 }), { transfer: 'pq', refWhite: 300 })
  assert.deepEqual(cleanHdr({ transfer: 'pq', refWhite: 10 }), { transfer: 'pq', refWhite: 100 })
  assert.equal(hdrKeyPart(hlg), 'hdr1:hlg,203')
  assert.notEqual(hdrKeyPart(hlg), hdrKeyPart({ transfer: 'hlg', refWhite: 150 }))
})
