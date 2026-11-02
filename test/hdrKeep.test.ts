// HDR plan task A3: Split/Trim precise cuts keep HDR where the encoder can (or tone-map), Convert and
// thumbnails tone-map; SDR sources are untouched (docs/spec/2026-11-01-hdr-plan.md §2.1).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { FFMPEG, probeMedia } from '../src/main/ffmpeg'
import { hdrTagArgs, toSdr, toSdrPrefix, x265HdrParams, type ColorInfo } from '../src/main/hdr'
import { matchHdr } from '../src/main/splitVideo'
import type { SplitStream } from '../src/shared/split'

const st = (codec: string, pixFmt: string, extra: Partial<SplitStream> = {}): SplitStream => ({ index: 0, type: 'video', codec, pixFmt, ...extra })
/** Stands in for split.ts's matchPlain (the arguments an SDR source gets), with the same shapes. */
const plain = (s: SplitStream): { pre: string[]; filterSuffix: string; codec: string[]; label: string } => {
  const pix = s.pixFmt ?? 'yuv420p'
  const codec =
    s.codec === 'hevc' ? ['-c:v', 'libx265', '-preset', 'medium', '-crf', '18', '-pix_fmt', pix, '-x265-params', 'log-level=error:pools=4']
    : s.codec === 'h264' ? ['-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', pix, '-threads', '4']
    : s.codec === 'vp9' ? ['-c:v', 'libvpx-vp9', '-crf', '24', '-pix_fmt', 'yuv420p']
    : s.codec === 'prores' ? ['-c:v', 'prores_ks', '-profile:v', '3', '-pix_fmt', 'yuv422p10le']
    : ['-c:v', s.codec, '-pix_fmt', pix]
  return { pre: [], filterSuffix: '', codec, label: 'CPU' }
}
const matchVideo = (s: SplitStream, _enc: unknown, _t: number, color: ColorInfo) => matchHdr(s, color, plain)
const cpu = null
const hlg: ColorInfo = { transfer: 'hlg', wide: true, bits: 10, range: 'tv' }
const pq: ColorInfo = { transfer: 'pq', wide: true, bits: 10, range: 'tv', mastering: { maxLum: 1000, minLum: 0.005 }, maxCll: 800 }
// SDR sources never reach matchHdr (split.ts only calls it for isHdr); their arguments are the old matchPlain's.
const sdr: ColorInfo = { transfer: 'sdr', wide: false, bits: 8, range: 'tv' }

test('Split precise: HDR stays HDR in HEVC, ProRes, VP9 and 10-bit H.264', () => {
  const x = matchVideo(st('hevc', 'yuv420p10le'), cpu, 4, pq)
  assert.equal(x.tonemap, undefined)
  assert.ok(x.codec.includes('libx265'))
  assert.equal(x.codec[x.codec.indexOf('-pix_fmt') + 1], 'yuv420p10le')
  const params = x.codec[x.codec.indexOf('-x265-params') + 1]
  assert.match(params, /^log-level=error:pools=4:colorprim=bt2020:transfer=smpte2084:colormatrix=bt2020nc:hdr10=1:hdr10-opt=1:repeat-headers=1:master-display=.*L\(10000000,50\):max-cll=800,400$/)
  assert.deepEqual(x.codec.slice(-8), hdrTagArgs(pq))
  const h = matchVideo(st('hevc', 'yuv420p10le'), cpu, 4, hlg)
  assert.match(h.codec[h.codec.indexOf('-x265-params') + 1], /transfer=arib-std-b67/)
  assert.ok(!/hdr10/.test(h.codec[h.codec.indexOf('-x265-params') + 1]))
  const p = matchVideo(st('prores', 'yuv422p10le', { profile: 'HQ' }), cpu, 4, hlg)
  assert.equal(p.tonemap, undefined)
  assert.deepEqual(p.codec.slice(-8), hdrTagArgs(hlg))
  const v = matchVideo(st('vp9', 'yuv420p10le'), cpu, 4, hlg)
  assert.equal(v.codec[v.codec.indexOf('-pix_fmt') + 1], 'yuv420p10le')
  assert.equal(v.codec[v.codec.indexOf('-profile:v') + 1], '2')
  const t = matchVideo(st('h264', 'yuv420p10le'), cpu, 4, hlg)
  assert.equal(t.tonemap, undefined)
  assert.equal(t.codec[t.codec.indexOf('-pix_fmt') + 1], 'yuv420p10le')
})

test('Split precise: 8-bit-only encoders tone-map an HDR source', () => {
  for (const s of [st('h264', 'yuv420p'), st('vp8', 'yuv420p'), st('mjpeg', 'yuvj420p'), st('av1', 'yuv420p10le')]) {
    const m = matchVideo(s, cpu, 4, hlg)
    assert.equal(m.tonemap, true, s.codec)
    assert.ok(!m.codec.includes('-color_trc'))
  }
})

test('x265 parameters: PQ carries HDR10 metadata, HLG only the colour description', () => {
  assert.match(x265HdrParams(pq), /hdr10=1/)
  assert.equal(x265HdrParams(hlg), 'colorprim=bt2020:transfer=arib-std-b67:colormatrix=bt2020nc')
})

test('toSdrPrefix: empty for SDR, chain plus comma for HDR', () => {
  assert.equal(toSdrPrefix(undefined), '')
  assert.equal(toSdrPrefix(sdr), '')
  assert.equal(toSdrPrefix(hlg), `${toSdr(hlg)},`)
})

// ---- real FFmpeg ----

const run = (args: string[]): { ok: boolean; out: Buffer; err: string } => {
  const r = spawnSync(FFMPEG, ['-v', 'error', '-hide_banner', ...args], { maxBuffer: 1 << 26 })
  return { ok: r.status === 0, out: r.stdout ?? Buffer.alloc(0), err: String(r.stderr ?? '') }
}

test('real clips: a precise HEVC cut keeps HLG tags; thumbnail and Convert chains tone-map to SDR grey', async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-hdr-keep-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const src = path.join(dir, 'hlg.mp4')
  assert.ok(
    run([
      '-f', 'lavfi', '-i', 'color=c=0x808080:s=128x128:r=25:d=0.6', '-vf', 'zscale=rin=pc:pin=709:tin=709:min=709:p=2020:t=arib-std-b67:m=2020_ncl:r=tv:npl=203,format=yuv420p10le',
      '-c:v', 'libx265', '-x265-params', 'log-level=error', '-pix_fmt', 'yuv420p10le', '-color_primaries', 'bt2020', '-color_trc', 'arib-std-b67', '-colorspace', 'bt2020nc', '-y', src
    ]).ok
  )
  const info = await probeMedia(src)
  const color = info.color!
  assert.equal(color.transfer, 'hlg')

  // Precise cut: the codec arguments Split would use, applied to the decoded frames.
  const m = matchVideo(st('hevc', 'yuv420p10le'), cpu, 2, color)
  const cut = path.join(dir, 'cut.mp4')
  const r = run(['-i', src, '-filter:0', 'trim=end_frame=10,setpts=PTS-STARTPTS', ...m.codec, '-y', cut])
  assert.ok(r.ok, r.err)
  const c = await probeMedia(cut)
  assert.equal(c.color?.transfer, 'hlg')
  assert.equal(c.color?.wide, true)
  assert.match(c.pixFmt ?? '', /10le$/)

  const grey = (vf: string): number => {
    const o = run(['-i', src, '-vf', `${vf},crop=2:2:20:20,format=gray`, '-frames:v', '1', '-f', 'rawvideo', '-'])
    assert.ok(o.ok && o.out.length >= 1, o.err)
    return o.out[0]
  }
  // Thumbnail chain (scale, then toSdr) and Convert chain (toSdr, then even-size scale): the SDR grey 0x808080
  // has in limited-range luma (16 + 128 × 219/255 ≈ 126).
  for (const vf of ['scale=64:-2,' + toSdr(color), toSdrPrefix(color) + 'scale=trunc(iw/2)*2:trunc(ih/2)*2']) {
    assert.ok(Math.abs(grey(vf) - 126) <= 4, `${vf} → ${grey(vf)}`)
  }
  // The untouched decode (today's chain) is not SDR grey: the bug being guarded.
  assert.ok(Math.abs(grey('scale=64:-2,format=yuv420p') - 126) > 4)
})
