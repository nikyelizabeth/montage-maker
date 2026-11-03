// HDR export, B2/B3: segment pictures, joins and the scene graph run end to end on generated clips and the
// result is 10-bit in the right signal; SDR graphs stay as they were (goldens). Real FFmpeg, tiny clips.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import type { HdrSettings } from '../src/shared/color'
import type { MediaItem } from '../src/shared/types'
import { FFMPEG, FFPROBE } from '../src/main/ffmpeg'
import { formatEncodeArgs, segmentEncodeArgs } from '../src/main/encoderArgs'
import { graphicsToOutput, HDR_PIX, toSdr, type ColorInfo } from '../src/main/hdr'
import { hdrLimit, hdrNative, segmentPicture } from '../src/main/segmentGraph'
import { joinGraph } from '../src/main/graphs'
import { shapedGraph } from '../src/main/txgraph'
import { txParams } from '../src/shared/montage/txmath'
import { sceneGraph } from '../src/main/sceneGraph'
import { exportFormat } from '../src/shared/exportFormats'
import { CPU_ENCODER } from '../src/shared/perf'
import { scenePlans } from './sceneFixture'

const hlg: HdrSettings = { transfer: 'hlg', refWhite: 203 }
const pq: HdrSettings = { transfer: 'pq', refWhite: 203 }
const srcHlg: ColorInfo = { transfer: 'hlg', wide: true, bits: 10, range: 'tv' }
const look = { cw: 128, ch: 72, fit: 'contain' as const, focusX: 0.5, focusY: 0.5, letterbox: 'color' as const, background: '#000000' }
const video = (p: string): MediaItem => ({ id: 'v', path: p, name: 'v', kind: 'video', naturalDuration: 2, width: 128, height: 72, durationOverride: null, filter: 'inherit', panels: [] })
const clipOf = (item: MediaItem, extra: object = {}) => ({ item, start: 0, duration: 1, hold: 0, filter: 'none' as const, ...extra })

const run = (bin: string, args: string[]): { ok: boolean; out: string; err: string } => {
  const r = spawnSync(bin, args, { maxBuffer: 1 << 26 })
  return { ok: r.status === 0, out: (r.stdout ?? '').toString(), err: (r.stderr ?? '').toString().split('\n').slice(-4).join(' | ') }
}
const ff = (args: string[]): void => {
  const r = run(FFMPEG, ['-v', 'error', '-y', ...args])
  assert.ok(r.ok, r.err)
}
function stream(file: string): Record<string, string> {
  const r = run(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-show_streams', '-of', 'json', file])
  return JSON.parse(r.out).streams[0]
}
const tagsOf = (h: HdrSettings): string[] => formatEncodeArgs(exportFormat('mp4-hevc'), CPU_ENCODER, { quality: 'standard', preset: 'veryfast', threads: 2 }, false, h).codec
const seg = (c: ReturnType<typeof clipOf>, color?: ColorInfo) => ({ clip: c, look, play: 25, skip: 0, lead: 0, color })

test('native or SDR-limited: HDR clips with looks, effects or coloured bars take the SDR route; SDR graphs are unchanged', () => {
  const c = clipOf(video('C:/a.mp4'))
  assert.equal(hdrNative(c, look, srcHlg, hlg), true)
  assert.equal(hdrNative(c, look, srcHlg, null), false)
  assert.equal(hdrNative(c, look, undefined, hlg), false)
  assert.equal(hdrNative(clipOf(c.item, { look: [{ name: 'sepia' }] }) as never, look, srcHlg, hlg), false)
  assert.equal(hdrLimit(clipOf(c.item, { look: [{ name: 'sepia' }] }) as never, look, srcHlg, hlg), 'effects')
  assert.equal(hdrLimit(c, { ...look, background: '#112233' }, srcHlg, hlg), 'coloured bars')
  assert.equal(hdrLimit(c, look, srcHlg, hlg), null)
  const fx = (): string => ''
  const sdrGraph = segmentPicture(seg(c), 25, fx)
  assert.equal(segmentPicture(seg(c), 25, fx, null), sdrGraph)
  // native: no tone map, 10-bit all the way; SDR route: today's chain + one conversion at the end
  const native = segmentPicture(seg(c, srcHlg), 25, fx, hlg)
  assert.ok(!native.includes('tonemap') && !native.includes('format=yuv420p,') && native.endsWith(`format=${HDR_PIX}`), native)
  const limited = segmentPicture(seg(c, undefined), 25, fx, hlg)
  assert.ok(limited.startsWith(sdrGraph) && limited.endsWith(graphicsToOutput(hlg)))
  assert.ok(segmentPicture(seg(clipOf(c.item, { look: [{ name: 'sepia' }] }) as never, srcHlg), 25, fx, hlg).includes('tonemap'))
})

test('HDR graphs keep every format 10-bit: no 8-bit pixel format or 8-bit mask outside the SDR-limited paths', () => {
  const join = (k: 'dissolve' | 'fade') => joinGraph({ index: 1, at: 5, before: 3, after: 3, kind: k, color: '#336699' }, 128, 72, 25, hlg)
  for (const g of [join('dissolve'), join('fade'), shapedGraph({ index: 1, at: 5, before: 3, after: 3, kind: 'radialWipe', color: '#000000', params: txParams({}) }, 128, 72, '[2:v]', hlg).graph, shapedGraph({ index: 1, at: 5, before: 3, after: 3, kind: 'lumaWipe', color: '#000000', params: txParams({}) }, 128, 72, '[2:v]', hlg).graph]) {
    assert.ok(!/format=yuv4(20|44)p(?!10)/.test(g.replace(/format=yuv420p,zscale=tin=709/g, '')), g)
    assert.ok(!/format=gray[,\[]/.test(g) && !/format=gray$/.test(g), g)
  }
  const { project, plans, files } = scenePlans({ gutter: 2, hdr: hlg }, ['2x1'], 2)
  const g = sceneGraph(plans[0], files[0], project.render).graph
  assert.ok(g.includes('overlay=') && g.includes(':format=yuv420p10') && g.includes('zscale') && !/format=yuv420p(?!10)/.test(g.replace(/format=yuv420p,zscale/g, '')), g)
  const sdr = scenePlans({ gutter: 2 }, ['2x1'], 2)
  assert.ok(!sceneGraph(sdr.plans[0], sdr.files[0], sdr.project.render).graph.includes('p10'))
})

for (const h of [hlg, pq]) {
  test(`end to end: ${h.transfer.toUpperCase()} HDR source + SDR still -> segments, joins, scene -> tagged Main10 file`, () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'mm-hdrx-'))
    try {
      const fps = 25
      // an HDR source clip (HLG 75 % grey) and an SDR source clip
      const src = path.join(dir, 'src.mp4')
      ff(['-f', 'lavfi', '-i', `color=c=gray:s=128x72:r=${fps}:d=2,format=yuv420p,${graphicsToOutput(hlg)}`, '-c:v', 'libx265', '-x265-params', 'log-level=error', '-pix_fmt', 'yuv420p10le', ...tagsOf(hlg).slice(tagsOf(hlg).indexOf('-color_primaries'), tagsOf(hlg).indexOf('-color_primaries') + 8), src])
      const sdrSrc = path.join(dir, 'sdr.mp4')
      ff(['-f', 'lavfi', '-i', `color=c=gray:s=128x72:r=${fps}:d=2`, '-pix_fmt', 'yuv420p', '-t', '2', sdrSrc])
      const enc = segmentEncodeArgs(CPU_ENCODER, 2, h)
      const makeSeg = (input: string, color: ColorInfo | undefined, out: string): void => {
        const c = clipOf(video(input))
        const graph = `${segmentPicture(seg(c, color), fps, () => '', h)}[v]`
        ff(['-i', input, '-filter_complex', graph, '-map', '[v]', '-an', '-frames:v', '25', ...enc.codec, '-r', String(fps), out])
      }
      const a = path.join(dir, 'a.mp4')
      const b = path.join(dir, 'b.mp4')
      makeSeg(src, srcHlg, a)
      makeSeg(sdrSrc, undefined, b)
      for (const f of [a, b]) {
        const st = stream(f)
        assert.equal(st.pix_fmt, 'yuv420p10le')
        assert.equal(st.color_transfer, h.transfer === 'pq' ? 'smpte2084' : 'arib-std-b67')
        assert.equal(st.color_primaries, 'bt2020')
      }
      // a mixed lane joins without re-encoding and keeps its tags
      writeFileSync(path.join(dir, 'l.txt'), [a, b].map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'))
      const lane = path.join(dir, 'lane.mp4')
      ff(['-f', 'concat', '-safe', '0', '-i', path.join(dir, 'l.txt'), '-c', 'copy', lane])
      // a dissolve between the two, then the scene (two lanes with a gutter) -> final HEVC with tags
      const jn = path.join(dir, 'join.mp4')
      ff(['-i', a, '-i', b, '-filter_complex', joinGraph({ index: 1, at: 5, before: 3, after: 3, kind: 'dissolve', color: '#000000' }, 128, 72, fps, h), '-map', '[v]', '-frames:v', '6', ...enc.codec, jn])
      assert.equal(stream(jn).pix_fmt, 'yuv420p10le')
      const { project, plans } = scenePlans({ gutter: 2, hdr: h, resolution: '1920x1080' }, ['2x1'], 2)
      const sc = plans[0]
      const lanes = new Map(sc.timeline.lanes.map((l) => [l.panel, lane]))
      const g = sceneGraph(sc, lanes, project.render)
      const out = path.join(dir, 'final.mp4')
      const final = formatEncodeArgs(exportFormat('mp4-hevc'), CPU_ENCODER, { quality: 'standard', preset: 'veryfast', threads: 2 }, false, h)
      ff([...g.inputs, '-filter_complex', g.graph.replace(/s=1920x1080/g, 's=1920x1080'), '-map', '[v]', '-frames:v', '10', '-r', String(fps), ...final.codec, '-tag:v', 'hvc1', out])
      const st = stream(out)
      assert.equal(st.pix_fmt, 'yuv420p10le')
      assert.equal(st.profile, 'Main 10')
      assert.equal(st.color_transfer, h.transfer === 'pq' ? 'smpte2084' : 'arib-std-b67')
      assert.equal(st.color_space, 'bt2020nc')
      assert.equal(st.color_primaries, 'bt2020')
      // the grey picture is where SDR grey should sit in this output signal (tone-mapping back gives ~117)
      const raw = spawnSync(FFMPEG, ['-v', 'error', '-i', out, '-vf', `crop=32:32:16:16,${toSdr({ transfer: h.transfer, wide: true, bits: 10, range: 'tv' })},scale=1:1`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'])
      assert.ok(Math.abs(raw.stdout[0] - 126) < 14, `grey ${raw.stdout[0]}`)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
}
