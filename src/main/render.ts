import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { freemem } from 'node:os'
import { mkdir, readdir, rename, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { mediaStat } from './protectedPaths'
import path from 'node:path'
import { chapterMetadata } from '../shared/montage/markers'
import { audioOut, blockEncoder, containerArgs, forcedIdrArgs, formatEncodeArgs, hdrEncoderFor, hdrSegmentEncoder, isBlocked, losslessTempArgs, PROBE_NAMES, segmentCacheTag, segmentBitsPerPixel, segmentEncodeArgs, segmentExt, shortReason, withSuffix } from './encoders'
import { formatTestsReady, getHardware } from './hardware'
import { codecEncoders, DEFAULT_FORMAT, estimateOutputBytes, exportAudio, formatEncoderLabel, formatOf, formatTestId, hdrOf, hdrRefusal, j2kRequestProblem, resolveBuildProfile, type ExportFormat, type FormatTest, type VideoCodecId } from '../shared/exportFormats'
import { cleanJ2k, type J2kOptions } from '../shared/jpeg2000'
import { prepareBurnInOverlay, withBurnInPlan, withCut } from './burnInExport'
import type { BurnInSettings } from '../shared/montage/burnIn'
import { cleanGenerator, isMissingGenerator } from '../shared/montage/generators'
import { writeJ2kMaster } from './jpeg2000Export'
import { encoderMaxSide } from '../shared/outputLimits'
import { audioBitrate, audioEncodeArgs, defaultAudio, MIX_SOURCE, probeCodec, type AudioQuality } from '../shared/audioQuality'
import { emptyClasses, PART_WORKERS, SEG_KINDS, sharedMemMB, shareFits, variantFilter, type BatchWorkload, type DeliverableVariant, type SegKind, type StageId, type WorkClass } from '../shared/estimate'
import { sharedOutputArgs } from './sharedOutputs'
import { keyframeExpr, partSamples } from '../shared/parts'
import { placeLayers } from '../shared/montage/layers'
import { presetLoopFrames } from '../shared/montage/overlayPresets'
import { placeTexts, textWork } from '../shared/montage/text'
import { FFMPEG, FFPROBE, probeMedia, runCapture, runFfmpeg, type RunOptions } from './ffmpeg'
import { canSeal, runSealedTo, sealedRouting, type SealedTarget } from './sealedOutput'
import { imageMeta, needsImagePipe, pipeStill, sharpInput } from './images'
import { webpAnimation } from './animatedWebp'
import { mapLimit } from './limits'
import { COLOR_VERSION, HDR_PIX, hdrMetaFor, needsColorProbe, needsConversion, type ColorInfo } from './hdr'
import { clipColor, FLIPS, inPoint, nullItemGraph, rangeFilters, SEGMENT_CRF, segmentKey, segmentPicture, segmentSteps } from './segmentGraph'
import { prepareGeneratorVideo } from './generatorFrames'
import { getMeta, metaCodecs, putMeta } from './metaCache'
// Clip offline audio filter chain (EQ / gain / fades / CE-clip-normalize gate) lives in mix.ts
// `eventChain`, shared with loudness measure — see shared/montage/clipLoudness.ts for order.
import { mixAudio } from './mix'
import { blendedMpf, chainCount, presetClipName } from './overlayMerge'
import { ensureMaskPng, ensureMaskSequence } from './maskPng'
import { layersPlan, overlayPaths, prepareOverlays, type OverlayPlan } from './overlays'
import { THREE_D_SEALED_REFUSED } from './overlay3d'
import { audioEvents, audioMix, isLegacyMix } from '../shared/montage/audio'
import { classify } from './scan'
import { kindFromFrames, stillImageInput } from '../shared/stillGif'
import { scheduler, type Want } from './scheduler'
import { renderCacheDir } from './storage'
import { readsProtectedContent, renderDirs } from './privateRender'
import { mmencWriteUsable } from './mmencOutput'
import { listLine, renderAudio, sec } from './renderAudio'
import { combinedMusicDecision, combinedMusicSection, combineMix, COMBINED_EXPORT_MIX, MUSIC_NOT_MIXED, planCombinedMusic, type CombinedMusicHook } from './renderCombinedMix'
import { laneModKey, withLaneModulation, withPictureModulation } from './visualModExport'
import { laneTracks, outputKeys, pictureModulation, simplifiedTracks, VISUAL_MOD_SIMPLIFIED_NOTICE, type VisualModKeys } from '../shared/music/visualModTrack'
import { laneSealable, sealedConcatCopy, sealedConcatFilter, SEALED_FILTER_MAX } from './segmentContainer'
import { scratchFfmpegTransform, scratchFfmpegWrite, scratchPath, scratchRemove, scratchRouting, sealedAudioExt, sealedLossyOk } from './scratch'
import {
  batchFinalMode,
  batchOutFrames,
  mayRenderDirect,
  mixTreeCounts,
  pictureCacheStatus,
  pictureStreamPlanWorthy,
  renderPictureStreamOn,
  versionsAllowed
} from './renderComplexityHelpers'
import { encoderTag, evictionOrder, overlaysKey, pictureFamily, pictureFileName, pictureKey } from './pictureKey'
import { checkSpace, makeWorkDir, markOutputDir } from './work'
import { CPU_ENCODER, encoderLabel, type Budget, type EncoderRef } from '../shared/perf'
import { sceneBaseColor, showsThrough, singleColorBackground } from '../shared/montage/background'
import { attachGradesToTimeline } from '../shared/colour/clipGrade'
import { attachLensToTimeline } from '../shared/colour/clipLens'
import { attachKeysToTimeline, ffFlattenKeyed, ffLumaKeySuffix, keyActive } from '../shared/montage/keyOps'
import { arrangementMaskExportNotices, attachMasksToTimeline, ffDrawnMaskSteps, ffMasksSuffix, hasMaskKeyframes, masksActive, masksGeQCapable, masksNeedDrawn } from '../shared/montage/maskOps'
import { attachUserLutsToTimeline } from '../shared/colour/clipUserLut'
import { generateArrangement, sceneTimeline } from '../shared/montage/generate'
import { ensureGradeCube } from './gradeCubes'
import { ensureUserLutCube } from './library/lutStore'
import { inDrawOrder } from '../shared/montage/panelLook'
import { alpha8, ffOpacity, shownLanes, shownPanelCount } from '../shared/montage/panelOpacity'
import { effectiveArrangement, lookKey, type FilterStep } from '../shared/montage/effects'
import { flattenCompounds } from '../shared/oplayer/compound'
import { ffDynamic, ffGrade, ffLens, ffLook, ffUserLut, FILTER_PIPELINE, lookCost, originalLook } from '../shared/montage/filters'
import {
  arrangementUsesAspectReframe,
  aspectForVariantKind,
  focusFor,
  projectForReframe,
  type AspectId
} from '../shared/montage/aspectReframe'
import { gutterPx, isPlainGrid, panelRects, parseResolution, type PxRect } from '../shared/montage/layouts'
import type { Arrangement, Scene } from '../shared/montage/model'
import { clipFrames, croppedSize, panelFraming, sceneFrames } from '../shared/montage/resolve'
import { isRemapped, sourceSpan } from '../shared/montage/speed'
import { laneJoins, sceneJoins, trimsOf, type Join } from '../shared/montage/transitions'
import { isShaped, readsPixels, txShape, type ShapedKind } from '../shared/montage/txmath'
import { maskInput, shapedGraph, shapedKey } from './txgraph'
import { BLACK, clipFit, ffColor, framedGraph, joinGraph, onSliceGraph, plainStack, sliceGraph, sliceInput, type Fx, type Look, type SlicePad } from './graphs'
import { sceneGraph } from './sceneGraph'
import { bgAlpha, panelBgItem } from '../shared/montage/panelBackground'
import { bgOverlayLayers, bgPieceJob, bgPiecesToMake, planBackground, planPanelBackground, slicePadAt, stackLayers, type BgPiece, type BgPlan } from './bgSegments'
import type { Clip, Lane, Timeline } from '../shared/timeline'
import type { HdrSettings } from '../shared/color'
import { CUT, type AudioTrack, type Flip, type MediaItem, type PanelConfig, type Project, type RenderProgress, type RenderSettings } from '../shared/types'

/** Bump when scene composites change. */
const SCENE_VERSION = 1
/** Bump when transition segments change. */
const JOIN_VERSION = 2
const CONCAT_CHUNK = 500
const MIN_SEGMENT_BYTES = 1024
const CACHE_CAP_BYTES = 8e9


const validColor = (c: string | undefined): string => (c && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : BLACK)

/**
 * One clip encoded at panel size: exactly `frames` frames. Next to a transition only part of the
 * clip is encoded: `skip` frames are left out at the start and `lead` copies of its first frame go
 * before it (the incoming side of a transition); past its end it stays on its last frame.
 */
export interface Segment {
  key: string
  file: string
  clip: Clip
  /** The clip's own length in frames. */
  clipFrames: number
  /** Frames taken from the source before freezing on the last one. */
  play: number
  look: Look
  frames: number
  skip: number
  lead: number
  /** A transition: mixes two handle segments (encoded first) instead of reading a clip. */
  join?: { a: Segment; b: Segment; j: Join }
  /** Laid on its slice of the scene's background segment instead of padded with a colour (show-through). */
  pad?: SlicePad
  /** The source's colour description when it needs converting to SDR (HDR or BT.2020); absent for plain SDR. */
  color?: ColorInfo
}

export interface LanePlan {
  scene: number
  lane: Lane
  segments: Segment[]
  frames: number
}

/** One scene ready to compose: its lanes and where each panel goes. */
export interface ScenePlan {
  index: number
  scene: Scene
  timeline: Timeline
  rects: PxRect[]
  /** Panel -> panel whose stream it shows: itself, or the panel it mirrors when size and framing match. */
  owner: Map<number, number>
  frames: number
  lanes: LanePlan[]
  /** Its background segment, when the background is not a single colour (`planBackground`). */
  bg?: BgPlan
  /** Panel backgrounds (G4): panel number -> a segment the size of the panel's cell, padding its picture. */
  pbg: Map<number, BgPlan>
  /** Music-driven lane modulation in the scene's own time (`withLaneModulation`, R14-modulation-video-c). */
  laneMod?: Map<number, VisualModKeys>
  /** Panel -> gray PNG of its polygon/Bezier mask, drawn when the lanes are joined (`laneFilesFor`). */
  maskFiles?: Map<number, string>
}

export interface BatchHooks {
  signal: AbortSignal
  /** Resolves when the job isn't paused (pausing takes effect between segments). */
  waitIfPaused: () => Promise<void>
  onProgress: (p: Omit<RenderProgress, 'batchIndex' | 'batchCount' | 'fraction' | 'elapsed' | 'eta'> & { local: number }) => void
  /** Source path -> "size|mtime" captured by the pre-render check. */
  signatures: Map<string, string>
  /** Source path -> video colour description captured by the same check. */
  colors: Map<string, ColorInfo>
  /** Encoders and limits fixed when the job was queued. */
  plan: Budget
  /** A hardware encoder failed and the stage finished on the CPU instead. */
  onFallback: (stage: 'segments' | 'final', from: EncoderRef, reason: string) => void
  /** A hardware encoder just failed and the stage starts again on the CPU (it takes longer now). */
  onCpuRetry?: (stage: 'segments' | 'final', from: EncoderRef) => void
  /** Something worth checking in the result (e.g. the sound clips). */
  onWarning?: (text: string) => void
  /** Benchmark only: time each stage, plus a composition pass whose frames are discarded. */
  onTiming?: (stage: 'segments' | 'stitch' | 'composeOnly' | 'final', ms: number) => void
  /** Benchmark only: also write a lossless 20 s composite here, after timing. */
  referenceOut?: string
  /** Only this part of the montage, in seconds, goes into the file. */
  range?: { start: number; end: number }
  /**
   * Music Video export (renderCombinedMix.ts, dark behind COMBINED_EXPORT_MIX): renders the project's music lanes in the
   * audio service for the requested music samples. Never called for a project without music lanes (the service stays off).
   */
  combinedMusic?: CombinedMusicHook
  /** The encoder the final encode actually uses (named for the job's format). */
  onFinalEncoder?: (label: string) => void
  /**
   * Before any work, with this video's workload from the same plan: may throw to stop (e.g. not
   * enough disk space). Without it the older rough disk check runs.
   */
  beforeStart?: (w: BatchWorkload) => Promise<void>
  /** Measured stage times and sizes once the video is finished, for later estimates. */
  onStats?: (s: BatchStats) => void
  /**
   * Equal-part exports: every part of the split in order (frames of the montage), finished ones
   * marked. The picture is composed once from the first unfinished part to the last; `range` is unused.
   */
  parts?: { f0: number; f1: number; out: string; done: boolean }[]
  /** A part was written, checked and given its name (`index` into `parts`). */
  onPart?: (index: number) => Promise<void> | void
  /**
   * Protected content (see `renderDirs`): a restricted folder only this job uses. Its clips and
   * scene composites go here instead of the shared render cache (same names, never shared with other
   * jobs), and its work folder (panel streams, sound, text images) is made inside it.
   */
  privateDir?: string
  /**
   * The output goes only into this protected Library area: the finished file (and every version/part) is written
   * sealed (MMENC2, fragmented MP4 or a streaming container) and never exists as a plain file next to the output.
   * Formats that need a seekable file (AVI, GIF, WAV) keep the restricted staging path and say so with a warning.
   */
  sealed?: SealedTarget
  /**
   * The finished picture went through the picture-stream cache (3514na): `remux` reused a cached one (nothing
   * composed or encoded), `made` encoded and kept it, `fallback` couldn't use it and took the single-pass path.
   */
  onPicture?: (how: 'remux' | 'made' | 'fallback') => void
  /**
   * More versions of the same picture (3514nb): each is the finished picture with its own per-output filter,
   * same encoder, quality and sound, written to `out`. Single-scene montages without equal parts only. When the
   * memory guard allows (and the encoder is the CPU), one FFmpeg composes once and feeds every encoder;
   * otherwise, or when that fails, they are made one after another after the main file.
   */
  versions?: { out: string; variant: DeliverableVariant }[]
  /**
   * JPEG 2000 master options (`j2k-master` format, 3514mb). `outFile` is then the master: `<name>.mxf` or the sequence
   * folder `<name>_j2k` (`exportOutputExt`); defaults when unset.
   */
  j2k?: J2kOptions
  /**
   * Review-copy burn-in (CE-burn-in). Off / omitted = normal export. Drawn after titles/overlays via the
   * text-overlay path (PNG sequence + overlay); never changes defaults when absent.
   */
  burnIn?: BurnInSettings
  /** A version was written, checked and given its name (`index` into `versions`). */
  onVersion?: (index: number) => Promise<void> | void
  /** How the versions were made: `shared` in one pass with the main file, `separate` one after another. */
  onShared?: (how: 'shared' | 'separate', reason?: string) => void
  /** Free memory (MB) for the memory guard; the computer's free memory when absent. */
  freeMemMB?: number
  /**
   * Resume with `versions` (3514nbb): the main file is already finished, so only the versions are made (together
   * when the memory guard allows, else one after another) and `outFile` is left as it is.
   */
  skipMain?: boolean
  /** The main file was checked and given its name (before any version made one after another). */
  onMain?: () => Promise<void> | void
}

export interface BatchStats {
  workload: BatchWorkload
  ms: Partial<Record<StageId, number>>
  /** Stages that switched to the CPU part-way (their times don't describe either encoder). */
  fellBack: StageId[]
  segmentBytes: number
  compositeBytes: number
  outputBytes: number
  /** Work folder size just before it was removed (it only grows while a video renders). */
  workBytes: number
  /** Samples: stage time once frames were flowing, scaled to the whole stage (start-up left out). */
  steady?: Partial<Record<StageId, number>>
}

/** Frames of the montage that go into the file. */
export interface Cut {
  f0: number
  f1: number
}

/** `name.ext` -> `name.part.ext`: unfinished files are recognisable and never mistaken for results. */
export const partFile = (file: string): string => {
  const ext = path.extname(file)
  return `${file.slice(0, file.length - ext.length)}.part${ext}`
}


/** `background`: the scene's one colour (`sceneBaseColor`), which pads the panel's pictures. */
function lookFor(rect: PxRect, s: RenderSettings, cfg: PanelConfig | undefined, background: string): Look {
  const f = panelFraming(s, cfg)
  return { cw: rect.w, ch: rect.h, ...f, letterbox: s.letterbox === 'blur' ? 'blur' : 'color', background: validColor(background) }
}

const sameLook = (a: Look, b: Look): boolean =>
  a.cw === b.cw && a.ch === b.ch && a.fit === b.fit && a.focusX === b.focusX && a.focusY === b.focusY

/**
 * Lays out one scene: panel rectangles, which panels share a stream, and each stream's segments.
 * Clip times become whole frames so lanes with thousands of clips stay in sync.
 */
export function planScene(
  arrangement: Arrangement,
  index: number,
  project: Project,
  signatures: Map<string, string>,
  colors: Map<string, ColorInfo>,
  tag: string,
  byId: Map<string, MediaItem>,
  cache = renderCacheDir(),
  /** False: plan without the media background (the estimate's sample times clips and composition only). */
  background = true,
  /**
   * CM-6 reframe compose: plan at the project's (already reframe-sized) resolution with cover +
   * focusFor per clip. Omit for the master compose and for post-compose vertical/square crops.
   */
  reframeAspect?: AspectId
): ScenePlan {
  const s = project.render
  const F = s.fps
  const [W, H] = parseResolution(s.resolution)
  const scene = arrangement.scenes[index]
  // Hidden/muted/non-solo picture panels get opacity 0 (track-state); timing stays the scene's.
  const all = sceneTimeline(arrangement, byId, index, project.panels)
  // COLOUR-K5/K6/lens: copy ClipInstance.grade / userLut / lens onto timeline Clips (generate.ts clipExtras stays untouched).
  attachGradesToTimeline(arrangement, index, all)
  attachUserLutsToTimeline(arrangement, index, all)
  attachLensToTimeline(arrangement, index, all)
  attachKeysToTimeline(arrangement, index, all)
  attachMasksToTimeline(arrangement, index, all)
  const shown = shownLanes(all.lanes, panelRects(scene.layout, W, H, gutterPx(s, W, H)))
  // Stacking order (G2): lanes and their rectangles back to front, as the Preview draws them.
  const stacked = inDrawOrder(shown.lanes, shown.rects)
  const timeline = { ...all, lanes: stacked.items }
  const rects = stacked.parallel
  const base = sceneBaseColor(scene, s.background)
  const { f0, f1 } = sceneFrames(scene, F)
  const media = new Map((project.layerMedia ?? []).map((m) => [m.id, m]))
  const bg = background ? planBackground(scene, { W, H, fps: F, base, media, signatures, colors, tag, cache }) : undefined
  // Show-through (plan §2.3): colour bars and fillers become slices of the background segment; blurred bars stay (Q4).
  const through = !!bg && showsThrough(scene, s.effects?.background)
  // Panel backgrounds (G4): each panel with one gets a segment the size of its cell (colour, picture or looping video).
  const pbg = new Map<number, BgPlan>()
  if (background)
    timeline.lanes.forEach((l, i) => {
      if (!l.bg) return
      const r = rects[i] ?? rects[0]
      const plan = planPanelBackground(panelBgItem(scene.id, String(l.panel), l.bg, f0, f1), bgAlpha(l.bg), scene, { W: r.w, H: r.h, fps: F, base, media, signatures, colors, tag, cache })
      if (plan) pbg.set(l.panel, plan)
    })
  const looks = timeline.lanes.map((l, i) => lookFor(rects[i] ?? rects[0], s, project.panels[l.panel], base))
  const laneIndex = new Map(timeline.lanes.map((l, i) => [l.panel, i]))
  const owner = new Map<number, number>()
  timeline.lanes.forEach((l, i) => {
    const src = l.mirrorOf === null ? undefined : laneIndex.get(l.mirrorOf)
    // A slice-padded stream carries its own panel's background, so mirrors there get their own streams.
    // (Same for panels with their own background: a mirror and its source pad with their own.)
    owner.set(l.panel, !through && src !== undefined && sameLook(looks[src], looks[i]) && !pbg.has(l.panel) && !pbg.has(l.mirrorOf!) ? l.mirrorOf! : l.panel)
  })
  const lanes: LanePlan[] = []
  timeline.lanes.forEach((lane, i) => {
    if (owner.get(lane.panel) !== lane.panel) return
    // A mirror of a different size or framing gets its own stream of the source's clips.
    const src = lane.mirrorOf === null ? lane : timeline.lanes[laneIndex.get(lane.mirrorOf)!]
    const look = looks[i]
    const rect = rects[i] ?? rects[0]
    const off = Math.round(lane.offset * F)
    const segments: Segment[] = []
    /** Cover + focus chain for one clip when this plan is a reframe compose. */
    const lookOf = (clip: Clip): Look => {
      if (!reframeAspect) return look
      const f = focusFor(clip, reframeAspect, { focusX: look.focusX, focusY: look.focusY })
      return { ...look, fit: 'cover', focusX: f.x, focusY: f.y }
    }
    /** `at`: the segment's first frame in the stream (the scene shows the stream from `off`). */
    const padFor = (clip: Clip, at: number, count: number, segLook: Look): SlicePad | undefined => {
      // Generators fill the cell (like real media); do not replace them with show-through pad.
      if (!clip.item && (cleanGenerator(clip.generator) || isMissingGenerator({ sourceId: null, generator: clip.generator }))) return undefined
      // The panel's own background (G4) pads its picture, replacing the montage background there.
      const own = pbg.get(lane.panel)
      if (own) {
        if (clip.item && (clipFit(clip, segLook) !== 'contain' || segLook.letterbox === 'blur')) return undefined
        return slicePadAt(own, { x: 0, y: 0 }, FLIPS[lane.flip], at - off, count)
      }
      if (!through || !bg) return undefined
      if (clip.item && (clipFit(clip, segLook) !== 'contain' || segLook.letterbox === 'blur')) return undefined
      return slicePadAt(bg, rect, FLIPS[lane.flip], at - off, count)
    }
    const make = (clip: Clip, frames: number, play: number, at: number, skip = 0, lead = 0, count = frames): Segment => {
      const segLook = lookOf(clip)
      const sig = clip.item ? (signatures.get(clip.item.path) ?? '') : ''
      const pad = padFor(clip, at, count, segLook)
      const color = needsConversion(clipColor(clip, colors)) ? clipColor(clip, colors) : undefined
      const key = segmentKey(clip, frames, play, s, segLook, sig, tag, { skip, lead, count }, pad, color)
      return { key, file: path.join(cache, `${key}${segmentExt()}`), clip, clipFrames: frames, play, look: segLook, frames: count, skip, lead, ...(pad ? { pad } : {}), ...(color ? { color } : {}) }
    }
    const at = (): number => segments.reduce((n, g) => n + g.frames, 0)
    const add = (clip: Clip, frames: number, play: number): void => {
      segments.push(make(clip, frames, play, at()))
    }
    // Disabled clips arrive from sceneTimeline with item:null (black) and stay in joins for overlap parity.
    const { joins } = laneJoins(src.clips, F, CUT)
    const trims = trimsOf(joins)
    const joinInto = new Map(joins.map((j) => [j.index, j]))
    src.clips.forEach((clip, ci) => {
      const { frames, play } = clipFrames(clip, F)
      if (frames <= 0) return
      const j = joinInto.get(ci)
      if (j) {
        const prev = src.clips[ci - 1]
        const pf = clipFrames(prev, F)
        const n = j.before + j.after
        const a = make(prev, pf.frames, pf.play, at(), pf.frames - j.before, 0, n)
        const b = make(clip, frames, play, at(), 0, j.before, n)
        const key = createHash('sha1')
          .update(['join', JOIN_VERSION, a.key, b.key, j.kind, j.before, j.after, j.color, tag, ...shapedKey(j)].join('\n'))
          .digest('hex')
        segments.push({ ...a, key, file: path.join(cache, `${key}${segmentExt()}`), frames: n, join: { a, b, j } })
      }
      const { head, tail } = trims(ci)
      segments.push(make(clip, frames, play, at(), head, 0, frames - head - tail))
    })
    // A panel edited shorter than its scene shows the background for the rest, as the preview does.
    const need = Math.max(...timeline.lanes.filter((l) => owner.get(l.panel) === lane.panel).map((l) => Math.round(l.offset * F))) + (f1 - f0)
    const have = segments.reduce((n, g) => n + g.frames, 0)
    if (have < need) {
      const filler: Clip = { item: null, start: have / F, duration: (need - have) / F, hold: 0, filter: 'none' }
      add(filler, need - have, need - have)
    }
    lanes.push({ scene: index, lane, segments, frames: segments.reduce((n, g) => n + g.frames, 0) })
  })
  return { index, scene, timeline, rects, owner, frames: Math.max(0, f1 - f0), lanes, pbg, ...(bg ? { bg } : {}) }
}

/**
 * Sealed segments of a protected export (design NO-PLAINTEXT-ON-DISK 3.3): each segment of the run is a sealed scratch file
 * (`s-*`), never a cache file. `files` maps the planned cache path of a segment to its sealed file for this run only.
 */
interface SegSeal {
  files: Map<string, string>
}

/** Sealed scratch file of each background piece and joined background made in this run, by its plain cache path. */
interface BgSeal {
  files: Map<string, string>
}

/**
 * Whether every background plan (stacks and transitions included) can be sealed: no piped photo, no overlay presets (their
 * layer files are plain), no shaped-transition mask on stdin, and joins short enough for the concat filter.
 */
function bgSealable(plans: BgPlan[]): boolean {
  const ok = (p: BgPiece): boolean => {
    if (p.comp) return p.comp.layers.every((l) => planOk(l.plan))
    if (p.join) return !maskInput(p.join.j, p.w, p.h, 1).input && ok(p.join.a) && ok(p.join.b)
    const m = p.media
    return !p.item.overlays.length && !(m?.kind === 'image' && needsImagePipe(m.path, m.orientation))
  }
  const planOk = (pl: BgPlan): boolean => pl.pieces.length <= SEALED_FILTER_MAX && pl.pieces.every(ok)
  return plans.every(planOk)
}

async function encodeJoin(seg: Segment, s: RenderSettings, enc: EncoderRef, threads: number, signal: AbortSignal, seal?: SegSeal): Promise<void> {
  const { a, b, j } = seg.join!
  const part = partFile(seg.file)
  const e = segmentEncodeArgs(enc, threads, hdrOf(s))
  const mask = maskInput(j, seg.look.cw, seg.look.ch, s.fps)
  const body = (inputs: string[]): string[] => [
    ...e.pre,
    ...inputs,
    ...mask.args,
    '-filter_complex', withSuffix(joinGraph(j, seg.look.cw, seg.look.ch, s.fps, hdrOf(s)), e.filterSuffix),
    '-map', '[v]', '-an', '-frames:v', String(seg.frames), ...e.codec, '-r', String(s.fps), '-video_track_timescale', '90000'
  ]
  try {
    if (seal) {
      const fa = seal.files.get(a.file)
      const fb = seal.files.get(b.file)
      if (!fa || !fb || mask.input) throw new Error('sealed transition inputs missing')
      const dst = await scratchPath(segmentExt())
      await scratchFfmpegTransform({ files: [fa, fb], args: (g) => ['-y', ...body(g.flat())], dst, signal })
      if (!(await stat(dst)).size) throw new Error('empty segment')
      seal.files.set(seg.file, dst)
      return
    }
    await runFfmpeg([...body(['-i', a.file, '-i', b.file]), part], { signal, input: mask.input })
    const info = await stat(part)
    if (!info.size) throw new Error('empty segment')
    await rename(part, seg.file)
  } catch (err) {
    await rm(part, { force: true }).catch(() => {})
    if (signal.aborted) throw new Error('cancelled')
    throw Object.assign(new Error(`Couldn't make a transition: ${(err as Error).message.split('\n').slice(-1)[0]}`), { detail: (err as Error).message })
  }
}

async function encodeSegment(seg: Segment, s: RenderSettings, enc: EncoderRef, threads: number, signal: AbortSignal, seal?: SegSeal): Promise<void> {
  if (seg.join) return encodeJoin(seg, s, enc, threads, signal, seal)
  const F = s.fps
  const { cw, ch } = seg.look
  const part = partFile(seg.file)
  const e = segmentEncodeArgs(enc, threads, hdrOf(s))
  const out = ['-an', '-frames:v', String(seg.frames), ...e.codec, '-r', String(F), '-video_track_timescale', '90000']
  const item = seg.clip.item
  let input: string[]
  let stdin: Buffer | undefined
  let graph: string
  // Generator frame folder (M8): removed right after this segment's encode.
  let dispose: (() => Promise<void>) | undefined

  if (!item && seg.pad) {
    // A filler in a show-through scene: the background behind the panel.
    input = sliceInput(seg.pad, seg.frames, F)
    graph = `${sliceGraph(seg.pad, 0, cw, ch, seg.frames, F)},format=${hdrOf(s) ? HDR_PIX : 'yuv420p'}[v]`
  } else if (!item && (cleanGenerator(seg.clip.generator) || isMissingGenerator({ sourceId: null, generator: seg.clip.generator }))) {
    // CE-generators: same null-item branch, lavfi / SVG frames instead of solid background.
    const prepared = await prepareGeneratorVideo(
      seg.clip.generator,
      cw,
      ch,
      F,
      seg.frames,
      seg.skip,
      path.dirname(seg.file),
      signal,
      seg.clip.duration,
      hdrOf(s)
    )
    input = prepared.input
    graph = prepared.graph
    dispose = prepared.dispose
  } else if (!item) {
    input = ['-f', 'lavfi', '-i', `color=c=${ffColor(seg.look.background)}:s=${cw}x${ch}:r=${F}`]
    graph = nullItemGraph('plain', hdrOf(s))
  } else {
    // Source seconds the segment reads: more or less than the output's with a clip speed, one frame for a freeze.
    const playSeconds = sourceSpan(seg.clip, seg.play / F, item.naturalDuration ?? null) + 1
    const start = inPoint(seg.clip)
    const seek = start ? ['-ss', sec(start)] : []
    if (item.kind === 'image' && needsImagePipe(item.path, item.orientation)) {
      // HEIC/AVIF or EXIF-rotated: decode upright with sharp, piped in (no plaintext copy on disk).
      // A cropped clip keeps the detail its crop needs.
      const c = seg.clip.crop ?? { w: 1, h: 1 }
      const piped = await pipeStill(item.path, Math.ceil((cw * 2) / c.w), Math.ceil((ch * 2) / c.h))
      stdin = piped.data
      input = [...piped.args, '-framerate', String(F), '-i', 'pipe:0']
    } else if (item.kind === 'image') {
      input = stillImageInput(item.path, F)
    } else if (item.kind === 'gif') {
      input = [...seek, '-ignore_loop', '0', '-t', sec(playSeconds), '-i', item.path]
    } else {
      input = [...seek, '-stream_loop', '-1', '-t', sec(playSeconds), '-i', item.path]
    }
    const steps = segmentSteps(seg.clip)
    const d = seg.clip.dynamic
    const gradeCube = await ensureGradeCube(path.dirname(seg.file), seg.clip.grade)
    const ul = seg.clip.userLut
    const userLut = ul?.id ? await ensureUserLutCube(path.dirname(seg.file), ul.id, ul.intensity ?? 1) : { file: '' }
    const userCube = userLut.file
    if (userLut.dispose) {
      // Protected-area LUT: its plain staging copy is removed with the segment's encode (also on failure).
      const prev = dispose
      const lutDispose = userLut.dispose
      dispose = async () => {
        await lutDispose()
        await prev?.()
      }
    }
    const gradeFx = ffGrade(seg.clip.grade, gradeCube)
    const lutFx = ffUserLut(userCube)
    const lookFx = (w: number, h: number): string => ffLook(steps, w, h) + (d ? ffDynamic(d, w, h) : '')
    // LAY-luma-key: after looks/LUT so the keyer sees the graded picture (shared softstep with preview).
    // Show-through slices keep alpha; opaque cells flatten keyed holes onto the cell background.
    const keyFx = keyActive(seg.clip.key)
      ? ffLumaKeySuffix(seg.clip.key) + (seg.pad ? ',format=yuva420p' : `,${ffFlattenKeyed(seg.look.background)}`)
      : ''
    // LAY-masks: rect/ellipse via geq; polygon/Bezier need drawn alphamerge (unit path covers geq; harness for drawn).
    const maskList = seg.clip.masks
    const maskFlat = seg.pad || keyActive(seg.clip.key) ? '' : `,${ffFlattenKeyed(seg.look.background)}`
    // Polygon/Bezier: one gray PNG (same coverage as the preview) multiplied into alpha, scaled to the picture at each call.
    // Animated mask values (maskX|Y|W|H|Feather|Opacity keys): one PNG per output frame, sampled like the preview.
    const animated = masksActive(maskList) && hasMaskKeyframes(seg.clip.kf)
    const drawnPng = animated
      ? await ensureMaskSequence(path.dirname(seg.file), maskList!, seg.clip.kf, Math.max(1, seg.play), F, cw, ch)
      : masksNeedDrawn(maskList)
        ? await ensureMaskPng(path.dirname(seg.file), maskList!, cw, ch)
        : ''
    let maskCalls = 0
    const maskFx = (w: number, h: number): string =>
      drawnPng
        ? `${animated ? `,fps=${F}` : ''},${ffDrawnMaskSteps(drawnPng, w, h, `c${maskCalls++}`, animated ? F : undefined)}${maskFlat}`
        : masksActive(maskList) && masksGeQCapable(maskList)
          ? ffMasksSuffix(maskList) + maskFlat
          : ''
    // SF-11: lens correction before grade (shared coeffs with preview CPU warp).
    // Default: lens → grade → looks → user LUT; lut-then-grade puts the user LUT before the colour grade.
    const fx: Fx =
      ul?.order === 'lut-then-grade'
        ? (w, h) => ffLens(seg.clip.lens, w) + lutFx + gradeFx + lookFx(w, h) + keyFx + maskFx(w, h)
        : (w, h) => ffLens(seg.clip.lens, w) + gradeFx + lookFx(w, h) + lutFx + keyFx + maskFx(w, h)
    const picture = segmentPicture(seg, F, fx, hdrOf(s))
    if (seg.pad) {
      // Show-through: centred on its slice of the scene's background instead of padded with a colour.
      graph = onSliceGraph(picture, sliceGraph(seg.pad, 1, cw, ch, seg.frames, F), F, hdrOf(s))
      input = [...input, ...sliceInput(seg.pad, seg.frames, F)]
    } else graph = `${picture}[v]`
  }
  try {
    const args = [...e.pre, ...input, '-filter_complex', withSuffix(graph, e.filterSuffix), '-map', '[v]', ...out]
    if (seal) {
      if (stdin) throw new Error('a piped still cannot be sealed')
      const dst = await scratchPath(segmentExt())
      await scratchFfmpegWrite({ args: ['-y', ...args], dst, signal })
      if (!(await stat(dst)).size) throw new Error('empty segment')
      seal.files.set(seg.file, dst)
      return
    }
    await runFfmpeg([...args, part], { signal, input: stdin })
    const info = await stat(part)
    if (!info.size) throw new Error('empty segment')
    await rename(part, seg.file)
  } catch (err) {
    await rm(part, { force: true }).catch(() => {})
    if (signal.aborted) throw new Error('cancelled')
    const name = item ? path.basename(item.path) : seg.clip.generator ? 'generator' : 'black filler'
    const what = enc.kind === 'x264' ? `Couldn't read ${name}` : `Couldn't prepare ${name} with ${encoderLabel(enc)}`
    throw Object.assign(new Error(`${what}: ${(err as Error).message.split('\n').slice(-1)[0]}`), { detail: (err as Error).message })
  } finally {
    await dispose?.()
  }
}

/** Encodes one piece of a background segment (see `bgPieceJob`); failures are marked `background`. */
async function encodeBgPiece(p: BgPiece, project: Project, enc: EncoderRef, threads: number, signal: AbortSignal, seal?: BgSeal): Promise<void> {
  const s = project.render
  const F = s.fps
  // The picture's own size: the frame, or the cell of a panel background.
  const W = p.w
  const H = p.h
  const part = partFile(p.file)
  const e = segmentEncodeArgs(enc, threads, hdrOf(s))
  const m = p.media
  try {
    const pipeImage = !p.join && !p.comp && m?.kind === 'image' && needsImagePipe(m.path, m.orientation)
    const overlays = !p.join && !p.comp && p.item.overlays.length ? await layersPlan(bgOverlayLayers(p, W, H, F), [], project, path.dirname(p.file), signal) : null
    const job = bgPieceJob(p, W, H, F, { pipeImage, overlays, hdr: hdrOf(s) })
    let input: Buffer | AsyncIterable<Uint8Array> | undefined = job.input
    if (job.pipe && m) {
      // HEIC/AVIF or EXIF-rotated: decoded upright by the app and piped in (no plaintext copy on disk).
      const piped = await pipeStill(m.path, W * 2, H * 2)
      input = piped.data
      job.inputs.splice(0, job.inputs.length, ...piped.args, '-framerate', String(F), '-i', 'pipe:0')
    }
    const body = (inputs: string[]): string[] => [
      ...e.pre,
      ...inputs,
      '-filter_complex', withSuffix(job.graph, e.filterSuffix),
      '-map', '[v]', '-an', '-frames:v', String(p.count), ...e.codec, '-r', String(F), '-video_track_timescale', '90000'
    ]
    if (seal) {
      // Sealed (protected export): this piece is a sealed scratch file of this run; the finished pieces it reads resolve to
      // their sealed paths (`localArgs` opens scratch paths through `mmenc:`). Never a plain file in the cache.
      if (input || job.pipe) throw new Error('a piped background cannot be sealed')
      const dst = await scratchPath(segmentExt())
      await scratchFfmpegWrite({ args: ['-y', ...body(job.inputs.map((x) => seal.files.get(x) ?? x))], dst, signal })
      if (!(await stat(dst)).size) throw new Error('empty segment')
      seal.files.set(p.file, dst)
      return
    }
    await runFfmpeg([...body(job.inputs), part], { signal, input })
    const info = await stat(part)
    if (!info.size) throw new Error('empty segment')
    await rename(part, p.file)
  } catch (err) {
    await rm(part, { force: true }).catch(() => {})
    if (signal.aborted) throw new Error('cancelled')
    const name = m ? path.basename(m.path) : 'a colour'
    const what = p.comp ? "Couldn't lay the background layers over each other" : p.join ? "Couldn't make a background transition" : enc.kind === 'x264' ? `Couldn't prepare the background ${name}` : `Couldn't prepare the background ${name} with ${encoderLabel(enc)}`
    throw Object.assign(new Error(`${what}: ${(err as Error).message.split('\n').slice(-1)[0]}`), { detail: (err as Error).message, background: true })
  }
}

/** Joins many segments without re-encoding, in chunks so no single list or process gets huge. */
async function concatCopy(files: string[], out: string, work: string, tag: string, signal: AbortSignal): Promise<void> {
  if (files.length <= CONCAT_CHUNK) {
    const list = path.join(work, `${tag}.txt`)
    await writeFile(list, files.map(listLine).join('\n'))
    await runFfmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', out], { signal })
    return
  }
  const chunks: string[] = []
  // Segment chains keep their container (public-safe FFV1 needs `.mov`); everything else joins through `.mp4` as before.
  const ext = path.extname(out) === segmentExt() ? segmentExt() : '.mp4'
  for (let i = 0; i < files.length; i += CONCAT_CHUNK) {
    const chunk = path.join(work, `${tag}_c${chunks.length}${ext}`)
    await concatCopy(files.slice(i, i + CONCAT_CHUNK), chunk, work, `${tag}_c${chunks.length}`, signal)
    chunks.push(chunk)
  }
  await concatCopy(chunks, out, work, `${tag}_all`, signal)
  for (const c of chunks) await rm(c, { force: true })
}

/** The export's audio encoding as the estimator sees it. */
function audioWork(s: RenderSettings): { audioCodec: AudioQuality['codec']; audioBps: number; audioSpread: number } {
  const q = exportAudio(s)
  const { bps, spread } = audioBitrate(q, MIX_SOURCE)
  return { audioCodec: q.codec, audioBps: bps, audioSpread: spread }
}

const COPY_AUDIO = ['-c:a', 'copy']

function composeArgs(
  sc: ScenePlan,
  laneFiles: Map<number, string>,
  audioFile: string | null,
  s: RenderSettings,
  out: string,
  /** null: lay the panels out but discard the frames (times composition without encoding). */
  enc: EncoderRef | null,
  threads: number,
  /** Scene composites: picture only, exact frame count, ready to be joined without re-encoding. */
  composite = false,
  /** Composites next to a scene transition leave out the frames the transition shows. */
  range?: { skip: number; count: number },
  /** Overlay layers laid over the finished picture (single-scene montages). */
  overlays?: OverlayPlan | null,
  /** Only these frames go into the file (finished files only). */
  cut?: Cut,
  /** Output options and file replacing the finished file's (equal parts: the segment muxer). */
  sink?: string[],
  /** The mix is already encoded (copied), or a sealed float-PCM mix that is encoded here. */
  audioCodec: string[] = COPY_AUDIO
): string[] {
  const fmt = formatOf(s)
  const duration = (cut ? cut.f1 - cut.f0 : sc.frames) / s.fps
  const raw = sceneGraph(sc, laneFiles, s)
  const lanes = raw.inputs.length / 2
  const withOverlays = overlays && enc && !composite
  const inputs = withOverlays ? [...raw.inputs, ...overlays.inputs] : raw.inputs
  const graph = range?.skip
    ? raw.graph.replace(/\[v\]$/, `[vr];[vr]trim=start_frame=${range.skip},setpts=PTS-STARTPTS[v]`)
    : withOverlays
      ? `${raw.graph.replace(/\[v\]$/, '[vbase]')};${overlays.graph('[vbase]', '[v]', lanes, hdrOf(s))}`
      : raw.graph
  if (!enc) {
    // Without `out` the frames are discarded; with it, the first 20 s are kept losslessly as a quality reference.
    const sink = out
      ? [...losslessTempArgs(), '-t', sec(Math.min(20, duration)), out]
      : ['-t', sec(duration), '-f', 'null', '-']
    return ['-threads', String(threads), ...inputs, '-filter_complex', graph, '-map', '[v]', '-an', '-r', String(s.fps), ...sink]
  }
  const e = formatEncodeArgs(fmt, enc, { quality: s.quality ?? 'standard', preset: 'veryfast', threads }, true, hdrOf(s))
  if (composite) {
    return [
      ...e.pre,
      ...inputs,
      '-filter_complex', withSuffix(graph, e.filterSuffix),
      '-map', '[v]', '-an',
      '-r', String(s.fps), ...e.codec,
      '-frames:v', String(range?.count ?? sc.frames),
      ...timescaleArgs(fmt),
      out
    ]
  }
  return [
    ...e.pre,
    ...inputs,
    ...(audioFile ? ['-i', audioFile] : []),
    '-filter_complex', withSuffix(withCut(graph, cut), e.filterSuffix),
    '-map', '[v]',
    ...(audioFile ? ['-map', `${lanes + (withOverlays ? overlays.count : 0)}:a`, ...audioCodec] : ['-an']),
    '-r', String(s.fps), ...e.codec,
    '-t', sec(duration),
    ...(sink ?? [...containerArgs(fmt), out])
  ]
}

/**
 * Several versions of the finished single-scene picture from one compose (3514nb): the same graph as `composeArgs`
 * builds for the finished file (panels, overlays, cut), split once, each branch with its own per-output filter and
 * encoder, the mix copied into every file. One output with no filter gives exactly `composeArgs`' arguments.
 */
function sharedComposeArgs(
  sc: ScenePlan,
  laneFiles: Map<number, string>,
  audioFile: string | null,
  s: RenderSettings,
  outs: { out: string; filter: string }[],
  enc: EncoderRef,
  threads: number,
  overlays: OverlayPlan | null,
  cut: Cut | undefined,
  audioCodec: string[] = COPY_AUDIO
): string[] {
  const fmt = formatOf(s)
  const duration = (cut ? cut.f1 - cut.f0 : sc.frames) / s.fps
  const raw = sceneGraph(sc, laneFiles, s)
  const lanes = raw.inputs.length / 2
  const inputs = overlays ? [...raw.inputs, ...overlays.inputs] : raw.inputs
  const graph = overlays ? `${raw.graph.replace(/\[v\]$/, '[vbase]')};${overlays.graph('[vbase]', '[v]', lanes, hdrOf(s))}` : raw.graph
  const e = formatEncodeArgs(fmt, enc, { quality: s.quality ?? 'standard', preset: 'veryfast', threads }, true, hdrOf(s))
  const r = sharedOutputArgs(withCut(graph, cut), outs.map((o) => ({ ...o, enc: e })), {
    fps: s.fps,
    duration: sec(duration),
    audioInput: audioFile ? lanes + (overlays ? overlays.count : 0) : null,
    audioCodec,
    container: containerArgs(fmt)
  })
  return [...r.pre, ...inputs, ...(audioFile ? ['-i', audioFile] : []), '-filter_complex', r.graph, ...r.outputs]
}

/** Scene composites are joined without re-encoding: MP4 (or MOV for ProRes) with a fine timescale, Matroska for VP9. */
const compositeExt = (fmt: ExportFormat): string => (fmt.video === 'prores' || fmt.video === 'jpeg2000' ? '.mov' : fmt.video === 'vp9' ? '.mkv' : '.mp4')
const timescaleArgs = (fmt: ExportFormat): string[] => (compositeExt(fmt) === '.mkv' ? [] : ['-video_track_timescale', '90000'])

/**
 * A scene transition: the end of scene A and the start of scene B laid out in one graph and mixed
 * with the same weights as transitions between clips (frozen past either scene's edge).
 */
function sceneJoinArgs(
  a: ScenePlan,
  aFiles: Map<number, string>,
  b: ScenePlan,
  bFiles: Map<number, string>,
  j: Join,
  s: RenderSettings,
  out: string,
  enc: EncoderRef,
  threads: number
): FfJob {
  const [W, H] = parseResolution(s.resolution)
  const n = j.before + j.after
  const ga = sceneGraph(a, aFiles, s, 0, 'A')
  const gb = sceneGraph(b, bFiles, s, ga.inputs.length / 2, 'B')
  const handles =
    `${ga.graph};${gb.graph};` +
    `[Av]trim=start_frame=${a.frames - j.before}:end_frame=${a.frames},setpts=PTS-STARTPTS,tpad=stop=${j.after}:stop_mode=clone,setsar=1[ha];` +
    `[Bv]trim=end_frame=${j.after},setpts=PTS-STARTPTS,tpad=start=${j.before}:start_mode=clone,setsar=1[hb];`
  const inputs = [...ga.inputs, ...gb.inputs]
  const mask = maskInput(j, W, H, s.fps)
  const graph = isShaped(j.kind) ? shapedGraph(j, W, H, `[${inputs.filter((x) => x === '-i').length}:v]`, hdrOf(s)).graph : joinGraph(j, W, H, s.fps, hdrOf(s))
  const mixed = graph.replace('[0:v]', '[ha]').replace('[1:v]', '[hb]')
  const fmt = formatOf(s)
  const e = formatEncodeArgs(fmt, enc, { quality: s.quality ?? 'standard', preset: 'veryfast', threads }, true, hdrOf(s))
  const args = [
    ...e.pre,
    ...inputs,
    ...mask.args,
    '-filter_complex', withSuffix(handles + mixed, e.filterSuffix),
    '-map', '[v]', '-an',
    '-r', String(s.fps), ...e.codec,
    '-frames:v', String(n),
    ...timescaleArgs(fmt),
    out
  ]
  return { args, input: mask.input }
}

/** An ffmpeg run: its arguments and anything it reads from stdin. */
interface FfJob {
  args: string[]
  input?: Iterable<Uint8Array> | AsyncIterable<Uint8Array>
}

export function outputName(index: number, count: number, d = new Date(), ext = '.mp4'): string {
  return `${defaultExportName(d)}${count > 1 ? `_${index + 1}` : ''}${ext}`
}

export function defaultExportName(d = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0')
  return `Montage_${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`
}

/**
 * The final encoder for a format. MP4 H.264 is decided exactly as before; other formats use the job's
 * NVIDIA encoder when that combination passed its test, otherwise the CPU (AV1: SVT-AV1, libaom as fallback).
 */
async function formatEncoder(fmt: ExportFormat, planned: EncoderRef, resolution?: string, hdr?: HdrSettings | null): Promise<EncoderRef> {
  if (fmt.id === DEFAULT_FORMAT) return fitEncoder(fmt.video, isBlocked(planned) ? CPU_ENCODER : planned, resolution)
  const e = fitEncoder(fmt.video, pickFormatEncoder(fmt, planned, await formatTestsReady()), resolution)
  return hdr ? hdrEncoderFor(fmt, e, hdr) : e
}

/**
 * A hardware encoder never gets a size it can't make (H.264 above 4,096 a side): the CPU makes it
 * instead, rather than failing part-way and blocking the encoder for the session. The export dialog
 * says so and asks before such an export is queued.
 */
export function fitEncoder(video: VideoCodecId, e: EncoderRef, resolution: string | undefined): EncoderRef {
  if (e.kind === 'x264' || !resolution) return e
  const [W, H] = parseResolution(resolution)
  return Math.max(W, H) > encoderMaxSide(video, e.kind) && codecEncoders(video).includes('x264') ? CPU_ENCODER : e
}

/** Panels at or above this area prepare on the final HW encoder when Auto left segments on the CPU (4K export). */
const HW_SEGMENT_PANEL_PX = 3840 * 2160

/**
 * A single full-frame video that already matches the project size with no looks: encode once from the
 * source (skips the intermediate segment encode that dominated 4K prepare).
 */
interface DirectClip {
  path: string
  start: number
  frames: number
}

function directClipOf(sc: ScenePlan, s: RenderSettings, colors: Map<string, ColorInfo>): DirectClip | null {
  if (hdrOf(s) || sc.bg || sc.lanes.length !== 1 || sc.scene.frameLook?.length) return null
  const [W, H] = parseResolution(s.resolution)
  const segs = sc.lanes[0].segments
  if (segs.length !== 1) return null
  const seg = segs[0]
  const item = seg.clip.item
  if (!item || item.kind !== 'video' || seg.join || seg.pad) return null
  if (seg.skip || seg.lead || seg.frames !== sc.frames) return null
  if (seg.clip.crop || seg.clip.flip || seg.clip.dynamic || seg.clip.kf || isRemapped(seg.clip)) return null
  if (segmentSteps(seg.clip).length > 0) return null
  if (seg.look.cw !== W || seg.look.ch !== H) return null
  const size = croppedSize(item.width, item.height, seg.clip.crop)
  if (size.w !== W || size.h !== H) return null
  const color = colors.get(item.path)
  if (color && needsConversion(color)) return null
  return { path: item.path, start: inPoint(seg.clip), frames: seg.frames }
}

/**
 * Clip-segment encoder for this montage. Public-safe segments stay FFV1 on the CPU.
 * When Auto planned CPU segments but the final encoder is hardware and the largest panel is 4K-class,
 * prepare on that same hardware encoder so decode/scale/encode is not stuck on libx264 at 4K.
 */
const segmentEncoderFor = (planned: EncoderRef, s: RenderSettings, final?: EncoderRef, biggestPanelPx = 0): EncoderRef => {
  if (resolveBuildProfile() === 'public-safe') return CPU_ENCODER
  let pick = isBlocked(planned) ? CPU_ENCODER : planned
  if (
    pick.kind === 'x264' &&
    final &&
    final.kind !== 'x264' &&
    !isBlocked(final) &&
    biggestPanelPx >= HW_SEGMENT_PANEL_PX
  ) {
    pick = final
  }
  const e = fitEncoder('h264', pick, s.resolution)
  return hdrOf(s) ? hdrSegmentEncoder(e) : e
}

/** The final encoder from the format tests run so far, without waiting for the rest (for estimates). */
export function formatEncoderNow(fmt: ExportFormat, planned: EncoderRef, resolution?: string, hdr?: HdrSettings | null): { encoder: EncoderRef; error?: string; provisional: boolean } {
  if (fmt.id === DEFAULT_FORMAT) return { encoder: fitEncoder(fmt.video, isBlocked(planned) ? CPU_ENCODER : planned, resolution), provisional: false }
  const hw = getHardware()
  const provisional = !!hw.formatsTesting || !hw.formatTests
  try {
    const e = fitEncoder(fmt.video, pickFormatEncoder(fmt, planned, hw.formatTests ?? []), resolution)
    return { encoder: hdr ? hdrEncoderFor(fmt, e, hdr) : e, provisional }
  } catch (err) {
    return { encoder: codecEncoders(fmt.video).includes('x264') ? CPU_ENCODER : planned, error: (err as Error).message, provisional }
  }
}

function pickFormatEncoder(fmt: ExportFormat, planned: EncoderRef, tests: FormatTest[]): EncoderRef {
  const mine = tests.filter((t) => t.format === fmt.id)
  const passed = (testId: string | null): boolean => mine.some((t) => t.id === formatTestId(fmt.id, testId) && t.ok)
  const usable = planned.kind !== 'x264' && !isBlocked(planned) && codecEncoders(fmt.video).includes(planned.kind)
  if (usable && (passed(planned.testId) || (fmt.video === 'h264' && !mine.length))) return planned
  if (codecEncoders(fmt.video).includes('x264')) {
    const cpu = mine.find((t) => t.testId === null)
    if (cpu && !cpu.ok) throw new Error(`${fmt.label} can't be made on this computer: ${cpu.reason ?? 'its test encode failed'}`)
    return CPU_ENCODER
  }
  const hw = mine.find((t) => t.ok && t.testId && !isBlocked({ kind: t.encoder, testId: t.testId, device: t.device, gpuName: null }))
  if (!hw) throw new Error(`${fmt.label} can't be made on this computer: ${mine.find((t) => t.reason)?.reason ?? 'no encoder for it passed its test'}`)
  const gpu = getHardware().tests.find((t) => t.id === hw.testId)?.gpu
  return { kind: hw.encoder, testId: hw.testId, device: hw.device, gpuName: getHardware().gpus.find((g) => g.index === gpu)?.name ?? null }
}

const hashOf = (v: unknown): string => createHash('sha1').update(JSON.stringify(v)).digest('hex')

/** Cache key of a scene composite; `tag` names the final encoder. */
function sceneKeyOf(sc: ScenePlan, s: RenderSettings, W: number, H: number, tag: string, fmt: ExportFormat): string {
  return hashOf([
    'scene',
    SCENE_VERSION,
    W,
    H,
    s.fps,
    s.quality ?? 'standard',
    tag,
    validColor(s.background),
    sc.frames,
    sc.rects,
    sc.timeline.lanes.map((l) => [l.panel, sc.owner.get(l.panel), Math.round(l.offset * s.fps), l.flip]),
    sc.lanes.map((p) => [p.lane.panel, p.segments.map((g) => g.key)]),
    // Only scenes with see-through panels (hidden ones are left out of the lanes above).
    ...(sc.timeline.lanes.some((l) => l.opacity !== undefined) ? [['opacity', sc.timeline.lanes.map((l) => alpha8(l.opacity ?? 1))]] : []),
    ...(sc.scene.card ? [['card', validColor(sc.scene.card.color)]] : []),
    // Only when a background rule changed the scene's colour, so existing keys stay the same.
    ...(sceneBaseColor(sc.scene, s.background) !== validColor(sc.scene.card?.color ?? s.background) ? [['base', sceneBaseColor(sc.scene, s.background)]] : []),
    ...(fmt.id !== DEFAULT_FORMAT ? [['format', fmt.id]] : []),
    // The final encode of a composite writes the file's HDR10 data (PQ), so it is part of the key.
    ...(s.hdr?.transfer === 'pq' && s.hdr.meta ? [['hdrmeta', s.hdr.meta]] : []),
    ...(sc.scene.frameLook?.length ? [['frame', FILTER_PIPELINE, lookKey(sc.scene.frameLook)]] : []),
    // Only scenes with a media (or changing) background: colour backgrounds keep their keys.
    ...(sc.bg ? [['bg', sc.bg.key]] : []),
    // Only scenes with music-driven lane modulation.
    ...(laneModKey(sc) ? [laneModKey(sc)] : [])
  ])
}

/**
 * Cache file of an export's picture stream (3514na), the same for the export and its estimate. `sceneKeys`: the scene's
 * key ('single') or the composites' cache names ('scenes'); `overlays`: `overlaysKey` of the drawn overlays.
 */
function pictureFileOf(
  mode: 'single' | 'scenes',
  sceneKeys: string[],
  overlays: string | null,
  cut: Cut | undefined,
  frames: number,
  s: RenderSettings,
  fmt: ExportFormat,
  enc: EncoderRef
): string {
  const [W, H] = parseResolution(s.resolution)
  const key = pictureKey({
    mode,
    scenes: sceneKeys,
    overlays,
    cut: cut ?? null,
    frames,
    fps: s.fps,
    width: W,
    height: H,
    format: fmt,
    encoder: encoderTag(enc.kind, formatEncodeArgs(fmt, enc, { quality: s.quality ?? 'standard', preset: 'veryfast', threads: 1 }, false, hdrOf(s)).codec),
    quality: s.quality ?? 'standard',
    hdrMeta: s.hdr?.transfer === 'pq' ? (s.hdr.meta ?? null) : null
  })
  return pictureFileName(key, compositeExt(fmt))
}

/** The picture-stream cache is on (`MM_PICTURE_STREAM=0` turns it off) and this output can keep one. */
const keepsPicture = (fmt: ExportFormat, split: boolean): boolean => !split && fmt.video !== 'jpeg2000' && !!pictureFamily(fmt) && process.env.MM_PICTURE_STREAM !== '0'

/** A JPEG 2000 master's sound is PCM 24-bit 48 kHz whatever the project's audio settings say (its intermediate too). */
const withJ2kSound = (p: Project): Project =>
  formatOf(p.render).video === 'jpeg2000' ? { ...p, render: { ...p.render, audioQuality: { codec: 'pcm', depth: 24, rate: 48000 } } } : p

/** One cached picture-only file of a multi-scene montage: a scene (maybe trimmed for transitions) or a scene transition. */
interface CompositePlan {
  file: string
  frames: number
  what: string
  scene: ScenePlan
  /** A transition from `prev` into `scene`. */
  join?: { prev: ScenePlan; j: Join }
  range?: { skip: number; count: number }
}

/** The composites a multi-scene montage is joined from, in order, with their cache files. */
function compositePlan(arrangement: Arrangement, scenes: ScenePlan[], s: RenderSettings, fmt: ExportFormat, enc: EncoderRef, cache = renderCacheDir()): CompositePlan[] {
  const [W, H] = parseResolution(s.resolution)
  const tag = segmentCacheTag(enc, hdrOf(s)) || 'x264'
  const ext = compositeExt(fmt)
  const keys = new Map<ScenePlan, string>()
  const sceneKey = (sc: ScenePlan): string => {
    let k = keys.get(sc)
    if (!k) keys.set(sc, (k = sceneKeyOf(sc, s, W, H, tag, fmt)))
    return k
  }
  const sj = sceneJoins(arrangement, s.fps, CUT)
  const sceneTrims = trimsOf(sj.joins)
  const joinInto = new Map(sj.joins.map((j) => [j.index, j]))
  const out: CompositePlan[] = []
  for (const sc of scenes) {
    if (sc.frames <= 0) continue
    const j = joinInto.get(sc.index)
    const prev = scenes[sc.index - 1]
    if (j && prev) {
      const n = j.before + j.after
      const file = path.join(cache, `scene_${hashOf(['scene-join', JOIN_VERSION, sceneKey(prev), sceneKey(sc), j.kind, j.before, j.after, j.color, ...shapedKey(j)])}${ext}`)
      out.push({ file, frames: n, what: `The transition into scene ${sc.index + 1}`, scene: sc, join: { prev, j } })
    }
    const { head, tail } = sceneTrims(sc.index)
    const count = sc.frames - head - tail
    const ranged = head > 0 || tail > 0
    const file = path.join(cache, `scene_${ranged ? hashOf([sceneKey(sc), 'range', head, count]) : sceneKey(sc)}${ext}`)
    out.push({ file, frames: count, what: `Scene ${sc.index + 1}`, scene: sc, range: ranged ? { skip: head, count } : undefined })
  }
  return out
}

/**
 * The project as this export runs it: HDR export (if on) is checked against the format and carries the HDR10
 * metadata derived from the sources (run-time only, never saved). SDR projects are returned untouched.
 */
export function withHdrRun(project: Project, colors: Map<string, ColorInfo>): Project {
  const h = hdrOf(project.render)
  if (!h) return project
  const why = hdrRefusal(formatOf(project.render), h)
  if (why) throw new Error(why)
  return { ...project, render: { ...project.render, hdr: { ...h, meta: hdrMetaFor(colors.values()) } } }
}

/** Picture formats that can carry transparency (JPEG and BMP can't, so they are never opened to look). */
const ALPHA_EXTS = new Set(['.png', '.webp', '.tif', '.tiff', '.avif', '.gif'])

/**
 * The project as this export runs it, with `alpha` set on the stills and gifs that have transparent pixels, so their
 * segments lay them on the cell's background instead of dropping the alpha plane (run-time only, never saved).
 * A gif is always treated as possibly transparent (its palette may have a transparent index).
 */
export async function withSeeThrough(project: Project): Promise<Project> {
  const media = await Promise.all(
    project.media.map(async (m) => {
      if (m.kind !== 'image' && m.kind !== 'gif') return m
      const ext = path.extname(m.path).toLowerCase()
      if (!ALPHA_EXTS.has(ext)) return m
      if (m.kind === 'gif' && ext === '.gif') return { ...m, alpha: true }
      const has = await imageMeta(m.path).then((x) => x.hasAlpha, () => false)
      return has ? { ...m, alpha: true } : m
    })
  )
  return media.some((m, i) => m !== project.media[i]) ? { ...project, media } : project
}

/** Frames of the montage that go into the file, or undefined for all of it. */
function cutFor(totalFrames: number, fps: number, range: { start: number; end: number } | undefined): Cut | undefined {
  if (!range) return undefined
  const f0 = Math.max(0, Math.min(totalFrames, Math.round(range.start * fps)))
  const f1 = Math.max(0, Math.min(totalFrames, Math.round(range.end * fps)))
  if (f1 - f0 < 1) throw new Error('The selected range is empty.')
  return f0 > 0 || f1 < totalFrames ? { f0, f1 } : undefined
}

function segKind(g: Segment): SegKind {
  const item = g.clip.item
  if (g.join) return 'join'
  if (!item) return 'black'
  if (item.kind === 'image') return needsImagePipe(item.path, item.orientation) ? 'imagePipe' : 'image'
  return item.kind === 'gif' ? 'gif' : 'video'
}
const segMpf = (g: Segment): number => (g.look.cw * g.look.ch * g.frames) / 1e6

/** New segments in the estimate's terms: pixels written and read per kind, source codecs, extra filters. */
interface FreshWork {
  fresh: Record<SegKind, WorkClass>
  codecs: Record<string, number>
  blurred: number
  filtered: number
  filterMpf: number
  /** Megapixel-frames of HDR source pictures converted to SDR (at most 4× the output size: they are shrunk first). */
  hdrMpf: number
  shapedMpf: number
  maskMpf: number
  /** Mask styles already counted (they are generated once per style and size). */
  masks: Set<string>
}

const freshWork = (): FreshWork => ({ fresh: emptyClasses(), codecs: {}, blurred: 0, filtered: 0, filterMpf: 0, hdrMpf: 0, shapedMpf: 0, maskMpf: 0, masks: new Set() })

function countFresh(acc: FreshWork, g: Segment, codecOf: (file: string) => string | undefined): void {
  const k = segKind(g)
  const c = acc.fresh[k]
  const item = g.clip.item
  c.count++
  c.outMpf += segMpf(g)
  if (item && (k === 'video' || k === 'gif')) {
    const src = (item.width * item.height * g.play) / 1e6
    c.srcMpf += src
    if (k === 'video') {
      const codec = codecOf(item.path) ?? 'unknown'
      acc.codecs[codec] = (acc.codecs[codec] ?? 0) + src
      if (g.color) acc.hdrMpf += Math.min(src, 4 * segMpf(g))
    }
  } else if (item) c.srcMpf += (item.width * item.height) / 1e6
  if (item && clipFit(g.clip, g.look) === 'contain' && g.look.letterbox === 'blur') acc.blurred++
  if (item && ((item.filter !== 'inherit' && item.filter !== 'none') || !!g.clip.look?.length || !!g.clip.dynamic)) {
    acc.filtered++
    acc.filterMpf += segMpf(g) * lookCost(segmentSteps(g.clip), g.clip.dynamic)
  }
  const j = g.join?.j
  if (j && isShaped(j.kind) && j.params) {
    acc.shapedMpf += segMpf(g)
    const mask = txShape(j.kind as ShapedKind, j.params).mask
    const n = j.before + j.after
    const style = `${g.look.cw}x${g.look.ch}/${n}/${mask.js}`
    if (readsPixels(mask) && !acc.masks.has(style)) {
      acc.masks.add(style)
      acc.maskMpf += (g.look.cw * g.look.ch * n) / 1e6
    }
  }
}

export interface DescribeContext {
  label: string
  /** Source path -> "size|mtime", as the pre-render check makes them. */
  signatures: Map<string, string>
  /** Source path -> video colour description (from the pre-render check or the metadata cache). */
  colors: Map<string, ColorInfo>
  /** File names in the render cache now. */
  cacheNames: Set<string>
  /** Cache file names an earlier output of the same export will have made. */
  produced: Set<string>
  plan: Budget
  finalEncoder: EncoderRef
  /** Source video codec from the metadata cache, when it was recorded. */
  codecOf: (file: string) => string | undefined
  /** Equal-part exports: the number of parts this output is cut into. */
  parts?: number
}

/** The scene plans of one output, built the way `describeBatch` builds them (read-only; renders nothing). Used by the render plan (`renderPlan.ts`). */
export function exportScenePlans(project: Project, b: number, ctx: { signatures: Map<string, string>; colors: Map<string, ColorInfo>; plan: Budget }): ScenePlan[] {
  const s = project.render
  const arrangement = batchArrangement(project, b)
  const byId = new Map(project.media.map((m) => [m.id, m]))
  const [w, h] = parseResolution(s.resolution)
  const segEnc = segmentEncoderFor(ctx.plan.segmentEncoder, s, ctx.plan.encoder, w * h)
  return arrangement.scenes.map((_, i) => planScene(arrangement, i, project, ctx.signatures, ctx.colors, segmentCacheTag(segEnc, hdrOf(s)), byId))
}

/** Unique segments (+ transition handles), fresh/cached/shared counts, show-through pad cost. */
function describeSegmentInventory(
  scenes: ScenePlan[],
  ctx: DescribeContext,
  W: number,
  H: number,
  have: (file: string) => boolean
): {
  unique: Map<string, Segment>
  kinds: Map<Segment, SegKind>
  work: FreshWork
  allMpf: Record<SegKind, number>
  cached: number
  shared: number
  padMpf: number
} {
  const unique = new Map<string, Segment>()
  for (const sc of scenes) for (const p of sc.lanes) for (const g of p.segments) if (!unique.has(g.key)) unique.set(g.key, g)
  for (const g of [...unique.values()]) {
    if (!g.join || have(g.file)) continue
    for (const h of [g.join.a, g.join.b]) if (!unique.has(h.key)) unique.set(h.key, h)
  }
  const work = freshWork()
  const allMpf = Object.fromEntries(SEG_KINDS.map((k) => [k, 0])) as Record<SegKind, number>
  let cached = 0
  let shared = 0
  let padMpf = 0
  const kinds = new Map<Segment, SegKind>()
  for (const g of unique.values()) {
    const k = segKind(g)
    kinds.set(g, k)
    allMpf[k] += segMpf(g)
    const name = path.basename(g.file)
    if (ctx.cacheNames.has(name)) {
      cached++
      continue
    }
    if (ctx.produced.has(name)) {
      shared++
      continue
    }
    ctx.produced.add(name)
    countFresh(work, g, ctx.codecOf)
    // Show-through: a new slice-padded segment decodes its frames of the full-size background once more.
    if (g.pad && !g.join) padMpf += (W * H * g.frames) / 1e6
  }
  return { unique, kinds, work, allMpf, cached, shared, padMpf }
}

/** Background segment workload (pieces neither cached nor made by an earlier output). */
function describeBackgroundWorkload(
  scenes: ScenePlan[],
  ctx: DescribeContext,
  W: number,
  H: number,
  F: number,
  padMpf: number,
  have: (file: string) => boolean
): NonNullable<BatchWorkload['backgrounds']> {
  const bgPlans = new Map<string, BgPlan>()
  for (const sc of scenes) {
    if (sc.bg && !bgPlans.has(sc.bg.key)) bgPlans.set(sc.bg.key, sc.bg)
    for (const pl of sc.pbg.values()) if (!bgPlans.has(pl.key)) bgPlans.set(pl.key, pl)
  }
  const backgrounds = { segments: 0, fresh: 0, mpf: 0, srcMpf: 0, stills: 0, filterMpf: 0, joinMpf: 0, presetMpf: 0, padMpf: 0, stackMpf: 0 }
  for (const pl of bgPlans.values()) backgrounds.segments += pl.pieces.length
  backgrounds.padMpf = padMpf
  const bgFresh = bgPiecesToMake([...bgPlans.values()].filter((pl) => !have(pl.file)), (p) => have(p.file))
  for (const p of bgFresh) {
    ctx.produced.add(path.basename(p.file))
    const out = (W * H * p.count) / 1e6
    backgrounds.fresh++
    backgrounds.mpf += out
    if (p.comp) {
      // Each stacked layer is one more full-size picture read and blended.
      backgrounds.stackMpf += out * p.comp.layers.length
      continue
    }
    if (p.join) {
      backgrounds.joinMpf += out
      continue
    }
    if (p.media && p.media.kind !== 'image') backgrounds.srcMpf += (p.media.width * p.media.height * (p.count - p.lead)) / 1e6
    else if (p.media) backgrounds.stills++
    backgrounds.filterMpf += out * lookCost(p.item.look)
    for (const look of p.item.overlays) {
      const name = presetClipName(look.preset, W, H, F)
      if (have(name)) continue
      ctx.produced.add(name)
      backgrounds.presetMpf += (W * H * presetLoopFrames(look.preset, F)) / 1e6
    }
  }
  return backgrounds
}

/** Compose + picture-stream plan and the scenes whose panel streams must be joined. */
function describeComposeWorkload(
  project: Project,
  arrangement: Arrangement,
  scenes: ScenePlan[],
  s: RenderSettings,
  fmt: ExportFormat,
  ctx: DescribeContext,
  W: number,
  H: number,
  montageFrames: number,
  outFrames: number,
  cut: Cut | undefined,
  have: (file: string) => boolean
): {
  compose: BatchWorkload['compose']
  picture: BatchWorkload['picture']
  laneScenes: Set<ScenePlan>
  joinedMpf: number
  hasOverlays: boolean
  placed: ReturnType<typeof placeLayers>
  texts: ReturnType<typeof placeTexts>
} {
  const laneScenes = new Set<ScenePlan>()
  const placed = placeLayers({ ...project, arrangement }, arrangement)
  const texts = placeTexts({ ...project, arrangement }, arrangement)
  const hasOverlays = placed.length > 0 || texts.length > 0
  const compose = { composites: 1, cached: 0, layoutMpf: 0, inMpf: 0, encodeMpf: 0, panelFrames: 0, passes: 0, frameMpf: 0 }
  const px = (W * H) / 1e6
  const frameCost = (sc: ScenePlan): number => px * lookCost(sc.scene.frameLook)
  // A media background is one more full-size input decoded and laid under the panels.
  const lanePx = (sc: ScenePlan): number => sc.lanes.reduce((n, p) => n + (p.segments[0] ? p.segments[0].look.cw * p.segments[0].look.ch : 0), 0) / 1e6 + (sc.bg ? px : 0)
  const inputsOf = (sc: ScenePlan): number => sc.lanes.length + (sc.bg ? 1 : 0)
  let joinedMpf = 0
  // Picture-stream cache (3514na): the same file name the export uses. Overlays are keyed by their drawn images, which
  // only the export makes, so with overlays this can't be checked here and the full render is planned (never a false remux).
  let picture: BatchWorkload['picture']
  if (pictureStreamPlanWorthy({ keepsPicture: keepsPicture(fmt, !!ctx.parts), sceneCount: arrangement.scenes.length, hasOverlays, hasCut: !!cut })) {
    const name = hasOverlays
      ? null
      : arrangement.scenes.length === 1
        ? pictureFileOf('single', [sceneKeyOf(scenes[0], s, W, H, segmentCacheTag(ctx.finalEncoder, hdrOf(s)) || 'x264', fmt)], null, cut, outFrames, s, fmt, ctx.finalEncoder)
        : pictureFileOf('scenes', compositePlan(arrangement, scenes, s, fmt, ctx.finalEncoder).map((c) => path.basename(c.file)), null, cut, outFrames, s, fmt, ctx.finalEncoder)
    picture = pictureCacheStatus(name, !!(name && have(name)))
    if (name && picture === 'new') ctx.produced.add(name)
  }
  if (picture === 'cached') {
    // A remux: no panel stream joined, nothing composed or encoded; the picture is copied with the sound.
    compose.composites = 0
    joinedMpf = outFrames * px
  } else if (arrangement.scenes.length === 1) {
    const sc = scenes[0]
    laneScenes.add(sc)
    const frames = cut ? cut.f1 : montageFrames
    compose.passes = 1
    compose.layoutMpf = frames * px
    compose.inMpf = frames * lanePx(sc)
    compose.encodeMpf = outFrames * px
    compose.panelFrames = frames * inputsOf(sc)
    compose.frameMpf = frames * frameCost(sc)
  } else {
    const plans = compositePlan(arrangement, scenes, s, fmt, ctx.finalEncoder)
    compose.composites = plans.length
    for (const c of plans) {
      joinedMpf += c.frames * px
      if (have(c.file)) {
        compose.cached++
        continue
      }
      ctx.produced.add(path.basename(c.file))
      const involved = c.join ? [c.join.prev, c.scene] : [c.scene]
      for (const sc of involved) laneScenes.add(sc)
      compose.passes++
      compose.layoutMpf += c.frames * px
      compose.encodeMpf += c.frames * px
      compose.inMpf += c.frames * involved.reduce((n, sc) => n + lanePx(sc), 0)
      compose.panelFrames += c.frames * involved.reduce((n, sc) => n + inputsOf(sc), 0)
      compose.frameMpf += c.frames * involved.reduce((n, sc) => n + frameCost(sc), 0)
    }
  }
  return { compose, picture, laneScenes, joinedMpf, hasOverlays, placed, texts }
}

/** Panel-stream join counts for scenes that are composed now. */
function describeLaneWorkload(
  laneScenes: Set<ScenePlan>,
  kinds: Map<Segment, SegKind>,
  ctx: DescribeContext,
  have: (file: string) => boolean
): BatchWorkload['lanes'] {
  const laneMpf = Object.fromEntries(SEG_KINDS.map((k) => [k, 0])) as Record<SegKind, number>
  let laneFiles = 0
  let laneEntries = 0
  let maxSegments = 0
  let maxMpf = 0
  for (const sc of laneScenes) {
    if (sc.bg && sc.bg.pieces.length > 1 && !have(sc.bg.file)) {
      // Its pieces are joined like a panel stream.
      ctx.produced.add(path.basename(sc.bg.file))
      laneFiles++
      laneEntries += sc.bg.pieces.length
    }
    for (const p of sc.lanes) {
      laneFiles++
      laneEntries += p.segments.length
      maxSegments = Math.max(maxSegments, p.segments.length)
      let m = 0
      for (const g of p.segments) {
        const k = kinds.get(g) ?? segKind(g)
        laneMpf[k] += segMpf(g)
        m += segMpf(g)
      }
      maxMpf = Math.max(maxMpf, m)
    }
  }
  return { files: laneFiles, entries: laneEntries, mpfByKind: laneMpf, maxSegments, maxMpf }
}

/** Sound plan: legacy track mix vs full event mix (same decision as renderBatch). */
function describeAudioWorkload(
  project: Project,
  arrangement: Arrangement,
  byId: Map<string, MediaItem>
): BatchWorkload['audio'] {
  let audio: BatchWorkload['audio'] = { mode: 'none', inputs: 0, events: 0, partials: 0, sums: 0, trackSeconds: 0 }
  if (isLegacyMix(project, arrangement)) {
    const tracks = new Map(project.audio.filter((t) => t.duration > 0).map((t) => [t.path, t.duration]))
    if (tracks.size) audio = { mode: 'tracks', inputs: tracks.size, events: project.audio.length, partials: 0, sums: 0, trackSeconds: [...tracks.values()].reduce((a, b) => a + b, 0) }
  } else {
    const events = audioEvents(project, arrangement, byId).filter((e) => e.gain > 0 && e.duration > 0)
    if (events.length) {
      const { partials, sums } = mixTreeCounts(events.length)
      audio = { mode: 'mix', inputs: new Set(events.map((e) => e.path)).size, events: events.length, partials, sums, trackSeconds: 0, measure: !!audioMix(project.render).normalize }
    }
  }
  return audio
}

/** Overlay / text / preset-clip workload for describeBatch. */
function describeOverlayWorkload(
  placed: ReturnType<typeof placeLayers>,
  texts: ReturnType<typeof placeTexts>,
  F: number,
  ctx: DescribeContext,
  have: (file: string) => boolean
): BatchWorkload['overlays'] {
  const tw = textWork(texts)
  const overlayMpf = placed.reduce((n, l) => n + l.box.w * l.box.h * (l.f1 - l.f0), 0) / 1e6 + tw.mpf
  const blendMpf = blendedMpf(placed)
  let presetMpf = 0
  for (const l of placed) {
    if (!l.layer.preset) continue
    const name = presetClipName(l.layer.preset, l.box.w, l.box.h, F)
    if (have(name)) continue
    ctx.produced.add(name)
    presetMpf += (l.box.w * l.box.h * presetLoopFrames(l.layer.preset, F)) / 1e6
  }
  return {
    layers: placed.length,
    // Not drawn as a still: moving media, and presets (their loops count in presetMpf, once per look).
    moving: placed.filter((l) => (l.item && l.item.kind !== 'image') || l.layer.preset).length,
    textImages: tw.images,
    mpf: overlayMpf,
    chains: chainCount(placed, F) + tw.chains,
    blendMpf,
    presetMpf
  }
}

/**
 * What one output of an export has to do, from the same plan `renderBatch` follows: which segments
 * and scene composites are new (cache file names compared, nothing decoded), how many pixels each
 * stage reads and writes, and what the sound and overlays involve. Adds the new cache files to
 * `ctx.produced`, so later outputs of the same export count them as reused.
 */
export function describeBatch(project: Project, b: number, range: { start: number; end: number } | undefined, ctx: DescribeContext): BatchWorkload {
  const s = project.render
  const fmt = formatOf(s)
  const arrangement = batchArrangement(project, b)
  const byId = new Map(project.media.map((m) => [m.id, m]))
  const [W, H] = parseResolution(s.resolution)
  const F = s.fps
  const montageFrames = Math.round(arrangement.duration * F)
  const cut = cutFor(montageFrames, F, range)
  const outFrames = batchOutFrames(montageFrames, cut)
  const segEnc = segmentEncoderFor(ctx.plan.segmentEncoder, s, ctx.finalEncoder, W * H)
  const scenes = arrangement.scenes.map((_, i) => planScene(arrangement, i, project, ctx.signatures, ctx.colors, segmentCacheTag(segEnc, hdrOf(s)), byId))
  const have = (file: string): boolean => {
    const name = path.basename(file)
    return ctx.cacheNames.has(name) || ctx.produced.has(name)
  }

  const { unique, kinds, work, allMpf, cached, shared, padMpf } = describeSegmentInventory(scenes, ctx, W, H, have)
  const { fresh, codecs, blurred, filtered, filterMpf, hdrMpf, shapedMpf, maskMpf } = work
  const backgrounds = describeBackgroundWorkload(scenes, ctx, W, H, F, padMpf, have)
  const { compose, picture, laneScenes, joinedMpf, hasOverlays, placed, texts } = describeComposeWorkload(
    project, arrangement, scenes, s, fmt, ctx, W, H, montageFrames, outFrames, cut, have
  )
  const lanes = describeLaneWorkload(laneScenes, kinds, ctx, have)
  const audio = describeAudioWorkload(project, arrangement, byId)
  const overlays = describeOverlayWorkload(placed, texts, F, ctx, have)
  // Inserted scenes with panels of their own count like scenes (plan §6).
  const content = arrangement.scenes.filter((x) => !x.card || x.panels.length)
  return {
    label: ctx.label,
    W,
    H,
    fps: F,
    outFrames,
    montageFrames,
    format: fmt.id,
    container: fmt.container,
    video: fmt.video,
    ...audioWork(s),
    quality: s.quality ?? 'standard',
    segEncoder: segEnc.kind,
    finalEncoder: ctx.finalEncoder.kind,
    scenes: arrangement.scenes.length,
    multiScene: arrangement.scenes.length > 1,
    // Hidden panels aren't decoded.
    panels: Math.max(1, ...content.map((x) => shownPanelCount(x.panels))),
    streams: Math.max(1, ...scenes.map((sc) => sc.lanes.length)),
    segments: { total: unique.size, cached, shared, fresh, blurred, filtered, filterMpf, ...(hdrMpf ? { hdrMpf } : {}), shapedMpf, maskMpf, codecs, allMpf },
    lanes,
    compose,
    final: batchFinalMode({
      pictureCached: picture === 'cached',
      sceneCount: arrangement.scenes.length,
      hasOverlays,
      hasCut: !!cut,
      hasParts: !!ctx.parts
    }),
    ...(ctx.parts ? { parts: ctx.parts } : {}),
    joinedMpf,
    overlays,
    ...(backgrounds.segments ? { backgrounds } : {}),
    audio,
    ...(picture ? { picture } : {})
  }
}

export interface SampleResult {
  stats: BatchStats
  /** Montage seconds the sample covered. */
  seconds: number
  segments: { fresh: number; cached: number }
  /** Cache files the sample wrote. */
  made: string[]
}

/** New clip segments a sample prepares at most; past this, it covers fewer seconds. */
const SAMPLE_SEGMENTS = 24

/**
 * A short sample of one output at its real settings: the clip segments behind the first few seconds
 * of the first scene with clips are prepared with the planned encoder and workers (into the render
 * cache, where the export reuses them), joined into short panel streams in a work folder, then laid
 * out and encoded with the export's final encoder and quality. Sources and project are only read;
 * the work folder is removed afterwards.
 */
export async function sampleBatch(
  project: Project,
  b: number,
  plan: Budget,
  signatures: Map<string, string>,
  colors: Map<string, ColorInfo>,
  codecOf: (file: string) => string | undefined,
  signal: AbortSignal,
  onProgress: (step: string, fraction: number) => void,
  /** Protected content: clips and the work folder go into this restricted folder (see `renderDirs`). */
  privateDir?: string
): Promise<SampleResult> {
  const s = project.render
  const fmt = formatOf(s)
  const F = s.fps
  const [W, H] = parseResolution(s.resolution)
  const arrangement = batchArrangement(project, b)
  const byId = new Map(project.media.map((m) => [m.id, m]))
  // The first scene that decodes something (scenes whose panels are all hidden decode nothing).
  const index = arrangement.scenes.findIndex((x) => !x.card && shownPanelCount(x.panels) > 0)
  if (index < 0) throw new Error('There is nothing to sample: no scene has clips.')
  const segEnc = segmentEncoderFor(plan.segmentEncoder, s, plan.encoder, W * H)
  const dirs = renderDirs({ cache: renderCacheDir(), work: () => makeWorkDir('sample') }, privateDir)
  await mkdir(dirs.cache, { recursive: true })
  // The sample times clips and composition; a media background is left out (the estimate costs it from the plan).
  const sc = planScene(arrangement, index, project, signatures, colors, segmentCacheTag(segEnc, hdrOf(s)), byId, dirs.cache, false)
  if (!sc.lanes.length || sc.frames <= 0) throw new Error('There is nothing to sample: the first scene is empty.')
  const cached = async (g: Segment): Promise<boolean> => ((await stat(g.file).catch(() => null))?.size ?? 0) > MIN_SEGMENT_BYTES

  /** The segments each stream needs for its first `f1` frames (after its offset), handles included. */
  const cover = async (f1: number): Promise<{ lanes: Map<LanePlan, Segment[]>; todo: Segment[]; reused: Segment[] }> => {
    const lanes = new Map<LanePlan, Segment[]>()
    const unique = new Map<string, Segment>()
    for (const p of sc.lanes) {
      const offset = Math.max(...sc.timeline.lanes.filter((l) => (sc.owner.get(l.panel) ?? l.panel) === p.lane.panel).map((l) => Math.round(l.offset * F)), 0)
      const list: Segment[] = []
      let n = 0
      for (const g of p.segments) {
        if (n >= offset + f1) break
        list.push(g)
        n += g.frames
        if (!unique.has(g.key)) unique.set(g.key, g)
      }
      lanes.set(p, list)
    }
    for (const g of [...unique.values()]) {
      if (!g.join || (await cached(g))) continue
      for (const h of [g.join.a, g.join.b]) if (!unique.has(h.key)) unique.set(h.key, h)
    }
    const todo: Segment[] = []
    const reused: Segment[] = []
    for (const g of unique.values()) (await cached(g) ? reused : todo).push(g)
    return { lanes, todo, reused }
  }
  let f1 = Math.min(sc.frames, Math.round(3 * F))
  let picked = await cover(f1)
  while (picked.todo.length > SAMPLE_SEGMENTS && f1 > F) {
    f1 = Math.max(F, Math.round(f1 / 2))
    picked = await cover(f1)
  }
  if (signal.aborted) throw new Error('cancelled')

  const work = freshWork()
  for (const g of picked.todo) countFresh(work, g, codecOf)
  const allMpf = Object.fromEntries(SEG_KINDS.map((k) => [k, 0])) as Record<SegKind, number>
  for (const g of [...picked.todo, ...picked.reused]) allMpf[segKind(g)] += segMpf(g)
  const laneMpf = Object.fromEntries(SEG_KINDS.map((k) => [k, 0])) as Record<SegKind, number>
  let entries = 0
  let maxSegments = 0
  let maxMpf = 0
  for (const list of picked.lanes.values()) {
    entries += list.length
    maxSegments = Math.max(maxSegments, list.length)
    let m = 0
    for (const g of list) {
      laneMpf[segKind(g)] += segMpf(g)
      m += segMpf(g)
    }
    maxMpf = Math.max(maxMpf, m)
  }
  const finalEnc = await formatEncoder(fmt, plan.encoder, s.resolution, hdrOf(s))
  const px = (W * H) / 1e6
  const lanePx = sc.lanes.reduce((n, p) => n + (p.segments[0] ? p.segments[0].look.cw * p.segments[0].look.ch : 0), 0) / 1e6
  const content = arrangement.scenes.filter((x) => !x.card || x.panels.length)
  const workload: BatchWorkload = {
    label: 'sample',
    W,
    H,
    fps: F,
    outFrames: f1,
    montageFrames: f1,
    format: fmt.id,
    container: fmt.container,
    video: fmt.video,
    ...audioWork(s),
    quality: s.quality ?? 'standard',
    segEncoder: segEnc.kind,
    finalEncoder: finalEnc.kind,
    scenes: 1,
    multiScene: false,
    panels: Math.max(1, ...content.map((x) => shownPanelCount(x.panels))),
    streams: sc.lanes.length,
    segments: {
      total: picked.todo.length + picked.reused.length,
      cached: picked.reused.length,
      shared: 0,
      fresh: work.fresh,
      blurred: work.blurred,
      filtered: work.filtered,
      filterMpf: work.filterMpf,
      ...(work.hdrMpf ? { hdrMpf: work.hdrMpf } : {}),
      shapedMpf: work.shapedMpf,
      maskMpf: work.maskMpf,
      codecs: work.codecs,
      allMpf
    },
    lanes: { files: sc.lanes.length, entries, mpfByKind: laneMpf, maxSegments, maxMpf },
    compose: { composites: 1, cached: 0, layoutMpf: f1 * px, inMpf: f1 * lanePx, encodeMpf: f1 * px, panelFrames: f1 * sc.lanes.length, passes: 1 },
    final: 'single',
    joinedMpf: 0,
    overlays: { layers: 0, moving: 0, textImages: 0, mpf: 0 },
    audio: { mode: 'none', inputs: 0, events: 0, partials: 0, sums: 0, trackSeconds: 0 }
  }
  const stats: BatchStats = { workload, ms: {}, fellBack: [], segmentBytes: 0, compositeBytes: 0, outputBytes: 0, workBytes: 0 }
  const made: string[] = []

  // Preparation: the same encoder, workers and resource claims as the export.
  const todo = [...picked.todo].sort((x, y) => Number(!!x.join) - Number(!!y.join))
  const hw = segEnc.kind !== 'x264'
  const biggest = Math.max(1, ...todo.map((g) => g.look.cw * g.look.ch))
  const segThreads = hw
    ? biggest >= HW_SEGMENT_PANEL_PX
      ? plan.threadsPerSegment
      : Math.min(2, plan.threadsPerSegment)
    : plan.threadsPerSegment
  const want: Want = {
    lane: 'segment',
    priority: 'background',
    threads: segThreads,
    memMB: 100 + Math.round((biggest * 80) / 1048576),
    gpu: hw ? `${segEnc.kind}:${segEnc.device}` : null,
    gpuMemMB: 200
  }
  const firstJoin = todo.findIndex((g) => g.join)
  let clipsLeft = firstJoin < 0 ? todo.length : firstJoin
  let next = 0
  let done = 0
  let failure: Error | null = null
  const stop = new AbortController()
  const onAbort = (): void => stop.abort()
  signal.addEventListener('abort', onAbort, { once: true })
  onProgress('Preparing clips', 0)
  let t0 = Date.now()
  try {
    await Promise.all(
      Array.from({ length: Math.min(Math.max(1, plan.segmentWorkers), todo.length) }, async () => {
        while (next < todo.length && !stop.signal.aborted) {
          if (todo[next].join && clipsLeft > 0) {
            await new Promise((r) => setTimeout(r, 50))
            continue
          }
          const g = todo[next++]
          try {
            await scheduler.run(want, () => encodeSegment(g, s, segEnc, want.threads!, stop.signal), stop.signal)
            made.push(g.file)
            if (!g.join) clipsLeft--
            stats.segmentBytes += (await stat(g.file).catch(() => null))?.size ?? 0
            onProgress('Preparing clips', (++done / todo.length) * 0.6)
          } catch (err) {
            if (!failure && (err as Error).message !== 'cancelled') failure = err as Error
            stop.abort()
          }
        }
      })
    )
  } finally {
    signal.removeEventListener('abort', onAbort)
  }
  if (signal.aborted) throw new Error('cancelled')
  if (failure) throw failure
  stats.ms.prepare = Date.now() - t0

  const dir = await dirs.work()
  try {
    onProgress('Joining panel streams', 0.6)
    t0 = Date.now()
    const laneFiles = new Map<number, string>()
    for (const [p, list] of picked.lanes) {
      const name = `lane_${p.lane.panel}`
      const file = path.join(dir, `${name}${segmentExt()}`)
      await concatCopy(list.map((g) => g.file), file, dir, name, signal)
      laneFiles.set(p.lane.panel, file)
    }
    // A few short streams say nothing about joining thousands of clips, so that time isn't kept.

    onProgress('Laying out and encoding', 0.7)
    const out = path.join(dir, `sample${fmt.ext}`)
    const ewant: Want = { lane: 'encode', priority: 'background', threads: plan.composeThreads, memMB: 300 + Math.round((W * H * 120) / 1048576), gpu: finalEnc.kind !== 'x264' ? `${finalEnc.kind}:${finalEnc.device}` : null, gpuMemMB: 500 }
    const outLen = f1 / F
    /** When the first frames came out: what follows is the per-frame speed, without FFmpeg's start-up. */
    let first: { at: number; t: number } | null = null
    await scheduler.run(
      ewant,
      () => {
        t0 = Date.now()
        // Progress ten times a second, so the start of the frame flow is timed closely.
        return runFfmpeg(['-stats_period', '0.1', ...composeArgs(sc, laneFiles, null, s, out, finalEnc, ewant.threads!, false, undefined, null, f1 < sc.frames ? { f0: 0, f1 } : undefined)], {
          signal,
          onTime: (t) => {
            if (!first && t > 0) first = { at: Date.now(), t }
            onProgress('Laying out and encoding', 0.7 + (Math.min(t, outLen) / outLen) * 0.3)
          }
        })
      },
      signal
    )
    const end = Date.now()
    stats.ms.compose = end - t0
    const f = first as { at: number; t: number } | null
    if (f && f.t < outLen * 0.5) stats.steady = { compose: ((end - f.at) * outLen) / (outLen - f.t) }
    stats.outputBytes = (await stat(out).catch(() => null))?.size ?? 0
    stats.workBytes = await dirBytes(dir)
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {})
  }
  return { stats, seconds: f1 / F, segments: { fresh: todo.length, cached: picked.reused.length }, made }
}

/**
 * The arrangement a batch video uses: the project's own (what the preview shows) for the first,
 * then seed + batch for the rest, shuffled per video when that option is on.
 */
export function batchArrangement(project: Project, b: number): Arrangement {
  return b === 0 ? effectiveArrangement(project, flattenCompounds(project)) : effectiveArrangement(project, generateArrangement(project, { batch: b }), b)
}

/** Rough bytes for the disk check: segments + panel streams in the cache/work area, plus the final file. */
export function estimateBytes(project: Project, arrangement: Arrangement = project.arrangement): { work: number; output: number } {
  const s = project.render
  const [W, H] = parseResolution(s.resolution)
  const pixelsPerSecond = W * H * s.fps
  const output = estimateOutputBytes(formatOf(s), s.quality ?? 'standard', W, H, s.fps, arrangement.duration, true, exportAudio(s))
  let work = 0
  const bpp = segmentBitsPerPixel(hdrOf(s))
  for (const scene of arrangement.scenes) {
    const laneSeconds = scene.panels.reduce((n, p) => n + p.length, 0)
    work += ((laneSeconds * pixelsPerSecond * bpp) / 8 / Math.max(1, scene.panels.length)) * 2
    // A media background: one full-size segment of the scene (twice when joined from pieces).
    if (scene.bg?.length && !singleColorBackground(scene)) work += ((scene.duration * pixelsPerSecond * bpp) / 8) * (scene.bg.length > 1 ? 2 : 1) * (scene.bgLayers?.length ?? 1)
  }
  // Scene composites are kept in the cache too.
  if (arrangement.scenes.length > 1) work += output
  return { work, output: output * Math.max(1, s.batchCount) }
}

/** Copies the timeline markers into a finished file as chapters; a failure only costs the chapters (a warning), never the video. */
async function addChaptersTo(
  file: string,
  chapters: string | null,
  o: { work: string; fmt: ExportFormat; signal: AbortSignal; onWarning?: (message: string) => void; sealed?: SealedTarget }
): Promise<void> {
  if (!chapters) return
  const meta = path.join(o.work, 'chapters.txt')
  const chaptered = partFile(file)
  try {
    await writeFile(meta, chapters)
    const args = (input: string): string[] => ['-i', input, '-i', meta, '-map', '0', '-map_chapters', '1', '-c', 'copy', ...containerArgs(o.fmt), chaptered]
    // A sealed file is read through a loopback stream and the result sealed again: never a plain copy.
    if (o.sealed) await o.sealed.readable(file, (url) => runSealedTo(o.sealed!, args(url), { signal: o.signal }))
    else await runFfmpeg(args(file), { signal: o.signal })
    await rename(chaptered, file)
  } catch (err) {
    await rm(chaptered, { force: true }).catch(() => {})
    if (o.signal.aborted) throw err
    o.onWarning?.('The markers could not be written as chapters; the video is complete without them.')
  }
}

/** The equal parts that lie inside the span being made (none without parts). */
function partsInSpan<P extends { f0: number; f1: number }>(split: P[] | null, span: { f0: number; f1: number } | null): P[] {
  return split && span ? split.filter((p) => p.f0 >= span.f0 && p.f1 <= span.f1) : []
}

/** Removes the unfinished `.part` files of a stopped or failed export (never an error). */
async function removeUnfinished(files: string[]): Promise<void> {
  for (const f of files) await rm(f, { force: true }).catch(() => {})
}

/** The file the pipeline writes: the lossless intermediate in the work folder for a JPEG 2000 master, else the `.part` of the output. */
const pipelineFile = (work: string, outFile: string, j2k: unknown): string => (j2k ? path.join(work, 'j2k-intermediate.mov') : partFile(outFile))

/** Makes the JPEG 2000 master from the checked intermediate, then removes the intermediate; returns the master's size in bytes. */
async function finishJ2kMaster(
  part: string,
  outFile: string,
  j2k: NonNullable<ReturnType<typeof cleanJ2k>>,
  /** Gives FFmpeg something it can read: the file itself, or a loopback stream of a sealed one. */
  readable: <T>(file: string, fn: (input: string) => Promise<T>) => Promise<T>,
  opts: Parameters<typeof writeJ2kMaster>[3]
): Promise<number> {
  const bytes = await readable(part, (input) => writeJ2kMaster(input, outFile, j2k, opts))
  await rm(part, { force: true }).catch(() => {})
  return bytes
}

/** The JPEG 2000 master options for this run (null for any other format); refuses requests the master can't do (parts, versions). */
function j2kForRun(fmt: ExportFormat, hooks: BatchHooks): ReturnType<typeof cleanJ2k> | null {
  const parts = hooks.parts?.length
  const refusal = j2kRequestProblem(fmt, { scope: 'full', split: parts ? { mode: 'equal', count: parts, over: 'all' } : undefined, versions: hooks.versions?.map((v) => v.variant) })
  if (refusal) throw new Error(refusal)
  return fmt.video === 'jpeg2000' ? cleanJ2k(hooks.j2k) : null
}

/**
 * Renders one video of a (possibly batch) render job. Writes `*.part.mp4`, validates, then renames.
 * A single scene is laid out and encoded in one pass, with the music. Several scenes (automatic
 * layouts) are each composed into a cached picture-only file, joined without re-encoding, and then
 * given the music.
 */
/** Equal-part span / range / cut for one renderBatch call (`done: true` = nothing left to write). */
function renderBatchWindow(
  s: RenderSettings,
  totalFrames0: number,
  total: number,
  hooks: BatchHooks
): {
  done: boolean
  split: { f0: number; f1: number; out: string; done: boolean; index: number }[] | null
  span: { f0: number; f1: number } | null
  spanParts: { f0: number; f1: number; out: string; done: boolean; index: number }[]
  range: { start: number; end: number } | undefined
  cut: Cut | undefined
  outLen: number
  audioRange: { start: number; end: number } | undefined
} {
  const split = hooks.parts?.length ? hooks.parts.map((p, index) => ({ ...p, index })) : null
  const unfinished = split?.filter((p) => !p.done) ?? []
  if (split && !unfinished.length) {
    return { done: true, split, span: null, spanParts: [], range: undefined, cut: undefined, outLen: 0, audioRange: undefined }
  }
  /** Equal parts: frames from the first unfinished part to the end of the last, and the parts in them. */
  const span = split ? { f0: unfinished[0].f0, f1: unfinished[unfinished.length - 1].f1 } : null
  if (span && span.f1 > totalFrames0) throw new Error('The parts no longer fit the montage (its length changed).')
  const spanParts = partsInSpan(split, span)
  const range = span ? { start: span.f0 / s.fps, end: span.f1 / s.fps } : hooks.range
  const cut = cutFor(totalFrames0, s.fps, range)
  /** Seconds that go into the file. */
  const outLen = cut ? (cut.f1 - cut.f0) / s.fps : total
  const audioRange = cut ? { start: cut.f0 / s.fps, end: cut.f1 / s.fps } : undefined
  return { done: false, split, span, spanParts, range, cut, outLen, audioRange }
}

/**
 * The finished sound of one video: the project mix (plus the Music Video music, when it is mixed) and the audio args
 * every compose that muxes it uses. Sealed mixes are pushed to `sealedAudioFiles` for removal at the end of the run.
 */
async function mixRunAudio(o: {
  project: Project
  project0: Project
  arrangement: Arrangement
  b: number
  total: number
  split: boolean
  audioRange: { start: number; end: number } | undefined
  work: string
  signal: AbortSignal
  hooks: BatchHooks
  sealedAudioFiles: string[]
}) {
  const { project, project0, arrangement, b, total, audioRange, work, signal, hooks, sealedAudioFiles } = o
  const s = project.render
  const audioQ = exportAudio(s)
  const F32: AudioQuality = { codec: 'pcm', depth: 32 }
  // Equal parts: the sound is mixed once in 32-bit float and each part's samples are encoded on their own.
  const mixQ: AudioQuality = o.split ? F32 : audioQ
  const sealAudio = (!!hooks.privateDir || readsProtectedContent(project0)) && (await mmencWriteUsable(FFMPEG))
  // Lossy mix (AAC/Opus): sealed as float PCM when the result is proven equal for this container (`sealedLossyOk`), else a plain encoded audio.*.
  const sealMixFor = (q: AudioQuality): boolean => sealAudio && (!!sealedAudioExt(q.codec) || sealedLossyOk(q.codec, formatOf(s).container))
  const sealMix = sealMixFor(mixQ)
  // Music Video (dark): the music lanes rendered by the audio service are summed with the finished video mix (renderCombinedMix.ts).
  const musicSection = combinedMusicSection(project0)
  const musicWay = combinedMusicDecision({ flag: COMBINED_EXPORT_MIX, batch: b, hasMusic: !!musicSection, hasHook: !!hooks.combinedMusic })
  if (musicWay === 'warn') hooks.onWarning?.(MUSIC_NOT_MIXED)
  const musicPlan = musicWay === 'mix' ? planCombinedMusic(audioRange ?? { start: 0, end: total }, musicSection!.sampleRate, musicSection!.sync) : null
  // With music the video mix stays 32-bit float (after its master, before encoding): the sum is encoded once.
  const videoQ = musicPlan ? F32 : mixQ
  const videoSeal = musicPlan ? sealMixFor(F32) : sealMix
  const videoMix = isLegacyMix(project, arrangement)
    ? await renderAudio(project.audio, s, total, work, signal, videoQ, audioRange, sealAudio, videoSeal)
    : await mixAudio(project, arrangement, total, work, signal, hooks.onWarning, videoQ, audioRange, sealAudio, videoSeal)
  if (videoMix && sealAudio) sealedAudioFiles.push(videoMix)
  let combined: string | null = null
  if (musicPlan) {
    const music = await hooks.combinedMusic!({ sampleRate: musicPlan.sampleRate, startSample: musicPlan.startSample, lengthSamples: musicPlan.lengthSamples, sealed: sealAudio, dir: work, signal })
    combined = await combineMix({ video: videoMix, music, plan: musicPlan, quality: mixQ, work, signal, sealed: sealAudio, sealedMix: sealMix, onWarning: hooks.onWarning })
    if (sealAudio) sealedAudioFiles.push(combined)
  }
  const audioFile = combined ?? videoMix
  // A sealed lossy mix is float PCM (never an encoded plain file): every compose that muxes it encodes it with the export's audio settings.
  const audioCodec = audioFile && sealMix && !sealedAudioExt(mixQ.codec) ? audioEncodeArgs(mixQ, MIX_SOURCE) : COPY_AUDIO
  return { audioQ, audioFile, audioCodec }
}

/** What a run leaves behind is removed: an unfinished file under the part name, sealed scratch files and the work folder. */
async function cleanupRenderRun(o: {
  finished: boolean
  part: string
  versionParts: string[]
  scratchJ2k: boolean
  sealedFiles: string[]
  work: string
}): Promise<void> {
  if (!o.finished) await removeUnfinished([o.part, ...o.versionParts])
  if (o.scratchJ2k) await scratchRemove(o.part)
  for (const f of o.sealedFiles) await scratchRemove(f)
  await rm(o.work, { recursive: true, force: true }).catch(() => {})
}

/** Disk / beforeStart gate and optional describeBatch workload for stats. */
async function renderBatchStartGate(opts: {
  project: Project
  b: number
  outFile: string
  hooks: BatchHooks
  arrangement: Arrangement
  s: RenderSettings
  fmt: ExportFormat
  dirs: ReturnType<typeof renderDirs>
  split: { length: number } | null
  spanParts: { length: number }
  range: { start: number; end: number } | undefined
  plan: Budget
}): Promise<BatchStats | null> {
  const { project, b, outFile, hooks, arrangement, s, fmt, dirs, split, spanParts, range, plan } = opts
  let workload: BatchWorkload | null = null
  if (hooks.beforeStart || hooks.onStats) {
    const cacheNames = new Set(await readdir(dirs.cache).catch(() => [] as string[]))
    const codecs = await metaCodecs()
    workload = describeBatch(project, b, range, {
      label: split ? `${spanParts.length} parts` : path.basename(outFile),
      parts: split ? spanParts.length : undefined,
      signatures: hooks.signatures,
      colors: hooks.colors,
      cacheNames,
      produced: new Set(),
      plan,
      finalEncoder: formatEncoderNow(fmt, plan.encoder, s.resolution, hdrOf(s)).encoder,
      codecOf: codecs
    })
  }
  if (hooks.beforeStart) await hooks.beforeStart(workload!)
  else {
    const est = estimateBytes({ ...project, render: { ...s, batchCount: 1 } }, arrangement)
    const space = await checkSpace([
      { dir: dirs.cache, bytes: est.work },
      { dir: path.dirname(outFile), bytes: est.output }
    ])
    if (space) throw new Error(space)
  }
  return workload ? { workload, ms: {}, fellBack: [], segmentBytes: 0, compositeBytes: 0, outputBytes: 0, workBytes: 0 } : null
}

/** The extra versions of a run, and whether only they are made (resume); throws when the run can't make versions. */
function checkRunVersions(hooks: BatchHooks, split: boolean, sceneCount: number): { versions: NonNullable<BatchHooks['versions']>; skipMain: boolean } {
  const versions = hooks.versions ?? []
  if (!versionsAllowed(versions.length, split, sceneCount)) {
    throw new Error('Several versions of one picture are made only for single-scene montages without equal parts.')
  }
  return { versions, skipMain: !!hooks.skipMain && versions.length > 0 }
}

/** Creates the cache folder and marks every output folder (main file and versions). */
async function prepareOutputDirs(cacheDir: string, outFile: string, versions: { out: string }[]): Promise<void> {
  await mkdir(cacheDir, { recursive: true })
  await markOutputDir(path.dirname(outFile))
  for (const d of new Set(versions.map((v) => path.dirname(v.out)))) if (d !== path.dirname(outFile)) await markOutputDir(d)
}

/** Every file under `dir`, recursively (absolute paths). */
async function filesUnder(dir: string): Promise<string[]> {
  const out: string[] = []
  for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const f = path.resolve(dir, e.name)
    if (e.isDirectory()) out.push(...(await filesUnder(f)))
    else out.push(f)
  }
  return out
}

/**
 * The run's output file and its routing. A JPEG 2000 master of protected content has a sealed scratch file as its lossless
 * intermediate (SECURITY.md, "Sealed scratch"), never plain; `hooks.privateDir` is set by the job for any export that reads
 * protected content. Sealed output (design NO-PLAINTEXT-ON-DISK 3.2): every file written next to `outFile` (the finished file,
 * versions, parts) goes through the sealed writer; scratch inside `work`/the cache stays as it is (restricted when protected).
 */
async function runOutputSetup(o: { j2k: ReturnType<typeof j2kForRun>; protectedRun: boolean; hooks: BatchHooks; work: string; outFile: string }) {
  const { j2k, protectedRun, hooks, work, outFile } = o
  const scratchJ2k = !!j2k && protectedRun
  const part = scratchJ2k ? await scratchPath('.mov') : pipelineFile(work, outFile, j2k)
  const sealing = hooks.sealed && !j2k && canSeal(outFile) ? hooks.sealed : undefined
  if (hooks.sealed && !sealing) hooks.onWarning?.('This format needs a seekable file, so it is written to the protected folder\'s restricted staging first and sealed when it is added.')
  const plainRun = (a: string[], ro: RunOptions): Promise<void> => runFfmpeg(a, ro)
  const route = scratchJ2k ? scratchRouting(part, work, plainRun) : sealing ? sealedRouting(sealing, path.dirname(outFile), work, plainRun) : null
  return { scratchJ2k, part, sealing, route }
}

/** The overlays (burn-in, graphics, Music Video picture modulation) and the part of the picture key they contribute. */
async function prepareRunOverlays(o: {
  project: Project
  project0: Project
  arrangement: Arrangement
  b: number
  totalFrames0: number
  cut: Cut | undefined
  hooks: BatchHooks
  work: string
  W: number
  H: number
  signal: AbortSignal
  pictureOn: boolean
}) {
  const { project, project0, arrangement, b, totalFrames0, cut, hooks, work, W, H, signal, pictureOn } = o
  const s = project.render
  const workBefore = pictureOn ? new Set(await filesUnder(work)) : null
  // Music Video: music-driven whole-picture modulation goes after the overlays (the edited timeline only, like the music mix).
  const pictureTracks = b === 0 ? pictureModulation(combinedMusicSection(project0), s.fps, totalFrames0) : null
  const pictureMod = pictureTracks ? outputKeys(pictureTracks) : undefined
  // M5: modulation simplified to fit the key cap is said, never silent (lanes and the whole picture share one map).
  if (pictureTracks && simplifiedTracks(pictureTracks).length) hooks.onWarning?.(VISUAL_MOD_SIMPLIFIED_NOTICE)
  // LAY-masks: preview/export differences (polygon/Bezier, animated mask values) are said, never silent.
  for (const n of arrangementMaskExportNotices(arrangement)) hooks.onWarning?.(n)
  const cut0 = cut ? cut.f0 : 0
  const burnFrames = cut ? cut.f1 - cut.f0 : totalFrames0
  const burnPlan = await prepareBurnInOverlay(hooks.burnIn, { ...project, arrangement }, work, W, H, burnFrames, cut0, signal)
  const overlays = withBurnInPlan(
    withPictureModulation(await prepareOverlays({ ...project, arrangement }, arrangement, work, signal, hooks.colors), pictureMod, W, H, s.fps),
    burnPlan
  )
  // The overlays' part of the picture key: what they wrote (by content) and what they read (by size + time).
  const overlayKey = workBefore ? await overlaysKey(overlays, work, (await filesUnder(work)).filter((f) => !workBefore.has(f)), mediaStat, hdrOf(s)) : null
  return { overlays, overlayKey }
}

/** Adds `ms` to a stage's time in this run's stats (replaces it unless `add`); nothing when no stats are kept. */
function addStageMs(stats: BatchStats | null, stage: StageId, ms: number, add = false): void {
  if (stats) stats.ms[stage] = (add ? (stats.ms[stage] ?? 0) : 0) + ms
}

/** The single full-frame clip the run can encode straight from its source, or null when the run may not (or can't) go direct. */
function probeDirectClip(conditions: Parameters<typeof mayRenderDirect>[0], probe: () => DirectClip | null): DirectClip | null {
  return mayRenderDirect(conditions) ? probe() : null
}

export async function renderBatch(project0: Project, b: number, outFile: string, hooks: BatchHooks): Promise<void> {
  const project = withJ2kSound(await withSeeThrough(withHdrRun(project0, hooks.colors)))
  const s = project.render
  const { signal } = hooks
  /** JPEG 2000 master: the pipeline's file is a lossless intermediate in the work folder; the master is made from it at the end. */
  const j2k = j2kForRun(formatOf(s), hooks)
  const arrangement = batchArrangement(project, b)
  const byId = new Map(project.media.map((m) => [m.id, m]))
  /** Set by the job for any export that reads protected content (including a password-protected project). */
  const protectedRun = !!hooks.privateDir || readsProtectedContent(project0)
  const sceneCount = arrangement.scenes.length
  const totalFrames0 = Math.round(arrangement.duration * s.fps)
  const total = totalFrames0 / s.fps
  if (total <= 0) throw new Error('Add at least one photo, gif or video first.')
  const fmt = formatOf(s)
  const window = renderBatchWindow(s, totalFrames0, total, hooks)
  if (window.done) return
  const { split, span, spanParts, range, cut, outLen, audioRange } = window
  /**
   * Picture-stream cache (3514na): MP4/MOV outputs that aren't split into equal parts. Never for the benchmark
   * (it times real encodes), nor for protected content without its own private folder. `MM_PICTURE_STREAM=0`
   * turns it off (today's single-pass path, used by the parity check).
   */
  const pictureOn = renderPictureStreamOn({
    keepsPicture: keepsPicture(fmt, !!split),
    onTiming: !!hooks.onTiming,
    referenceOut: !!hooks.referenceOut,
    protectedWithoutPrivate: readsProtectedContent(project0) && !hooks.privateDir
  })
  /** More versions of this picture (3514nb); `sharedDone`: they were written by the main file's compose. */
  const { versions, skipMain } = checkRunVersions(hooks, !!split, sceneCount)
  let sharedDone = false
  /** CM-6: any stored aspectFocus → vertical/square use a separate reframe compose. */
  const reframeActive = arrangementUsesAspectReframe(arrangement)
  const reframeAspectOf = (v: DeliverableVariant): AspectId | null => (reframeActive ? aspectForVariantKind(v.kind) : null)

  const [W, H] = parseResolution(s.resolution)
  const dirs = renderDirs({ cache: renderCacheDir(), work: () => makeWorkDir('render') }, hooks.privateDir)
  await prepareOutputDirs(dirs.cache, outFile, versions)

  const plan = hooks.plan
  const stats = await renderBatchStartGate({ project, b, outFile, hooks, arrangement, s, fmt, dirs, split, spanParts, range, plan })

  let doneFrames = 0
  let segmentsDone = 0
  let segmentsCached = 0
  let segmentsTotal = 0
  let totalFrames = 1
  /** The estimate's stage and how far through it this video is (0..1). */
  let phase: StageId = 'prepare'
  let phaseFraction = 0
  const setPhase = (p: StageId, f: number): void => {
    phase = p
    phaseFraction = Math.max(0, Math.min(1, f))
  }
  const report = (stage: RenderProgress['stage'], local: number, encodeTime = 0): void =>
    hooks.onProgress({
      stage,
      local,
      segmentsDone,
      segmentsTotal,
      segmentsCached,
      encodeTime,
      encodeDuration: outLen,
      phase,
      phaseFraction
    })

  // An MP4 with no frames in it is a few hundred bytes; never reuse one.
  const cachedFile = async (file: string): Promise<boolean> => ((await stat(file).catch(() => null))?.size ?? 0) > MIN_SEGMENT_BYTES
  /** Sealed scratch file of each segment made in this run (see `SegSeal`); `segSeal` is set while the current plan is sealed. */
  const sealedSegments = new Map<string, string>()
  let segSeal: SegSeal | undefined
  // Music Video: music-driven panel lane modulation (the edited timeline only, like the whole-picture pass).
  const laneMod = b === 0 ? laneTracks(pictureModulation(combinedMusicSection(project0), s.fps, totalFrames0)) : new Map<string, VisualModKeys>()
  const planAll = (tag: string): ScenePlan[] =>
    arrangement.scenes.map((_, i) => withLaneModulation(planScene(arrangement, i, project, hooks.signatures, hooks.colors, tag, byId, dirs.cache), laneMod, s.fps))

  /** Sealed scratch file of each background piece/join of this run; `bgSeal` is set while the current plan's backgrounds are sealed. */
  const sealedBackgrounds = new Map<string, string>()
  let bgSeal: BgSeal | undefined
  /** A background file is reusable when cached; a sealed run reuses only its own sealed files (never a plain cache file). */
  const bgCached = async (file: string): Promise<boolean> => (bgSeal ? sealedBackgrounds.has(file) : cachedFile(file))
  /** A background of several pieces is joined once (cached) without re-encoding; one piece is the file itself. */
  const joinBackground = async (bg: BgPlan): Promise<void> => {
    if (bg.pieces.length <= 1 || (await bgCached(bg.file))) return
    if (bgSeal) {
      // Frames equal to the plain copy-join (lossless FFV1 through the concat filter), written sealed.
      const parts = bg.pieces.map((p) => sealedBackgrounds.get(p.file))
      if (parts.some((x) => !x)) throw new Error('sealed background pieces missing')
      sealedBackgrounds.set(bg.file, await sealedConcatFilter(parts as string[], signal))
      return
    }
    const work = await dirs.work()
    const tmp = partFile(bg.file)
    try {
      await rm(tmp, { force: true })
      await concatCopy(bg.pieces.map((p) => p.file), tmp, work, 'bg', signal)
      await rename(tmp, bg.file)
    } finally {
      await rm(work, { recursive: true, force: true }).catch(() => {})
    }
  }

  /** Decides whether segments and backgrounds of a protected run can be sealed scratch files. */
  const decideSeals = async (scenes: ScenePlan[]): Promise<void> => {
    // Protected export: every segment is a sealed scratch file of this run, when all of them can be (no piped stills or
    // masked transitions, lanes short enough for the concat filter); otherwise the segments stay plain restricted cache files.
    segSeal = undefined
    if (protectedRun && (await mmencWriteUsable(FFMPEG))) {
      const ok = scenes.every((sc) =>
        sc.lanes.every(
          (p) =>
            laneSealable(p.segments.length, segmentExt()) &&
            p.segments.length <= SEALED_FILTER_MAX &&
            p.segments.every((g) => {
              const piped = (x: Segment): boolean => x.clip.item?.kind === 'image' && needsImagePipe(x.clip.item.path, x.clip.item.orientation)
              return g.join ? !maskInput(g.join.j, g.look.cw, g.look.ch, s.fps).input && !piped(g.join.a) && !piped(g.join.b) : !piped(g)
            })
        )
      )
      if (ok) segSeal = { files: sealedSegments }
    }
    // Backgrounds are a unit of their own: all sealed, or (documented exception) all plain restricted cache files.
    bgSeal = undefined
    if (protectedRun && (await mmencWriteUsable(FFMPEG)) && laneSealable(1, segmentExt())) {
      const plans = scenes.flatMap((sc) => [...(sc.bg ? [sc.bg] : []), ...sc.pbg.values()])
      if (bgSealable(plans)) bgSeal = { files: sealedBackgrounds }
    }
  }

  /** Reuses cached segments and encodes the rest with a bounded pool of workers. */
  const prepareSegments = async (enc: EncoderRef): Promise<ScenePlan[]> => {
    const scenes = planAll(segmentCacheTag(enc, hdrOf(s)))
    await decideSeals(scenes)
    const unique = new Map<string, Segment>()
    for (const sc of scenes) for (const p of sc.lanes) for (const g of p.segments) if (!unique.has(g.key)) unique.set(g.key, g)
    // An MP4 with no frames in it is a few hundred bytes; never reuse one. A sealed run reuses only its own sealed files.
    const cached = async (g: Segment): Promise<boolean> =>
      segSeal ? sealedSegments.has(g.file) : ((await stat(g.file).catch(() => null))?.size ?? 0) > MIN_SEGMENT_BYTES
    // Transitions are mixed from two handles, which are only needed while the transition isn't cached.
    for (const g of [...unique.values()]) {
      if (!g.join || (await cached(g))) continue
      for (const h of [g.join.a, g.join.b]) if (!unique.has(h.key)) unique.set(h.key, h)
    }
    const allSegments = [...unique.values()]
    totalFrames = allSegments.reduce((n, g) => n + g.frames, 0) || 1
    segmentsTotal = allSegments.length
    doneFrames = segmentsDone = segmentsCached = 0
    const todo: Segment[] = []
    for (const g of allSegments) {
      if (await cached(g)) {
        segmentsDone++
        segmentsCached++
        doneFrames += g.frames
        const now = new Date()
        await utimes(g.file, now, now).catch(() => {})
      } else todo.push(g)
    }
    // Handles before the transitions made from them.
    todo.sort((x, y) => Number(!!x.join) - Number(!!y.join))
    const firstJoin = todo.findIndex((g) => g.join)
    // Background segments of scenes with a media background: pieces not yet in the cache (made before the clips).
    const bgTodo = await backgroundTodo(scenes)
    segmentsTotal += bgTodo.length
    totalFrames += bgTodo.reduce((n, p) => n + p.count, 0)
    const reusedFrames = doneFrames
    const freshFrames = Math.max(1, totalFrames - reusedFrames)
    setPhase('prepare', todo.length ? 0 : 1)
    report('segments', (doneFrames / totalFrames) * 0.8)

    const hw = enc.kind !== 'x264'
    const biggest = Math.max(1, ...allSegments.map((g) => g.look.cw * g.look.ch))
    // At 4K the CPU still decodes and filters while NVENC encodes; keep full thread share (the old cap of 2 starved decode).
    const segThreads = hw
      ? biggest >= HW_SEGMENT_PANEL_PX
        ? plan.threadsPerSegment
        : Math.min(2, plan.threadsPerSegment)
      : plan.threadsPerSegment
    const want: Want = {
      lane: 'segment',
      priority: 'background',
      threads: segThreads,
      memMB: 100 + Math.round((biggest * 80) / 1048576),
      gpu: hw ? `${enc.kind}:${enc.device}` : null,
      gpuMemMB: 200
    }
    // Backgrounds first: slice-padded clips (show-through) read the finished background segment.
    if (bgTodo.length) {
      const bgWant: Want = { ...want, memMB: 100 + Math.round((W * H * 80) / 1048576) }
      const encodeAll = (list: BgPiece[]): Promise<void[]> =>
        mapLimit(
          list,
          Math.max(1, plan.segmentWorkers),
          async (p) => {
            await hooks.waitIfPaused()
            await scheduler.run(bgWant, () => encodeBgPiece(p, project, enc, bgWant.threads!, signal, bgSeal), signal)
            segmentsDone++
            doneFrames += p.count
            if (stats) stats.segmentBytes += (await stat(sealedBackgrounds.get(p.file) ?? p.file).catch(() => null))?.size ?? 0
            setPhase('prepare', (doneFrames - reusedFrames) / freshFrames)
            report('segments', (doneFrames / totalFrames) * 0.8)
          },
          signal
        )
      // Handles before the transitions mixed from them.
      await encodeAll(bgTodo.filter((p) => !p.join && !p.comp))
      await encodeAll(bgTodo.filter((p) => p.join))
      // Stacked layers: each layer's pieces are joined into its file, then laid over each other.
      const stacks = bgTodo.filter((p) => p.comp)
      if (stacks.length) {
        for (const pl of stackLayers(stacks.map((p) => ({ key: p.key, file: p.file, frames: p.count, pieces: [p] })))) await joinBackground(pl)
        await encodeAll(stacks)
      }
    }
    const padded = new Set(todo.filter((g) => g.pad).map((g) => g.pad!.file))
    if (bgSeal) {
      // Sealed: every background is joined now and the plans (and the pads that read them) point at the sealed files.
      const seal = (file: string): string => sealedBackgrounds.get(file) ?? file
      for (const sc of scenes) {
        for (const pl of [...(sc.bg ? [sc.bg] : []), ...sc.pbg.values()]) await joinBackground(pl)
        if (sc.bg) sc.bg = { ...sc.bg, file: seal(sc.bg.file) }
        for (const [k, pl] of sc.pbg) sc.pbg.set(k, { ...pl, file: seal(pl.file) })
      }
      for (const g of allSegments) for (const x of [g, g.join?.a, g.join?.b]) if (x?.pad) x.pad = { ...x.pad, file: seal(x.pad.file) }
    } else for (const sc of scenes) if (sc.bg && padded.has(sc.bg.file)) await joinBackground(sc.bg)
    // One failure stops the remaining segment encodes instead of letting them run on.
    const stop = new AbortController()
    const onAbort = (): void => stop.abort()
    signal.addEventListener('abort', onAbort, { once: true })
    let failure: { seg: Segment; err: Error } | null = null
    let next = 0
    // Transitions wait until every clip segment (their handles among them) is written.
    let clipsLeft = firstJoin < 0 ? todo.length : firstJoin
    try {
      await Promise.all(
        Array.from({ length: Math.min(Math.max(1, plan.segmentWorkers), todo.length) }, async () => {
          while (next < todo.length && !stop.signal.aborted) {
            if (todo[next].join && clipsLeft > 0) {
              await new Promise((r) => setTimeout(r, 50))
              continue
            }
            const g = todo[next++]
            await hooks.waitIfPaused()
            if (stop.signal.aborted) return
            try {
              await scheduler.run(want, () => encodeSegment(g, s, enc, want.threads!, stop.signal, segSeal), stop.signal)
              segmentsDone++
              doneFrames += g.frames
              if (!g.join) clipsLeft--
              if (stats) stats.segmentBytes += (await stat(g.file).catch(() => null))?.size ?? 0
              setPhase('prepare', (doneFrames - reusedFrames) / freshFrames)
              report('segments', (doneFrames / totalFrames) * 0.8)
            } catch (err) {
              if (!failure && (err as Error).message !== 'cancelled') failure = { seg: g, err: err as Error }
              stop.abort()
            }
          }
        })
      )
    } finally {
      signal.removeEventListener('abort', onAbort)
    }
    if (signal.aborted) throw new Error('cancelled')
    if (failure) throw Object.assign((failure as { err: Error }).err, { segment: (failure as { seg: Segment }).seg })
    return scenes
  }

  /** Background pieces still to encode for scenes whose finished background segment isn't cached. */
  const backgroundTodo = async (scenes: ScenePlan[]): Promise<BgPiece[]> => {
    const plans: BgPlan[] = []
    for (const sc of scenes) {
      for (const pl of [...(sc.bg ? [sc.bg] : []), ...sc.pbg.values()]) if (!(await bgCached(pl.file)) && !plans.some((p) => p.key === pl.key)) plans.push(pl)
    }
    const ready = new Set<string>()
    const look = async (pl: BgPlan): Promise<void> => {
      for (const p of pl.pieces) {
        for (const x of p.join ? [p, p.join.a, p.join.b] : [p]) if (!ready.has(x.key) && (await bgCached(x.file))) ready.add(x.key)
        // Stacked layers: their pieces are needed while the composite isn't cached.
        if (p.comp && !ready.has(p.key)) for (const l of p.comp.layers) await look(l.plan)
      }
    }
    for (const pl of plans) await look(pl)
    return bgPiecesToMake(plans, (p) => ready.has(p.key))
  }

  /** Prepare clips; on a hardware failure, retry every clip on the CPU (lanes never mix encoders). */
  const prepareWithFallback = async (): Promise<ScenePlan[]> => {
    let enc = segmentEncoderFor(plan.segmentEncoder, s, plan.encoder, W * H)
    try {
      return await prepareSegments(enc)
    } catch (err) {
      const seg = (err as { segment?: Segment }).segment
      const background = !!(err as { background?: boolean }).background
      if (enc.kind === 'x264' || (!seg && !background) || signal.aborted) throw err
      // Encode the failing clip on the CPU: if that fails too, the clip itself is the problem.
      // (A failing background piece is retried on the CPU with everything else below.)
      const reason = shortReason((err as { detail?: string }).detail ?? err)
      if (seg && !seg.join) {
        const sig = seg.clip.item ? (hooks.signatures.get(seg.clip.item.path) ?? '') : ''
        const range = { skip: seg.skip, lead: seg.lead, count: seg.frames }
        const cpuFile = path.join(dirs.cache, `${segmentKey(seg.clip, seg.clipFrames, seg.play, s, seg.look, sig, segmentCacheTag(CPU_ENCODER, hdrOf(s)), range, seg.pad, seg.color)}${segmentExt()}`)
        if (!existsSync(cpuFile) || segSeal) await encodeSegment({ ...seg, file: cpuFile }, s, CPU_ENCODER, plan.threadsPerSegment, signal, segSeal)
      }
      blockEncoder(enc.testId!, reason)
      hooks.onFallback('segments', enc, reason)
      hooks.onCpuRetry?.('segments', enc)
      stats?.fellBack.push('prepare')
      // Lanes must not mix encoders, so every clip is prepared on the CPU (cached CPU clips are reused).
      enc = CPU_ENCODER
      return await prepareSegments(enc)
    }
  }

  // Single full-frame matching clip: skip intermediate segments and encode once from the source.
  // Not with equal parts, versions, cuts, JPEG 2000, layer media, or benchmark timing hooks.
  // (Picture-stream remux is skipped for this path; one encode writes the finished file.)
  const segTag = segmentCacheTag(segmentEncoderFor(plan.segmentEncoder, s, plan.encoder, W * H), hdrOf(s))
  const directProbe = probeDirectClip(
    { sceneCount, split: !!split, versions: versions.length, cut: !!cut, j2k: !!j2k, skipMain, layerMedia: !!project.layerMedia?.length, timing: !!hooks.onTiming, referenceOut: !!hooks.referenceOut, laneMod: laneMod.size },
    () => directClipOf(planAll(segTag)[0], s, hooks.colors)
  )

  let t0 = Date.now()
  let direct: DirectClip | null = null
  let scenes: ScenePlan[]
  if (directProbe) {
    scenes = planAll(segTag)
    direct = directProbe
    segmentsTotal = 0
    setPhase('prepare', 1)
    report('segments', 0.8)
  } else {
    scenes = await prepareWithFallback()
  }
  hooks.onTiming?.('segments', Date.now() - t0)
  addStageMs(stats, 'prepare', Date.now() - t0)

  const work = await dirs.work()
  const { scratchJ2k, part, sealing, route } = await runOutputSetup({ j2k, protectedRun, hooks, work, outFile })
  /** `runFfmpeg`, except that a file made next to the output is written sealed. */
  const ff = (args: string[], opts: RunOptions = {}): Promise<void> => {
    // A sealed destination's FFmpeg has no stdin: a 3D layer cannot be fed there, and plain frames are never written instead.
    if (route && opts.input) return Promise.reject(new Error(THREE_D_SEALED_REFUSED))
    return route ? route.run(args, opts) : runFfmpeg(args, opts)
  }
  const readFile = <T,>(file: string, fn: (f: string) => Promise<T>): Promise<T> => (route ? route.read(file, fn) : fn(file))
  let finished = false
  /** The final audio mix of a protected export is a sealed scratch file (NUT) that the compose runs read through `mmenc:`. */
  const sealedAudioFiles: string[] = []
  /** Lane files of a protected export are sealed scratch too (removed with the audio files). */
  const sealedLanes = new Map<string, string>()
  const sealScratch = protectedRun && (await mmencWriteUsable(FFMPEG))
  try {
    t0 = Date.now()
    const laneCount = scenes.reduce((n, sc) => n + sc.lanes.length, 0) || 1
    let lanesDone = 0
    let laneMs = 0
    if (sceneCount === 1) setPhase('assemble', 0)
    report('assemble', 0.8)
    /** Joins each stream's segments; scene composites that are already cached don't need theirs. */
    const laneFilesFor = async (sc: ScenePlan): Promise<Map<number, string>> => {
      const files = new Map<number, string>()
      // Polygon/Bezier panel masks: drawn once per panel, applied by the scene graph with alphamerge.
      for (const [i, ln] of sc.timeline.lanes.entries()) {
        // Animated mask values (ScenePanel.kf mask keys) get one PNG per scene frame (scene-local time, like the preview).
        const pkf = sc.scene.panels.find((p) => p.index === ln.panel)?.kf
        const animated = masksActive(ln.masks) && hasMaskKeyframes(pkf)
        if (!animated && !masksNeedDrawn(ln.masks)) continue
        const r = sc.rects[i] ?? sc.rects[0]
        ;(sc.maskFiles ??= new Map()).set(
          ln.panel,
          animated
            ? await ensureMaskSequence(work, ln.masks!, pkf, Math.max(1, sc.frames), s.fps, r.w, r.h)
            : await ensureMaskPng(work, ln.masks!, r.w, r.h)
        )
      }
      // A background of several pieces is joined once (cached) without re-encoding.
      if (!bgSeal && sc.bg && sc.bg.pieces.length > 1 && !(await cachedFile(sc.bg.file))) {
        const name = `bg_${sc.index}`
        const tmp = partFile(sc.bg.file)
        await rm(tmp, { force: true })
        await concatCopy(sc.bg.pieces.map((p) => p.file), tmp, work, name, signal)
        await rename(tmp, sc.bg.file)
      }
      for (const p of sc.lanes) {
        await hooks.waitIfPaused()
        const name = `lane_${sc.index}_${p.lane.panel}`
        const sealedLane = sealedLanes.get(name)
        const sealLane = sealScratch && !sealedLane && laneSealable(p.segments.length, segmentExt())
        const laneFile = sealedLane ?? path.join(work, `${name}${segmentExt()}`)
        if (sealLane || (!sealedLane && !existsSync(laneFile))) {
          const l0 = Date.now()
          if (sealLane) {
            const sealedFile = segSeal
              ? await sealedConcatFilter(p.segments.map((g) => segSeal!.files.get(g.file)!), signal)
              : await sealedConcatCopy(p.segments.map((g) => g.file), work, name, segmentExt(), signal)
            sealedLanes.set(name, sealedFile)
            sealedAudioFiles.push(sealedFile)
          } else await concatCopy(p.segments.map((g) => g.file), laneFile, work, name, signal)
          laneMs += Date.now() - l0
          lanesDone++
          if (sceneCount === 1) {
            setPhase('assemble', lanesDone / laneCount)
            report('assemble', 0.8)
          }
        }
        files.set(p.lane.panel, sealedLanes.get(name) ?? laneFile)
      }
      return files
    }

    let a0 = Date.now()
    setPhase('audio', 0)
    report('audio', 0.83)
    const { audioQ, audioFile, audioCodec } = await mixRunAudio({
      project,
      project0,
      arrangement,
      b,
      total,
      split: !!split,
      audioRange,
      work,
      signal,
      hooks,
      sealedAudioFiles
    })
    addStageMs(stats, 'audio', Date.now() - a0)
    a0 = Date.now()
    setPhase('overlays', 0)
    report('audio', 0.84)
    const { overlays, overlayKey } = await prepareRunOverlays({ project, project0, arrangement, b, totalFrames0, cut, hooks, work, W, H, signal, pictureOn })
    addStageMs(stats, 'overlays', Date.now() - a0)
    hooks.onTiming?.('stitch', Date.now() - t0)
    // Overlays need prepared panel streams: leave the direct path and prepare them now.
    if (direct && overlays) {
      direct = null
      const p0 = Date.now()
      scenes = await prepareWithFallback()
      addStageMs(stats, 'prepare', Date.now() - p0, true)
    }

    /** Checks a finished file (removed when it fails); `frames`: its exact number of video frames. */
    const validate = async (file = part, len = outLen, frames?: number): Promise<void> => {
      const what = split ? 'The finished part' : 'The finished video'
      const fail = async (msg: string): Promise<never> => {
        await rm(file, { force: true })
        throw new Error(msg)
      }
      const info = await readFile(file, (f) => probeMedia(f)).catch(() => null)
      const tolerance = 2 / s.fps + 0.05
      if (!info?.hasVideo || !info.duration || Math.abs(info.duration - len) > tolerance + (audioFile ? 0.05 : 0)) {
        await fail(`${what} failed validation (expected ${len.toFixed(2)}s, got ${info?.duration?.toFixed(2) ?? 'nothing'}).`)
      }
      if (info!.videoCodec !== PROBE_NAMES[fmt.video]) await fail(`${what} has the wrong video codec (${info!.videoCodec ?? 'none'} instead of ${PROBE_NAMES[fmt.video]}).`)
      if (audioFile && !info!.hasAudio) await fail(`${what} is missing its audio track.`)
      if (audioFile && info!.audioCodec !== probeCodec(audioQ, MIX_SOURCE)) {
        await fail(`${what} has the wrong audio codec (${info!.audioCodec ?? 'none'} instead of ${probeCodec(audioQ, MIX_SOURCE)}).`)
      }
      if (frames !== undefined) {
        const n = await readFile(file, (f) => videoFrames(f, signal))
        if (n !== frames) await fail(`${what} has ${n} frames instead of ${frames}.`)
      }
    }

    // Equal parts: the encoder puts a key frame on the first frame of every part and the segment muxer
    // starts a new file there, timestamps from zero; each piece is checked frame for frame.
    const segExt = compositeExt(fmt)
    const segName = /^piece_\d{5}\.\w+$/
    const pieces = async (): Promise<string[]> => (await readdir(work)).filter((f) => segName.test(f)).sort().map((f) => path.join(work, f))
    const splitSink = (enc: EncoderRef): string[] => {
      const all = split!
      const rel = spanParts.slice(1).map((p) => p.f0 - span!.f0)
      const codec = formatEncodeArgs(fmt, enc, { quality: s.quality ?? 'standard', preset: 'veryfast', threads: 1 }, false, hdrOf(s)).codec
      return [
        '-force_key_frames', keyframeExpr(all[all.length - 1].f1 - all[0].f0, all.length, span!.f0 - all[0].f0),
        ...forcedIdrArgs(codec),
        '-f', 'segment',
        '-segment_format', segExt === '.mkv' ? 'matroska' : segExt === '.mov' ? 'mov' : 'mp4',
        ...(rel.length ? ['-segment_frames', rel.join(',')] : ['-segment_time', '999999999']),
        '-reset_timestamps', '1',
        ...(segExt === '.mkv' ? [] : ['-segment_format_options', 'video_track_timescale=90000']),
        path.join(work, `piece_%05d${segExt}`)
      ]
    }
    const clearPieces = async (): Promise<void> => {
      for (const f of await pieces()) await rm(f, { force: true })
    }
    const checkPieces = async (): Promise<void> => {
      const files = await pieces()
      let problem = files.length !== spanParts.length ? `${files.length} pieces instead of ${spanParts.length}` : ''
      for (let j = 0; !problem && j < files.length; j++) {
        const n = await videoFrames(files[j], signal)
        const want = spanParts[j].f1 - spanParts[j].f0
        if (n !== want) problem = `part ${spanParts[j].index + 1} has ${n} frames instead of ${want}`
      }
      if (problem) {
        await clearPieces()
        throw new Error(`The picture didn't split exactly at the part boundaries (${problem}).`)
      }
    }
    const encodeWant = (enc: EncoderRef): Want => {
      const hw = enc.kind !== 'x264'
      // Even with a hardware encoder the CPU decodes every panel stream and lays them out.
      return { lane: 'encode', priority: 'background', threads: plan.composeThreads, memMB: 300 + Math.round((W * H * 120) / 1048576), gpu: hw ? `${enc.kind}:${enc.device}` : null, gpuMemMB: 500 }
    }

    let composeMs = 0
    let finalizeMs = 0
    /** Time spent muxing a picture stream with the sound (counted as finalize, not compose). */
    let muxMs = 0
    const outFrames = cut ? cut.f1 - cut.f0 : totalFrames0
    /** Cache file name of the finished picture for this encoder (scene key / composite names in `sceneKeys`). */
    const pictureNameFor = (mode: 'single' | 'scenes', sceneKeys: string[], enc: EncoderRef): string =>
      pictureFileOf(mode, sceneKeys, overlayKey, cut, outFrames, s, fmt, enc)
    /**
     * The finished file from the picture stream `name`: a cached one is stream-copied with the sound (remux);
     * otherwise `make` encodes it picture-only to a part file, which is checked frame for frame, kept, then muxed.
     * `fallback`: it couldn't be used (wrong frame count, mux or validation failed); the caller takes the single-pass path.
     */
    const viaPicture = async (name: string, make: (tmp: string) => Promise<void>): Promise<'remux' | 'made' | 'fallback'> => {
      const file = path.join(dirs.cache, name)
      const mux = async (): Promise<boolean> => {
        const m0 = Date.now()
        setPhase('finalize', 0)
        try {
          await ff(
            ['-i', file, ...(audioFile ? ['-i', audioFile] : []), '-map', '0:v', ...(audioFile ? ['-map', '1:a'] : []), '-c:v', 'copy', ...(audioFile ? audioCodec : []), '-t', sec(outLen), ...containerArgs(fmt), part],
            { signal }
          )
          await validate()
          return true
        } catch (err) {
          if (signal.aborted) throw err
          await rm(part, { force: true }).catch(() => {})
          await rm(file, { force: true }).catch(() => {})
          return false
        } finally {
          muxMs += Date.now() - m0
          finalizeMs += Date.now() - m0
        }
      }
      if (await cachedFile(file)) {
        const now = new Date()
        await utimes(file, now, now).catch(() => {})
        if (await mux()) {
          hooks.onPicture?.('remux')
          return 'remux'
        }
      }
      const tmp = partFile(file)
      await rm(tmp, { force: true })
      try {
        await make(tmp)
        if ((await videoFrames(tmp, signal)) !== outFrames) {
          await rm(tmp, { force: true })
          hooks.onPicture?.('fallback')
          return 'fallback'
        }
        await rename(tmp, file)
      } catch (err) {
        await rm(tmp, { force: true }).catch(() => {})
        throw err
      }
      if (stats) stats.compositeBytes += (await stat(file).catch(() => null))?.size ?? 0
      const ok = await mux()
      hooks.onPicture?.(ok ? 'made' : 'fallback')
      return ok ? 'made' : 'fallback'
    }
    let compose: (enc: EncoderRef) => Promise<void>
    /** The encoder the main file was finally made with (versions made one after another use it too). */
    let usedEnc: EncoderRef | null = null
    /** One version on its own: the single-scene compose with that version's per-output filter, into `tmp`. */
    let versionPass: ((enc: EncoderRef, v: { out: string; variant: DeliverableVariant }, tmp: string) => Promise<void>) | null = null
    if (sceneCount === 1) {
      const sc = scenes[0]
      // Lanes are joined only when the picture is composed (a cached picture stream doesn't need them).
      let laneFiles: Map<number, string> | null = null
      const lanesOf = async (): Promise<Map<number, string>> => {
        if (!laneFiles) {
          laneFiles = await laneFilesFor(sc)
          if (stats) stats.ms.assemble = laneMs
        }
        return laneFiles
      }
      if (hooks.onTiming) {
        const lanes = await lanesOf()
        t0 = Date.now()
        await runFfmpeg(composeArgs(sc, lanes, null, s, '', null, plan.composeThreads), { signal })
        hooks.onTiming('composeOnly', Date.now() - t0)
        if (hooks.referenceOut) await runFfmpeg(composeArgs(sc, lanes, null, s, hooks.referenceOut, null, plan.composeThreads), { signal })
      }
      /** One compose + encode pass; `args` gets the encoder's threads and the joined lanes. */
      const encode = async (enc: EncoderRef, args: (threads: number, lanes: Map<number, string>) => string[], memMB?: number): Promise<void> => {
        const want = memMB ? { ...encodeWant(enc), memMB } : encodeWant(enc)
        const lanes = await lanesOf()
        await scheduler.run(
          want,
          () =>
            ff(args(want.threads!, lanes), {
              signal,
              input: overlays?.pipe?.(),
              onTime: (t) => {
                setPhase('compose', Math.min(t, outLen) / outLen)
                report('compose', 0.85 + (Math.min(t, outLen) / outLen) * 0.15, Math.min(t, outLen))
              }
            }),
          signal
        )
      }
      /** Versions that still use centred post-compose crops / scale (shareable with the main compose). */
      const postComposeVersions = versions.filter((v) => !reframeAspectOf(v.variant))
      /**
       * One reframe version: planScene at the target size with cover + focusFor, then compose with no
       * per-output crop. Lane files and segments are separate from the master compose.
       */
      const reframeVersionPass = async (enc: EncoderRef, aspect: AspectId, tmp: string): Promise<void> => {
        const rp = projectForReframe(project, aspect)
        const sR = rp.render
        const tag = segmentCacheTag(enc, hdrOf(sR))
        const scR = withLaneModulation(planScene(arrangement, 0, rp, hooks.signatures, hooks.colors, tag, byId, dirs.cache, true, aspect), laneMod, sR.fps)
        const unique = new Map<string, Segment>()
        for (const p of scR.lanes) for (const g of p.segments) if (!unique.has(g.key)) unique.set(g.key, g)
        for (const g of [...unique.values()]) {
          if (!g.join) continue
          for (const h of [g.join.a, g.join.b]) if (!unique.has(h.key)) unique.set(h.key, h)
        }
        const todo = [...unique.values()].sort((x, y) => Number(!!x.join) - Number(!!y.join))
        for (const g of todo) {
          if (((await stat(g.file).catch(() => null))?.size ?? 0) > MIN_SEGMENT_BYTES) continue
          await hooks.waitIfPaused()
          const want = encodeWant(enc)
          await scheduler.run(want, () => encodeSegment(g, sR, enc, want.threads!, signal), signal)
        }
        const laneFiles = new Map<number, string>()
        for (const p of scR.lanes) {
          await hooks.waitIfPaused()
          const name = `reframe_${aspect.replace(':', 'x')}_${p.lane.panel}`
          const laneFile = path.join(work, `${name}${segmentExt()}`)
          if (!existsSync(laneFile)) await concatCopy(p.segments.map((g) => g.file), laneFile, work, name, signal)
          laneFiles.set(p.lane.panel, laneFile)
        }
        const ovR = await prepareOverlays({ ...rp, arrangement }, arrangement, work, signal, hooks.colors)
        const want = encodeWant(enc)
        await scheduler.run(
          want,
          () =>
            ff(sharedComposeArgs(scR, laneFiles, audioFile, sR, [{ out: tmp, filter: '' }], enc, want.threads!, ovR, cut, audioCodec), {
              signal,
              input: ovR?.pipe?.(),
              onTime: (t) => {
                setPhase('compose', Math.min(t, outLen) / outLen)
                report('compose', 0.85 + (Math.min(t, outLen) / outLen) * 0.15, Math.min(t, outLen))
              }
            }),
          signal
        )
      }
      versionPass = async (enc, v, tmp) => {
        const aspect = reframeAspectOf(v.variant)
        if (aspect) return reframeVersionPass(enc, aspect, tmp)
        return encode(enc, (threads, lanes) =>
          sharedComposeArgs(sc, lanes, audioFile, s, [{ out: tmp, filter: variantFilter(v.variant, W, H) }], enc, threads, overlays, cut, audioCodec)
        )
      }
      /** The main file and every post-compose version from one compose; reframe versions stay separate. */
      const shared = async (enc: EncoderRef): Promise<boolean> => {
        const n = postComposeVersions.length + (skipMain ? 0 : 1)
        // A resume left with one version just makes it. Reframe-only Also-make never shares.
        if (n < 2) return false
        if (enc.kind !== 'x264') {
          hooks.onShared?.('separate', 'The graphics card encoder makes one version at a time.')
          return false
        }
        if (sealing) {
          hooks.onShared?.('separate', 'A protected folder takes one sealed version at a time.')
          return false
        }
        if (!shareFits(n, W * H, hooks.freeMemMB ?? freemem() / 1048576)) {
          hooks.onShared?.('separate', 'Not enough free memory to make the versions together.')
          return false
        }
        const vOuts = postComposeVersions.map((v) => ({ out: partFile(v.out), filter: variantFilter(v.variant, W, H) }))
        const outs = skipMain ? vOuts : [{ out: part, filter: '' }, ...vOuts]
        try {
          for (const o of outs) await rm(o.out, { force: true })
          await encode(enc, (threads, lanes) => sharedComposeArgs(sc, lanes, audioFile, s, outs, enc, threads, overlays, cut, audioCodec), Math.max(encodeWant(enc).memMB ?? 0, sharedMemMB(n, W * H)))
          if (!skipMain) await validate()
          for (const o of vOuts) await validate(o.out, outLen, outFrames)
          hooks.onShared?.('shared')
          return true
        } catch (err) {
          for (const o of outs) await rm(o.out, { force: true }).catch(() => {})
          if (signal.aborted) throw err
          hooks.onShared?.('separate', shortReason(err))
          return false
        }
      }
      compose = async (enc) => {
        const c0 = Date.now()
        const mux0 = muxMs
        setPhase('compose', 0)
        report('compose', 0.85)
        usedEnc = enc
        if (versions.length && !sharedDone && (await shared(enc))) {
          sharedDone = true
          composeMs += Date.now() - c0
          return
        }
        // Resume: the main file is finished; the versions are made one after another below.
        if (skipMain) return
        if (split) await clearPieces()
        // Matching full-frame source: one encode from the file (no intermediate segment).
        if (direct) {
          const src = direct
          const e = formatEncodeArgs(fmt, enc, { quality: s.quality ?? 'standard', preset: 'veryfast', threads: plan.composeThreads }, true, hdrOf(s))
          const seek = src.start ? ['-ss', sec(src.start)] : []
          const want = encodeWant(enc)
          await scheduler.run(
            want,
            () =>
              ff(
                [
                  ...e.pre,
                  ...seek,
                  '-i',
                  src.path,
                  ...(audioFile ? ['-i', audioFile] : []),
                  '-filter_complex',
                  withSuffix('[0:v]format=yuv420p,setsar=1[v]', e.filterSuffix),
                  '-map',
                  '[v]',
                  ...(audioFile ? ['-map', '1:a', ...audioCodec] : ['-an']),
                  '-r',
                  String(s.fps),
                  ...e.codec,
                  '-frames:v',
                  String(cut ? cut.f1 - cut.f0 : src.frames),
                  '-t',
                  sec(outLen),
                  ...containerArgs(fmt),
                  part
                ],
                {
                  signal,
                  onTime: (t) => {
                    setPhase('compose', Math.min(t, outLen) / outLen)
                    report('compose', 0.85 + (Math.min(t, outLen) / outLen) * 0.15, Math.min(t, outLen))
                  }
                }
              ),
            signal
          )
          composeMs += Date.now() - c0
          const f0 = Date.now()
          setPhase('finalize', 0)
          await validate()
          finalizeMs += Date.now() - f0
          return
        }
        const tag = segmentCacheTag(enc, hdrOf(s)) || 'x264'
        const how = pictureOn
          ? await viaPicture(pictureNameFor('single', [sceneKeyOf(sc, s, W, H, tag, fmt)], enc), (tmp) =>
              encode(enc, (threads, lanes) => composeArgs(sc, lanes, null, s, tmp, enc, threads, false, undefined, overlays, cut))
            )
          : 'off'
        const single = how === 'off' || how === 'fallback'
        if (single) {
          await encode(enc, (threads, lanes) =>
            composeArgs(sc, lanes, split ? null : audioFile, s, part, enc, threads, false, undefined, overlays, cut, split ? splitSink(enc) : undefined, audioCodec)
          )
        }
        composeMs += Date.now() - c0 - (muxMs - mux0)
        const f0 = Date.now()
        setPhase('finalize', 0)
        // Validate before giving the file its real name (the picture-stream path validated after its mux).
        if (single) await (split ? checkPieces() : validate())
        finalizeMs += Date.now() - f0
      }
    } else {
      compose = async (enc) => {
        const plans = compositePlan(arrangement, scenes, s, fmt, enc, dirs.cache)
        // Overlays or a range mean one more encode over the joined scenes: that encode is the picture stream.
        // (`build` and `viaPicture` count their own compose and finalize time.)
        if (pictureOn && (overlays || cut)) {
          const how = await viaPicture(pictureNameFor('scenes', plans.map((c) => path.basename(c.file)), enc), (tmp) => build(plans, enc, tmp))
          if (how !== 'fallback') return
        }
        await build(plans, enc, null)
      }
      /** Scene composites (cached), joined; `target`: the picture stream's part file instead of the finished file. */
      const build = async (plans: CompositePlan[], enc: EncoderRef, target: string | null): Promise<void> => {
        const freshFrames = plans.filter((c) => !existsSync(c.file)).reduce((n, c) => n + c.frames, 0) || 1
        let freshDone = 0
        let doneSceneFrames = 0
        /** Composite progress, scaled to the part that goes into the file. */
        const shown = (t: number): number => (Math.min(t, total) / total) * outLen
        const c0 = Date.now()
        const lanesBefore = laneMs
        setPhase('compose', 0)
        /** Writes a cached composite once: encoded to a part file, checked, then renamed. */
        const produce = async (file: string, frames: number, what: string, args: (tmp: string, threads: number) => Promise<string[] | FfJob>): Promise<void> => {
          if (existsSync(file)) {
            const now = new Date()
            await utimes(file, now, now).catch(() => {})
            return
          }
          const tmp = partFile(file)
          const want = encodeWant(enc)
          const base = doneSceneFrames / s.fps
          const fresh0 = freshDone
          try {
            const made = await args(tmp, want.threads!)
            const job = Array.isArray(made) ? { args: made } : made
            await scheduler.run(
              want,
              () =>
                runFfmpeg(job.args, {
                  signal,
                  input: job.input,
                  onTime: (t) => {
                    setPhase('compose', (fresh0 + Math.min(t * s.fps, frames)) / freshFrames)
                    report('compose', 0.85 + (Math.min(base + t, total) / total) * 0.14, shown(base + t))
                  }
                }),
              signal
            )
            const info = await probeMedia(tmp).catch(() => null)
            if (!info?.hasVideo || !info.duration || Math.abs(info.duration - frames / s.fps) > 2 / s.fps + 0.05) {
              throw new Error(`${what} failed validation (expected ${(frames / s.fps).toFixed(2)}s, got ${info?.duration?.toFixed(2) ?? 'nothing'}).`)
            }
            await rename(tmp, file)
            if (stats) stats.compositeBytes += (await stat(file).catch(() => null))?.size ?? 0
            freshDone += frames
          } catch (err) {
            await rm(tmp, { force: true }).catch(() => {})
            throw err
          }
        }
        for (const c of plans) {
          await hooks.waitIfPaused()
          if (c.join) {
            const { prev, j } = c.join
            await produce(c.file, c.frames, c.what, async (tmp, threads) =>
              sceneJoinArgs(prev, await laneFilesFor(prev), c.scene, await laneFilesFor(c.scene), j, s, tmp, enc, threads)
            )
          } else {
            await produce(c.file, c.frames, c.what, async (tmp, threads) =>
              composeArgs(c.scene, await laneFilesFor(c.scene), null, s, tmp, enc, threads, true, c.range)
            )
          }
          doneSceneFrames += c.frames
          if (!c.join) report('compose', 0.85 + (Math.min(doneSceneFrames / s.fps, total) / total) * 0.14, shown(doneSceneFrames / s.fps))
        }
        const files = plans.map((c) => c.file)
        if (stats) stats.ms.assemble = (stats.ms.assemble ?? 0) + laneMs - lanesBefore
        composeMs += Date.now() - c0 - (laneMs - lanesBefore)
        const f0 = Date.now()
        setPhase('finalize', 0)
        const ext = compositeExt(fmt)
        const joined = path.join(work, `scenes${ext}`)
        await rm(joined, { force: true })
        await concatCopy(files, joined, work, 'scenes', signal)
        if (overlays || cut || split) {
          // Overlays span scenes, so they are laid over the joined picture (one more encode); a range is cut there too,
          // and equal parts get their key frames there.
          const want = encodeWant(enc)
          const e = formatEncodeArgs(fmt, enc, { quality: s.quality ?? 'standard', preset: 'veryfast', threads: want.threads! }, true, hdrOf(s))
          const graph = withSuffix(withCut(overlays ? overlays.graph('[0:v]', '[v]', 1, hdrOf(s)) : '[0:v]null[v]', cut), e.filterSuffix)
          const extra = overlays ? overlays.inputs : []
          const withAudio = audioFile && !split && !target
          if (split) await clearPieces()
          await scheduler.run(
            want,
            () =>
              ff(
                [
                  ...e.pre,
                  '-i', joined,
                  ...extra,
                  ...(withAudio ? ['-i', audioFile] : []),
                  '-filter_complex', graph,
                  '-map', '[v]',
                  ...(withAudio ? ['-map', `${1 + (overlays?.count ?? 0)}:a`, ...audioCodec] : ['-an']),
                  '-r', String(s.fps), ...e.codec,
                  '-t', sec(outLen),
                  ...(split ? splitSink(enc) : [...containerArgs(fmt), target ?? part])
                ],
                {
                  signal,
                  input: overlays?.pipe?.(),
                  onTime: (t) => {
                    setPhase('finalize', Math.min(t, outLen) / outLen)
                    report('compose', 0.99, Math.min(t, outLen))
                  }
                }
              ),
            signal
          )
        } else {
          await ff(
            [
              '-i', joined,
              ...(audioFile ? ['-i', audioFile] : []),
              '-map', '0:v',
              ...(audioFile ? ['-map', '1:a'] : []),
              '-c:v', 'copy',
              ...(audioFile ? audioCodec : []),
              '-t', sec(total),
              ...containerArgs(fmt),
              part
            ],
            { signal }
          )
        }
        // A picture stream is checked frame for frame by `viaPicture`, then muxed and validated there.
        if (!target) await (split ? checkPieces() : validate())
        if (stats) stats.workBytes = Math.max(stats.workBytes, await dirBytes(work))
        finalizeMs += Date.now() - f0
      }
    }

    /** Equal parts: each unfinished piece gets its own samples of the mix, then is checked and named, a few at a time. */
    const finishParts = async (): Promise<void> => {
      const files = await pieces()
      const todo = spanParts.map((p, j) => ({ p, file: files[j] })).filter((x) => !x.p.done)
      let muxed = 0
      let failed = false
      setPhase('finalize', 0)
      await mapLimit(
        todo,
        PART_WORKERS,
        async ({ p, file }) => {
          await hooks.waitIfPaused()
          if (failed || signal.aborted) throw new Error('cancelled')
          const tmp = partFile(p.out)
          const { s0, s1 } = partSamples(p.f0, p.f1, span!.f0, s.fps, MIX_SOURCE.rate!)
          try {
            await ff(
              [
                '-i', file,
                ...(audioFile ? ['-i', audioFile] : []),
                '-map', '0:v', '-c:v', 'copy',
                ...(audioFile ? ['-map', '1:a', '-af', `atrim=start_sample=${s0}:end_sample=${s1},asetpts=N/SR/TB`, ...audioEncodeArgs(audioQ, MIX_SOURCE)] : ['-an']),
                ...containerArgs(fmt),
                tmp
              ],
              { signal }
            )
            await validate(tmp, (p.f1 - p.f0) / s.fps, p.f1 - p.f0)
            if (stats) stats.outputBytes += (await stat(tmp).catch(() => null))?.size ?? 0
            await rename(tmp, p.out)
          } catch (err) {
            failed = true
            await rm(tmp, { force: true }).catch(() => {})
            throw err
          }
          await hooks.onPart?.(p.index)
          muxed++
          setPhase('finalize', muxed / todo.length)
          report('compose', 0.99, outLen)
        },
        signal
      )
    }

    /** Final encode (with CPU fallback) then name the file / parts / versions. */
    const encodeAndDeliver = async (): Promise<void> => {
      const finalEnc = await formatEncoder(fmt, plan.encoder, s.resolution, hdrOf(s))
      hooks.onFinalEncoder?.(formatEncoderLabel(fmt, finalEnc))
      t0 = Date.now()
      try {
        await compose(finalEnc)
        hooks.onTiming?.('final', Date.now() - t0)
      } catch (err) {
        if (finalEnc.kind === 'x264' || signal.aborted) throw err
        if (!codecEncoders(fmt.video).includes('x264')) {
          throw new Error(`${fmt.label} is encoded on the graphics card, which failed (${shortReason(err).replace(/\.$/, '')}). There is no CPU encoder for it here; choose another format.`)
        }
        await rm(part, { force: true }).catch(() => {})
        stats?.fellBack.push('compose', 'finalize')
        hooks.onCpuRetry?.('final', finalEnc)
        // One retry on the CPU; if that fails as well, the problem isn't the hardware encoder.
        // Scene composites are all redone (or reused) on the CPU so the joined file never mixes encoders.
        await compose(CPU_ENCODER)
        const reason = shortReason(err)
        // Only an H.264 failure says the encoder itself is unusable for the rest of the session.
        if (fmt.video === 'h264') blockEncoder(finalEnc.testId!, reason)
        hooks.onFallback('final', finalEnc, reason)
        hooks.onFinalEncoder?.(formatEncoderLabel(fmt, CPU_ENCODER))
      }
      const r0 = Date.now()
      if (stats && sceneCount === 1) stats.workBytes = await dirBytes(work)
      if (split) {
        await finishParts()
        if (arrangement.markers?.length) hooks.onWarning?.('Chapters are not written when the export is split into equal parts.')
      } else {
        // Timeline markers become chapters (a copy pass; a failure only costs the chapters, never the video).
        const chapters = chapterMetadata(arrangement.markers, cut ? cut.f0 / s.fps : 0, outLen)
        const addChapters = (file: string): Promise<void> => addChaptersTo(file, chapters, { work, fmt, signal, onWarning: hooks.onWarning, sealed: sealing })
        if (j2k) {
          // JPEG 2000 master (3514mb): the checked intermediate becomes the sequence folder or MXF; chapters don't apply.
          report('compose', 0.99, outLen)
          const bytes = await finishJ2kMaster(part, outFile, j2k, readFile, { signal, work, seconds: outLen, frames: outFrames, audio: !!audioFile, onProgress: (f) => setPhase('finalize', f) })
          if (stats) stats.outputBytes = bytes
        } else if (!skipMain) {
          await addChapters(part)
          if (stats) stats.outputBytes = (await stat(part).catch(() => null))?.size ?? 0
          await rename(part, outFile)
          await hooks.onMain?.()
        }
        // Versions (3514nb): post-compose outs may already be in part files from shared compose;
        // reframe outs always need their own compose (never join the shared filter list).
        for (let i = 0; i < versions.length; i++) {
          const v = versions[i]
          const tmp = partFile(v.out)
          const needsPass = !sharedDone || !!reframeAspectOf(v.variant)
          try {
            if (needsPass) {
              await hooks.waitIfPaused()
              await rm(tmp, { force: true })
              await versionPass!(usedEnc ?? finalEnc, v, tmp)
              await validate(tmp, outLen, outFrames)
            }
            await addChapters(tmp)
            await rename(tmp, v.out)
          } catch (err) {
            await rm(tmp, { force: true }).catch(() => {})
            throw err
          }
          await hooks.onVersion?.(i)
        }
      }
      if (stats) {
        stats.ms.compose = composeMs
        stats.ms.finalize = finalizeMs + (Date.now() - r0)
        hooks.onStats?.(stats)
      }
      report('done', 1, outLen)
    }
    await encodeAndDeliver()
    finished = true
  } finally {
    // An unfinished file never stays behind under the part name (a stopped or failed export starts it over).
    await cleanupRenderRun({
      finished,
      part,
      versionParts: versions.map((v) => partFile(v.out)),
      scratchJ2k,
      sealedFiles: [...sealedAudioFiles, ...sealedSegments.values(), ...sealedBackgrounds.values()],
      work
    })
  }
}

/** Video frames in a file, counted packet by packet (-1 when it can't be read). */
export async function videoFrames(file: string, signal: AbortSignal): Promise<number> {
  const json = await runCapture(FFPROBE, ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'json', file], signal).catch(() => '')
  try {
    const n = Number((JSON.parse(json) as { streams?: { nb_read_packets?: string }[] }).streams?.[0]?.nb_read_packets)
    return Number.isFinite(n) ? n : -1
  } catch {
    return -1
  }
}

/** Bytes in a folder (one level of subfolders, as the work folder has). */
async function dirBytes(dir: string): Promise<number> {
  let total = 0
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
  for (const e of entries) {
    const full = path.join(dir, e.name)
    if (e.isDirectory()) total += await dirBytes(full)
    else total += (await stat(full).catch(() => null))?.size ?? 0
  }
  return total
}

/** Keeps the segment cache under its size cap, deleting least recently used segments first. */
export async function pruneRenderCache(capBytes = CACHE_CAP_BYTES): Promise<void> {
  const dir = renderCacheDir()
  const names = await readdir(dir).catch(() => [] as string[])
  const files = await Promise.all(
    names.map(async (n) => {
      const full = path.join(dir, n)
      const st = await stat(full).catch(() => null)
      return st ? { full, name: n, size: st.size, mtime: st.mtimeMs, part: n.includes('.part.') } : null
    })
  )
  const list = files.filter((f): f is NonNullable<typeof f> => !!f)
  for (const f of list) if (f.part && Date.now() - f.mtime > 3600_000) await rm(f.full, { force: true })
  let total = list.reduce((n, f) => n + f.size, 0)
  // Picture streams go first: they are made again from cached scenes and segments by one encode.
  for (const f of evictionOrder(list)) {
    if (total <= capBytes) break
    await rm(f.full, { force: true }).catch(() => {})
    total -= f.size
  }
}

/** Startup only (nothing is rendering yet): removes segments a crash left half-written. */
export async function removeRenderParts(): Promise<void> {
  const dir = renderCacheDir()
  const names = await readdir(dir).catch(() => [] as string[])
  for (const n of names) if (n.includes('.part')) await rm(path.join(dir, n), { force: true }).catch(() => {})
}

export async function clearRenderCache(): Promise<void> {
  await rm(renderCacheDir(), { recursive: true, force: true }).catch(() => {})
}

/** Checks every input exists and can be read, before a render starts. */
export async function checkInputs(
  project: Project,
  signal: AbortSignal
): Promise<{ missing: string[]; corrupt: string[]; signatures: Map<string, string>; colors: Map<string, ColorInfo> }> {
  const items: (MediaItem | AudioTrack)[] = [...project.media, ...project.audio]
  const paths = [...new Set([...items.map((i) => i.path), ...overlayPaths(project)])]
  const missing: string[] = []
  const corrupt: string[] = []
  const signatures = new Map<string, string>()
  /** Authoritative at export time: planning reads this, never the project file. */
  const colors = new Map<string, ColorInfo>()
  await mapLimit(
    paths,
    8,
    async (p) => {
      const st = await mediaStat(p)
      if (!st?.isFile()) {
        missing.push(p)
        return
      }
      const size = st.size
      const mtime = Math.round(st.mtimeMs)
      signatures.set(p, `${size}|${mtime}`)
      const cached = await getMeta(p, size, mtime)
      // Entries from before colours were detected are probed once more; the rest answer from the cache.
      if (cached && !needsColorProbe(cached)) {
        if (cached.failed) corrupt.push(p)
        else if (cached.color) colors.set(p, cached.color)
        return
      }
      const kind = classify(p)
      try {
        if (kind === 'image') {
          const a = path.extname(p).toLowerCase() === '.webp' ? await webpAnimation(await sharpInput(p)) : null
          if (a) {
            await putMeta(p, { size, mtime, kind: 'gif', frames: a.frames, duration: a.duration, width: a.width, height: a.height, orientation: 1, hasAudio: false, hasAlpha: a.hasAlpha, colorV: COLOR_VERSION })
            return
          }
          const m = await imageMeta(p)
          await putMeta(p, { size, mtime, kind, duration: null, width: m.width, height: m.height, orientation: m.orientation, hasAudio: false, hasAlpha: m.hasAlpha, ...(path.extname(p).toLowerCase() === '.webp' ? { frames: 1 } : {}) })
        } else {
          const m = await probeMedia(p, signal)
          const ok = kind === 'audio' ? m.hasAudio : m.hasVideo
          const k = kindFromFrames(kind === 'model3d' || !kind ? 'video' : kind, m.frames)
          await putMeta(p, {
            ...(m.frames ? { frames: m.frames } : {}),
            size,
            mtime,
            kind: k,
            duration: m.duration,
            width: m.width,
            height: m.height,
            orientation: 1,
            hasAudio: m.hasAudio,
            hasAlpha: false,
            failed: ok ? undefined : true,
            codec: m.videoCodec ?? undefined,
            ...(m.color ? { color: m.color } : {}),
            ...(k === 'video' || k === 'gif' ? { colorV: COLOR_VERSION } : {})
          })
          if (!ok) corrupt.push(p)
          else if (m.color) colors.set(p, m.color)
        }
      } catch {
        if (signal.aborted) throw new Error('cancelled')
        corrupt.push(p)
      }
    },
    signal
  )
  return { missing, corrupt, signatures, colors }
}
