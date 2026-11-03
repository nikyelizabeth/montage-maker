// HDR plan task A2: HDR sources are tone-mapped in export segments and background pieces; SDR keys and
// graphs stay as they were (the goldens in sdrGolden.test.ts hold the SDR side).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { sceneBaseColor } from '../src/shared/montage/background'
import { resolveEffects } from '../src/shared/montage/effects'
import { generateArrangement } from '../src/shared/montage/generate'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import { bgPieceJob, planBackground, type BgPiece } from '../src/main/bgSegments'
import { FFMPEG, probeMedia } from '../src/main/ffmpeg'
import { segmentKey, segmentPicture, sdrPrefix } from '../src/main/segmentGraph'
import { graphicsToOutput, toSdr, type ColorInfo } from '../src/main/hdr'

const pq: ColorInfo = { transfer: 'pq', wide: true, bits: 10, range: 'tv' }
const hlg: ColorInfo = { transfer: 'hlg', wide: true, bits: 10, range: 'tv' }
const sdr: ColorInfo = { transfer: 'sdr', wide: false, bits: 8, range: 'tv' }
const wide: ColorInfo = { transfer: 'sdr', wide: true, bits: 10, range: 'tv' }

const video = (path_: string, w = 1920, h = 1080): MediaItem => ({
  id: 'v', path: path_, name: 'v', kind: 'video', naturalDuration: 5, width: w, height: h, durationOverride: null, filter: 'inherit', panels: []
})
const look = { cw: 960, ch: 540, fit: 'contain' as const, focusX: 0.5, focusY: 0.5, letterbox: 'color' as const, background: '#000000' }
const clipOf = (item: MediaItem, extra: object = {}) => ({ item, start: 0, duration: 3, hold: 0, filter: 'none' as const, ...extra })
const s = { ...DEFAULT_RENDER_SETTINGS, fps: 30 }

test('segment keys: only HDR (or BT.2020) sources change; SDR stays byte-identical', () => {
  const c = clipOf(video('C:/a.mp4'))
  const plain = segmentKey(c, 90, 90, s, look, '1|2', '')
  assert.equal(segmentKey(c, 90, 90, s, look, '1|2', '', undefined, undefined, sdr), plain)
  assert.equal(segmentKey(c, 90, 90, s, look, '1|2', '', undefined, undefined, undefined), plain)
  const keys = [pq, hlg, wide, { ...pq, range: 'pc' as const }].map((x) => segmentKey(c, 90, 90, s, look, '1|2', '', undefined, undefined, x))
  assert.equal(new Set([plain, ...keys.slice(0, 3)]).size, 4)
  // A filler (no source) never takes a colour.
  const filler = { item: null, start: 0, duration: 1, hold: 0, filter: 'none' as const }
  assert.equal(segmentKey(filler, 30, 30, s, look, '', '', undefined, undefined, pq), segmentKey(filler, 30, 30, s, look, '', ''))
})

test('segment picture: HDR sources are converted right after decoding, SDR graphs are unchanged', () => {
  const c = clipOf(video('C:/a.mp4'))
  const seg = { clip: c, look, play: 90, skip: 0, lead: 0 }
  const fx = (): string => ''
  const plain = segmentPicture(seg, 30, fx)
  assert.equal(segmentPicture({ ...seg, color: sdr }, 30, fx), plain)
  const hdr = segmentPicture({ ...seg, color: pq }, 30, fx)
  assert.ok(hdr.startsWith(`[0:v]${sdrPrefix(c, look, pq)}`))
  assert.ok(hdr.includes(toSdr(pq)) && hdr.indexOf('tonemap') < hdr.indexOf('setsar=1'))
  assert.ok(hdr.endsWith('format=yuv420p'))
  // Large pictures are shrunk first; a crop keeps the full picture for the crop to pick from.
  assert.ok(hdr.startsWith("[0:v]scale=w='if(gt(iw,1920)*gt(ih,1080),1920,iw)'"))
  assert.ok(!segmentPicture({ ...seg, clip: clipOf(c.item, { crop: { x: 0, y: 0, w: 0.5, h: 0.5 } }), color: pq }, 30, fx).includes('scale=w='))
  // A flashing look counts frames after the conversion.
  const dyn = clipOf(c.item, { dynamic: { options: [[], []], frames: 10, pick: 'cycle', seed: 1 } })
  const g = segmentPicture({ ...seg, clip: dyn as never, color: pq }, 30, fx)
  assert.ok(g.indexOf('tonemap') < g.indexOf('fps=30'))
})

// ---- background pieces ----

function bgPieces(colors: Map<string, ColorInfo>): BgPiece[] {
  const bgVideo = { ...video('C:/bg/clip.mp4', 1280, 720), id: 'bgv' }
  const render = {
    ...DEFAULT_RENDER_SETTINGS,
    fps: 30,
    resolution: '1920x1080' as const,
    autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1'], minPanels: 2, maxPanels: 2, sceneLength: 4 },
    effects: { background: { mode: 'override' as const, value: { pick: 'cycle' as const, options: [{ kind: 'media' as const, sourceId: 'bgv' }] } } }
  }
  const r = { media: [video('C:/m.mp4')], audio: [], render, panels: normalizePanels([], render.layout), seed: 5 }
  const project: Project = { version: 4, ...r, arrangement: generateArrangement(r), layerMedia: [bgVideo] }
  const arrangement = resolveEffects(project.arrangement, project.render, project.seed).arrangement
  const signatures = new Map([['C:/bg/clip.mp4', '1|2']])
  const media = new Map([['bgv', bgVideo]])
  return arrangement.scenes.flatMap(
    (sc) => planBackground(sc, { W: 1920, H: 1080, fps: 30, base: sceneBaseColor(sc, project.render.background), media, signatures, colors, tag: '', cache: 'C:/cache' })?.pieces ?? []
  )
}

test('background pieces: an HDR video gets its own key and is converted on every input', () => {
  const plain = bgPieces(new Map())
  assert.ok(plain.length > 0)
  assert.deepEqual(bgPieces(new Map([['C:/bg/clip.mp4', sdr]])).map((p) => p.key), plain.map((p) => p.key))
  const hdr = bgPieces(new Map([['C:/bg/clip.mp4', hlg]]))
  assert.equal(hdr.length, plain.length)
  hdr.forEach((p, i) => assert.notEqual(p.key, plain[i].key))
  for (const p of hdr.filter((x) => !x.join)) {
    const job = bgPieceJob(p, 1920, 1080, 30)
    const inputs = job.inputs.filter((x) => x === '-i').length
    const converted = job.graph.split('tonemap=tonemap=mobius').length - 1
    assert.ok(converted >= 1 && converted >= inputs, `every source input is converted (${converted} for ${inputs}): ${job.graph}`)
    assert.ok(!bgPieceJob(plain[hdr.indexOf(p)], 1920, 1080, 30).graph.includes('tonemap'))
  }
})

// ---- real FFmpeg: a tone-mapped segment joins a plain SDR one without trouble ----

const run = (args: string[]): { ok: boolean; out: Buffer; err: string } => {
  const r = spawnSync(FFMPEG, ['-v', 'error', '-hide_banner', ...args], { maxBuffer: 1 << 26 })
  return { ok: r.status === 0, out: r.stdout ?? Buffer.alloc(0), err: String(r.stderr ?? '') }
}

test('real clips: an HDR segment lands on the SDR colours and joins an SDR segment by stream copy', async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-hdr-seg-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const grey = 'color=c=0x808080:s=64x64:r=25:d=0.6'
  const hdrFile = path.join(dir, 'hdr.mp4')
  assert.ok(
    run([
      '-f', 'lavfi', '-i', grey, '-vf', 'zscale=rin=pc:pin=709:tin=709:min=709:p=2020:t=arib-std-b67:m=2020_ncl:r=tv:npl=203,format=yuv420p10le',
      '-c:v', 'libx265', '-x265-params', 'log-level=error', '-pix_fmt', 'yuv420p10le', '-color_primaries', 'bt2020', '-color_trc', 'arib-std-b67', '-colorspace', 'bt2020nc', '-y', hdrFile
    ]).ok
  )
  const info = await probeMedia(hdrFile)
  assert.equal(info.color?.transfer, 'hlg')
  const small = { ...look, cw: 64, ch: 64 }
  const seg = async (name: string, input: string[], item: MediaItem, color?: ColorInfo): Promise<string> => {
    const picture = segmentPicture({ clip: clipOf(item), look: small, play: 10, skip: 0, lead: 0, color }, 25, () => '')
    const out = path.join(dir, name)
    const r = run([
      ...input, '-filter_complex', `${picture}[v]`, '-map', '[v]', '-an', '-frames:v', '10', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p',
      '-r', '25', '-video_track_timescale', '90000', '-y', out
    ])
    assert.ok(r.ok, r.err)
    return out
  }
  const hdrSeg = await seg('s_hdr.mp4', ['-i', hdrFile], video(hdrFile, 64, 64), info.color!)
  const sdrSeg = await seg('s_sdr.mp4', ['-f', 'lavfi', '-i', grey], video('C:/sdr.mp4', 64, 64))
  const a = await probeMedia(hdrSeg)
  const b = await probeMedia(sdrSeg)
  assert.equal(a.pixFmt, b.pixFmt)
  assert.equal(a.color?.transfer, b.color?.transfer)
  assert.equal(a.color?.wide, b.color?.wide)
  // Stream-copied lane: the joined file keeps decoding as one stream.
  const list = path.join(dir, 'list.txt')
  writeFileSync(list, [sdrSeg, hdrSeg].map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'))
  const lane = path.join(dir, 'lane.mp4')
  assert.ok(run(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-y', lane]).ok)
  const joined = await probeMedia(lane)
  assert.equal(joined.pixFmt, 'yuv420p')
  assert.ok(Math.abs((joined.duration ?? 0) - 0.8) < 0.1)
  const y = (file: string, at: number): number => {
    const r = run(['-ss', String(at), '-i', file, '-vf', 'crop=2:2:20:20,format=gray', '-frames:v', '1', '-f', 'rawvideo', '-'])
    assert.ok(r.ok && r.out.length >= 1)
    return r.out[0]
  }
  // Both halves show the same grey (SDR reference vs tone-mapped HLG), within rounding.
  assert.ok(Math.abs(y(lane, 0.1) - y(lane, 0.6)) <= 8, `${y(lane, 0.1)} vs ${y(lane, 0.6)}`)
})

test('HDR export: non-join background pieces end in the conversion to the output signal', () => {
  const hdrOut = { transfer: 'hlg' as const, refWhite: 203 }
  const pieces = bgPieces(new Map()).filter((p) => !p.join)
  assert.ok(pieces.length > 0)
  for (const p of pieces) {
    const sdrJob = bgPieceJob(p, 1920, 1080, 30)
    const job = bgPieceJob(p, 1920, 1080, 30, { hdr: hdrOut })
    assert.ok(job.graph.endsWith(`,${graphicsToOutput(hdrOut)}[v]`), job.graph)
    assert.equal(job.graph.replace(`,${graphicsToOutput(hdrOut)}[v]`, '[v]'), sdrJob.graph)
  }
})
