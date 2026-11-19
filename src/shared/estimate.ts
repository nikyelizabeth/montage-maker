import type { AudioCodecId, Container, ExportFormatId, VideoCodecId } from './exportFormats'
import { PRORES_PROFILE, resolveBuildProfile, type BuildProfileId } from './exportFormats'
import type { EncoderKind, OutputQuality } from './perf'

/**
 * Export estimates: how long an export takes, how big its file is and how much extra disk space it
 * needs while it runs. The work is described from the job's own plan (which clips still need
 * preparing, which scene composites are cached, what the final encode does); time and size come
 * from built-in rough rates, corrected by what this computer actually measured before.
 */

/**
 * Bump when the export pipeline changes how long stages take or how much they write: earlier
 * measurements then count as "from an older version" (still used, with less confidence).
 */
export const ESTIMATE_PIPELINE = 2

/**
 * Bump when the built-in rates below change: a record stores measured ÷ predicted, so records
 * made against other rates would correct the wrong number and are dropped.
 */
export const ESTIMATE_RATES = 3

/** Stages in the order the pipeline runs them (one after another; see `stageOverlap`). */
export type StageId = 'prepare' | 'assemble' | 'audio' | 'overlays' | 'compose' | 'finalize'
export const STAGES: StageId[] = ['prepare', 'assemble', 'audio', 'overlays', 'compose', 'finalize']
export const STAGE_LABELS: Record<StageId, string> = {
  prepare: 'Preparing clips',
  assemble: 'Joining clips',
  audio: 'Sound',
  overlays: 'Overlays and text',
  compose: 'Composing and encoding',
  finalize: 'Finishing'
}

export type SegKind = 'video' | 'gif' | 'image' | 'imagePipe' | 'black' | 'join'
export const SEG_KINDS: SegKind[] = ['video', 'gif', 'image', 'imagePipe', 'black', 'join']

/** A group of clip segments: how many, megapixel-frames written and megapixel-frames (or megapixels, for photos) read. */
export interface WorkClass {
  count: number
  outMpf: number
  srcMpf: number
}

export const emptyClasses = (): Record<SegKind, WorkClass> =>
  Object.fromEntries(SEG_KINDS.map((k) => [k, { count: 0, outMpf: 0, srcMpf: 0 }])) as Record<SegKind, WorkClass>

/** What one output file of an export has to do, from its real render plan. */
export interface BatchWorkload {
  label: string
  W: number
  H: number
  fps: number
  /** Frames in the file, and frames of the montage it is cut from. */
  outFrames: number
  montageFrames: number
  format: ExportFormatId
  container: Container
  video: VideoCodecId
  audioCodec: AudioCodecId
  /** Encoded audio bits per second and their spread (unset in older records: the codec's old default). */
  audioBps?: number
  audioSpread?: number
  quality: OutputQuality
  segEncoder: EncoderKind
  finalEncoder: EncoderKind
  scenes: number
  multiScene: boolean
  /** Most panels shown at once, and most separate panel streams decoded at once. */
  panels: number
  streams: number
  segments: {
    total: number
    /** Already in the render cache. */
    cached: number
    /** Made by an earlier file of the same export (counted there, reused here). */
    shared: number
    /** Still to be made, by kind. */
    fresh: Record<SegKind, WorkClass>
    /** Fresh segments with blurred bars or colour filters (extra filtering per frame). */
    blurred: number
    filtered: number
    /** Megapixel-frames of fresh filtered segments, weighted by how heavy their looks are (`lookCost`). */
    filterMpf?: number
    /** Megapixel-frames of fresh HDR source pictures converted to SDR (tone mapping costs about ten times a plain scale). */
    hdrMpf?: number
    /** Megapixel-frames of fresh shaped transitions (zoomed and mixed through a mask). */
    shapedMpf?: number
    /** Mask frames the app generates for them, once per style and size (one thread, in the app itself). */
    maskMpf?: number
    /** Megapixel-frames read from fresh video segments, by source codec ('unknown' when not recorded). */
    codecs: Record<string, number>
    /** Megapixel-frames of every segment, by kind (panel streams are copied from all of them). */
    allMpf: Record<SegKind, number>
  }
  /** Panel streams joined from segments (work folder), for the scenes that need composing. */
  lanes: { files: number; entries: number; mpfByKind: Record<SegKind, number>; maxSegments: number; maxMpf: number }
  compose: {
    /** Scene composites (multi-scene only) and how many are cached. */
    composites: number
    cached: number
    /** Megapixel-frames laid out (panel streams decoded and placed) and encoded. */
    layoutMpf: number
    inMpf: number
    encodeMpf: number
    /** Frames × panels on screen: each panel is its own decoder and overlay step in the filter graph. */
    panelFrames: number
    /** FFmpeg processes started for composition. */
    passes: number
    /** Megapixel-frames of whole-picture filters (weighted by `lookCost`) in the composed scenes. */
    frameMpf?: number
  }
  /** After composing: single pass (nothing more), copy (join + copy the music in), or one more encode (overlays or a cut over joined scenes). */
  final: 'single' | 'copy' | 'reencode'
  /** Equal-part exports: parts the picture is cut into, each then given its sound and checked. */
  parts?: number
  /** Megapixel-frames of every composite (cached or not), for the joined scenes file. */
  joinedMpf: number
  /**
   * `moving`: layers not drawn as a still image (moving media and animated presets).
   * `chains`: overlay steps in the final graph once merged (each costs a little on every frame);
   * `blendMpf`: pixels blended with the picture beneath (per blend mode, over its layers' bounds); `presetMpf`: animated
   * preset loops still to draw (not in the render cache).
   */
  overlays: { layers: number; moving: number; textImages: number; mpf: number; chains?: number; blendMpf?: number; presetMpf?: number }
  /**
   * Background segments (scenes with a media background, D2 backgrounds): `segments` pieces the plan
   * uses, `fresh` still to make; for the fresh ones `mpf` output megapixel-frames, `srcMpf` pixels
   * decoded from videos and GIFs, `stills` photos, `filterMpf` filter cost (weighted by `lookCost`),
   * `joinMpf` transitions between items, `presetMpf` overlay preset loops still to draw; `padMpf`
   * background pixels new show-through clip segments decode for their bars (full size, then cropped);
   * `stackMpf` pixels of stacked layers read and blended by a new composite piece (output pixels per layer laid).
   */
  backgrounds?: { segments: number; fresh: number; mpf: number; srcMpf: number; stills: number; filterMpf: number; joinMpf: number; presetMpf: number; padMpf?: number; stackMpf?: number }
  /** `measure`: loudness normalization reads the summed mix once more before the master pass. */
  audio: { mode: 'none' | 'tracks' | 'mix'; inputs: number; events: number; partials: number; sums: number; trackSeconds: number; measure?: boolean }
  /**
   * Picture-stream cache (3514na): `cached` the finished picture is in the render cache (the file is a remux of it
   * with the sound), `new` it is encoded and kept. Unset: this output keeps none (MKV/WebM, equal parts, joined scenes copied).
   */
  picture?: 'cached' | 'new'
}

/** How an output is made (render planner, RENDER-ARCHITECTURE.md §5). `shared`: one compose feeds several versions. */
export type ExportStrategy = 'copy' | 'remux' | 'shared' | 'full'

// ---------- One render, many deliverables (RENDER-ARCHITECTURE.md §4, 3514nb) ----------

/**
 * What one version of the finished picture changes after the compose: `main` nothing, `scale` a smaller
 * copy `height` pixels high (width kept to the aspect, even), `vertical` a centred 9:16 crop at full height,
 * `square` a centred 1:1 crop (side = min(W,H), even).
 */
export type DeliverableVariant =
  | { kind: 'main' }
  | { kind: 'scale'; height: number }
  | { kind: 'vertical' }
  | { kind: 'square' }

/** One output to plan: `source` is the picture before its per-output filter (scene keys, overlays, cut, size, fps). */
export interface DeliverableSource {
  source: string
  /** Protected content: only grouped with other protected outputs of the same picture (never mixed). */
  protected: boolean
  /** Encoded on the graphics card: runs alone (session limits), CPU outputs share. */
  hardware: boolean
}

/**
 * Outputs that can be made from one compose, as lists of indexes in the input order (first appearance).
 * Equal `source` + same protection share; a hardware output is always its own group.
 */
export function groupDeliverables(list: readonly DeliverableSource[]): number[][] {
  const groups: number[][] = []
  const byKey = new Map<string, number[]>()
  list.forEach((d, i) => {
    if (d.hardware) {
      groups.push([i])
      return
    }
    const key = `${d.protected ? 'p' : 'o'}\n${d.source}`
    const g = byKey.get(key)
    if (g) g.push(i)
    else {
      const fresh = [i]
      byKey.set(key, fresh)
      groups.push(fresh)
    }
  })
  return groups
}

/** Peak memory (MB) of one shared compose with `n` encoders at `pixels` per frame (measured: 1 -> 1.1 GB, 4 -> 2.2 GB at 1080p). */
export function sharedMemMB(n: number, pixels: number): number {
  const per1080 = 1110 + (Math.max(1, n) - 1) * 365
  return Math.round(per1080 * Math.max(0.25, pixels / (1920 * 1080)))
}

/** Share only when the estimate fits in 60 % of the free memory; otherwise one after another (today's path). */
export const shareFits = (n: number, pixels: number, freeMB: number): boolean => n > 1 && sharedMemMB(n, pixels) <= freeMB * 0.6

/** Size of a version of a `W`x`H` picture. */
export function variantSize(v: DeliverableVariant, W: number, H: number): { width: number; height: number } {
  const even = (x: number): number => Math.max(2, 2 * Math.round(x / 2))
  if (v.kind === 'scale') {
    const h = even(Math.min(H, v.height))
    return { width: even((W * h) / H), height: h }
  }
  if (v.kind === 'vertical') return { width: even(Math.min(W, (H * 9) / 16)), height: H }
  if (v.kind === 'square') {
    const side = even(Math.min(W, H))
    return { width: side, height: side }
  }
  return { width: W, height: H }
}

/** The per-output filter (FFmpeg filter chain, '' for none) that turns the composed `W`x`H` picture into this version. */
export function variantFilter(v: DeliverableVariant, W: number, H: number): string {
  const { width, height } = variantSize(v, W, H)
  if (v.kind === 'scale') return width === W && height === H ? '' : `scale=${width}:${height}:flags=bicubic,setsar=1`
  if (v.kind === 'vertical') return width === W ? '' : `crop=${width}:${height}:${(W - width) >> 1}:0,setsar=1`
  if (v.kind === 'square') {
    if (width === W && height === H) return ''
    return `crop=${width}:${height}:${(W - width) >> 1}:${(H - height) >> 1},setsar=1`
  }
  return ''
}

/**
 * Plan for a group of `n` outputs of one picture: `shared` when memory allows, else `full` one after another,
 * each with one plain sentence for the Export window.
 */
export function sharedStrategy(n: number, pixels: number, freeMB: number): { strategy: ExportStrategy; reason: string } {
  if (n < 2) return { strategy: 'full', reason: 'The picture is new or changed, so the video is rendered.' }
  if (shareFits(n, pixels, freeMB)) return { strategy: 'shared', reason: `${n} versions are made from one pass over the panels.` }
  return { strategy: 'full', reason: `The ${n} versions are made one after another: there is not enough free memory to make them together.` }
}

/** Row label of a version in the estimate ("720p copy", "Vertical 9:16", "Square 1:1"). */
export function variantLabel(v: DeliverableVariant): string {
  if (v.kind === 'scale') return `${v.height}p copy`
  if (v.kind === 'vertical') return 'Vertical 9:16'
  if (v.kind === 'square') return 'Square 1:1'
  return 'Video'
}

/**
 * Estimate rows for the versions made with the main file `main` of a `W`x`H` picture (3514nbb). Sizes scale with
 * each version's pixels (`variantSize`, the sound stays); time is one more encoder when made together, about another
 * compose when made one after another. `main` takes the shared strategy when they are made together (render.ts
 * tries that first); a graphics card encoder makes them one after another.
 */
export function versionRows(
  main: BatchEstimate,
  versions: readonly DeliverableVariant[],
  W: number,
  H: number,
  freeMB: number,
  hardware: boolean
): { main: BatchEstimate; rows: BatchEstimate[] } {
  if (!versions.length) return { main, rows: [] }
  const plan = hardware
    ? { strategy: 'full' as const, reason: 'The graphics card encoder makes one version at a time.' }
    : sharedStrategy(versions.length + 1, W * H, freeMB)
  const together = plan.strategy === 'shared'
  const scale = (r: Range, k: number, plus = 0): Range => ({ low: r.low * k + plus, mid: r.mid * k + plus, high: r.high * k + plus })
  const rows = versions.map((v): BatchEstimate => {
    const { width, height } = variantSize(v, W, H)
    const k = (width * height) / Math.max(1, W * H)
    const video = scale(main.size.videoBytes, k)
    return {
      label: variantLabel(v),
      time: scale(main.time, together ? 0.5 * Math.max(0.25, k) : Math.max(0.5, k)),
      stages: [],
      size: { ...main.size, ...scale(video, 1, main.size.audioBytes), videoBytes: video },
      segments: { total: 0, cached: 0, shared: 0, fresh: 0 },
      composites: { total: 0, cached: 0 },
      ...plan,
      dims: { W: width, H: height }
    }
  })
  return { main: together ? { ...main, ...plan } : main, rows }
}

/**
 * The cheapest way to an identical file and one plain sentence for the Export window:
 * `copy` cached scenes joined by stream copy, `remux` the cached picture with the sound, `full` the picture is rendered
 * (cached clips and scenes still count).
 */
export function exportStrategy(w: Pick<BatchWorkload, 'picture' | 'final' | 'parts' | 'multiScene' | 'compose' | 'segments'>): { strategy: ExportStrategy; reason: string } {
  if (w.picture === 'cached') return { strategy: 'remux', reason: 'The picture is unchanged: it is reused and only the sound is added, nothing is re-encoded.' }
  const fresh = SEG_KINDS.reduce((n, k) => n + w.segments.fresh[k].count, 0)
  if (w.multiScene && w.final === 'copy' && !w.parts && w.compose.cached === w.compose.composites && !fresh) {
    return { strategy: 'copy', reason: 'Every scene is already rendered: they are joined and copied, nothing is re-encoded.' }
  }
  return { strategy: 'full', reason: 'The picture is new or changed, so the video is rendered.' }
}

/** How the job runs: limits fixed by the performance plan. */
export interface MachineInfo {
  cores: number
  segmentWorkers: number
  threadsPerSegment: number
  composeThreads: number
}

// ---------- built-in rates (rough; replaced by measurements as they accumulate) ----------

/** CPU core-seconds to decode one megapixel-frame of each source codec. */
const DECODE: Record<string, number> = {
  h264: 0.0035, hevc: 0.006, vp9: 0.007, av1: 0.01, prores: 0.003, mpeg4: 0.003, mjpeg: 0.004, gif: 0.01, unknown: 0.005
}
const R = {
  /** Wall seconds per segment process (start-up, open, mux, rename), spread over the workers. */
  segOverhead: 0.3,
  /** Core-seconds per source megapixel decoded once (FFmpeg image decoder; sharp for HEIC/AVIF/rotated photos). */
  image: 0.015,
  imagePipe: 0.05,
  /** Core-seconds per output megapixel-frame: scaling/framing, blurred bars, colour filters, transition blending. */
  frame: 0.004,
  blur: 0.012,
  filter: 0.006,
  /** Tone mapping an HDR source to SDR, per source megapixel-frame (measured ≈ 25 ms for a 1080p frame, 10× a plain scale). */
  hdr: 0.012,
  join: 0.01,
  /** Segment encode: x264 veryfast core-seconds, or hardware encoder seconds, per megapixel-frame. */
  segX264: 0.009,
  segHw: 0.0008,
  /** Composition: decoding panel streams (core-s/MPF), laying out (single filter thread, s/MPF), overlays. */
  laneDecode: 0.0025,
  layout: 0.0013,
  /** Per panel per frame: decoder hand-off, scaling setup and one overlay step (filter thread). */
  panelFrame: 0.00004,
  overlay: 0.004,
  /** Per overlay step per frame, shown or not (filter thread; 192 steps measured 0.13–0.15 ms each). */
  chainFrame: 0.00015,
  /** Extra per megapixel-frame blended (one pass per group of layers blending one way): the picture beneath cut out, converted, blended. */
  blend: 0.005,
  /** Drawing a preset loop in the hidden window and storing it (seconds per megapixel-frame, one at a time). */
  preset: 0.017,
  /** Shaped transition handles: zoom and masked mix (core-seconds per MPF); mask generation (seconds per MPF, one thread). */
  shaped: 0.006,
  mask: 0.064,
  /** Per FFmpeg composition process. */
  passOverhead: 0.6,
  /** Copying files (concat without re-encoding): bytes per second, plus per process. */
  copyBps: 400e6,
  copyOverhead: 0.08,
  /** Each segment listed in a join: the concat demuxer opens and checks it. */
  concatEntry: 0.0015,
  textImage: 0.08,
  layerImage: 0.15,
  audioProbe: 0.15,
  audioEvent: 0.03,
  /** Seconds per second of montage, per mixing process. */
  audioMix: 0.002,
  audioEncode: { aac: 0.003, opus: 0.004, pcm: 0.0005, mp3: 0.004, flac: 0.002 } as Record<AudioCodecId, number>,
  validate: 0.5,
  /** One part of an equal-part export: its sound cut and encoded, muxed with its picture, checked twice. */
  partMux: 0.6
}

/** Parts muxed at once. */
export const PART_WORKERS = 3

/** Final encode per megapixel-frame: [CPU core-seconds, hardware-encoder seconds]. */
const ENCODE: Record<string, [number, number]> = {
  'h264:x264': [0.012, 0],
  'h264:nvenc': [0.0006, 0.0009],
  'h264:qsv': [0.0006, 0.0012],
  'h264:amf': [0.0006, 0.0012],
  'hevc:x264': [0.06, 0],
  'hevc:nvenc': [0.0006, 0.0012],
  'av1:nvenc': [0.0006, 0.0015],
  /** SVT-AV1 preset 6–8: slower than x264, roughly x265 speed. */
  'av1:x264': [0.07, 0],
  'prores:x264': [0.008, 0],
  'vp9:x264': [0.05, 0]
}
const encodeRate = (video: VideoCodecId, enc: EncoderKind): [number, number] => ENCODE[`${video}:${enc === 'x264' ? 'x264' : enc}`] ?? [0.02, 0]
const QUALITY_TIME: Record<OutputQuality, number> = { high: 1.15, standard: 1, small: 0.9 }

/** Parallel CPU throughput: hyper-threads and filter graphs don't scale perfectly. */
const usableCores = (cores: number, threads: number): number => Math.max(1, Math.min(cores, threads) * 0.7)

export interface StagePrior {
  stage: StageId
  /** Calibration key: what has to match for a past measurement to apply. */
  key: string
  seconds: number
  /** Plain-language explanation of what the stage does here. */
  detail: string
  /** For composition: how the time splits (they run at the same time in one process). */
  split?: { composition: number; encoding: number; bound: 'cpu' | 'filter' | 'gpu' }
}

const plural = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`

/** Filter-thread seconds of the overlay steps in the final graph. */
const overlayFilter = (w: BatchWorkload): number =>
  w.overlays.mpf * R.overlay + (w.overlays.chains ?? 0) * w.montageFrames * R.chainFrame + (w.overlays.blendMpf ?? 0) * R.blend

/** The part of a stage's built-in time that doesn't grow with length (starting FFmpeg for each pass). */
export const fixedSeconds = (w: BatchWorkload, stage: StageId): number => (stage === 'compose' ? w.compose.passes * R.passOverhead : 0)

/** Decode/frame/encode cost for one kind of fresh clip segment (preparation stage). */
function freshSegmentKindCost(
  k: SegKind,
  c: WorkClass,
  codecs: Record<string, number>,
  hwSeg: boolean
): { cpu: number; gpu: number } {
  let cpu = 0
  let gpu = 0
  if (k === 'video') {
    const known = Object.values(codecs).reduce((a, b) => a + b, 0)
    for (const [codec, mpf] of Object.entries(codecs)) cpu += mpf * (DECODE[codec] ?? DECODE['unknown'])
    cpu += Math.max(0, c.srcMpf - known) * DECODE['unknown']
  } else if (k === 'gif') cpu += c.srcMpf * DECODE['gif']
  else if (k === 'image') cpu += c.srcMpf * R.image
  else if (k === 'imagePipe') cpu += c.srcMpf * R.imagePipe
  else if (k === 'join') cpu += c.outMpf * (R.join + 2 * R.laneDecode)
  cpu += c.outMpf * R.frame
  if (hwSeg) gpu += c.outMpf * R.segHw
  else cpu += c.outMpf * R.segX264
  return { cpu, gpu }
}

/** Sum of fresh clip-segment preparation costs across kinds. */
export function freshSegmentPrepCost(
  fresh: Record<SegKind, WorkClass>,
  codecs: Record<string, number>,
  hwSeg: boolean
): { cpu: number; gpu: number; count: number } {
  let cpu = 0
  let gpu = 0
  let count = 0
  for (const k of SEG_KINDS) {
    const c = fresh[k]
    if (!c.count) continue
    count += c.count
    const part = freshSegmentKindCost(k, c, codecs, hwSeg)
    cpu += part.cpu
    gpu += part.gpu
  }
  return { cpu, gpu, count }
}

/** Preparation stage prior (workers side by side; HW encoder still leaves decode/frame on CPU). */
export function priorPrepareStage(w: BatchWorkload, m: MachineInfo): StagePrior {
  const hwSeg = w.segEncoder !== 'x264'
  let { cpu, gpu, count } = freshSegmentPrepCost(w.segments.fresh, w.segments.codecs, hwSeg)
  const freshMpf = SEG_KINDS.reduce((n, k) => n + w.segments.fresh[k].outMpf, 0)
  const avgMpf = count ? freshMpf / count : 0
  cpu +=
    w.segments.blurred * avgMpf * R.blur +
    (w.segments.filterMpf ?? w.segments.filtered * avgMpf) * R.filter +
    (w.segments.shapedMpf ?? 0) * R.shaped +
    (w.segments.hdrMpf ?? 0) * R.hdr
  const bg = w.backgrounds
  if (bg?.fresh) {
    count += bg.fresh
    cpu +=
      bg.srcMpf * DECODE['unknown'] +
      bg.stills * R.layerImage +
      bg.mpf * R.frame +
      bg.filterMpf * R.filter +
      bg.joinMpf * (R.join + 2 * R.laneDecode) +
      (bg.stackMpf ?? 0) * (R.frame + R.laneDecode)
    if (hwSeg) gpu += bg.mpf * R.segHw
    else cpu += bg.mpf * R.segX264
  }
  cpu += (bg?.padMpf ?? 0) * R.laneDecode
  const workers = Math.max(1, m.segmentWorkers)
  const threads = workers * Math.min(hwSeg ? 2 : m.threadsPerSegment, 3)
  const masks = (w.segments.maskMpf ?? 0) * R.mask
  const seconds = count ? Math.max(cpu / usableCores(m.cores, threads), gpu, (count * R.segOverhead) / workers, masks) : 0
  const detail = count
    ? `${plural(count - (bg?.fresh ?? 0), 'clip segment')}${bg?.fresh ? ` and ${plural(bg.fresh, 'background segment')}` : ''} to prepare, ${workers} at a time${hwSeg ? ' (the graphics card encodes; the CPU still decodes and frames every clip)' : ''}`
    : 'Every clip segment is already prepared (reused from the cache).'
  return { stage: 'prepare', key: `prepare|${w.segEncoder}`, seconds, detail }
}

/** Assemble stage: panel streams copied from prepared segments (no re-encode). */
export function priorAssembleStage(w: BatchWorkload): StagePrior {
  const per = segmentBytesPerMpf()
  const bytes = SEG_KINDS.reduce((n, k) => n + w.lanes.mpfByKind[k] * per[k], 0)
  const chunks = w.lanes.maxSegments > 500 ? 2 : 1
  const seconds = w.lanes.files ? w.lanes.files * R.copyOverhead + w.lanes.entries * R.concatEntry + (bytes * chunks) / R.copyBps : 0
  const detail = w.lanes.files
    ? `${plural(w.lanes.files, 'panel stream')} joined from prepared clips without re-encoding${w.backgrounds?.segments ? ' (scene backgrounds made of several pieces are joined the same way)' : ''}`
    : 'No panel streams to join (all scenes are cached).'
  return { stage: 'assemble', key: 'assemble', seconds, detail }
}

/** Audio stage prior (tracks vs mix vs none). */
export function priorAudioStage(w: BatchWorkload): StagePrior {
  const a = w.audio
  const secs = w.montageFrames / w.fps
  let seconds = 0
  if (a.mode === 'tracks') seconds = a.inputs * R.audioProbe + a.trackSeconds * 0.004 + secs * (R.audioMix + R.audioEncode[w.audioCodec])
  else if (a.mode === 'mix')
    seconds =
      a.inputs * R.audioProbe +
      a.events * R.audioEvent +
      (a.partials + a.sums + (a.measure ? 1 : 0)) * secs * R.audioMix +
      secs * (R.audioMix + R.audioEncode[w.audioCodec]) +
      secs * 0.001
  const detail =
    a.mode === 'none'
      ? 'No sound.'
      : a.mode === 'tracks'
        ? `${plural(a.inputs, 'music file')} mixed`
        : `${plural(a.events, 'sound clip')} mixed in ${plural(a.partials, 'group')}`
  return { stage: 'audio', key: `audio|${w.audioCodec}`, seconds, detail }
}

/** Overlay stills / text images / presets drawn once. */
export function priorOverlaysStage(w: BatchWorkload): StagePrior {
  const o = w.overlays
  const stills = o.layers - o.moving
  const presets = ((o.presetMpf ?? 0) + (w.backgrounds?.presetMpf ?? 0)) * R.preset
  const seconds = (o.textImages ? 0.5 + o.textImages * R.textImage : 0) + stills * R.layerImage + presets
  const detail =
    o.layers || o.textImages
      ? `${plural(o.layers, 'overlay')}, ${plural(o.textImages, 'text image')}${presets ? '; animated presets to draw (each look once, then reused)' : ''}`
      : 'No overlays or text.'
  return { stage: 'overlays', key: 'overlays', seconds, detail }
}

/** Compose detail sentence (picture cached / scenes cached / multi / single pass). */
export function composeStageDetail(w: BatchWorkload): string {
  const c = w.compose
  if (w.picture === 'cached') return 'The finished picture is reused from the cache: nothing to compose or encode.'
  if (!c.passes) return `All ${plural(c.composites, 'scene')} are already composed (reused from the cache).`
  if (w.multiScene)
    return `${plural(c.composites - c.cached, 'scene')} of ${c.composites} to compose and encode${c.cached ? ` (${c.cached} reused)` : ''}`
  return `${w.panels > 1 ? `${w.panels} panels` : 'The picture'} laid out and encoded in one pass`
}

/** Composition + final encode in one FFmpeg process. */
export function priorComposeStage(w: BatchWorkload, m: MachineInfo): StagePrior {
  const c = w.compose
  const [encCpu, encGpu] = encodeRate(w.video, w.finalEncoder)
  const q = QUALITY_TIME[w.quality]
  const encodeMpf = c.encodeMpf
  const filter = c.layoutMpf * R.layout + c.panelFrames * R.panelFrame + (c.frameMpf ?? 0) * R.filter + (w.multiScene ? 0 : overlayFilter(w))
  const parallel = c.inMpf * R.laneDecode + encodeMpf * encCpu * q
  const gpu = encodeMpf * encGpu
  const cores = usableCores(m.cores, m.composeThreads)
  const wall = Math.max(filter, parallel / cores, gpu)
  const bound: 'cpu' | 'filter' | 'gpu' = wall === gpu && gpu > 0 ? 'gpu' : wall === filter ? 'filter' : 'cpu'
  const encShare = (encCpu * q) / cores > encGpu ? (encodeMpf * encCpu * q) / cores : gpu
  const seconds = c.passes ? wall + c.passes * R.passOverhead : 0
  return {
    stage: 'compose',
    key: `compose|${w.video}|${w.finalEncoder}`,
    seconds,
    detail: composeStageDetail(w),
    split: c.passes ? { composition: Math.max(filter, (c.inMpf * R.laneDecode) / cores), encoding: encShare, bound } : undefined
  }
}

/** Finalize copy/reencode base seconds + detail before picture/parts add-ons. */
function finalizeBase(w: BatchWorkload, m: MachineInfo, outMpf: number): { seconds: number; detail: string } {
  let seconds = R.validate
  let detail = 'Checking the finished file and giving it its name.'
  if (w.final === 'copy') {
    const bytes = ((w.joinedMpf * videoBpp(w, null).mid) / 8) * 1e6
    seconds += R.copyOverhead * 2 + (bytes * 2) / R.copyBps
    detail =
      w.picture === 'cached'
        ? 'Adding the sound to the cached picture without re-encoding, then checking the file.'
        : 'Joining the scenes and adding the sound without re-encoding, then checking the file.'
  } else if (w.final === 'reencode') {
    const [encCpu, encGpu] = encodeRate(w.video, w.finalEncoder)
    const cores = usableCores(m.cores, m.composeThreads)
    const decode = w.joinedMpf * R.laneDecode
    const filter = overlayFilter(w) + outMpf * 0.001
    seconds += R.passOverhead + Math.max(filter, (decode + outMpf * encCpu * QUALITY_TIME[w.quality]) / cores, outMpf * encGpu)
    detail = w.parts
      ? 'Joining the scenes, then one more encode with a keyframe at every part boundary.'
      : 'Joining the scenes, then one more encode to lay the overlays over them (or cut the range).'
  }
  return { seconds, detail }
}

/** Finishing: join/copy/reencode, optional picture keep, equal parts, validate. */
export function priorFinalizeStage(w: BatchWorkload, m: MachineInfo): StagePrior {
  const outMpf = w.outFrames * w.W * w.H * 1e-6
  let { seconds, detail } = finalizeBase(w, m, outMpf)
  if (w.picture === 'new') {
    seconds += R.copyOverhead + (((outMpf * videoBpp(w, null).mid * 1e6) / 8) * 2) / R.copyBps
    detail = `${detail} The picture is kept for quick re-exports.`
  }
  if (w.parts) {
    const bytes = (outMpf * videoBpp(w, null).mid * 1e6) / 8
    seconds += (w.parts * R.partMux) / Math.min(PART_WORKERS, w.parts) + (bytes * 2) / R.copyBps
    detail += ` Then ${w.parts} parts are given their sound and checked.`
  }
  return { stage: 'finalize', key: `finalize|${w.final}|${w.video}|${w.finalEncoder}`, seconds, detail }
}

/** Built-in time for each stage of one output file. */
export function priorStages(w: BatchWorkload, m: MachineInfo): StagePrior[] {
  return [
    priorPrepareStage(w, m),
    priorAssembleStage(w),
    priorAudioStage(w),
    priorOverlaysStage(w),
    priorComposeStage(w, m),
    priorFinalizeStage(w, m)
  ]
}

// ---------- calibration from local measurements ----------

/** One measured stage (or size) from this computer: numbers only, never names or text. */
export interface PerfRecord {
  at: number
  /** Short hashes of the CPU, the graphics cards + drivers and the FFmpeg build it ran with. */
  cpu: string
  gpu: string
  ffmpeg: string
  pipeline: number
  /** `ESTIMATE_RATES` when recorded (missing: 1). */
  rates?: number
  source: 'export' | 'sample' | 'benchmark'
  /** Samples: a hash of the project's media ids and export settings they measured. */
  ref?: string
  /** A `StagePrior.key`, or `size|…` / `segbytes|…` for sizes. */
  key: string
  /** What the built-in rates predicted, and what happened (seconds or bytes). */
  prior: number
  actual: number
}

export interface Environment {
  cpu: string
  gpu: string
  ffmpeg: string
}

export type Basis = 'similar' | 'sample' | 'benchmark' | 'older' | 'rough'
export const BASIS_LABELS: Record<Basis, string> = {
  similar: 'Based on similar exports',
  sample: 'Based on a sample of this project',
  benchmark: "Based on this computer's benchmark",
  older: 'Based on earlier exports (hardware, drivers or the app changed since)',
  rough: 'Rough estimate'
}

export interface Factor {
  mid: number
  low: number
  high: number
  basis: Basis
  count: number
}

/** Measurements apply when the hardware they depend on is unchanged: CPU stages ignore graphics drivers. */
export function recordMatch(r: PerfRecord, env: Environment, usesGpu: boolean): 'full' | 'partial' | 'none' {
  if (r.cpu !== env.cpu) return 'none'
  const same = r.ffmpeg === env.ffmpeg && r.pipeline === ESTIMATE_PIPELINE && (!usesGpu || r.gpu === env.gpu)
  return same ? 'full' : 'partial'
}

function quantile(sorted: { v: number; w: number }[], q: number): number {
  const total = sorted.reduce((n, x) => n + x.w, 0)
  let acc = 0
  for (const x of sorted) {
    acc += x.w
    if (acc >= q * total) return x.v
  }
  return sorted[sorted.length - 1].v
}

const ROUGH: Factor = { mid: 1, low: 0.5, high: 2, basis: 'rough', count: 0 }

/**
 * Correction for one key: weighted median of measured/predicted, closer workloads and newer
 * measurements weighing more. The range widens with fewer measurements and never claims more
 * precision than ±15% (runs of the same export on one computer vary about that much). Without measurements for this key, other stages' measurements on this
 * computer give a wider, general correction; without any, the built-in rates stand (×0.5–2).
 */
export function factorFor(records: PerfRecord[], env: Environment, key: string, prior: number, usesGpu: boolean, now = Date.now()): Factor {
  const pick = (want: 'full' | 'partial'): { v: number; w: number; size: number; source: PerfRecord['source'] }[] =>
    records
      .filter((r) => r.key === key && r.prior > 0 && r.actual > 0 && recordMatch(r, env, usesGpu) === want)
      .map((r) => {
        const size = prior > 0 ? Math.exp(-Math.abs(Math.log(r.prior / prior)) / 2) : 1
        const age = Math.exp(-(now - r.at) / (90 * 86400_000))
        const w = size * (0.3 + 0.7 * age) * (r.source === 'export' ? 1 : r.source === 'sample' ? 1.5 : 0.7)
        return { v: r.actual / r.prior, w, size, source: r.source }
      })
  let list = pick('full')
  let older = false
  if (!list.length) {
    list = pick('partial')
    older = list.length > 0
  }
  if (!list.length) {
    // Other stages on this computer: says whether it is generally faster or slower than the built-in rates.
    const all = records.filter((r) => r.prior > 1 && r.actual > 0 && !r.key.startsWith('size|') && !r.key.startsWith('segbytes|') && recordMatch(r, env, false) !== 'none')
    if (all.length < 2 || key.startsWith('size|') || key.startsWith('segbytes|')) return ROUGH
    const ratios = all.map((r) => ({ v: r.actual / r.prior, w: 1 })).sort((a, b) => a.v - b.v)
    const mid = quantile(ratios, 0.5)
    return { mid, low: mid * 0.6, high: mid * 1.7, basis: 'rough', count: 0 }
  }
  // A sample is a short cut of this very export at its settings: smaller by design, still like it.
  const like = list.some((x) => x.size >= 0.6)
  const viaSample = !like && list.some((x) => x.source === 'sample')
  if (viaSample) list = list.filter((x) => x.source === 'sample')
  const sorted = [...list].sort((a, b) => a.v - b.v)
  const mid = quantile(sorted, 0.5)
  const n = sorted.length
  const minSpread = n >= 5 ? 0.15 : n >= 2 ? 0.25 : 0.35
  const lo = Math.min(quantile(sorted, 0.15) / mid, 1 - minSpread)
  const hi = Math.max(quantile(sorted, 0.85) / mid, 1 + minSpread)
  // Only much smaller or bigger jobs measured (none within about 3×): fixed costs and scaling differ, so it stays rough.
  if (!like && !viaSample) return { mid, low: mid * Math.min(0.6, lo / 1.5), high: mid * Math.max(1.7, hi * 1.5), basis: 'rough', count: n }
  const widen = (older ? 1.25 : 1) * (viaSample ? 1.2 : 1)
  const sources = new Set(sorted.map((x) => x.source))
  const basis: Basis = older ? 'older' : sources.has('export') ? 'similar' : sources.has('sample') ? 'sample' : 'benchmark'
  return { mid, low: mid * Math.max(0.2, lo / widen), high: mid * hi * widen, basis, count: n }
}

// ---------- sizes ----------

/** Bits per pixel per frame at Standard quality for montage footage (photos barely move). */
/** JPEG 2000 master: 12-bit RGB 5/3 lossless ≈ 45% of 36 bits (`j2kFrameBytes`). */
const VIDEO_BPP: Record<VideoCodecId, number> = { h264: 0.08, hevc: 0.05, vp9: 0.055, av1: 0.04, prores: 0, jpeg2000: 16 }
const QUALITY_BPP: Record<OutputQuality, number> = { high: 1.35, standard: 1, small: 0.7 }
/** Apple's ProRes target rates at 1920×1080, 29.97 fps. */
const PRORES_BPS: Record<number, number> = { 1: 102e6, 2: 147e6, 3: 220e6 }
export const AUDIO_BPS: Record<AudioCodecId, number> = { aac: 192_000, pcm: 48_000 * 2 * 24, opus: 160_000, mp3: 192_000, flac: 48_000 * 2 * 24 * 0.6 }
export const audioBps = (w: Pick<BatchWorkload, 'audioCodec' | 'audioBps'>): number => w.audioBps ?? AUDIO_BPS[w.audioCodec] ?? 192_000
/** Container overhead: index and headers, roughly. */
const CONTAINER_OVERHEAD: Record<Container, number> = { mp4: 0.004, mov: 0.004, mkv: 0.006, webm: 0.006 }
/** Bytes per megapixel-frame of a prepared segment (x264 CRF 18 veryfast or NVENC, panel size). */
export const SEGMENT_BYTES_PER_MPF: Record<SegKind, number> = { video: 0.12e6 / 8, gif: 0.1e6 / 8, image: 0.03e6 / 8, imagePipe: 0.03e6 / 8, black: 0.0005e6 / 8, join: 0.1e6 / 8 }
/**
 * Public-safe segments are lossless FFV1 (`segmentBitsPerPixel` = 8 bits/px). FFV1 is intra-only, so a still photo
 * costs as much per frame as moving video (no temporal saving like x264's): every picture kind gets 8 bits/px; black
 * frames compress to almost nothing in FFV1 too, so black stays scaled like the private table (×66.7).
 */
export const SEGMENT_BYTES_PER_MPF_PUBLIC_SAFE: Record<SegKind, number> = { video: 8e6 / 8, gif: 8e6 / 8, image: 8e6 / 8, imagePipe: 8e6 / 8, black: (0.0005e6 / 8) * (8 / 0.12), join: 8e6 / 8 }
/** Segment byte priors for the build profile; private is exactly `SEGMENT_BYTES_PER_MPF`. */
export const segmentBytesPerMpf = (profile: BuildProfileId = resolveBuildProfile()): Record<SegKind, number> =>
  profile === 'public-safe' ? SEGMENT_BYTES_PER_MPF_PUBLIC_SAFE : SEGMENT_BYTES_PER_MPF
/** Learned segment-size key. Public-safe gets its own `segbytes|ffv1|…` so FFV1 sizes never feed private priors. */
export const segBytesKey = (segEncoder: string, profile: BuildProfileId = resolveBuildProfile()): string =>
  profile === 'public-safe' ? `segbytes|ffv1|${segEncoder}` : `segbytes|${segEncoder}`

export interface Range {
  low: number
  mid: number
  high: number
}

/** Video bits per pixel-frame for this format and quality: [low, mid, high] multipliers around the prior. */
function videoBpp(w: Pick<BatchWorkload, 'video' | 'quality' | 'W' | 'H' | 'fps'>, f: Factor | null): Range {
  if (w.video === 'prores') {
    const bps = (PRORES_BPS[PRORES_PROFILE[w.quality]] * w.W * w.H * w.fps) / (1920 * 1080 * 29.97)
    const bpp = bps / (w.W * w.H * w.fps)
    return { low: bpp * 0.85, mid: bpp, high: bpp * 1.15 }
  }
  const prior = VIDEO_BPP[w.video] * QUALITY_BPP[w.quality]
  if (!f || f.basis === 'rough') return { low: prior * 0.35, mid: prior, high: prior * 2.2 }
  // Content decides the size of quality-based encodes: never narrower than -25%/+35% around what was seen.
  return { low: prior * Math.min(f.low, f.mid * 0.75), mid: prior * f.mid, high: prior * Math.max(f.high, f.mid * 1.35) }
}

export interface SizeEstimate extends Range {
  /** `fixed`: predictable from the format's rates; `content`: depends on the pictures. */
  kind: 'fixed' | 'content'
  basis: Basis
  videoBytes: Range
  audioBytes: number
}

export const sizeKey = (w: Pick<BatchWorkload, 'video' | 'finalEncoder' | 'quality'>): string => `size|${w.video}|${w.finalEncoder}|${w.quality}`

export function priorVideoBytes(w: BatchWorkload): number {
  return (w.outFrames * w.W * w.H * videoBpp(w, null).mid) / 8
}

/** Average frames' worth of extra bytes each forced keyframe costs (measured 2.3 on mixed footage; stills cost more). */
const PART_KEYFRAME_COST = { low: 1, mid: 2.3, high: 5 }
/** Default keyframe spacing of the encoders used (x264, NVENC, QSV, AMF). */
const NATURAL_GOP = 250

/** Picture size multiplier for equal-part exports: every part starts on a keyframe. */
export function partKeyframeFactor(w: Pick<BatchWorkload, 'parts' | 'outFrames' | 'video'>): Range {
  if (!w.parts || w.video === 'prores') return { low: 1, mid: 1, high: 1 }
  const extra = Math.max(0, w.parts - Math.ceil(w.outFrames / NATURAL_GOP)) / Math.max(1, w.outFrames)
  return { low: 1 + extra * PART_KEYFRAME_COST.low, mid: 1 + extra * PART_KEYFRAME_COST.mid, high: 1 + extra * PART_KEYFRAME_COST.high }
}

/** Final file size of one output. */
export function fileSize(w: BatchWorkload, f: Factor | null): SizeEstimate {
  const px = w.outFrames * w.W * w.H
  const bpp = videoBpp(w, w.video === 'prores' ? null : f)
  const audioBytes = w.audio.mode === 'none' ? 0 : (audioBps(w) * (w.outFrames / w.fps)) / 8
  const audioSpread = w.audioSpread ?? (w.audioCodec === 'opus' ? 0.15 : 0.03)
  const over = 1 + CONTAINER_OVERHEAD[w.container]
  const k = partKeyframeFactor(w)
  const videoBytes = { low: (px * bpp.low * k.low) / 8, mid: (px * bpp.mid * k.mid) / 8, high: (px * bpp.high * k.high) / 8 }
  return {
    low: (videoBytes.low + audioBytes * (1 - audioSpread)) * over,
    mid: (videoBytes.mid + audioBytes) * over,
    high: (videoBytes.high + audioBytes * (1 + audioSpread)) * over + 64 * 1024,
    kind: w.video === 'prores' ? 'fixed' : 'content',
    basis: w.video === 'prores' ? 'similar' : (f?.basis ?? 'rough'),
    videoBytes,
    audioBytes
  }
}

// ---------- disk space ----------

export type Role = 'output' | 'work' | 'cache'
export const ROLE_LABELS: Record<Role, string> = {
  output: 'Finished videos',
  work: 'Temporary work files',
  cache: 'Render cache (prepared clips and scenes)'
}

export interface SpaceItem {
  role: Role
  label: string
  bytes: Range
}

/** Extra bytes one output needs while it renders, by where they go. Peak per role, not a running total. */
export function batchSpace(w: BatchWorkload, size: SizeEstimate, segBytes: Factor | null, compositeBytes: Factor | null): SpaceItem[] {
  const seg = (mpf: Record<SegKind, number>): Range => {
    const per = segmentBytesPerMpf()
    const base = SEG_KINDS.reduce((n, k) => n + mpf[k] * per[k], 0)
    const f = segBytes && segBytes.basis !== 'rough' ? segBytes : { low: 0.4, mid: 1, high: 2.5 }
    return { low: base * f.low, mid: base * f.mid, high: base * f.high }
  }
  const scale = (r: Range, k: number): Range => ({ low: r.low * k, mid: r.mid * k, high: r.high * k })
  const add = (...rs: Range[]): Range => rs.reduce((a, b) => ({ low: a.low + b.low, mid: a.mid + b.mid, high: a.high + b.high }), { low: 0, mid: 0, high: 0 })
  const fixed = (n: number): Range => ({ low: n, mid: n, high: n })
  const items: SpaceItem[] = []
  const freshMpf = Object.fromEntries(SEG_KINDS.map((k) => [k, w.segments.fresh[k].outMpf])) as Record<SegKind, number>
  items.push({ role: 'cache', label: 'New prepared clips', bytes: seg(freshMpf) })
  if (w.backgrounds?.fresh) {
    // Background pieces are stored like video clip segments; a scene of several pieces is also kept joined.
    const none = Object.fromEntries(SEG_KINDS.map((k) => [k, 0])) as Record<SegKind, number>
    items.push({ role: 'cache', label: 'New background segments', bytes: scale(seg({ ...none, video: w.backgrounds.mpf }), 2) })
  }
  const bpp = videoBpp(w, compositeBytes)
  if (w.multiScene) {
    items.push({ role: 'cache', label: 'New scene composites', bytes: scale(bpp, (w.compose.encodeMpf * 1e6) / 8) })
  }
  // Panel streams: copies of their segments; a stream of more than 500 segments is joined in chunks first (two copies briefly).
  const lanes = seg(w.lanes.mpfByKind)
  const biggest = w.lanes.maxSegments > 500 && w.lanes.files ? scale(lanes, Math.min(1, w.lanes.maxMpf / Math.max(1e-9, SEG_KINDS.reduce((n, k) => n + w.lanes.mpfByKind[k], 0)))) : fixed(0)
  items.push({ role: 'work', label: 'Panel streams', bytes: add(lanes, biggest) })
  const secs = w.montageFrames / w.fps
  const a = w.audio
  if (a.mode !== 'none') {
    const encoded = (audioBps(w) * secs) / 8
    // Tracks are decoded to 16-bit WAV; mixes are summed in 32-bit float partials, all kept until the file is done.
    const raw = a.mode === 'tracks' ? a.trackSeconds * 48000 * 2 * 2 : (a.partials + a.sums) * secs * 48000 * 2 * 4
    items.push({ role: 'work', label: 'Sound work files', bytes: { low: raw + encoded * 0.9, mid: raw + encoded, high: raw + encoded * 1.2 + 1e6 } })
  }
  if (w.overlays.layers || w.overlays.textImages) {
    const per = w.W * w.H * 4 * 0.15
    const n = w.overlays.layers - w.overlays.moving + w.overlays.textImages
    items.push({ role: 'work', label: 'Overlay and text images', bytes: { low: n * per * 0.2, mid: n * per * 0.5, high: n * per + 1e6 } })
  }
  if (w.multiScene) items.push({ role: 'work', label: 'Joined scenes', bytes: scale(bpp, (w.joinedMpf * 1e6) / 8) })
  // The finished picture is kept in the cache (about the video's size) so a sound-only change is a quick remux.
  if (w.picture === 'new') items.push({ role: 'cache', label: 'Picture stream (kept for quick re-exports)', bytes: size.videoBytes })
  if (w.parts) {
    // The picture cut into parts waits in the work folder (with the sound as 32-bit float) until every part is muxed.
    const wav = (w.outFrames / w.fps) * 48000 * 2 * 4
    items.push({ role: 'work', label: 'Picture parts and sound before muxing', bytes: add(size.videoBytes, fixed(wav)) })
  }
  items.push({
    role: 'output',
    label: w.parts ? `${w.parts} finished parts (each written as .part, renamed when checked; finished parts are kept)` : 'Finished video (written as .part, renamed when checked)',
    bytes: { low: size.low, mid: size.mid, high: size.high + (w.parts ? (w.parts - 1) * 64 * 1024 : 0) }
  })
  return items
}

export interface Volume {
  /** Identifies the drive (volume serial); paths on the same drive share it. */
  id: string
  /** e.g. "C:". */
  name: string
  roles: Role[]
  free: number | null
}

export type SpaceStatus = 'ready' | 'low' | 'insufficient' | 'unknown'
export const SPACE_LABELS: Record<SpaceStatus, string> = {
  ready: 'Ready',
  low: 'Low space',
  insufficient: 'Insufficient space',
  unknown: 'Unable to verify'
}

export interface VolumeNeed {
  id: string
  name: string
  roles: Role[]
  free: number | null
  /** Space that queued exports ahead of this one will take on this drive. */
  reserved: number
  need: Range
  margin: number
  status: SpaceStatus
  items: SpaceItem[]
}

/** Extra headroom asked for on top of the high estimate before a drive counts as Ready. */
export const safetyMargin = (high: number): number => Math.max(1e9, high * 0.1)
/** Below this much free space during an export, work stops at the next safe point. */
export const CRITICAL_FREE = 500e6

/**
 * Peak extra space per drive for the whole export. Files of one output are freed (work folder)
 * or kept (cache, finished video) when it ends: the cache and finished videos add up across
 * outputs, the work folder's peak is the largest single output's.
 */
export function volumeNeeds(perBatch: SpaceItem[][], volumes: Volume[], roleVolume: Record<Role, string>, reserved: Record<string, number> = {}): VolumeNeed[] {
  const zero = (): Range => ({ low: 0, mid: 0, high: 0 })
  const byRole: Record<Role, { total: Range; items: SpaceItem[] }> = { output: { total: zero(), items: [] }, work: { total: zero(), items: [] }, cache: { total: zero(), items: [] } }
  const workPeak = zero()
  for (const items of perBatch) {
    const work = zero()
    for (const it of items) {
      if (it.role === 'work') {
        work.low += it.bytes.low
        work.mid += it.bytes.mid
        work.high += it.bytes.high
      } else {
        const t = byRole[it.role].total
        t.low += it.bytes.low
        t.mid += it.bytes.mid
        t.high += it.bytes.high
      }
    }
    workPeak.low = Math.max(workPeak.low, work.low)
    workPeak.mid = Math.max(workPeak.mid, work.mid)
    workPeak.high = Math.max(workPeak.high, work.high)
  }
  byRole.work.total = workPeak
  // Items merged across outputs, for the breakdown.
  for (const items of perBatch) {
    for (const it of items) {
      const list = byRole[it.role].items
      const same = list.find((x) => x.label === it.label)
      if (it.role === 'work') {
        if (!same) list.push({ ...it, bytes: { ...it.bytes } })
        else {
          same.bytes.low = Math.max(same.bytes.low, it.bytes.low)
          same.bytes.mid = Math.max(same.bytes.mid, it.bytes.mid)
          same.bytes.high = Math.max(same.bytes.high, it.bytes.high)
        }
      } else if (!same) list.push({ ...it, bytes: { ...it.bytes } })
      else {
        same.bytes.low += it.bytes.low
        same.bytes.mid += it.bytes.mid
        same.bytes.high += it.bytes.high
      }
    }
  }
  return volumes.map((v) => {
    const roles = (Object.keys(roleVolume) as Role[]).filter((r) => roleVolume[r] === v.id)
    const need = zero()
    const items: SpaceItem[] = []
    for (const r of roles) {
      need.low += byRole[r].total.low
      need.mid += byRole[r].total.mid
      need.high += byRole[r].total.high
      items.push(...byRole[r].items.filter((i) => i.bytes.high > 0))
    }
    const res = reserved[v.id] ?? 0
    const margin = safetyMargin(need.high)
    const free = v.free === null ? null : Math.max(0, v.free - res)
    // Leaving less than CRITICAL_FREE would make the export stop part-way, so that floor counts as needed.
    const status: SpaceStatus = free === null ? 'unknown' : free < need.low + CRITICAL_FREE ? 'insufficient' : free < need.high + margin ? 'low' : 'ready'
    return { id: v.id, name: v.name, roles, free: v.free, reserved: res, need, margin, status, items }
  })
}

/** The export's overall status: the worst drive's. */
export function overallStatus(needs: VolumeNeed[]): SpaceStatus {
  const order: SpaceStatus[] = ['insufficient', 'unknown', 'low', 'ready']
  for (const s of order) if (needs.some((n) => n.status === s)) return s
  return 'ready'
}

// ---------- the whole estimate ----------

export interface StageEstimate extends Range {
  stage: StageId
  label: string
  detail: string
  basis: Basis
  split?: StagePrior['split']
}

export interface BatchEstimate {
  label: string
  time: Range
  stages: StageEstimate[]
  size: SizeEstimate
  segments: { total: number; cached: number; shared: number; fresh: number }
  composites: { total: number; cached: number }
  /** How this output is made (`exportStrategy`) and why, in one plain sentence. */
  strategy: ExportStrategy
  reason: string
  /** Picture size of this output when it differs from the estimate's W×H (a version row, 3514nbb1a). */
  dims?: { W: number; H: number }
}

/** Every picture size the estimate's files have, in order, each once: "1920×1080, 1280×720, 608×1080". */
export function estimateSizesText(est: Pick<ExportEstimate, 'W' | 'H' | 'batches'>): string {
  return [...new Set([`${est.W}×${est.H}`, ...est.batches.map((b) => `${b.dims?.W ?? est.W}×${b.dims?.H ?? est.H}`)])].join(', ')
}

/** A step that can be added to an export later (e.g. upscaling), with its own measured time and space. */
export interface OptionalStep {
  id: string
  label: string
  time: Range
  space: Range
  basis: Basis
}

export interface ExportEstimate {
  /** Identifies the job snapshot this was made for. */
  snapshot: string
  at: number
  /** Playback length of the finished video(s), seconds each. */
  durations: number[]
  W: number
  H: number
  fps: number
  formatLabel: string
  encoderLabel: string
  qualityDetail: string
  outputs: string[]
  batches: BatchEstimate[]
  time: Range
  /** Where the overall time estimate comes from. */
  basis: Basis
  /** True when nothing measured on this computer applies: offer a sample. */
  needsSample: boolean
  size: Range & { kind: 'fixed' | 'content' }
  /** Extra space outside the finished videos (temporary + cache), peak. */
  extra: Range
  /** Peak extra space overall (all drives). */
  peak: Range
  volumes: VolumeNeed[]
  status: SpaceStatus
  /** Before this export starts: the work queued ahead of it. */
  waiting: Range | null
  notes: string[]
  /** Future optional processing (none yet). */
  optional: OptionalStep[]
  /** How long the estimate itself took (ms) and whether file details were reused. */
  tookMs: number
}

const scaleRange = (seconds: number, f: Factor): Range => ({ low: seconds * f.low, mid: seconds * f.mid, high: seconds * f.high })

/** Time for one output from its workload, the machine's limits and the measurements on record. */
export function batchTime(w: BatchWorkload, m: MachineInfo, records: PerfRecord[], env: Environment): { time: Range; stages: StageEstimate[] } {
  const priors = priorStages(w, m)
  const stages: StageEstimate[] = priors.map((p) => {
    const usesGpu = p.key.includes('nvenc') || p.key.includes('qsv') || p.key.includes('amf')
    const f = p.seconds > 0 ? factorFor(records, env, p.key, p.seconds, usesGpu) : { ...ROUGH, low: 1, high: 1 }
    return { stage: p.stage, label: STAGE_LABELS[p.stage], detail: p.detail, basis: f.basis, split: p.split, ...scaleRange(p.seconds, f) }
  })
  // Stages run one after another; within a stage the parallel parts are already folded in (see `priorStages`).
  const time = stages.reduce((t, s) => ({ low: t.low + s.low, mid: t.mid + s.mid, high: t.high + s.high }), { low: 0, mid: 0, high: 0 })
  return { time, stages }
}

/** The basis that covers most of the estimated time. */
export function dominantBasis(stages: StageEstimate[]): Basis {
  const weight = new Map<Basis, number>()
  for (const s of stages) weight.set(s.basis, (weight.get(s.basis) ?? 0) + s.mid)
  const total = [...weight.values()].reduce((a, b) => a + b, 0)
  if (total <= 0) return 'rough'
  const rough = (weight.get('rough') ?? 0) / total
  if (rough > 0.4) return 'rough'
  const order: Basis[] = ['older', 'benchmark', 'sample', 'similar']
  // The weakest basis that still covers a fair share decides the label.
  for (const b of order) if ((weight.get(b) ?? 0) / total > 0.25) return b
  return [...weight].sort((a, b) => b[1] - a[1])[0][0]
}

/**
 * Live remaining time from the estimate and progress so far, smoothed. `stageFraction` is the
 * running stage's progress; measured speed takes over from the estimate as the stage progresses.
 */
export function remainingSeconds(
  stages: { stage: StageId; mid: number }[],
  current: StageId,
  stageFraction: number,
  stageElapsed: number
): number {
  const i = stages.findIndex((s) => s.stage === current)
  if (i < 0) return stages.reduce((n, s) => n + s.mid, 0)
  const cur = stages[i]
  const f = Math.max(0, Math.min(1, stageFraction))
  const fromEstimate = cur.mid * (1 - f)
  const measured = f > 0.02 && stageElapsed > 2 ? (stageElapsed / f) * (1 - f) : fromEstimate
  // Trust the measurement more as more of the stage is done.
  const w = Math.min(1, f * 1.5)
  const left = fromEstimate * (1 - w) + measured * w
  // Later stages scale with how this one is going against its estimate (bounded).
  const pace = f > 0.1 && cur.mid > 1 && stageElapsed > 3 ? Math.max(0.5, Math.min(2, stageElapsed / f / cur.mid)) : 1
  const after = stages.slice(i + 1).reduce((n, s) => n + s.mid, 0)
  return Math.max(0, left + after * (pace * 0.5 + 0.5))
}

/** Exponential smoothing that resists jumps but follows a real change within ~10 updates. */
export function smooth(prev: number | null, next: number, dt: number): number {
  if (prev === null || !isFinite(prev)) return next
  const projected = Math.max(0, prev - dt)
  const a = Math.min(1, 0.15 + (Math.abs(next - projected) > projected * 0.5 ? 0.15 : 0))
  return projected + (next - projected) * a
}
