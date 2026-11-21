import { audioEvents, audioMix, loudnessKey, normalizeGain, type AudioEvent } from '../../../shared/montage/audio'
import { focusFor, reframeAspectOf, type AspectId } from '../../../shared/montage/aspectReframe'
import { gutterPx, panelRects, parseResolution, type PxRect } from '../../../shared/montage/layouts'
import {
  adjustmentGradeOf,
  applyAdjustmentRgba8,
  isAdjustmentLayer
} from '../../../shared/montage/adjustmentLayers'
import { applyLumaKeyRgba, keyActive, lumaParamsOf } from '../../../shared/montage/keyOps'
import { applyMasksRgba, masksActive, samplePrimaryMask } from '../../../shared/montage/maskOps'
import { sampleKeys } from '../../../shared/montage/keyframes'
import { blendOf, clipLength, layerAlpha, layerSourceTime, placeLayers, shapeScale, shapeSvg, type PlacedLayer } from '../../../shared/montage/layers'
import type { Arrangement, ClipInstance, Layer, OverlayPreset, Scene, ScenePanel } from '../../../shared/montage/model'
import { drawPreset, presetKey, presetPhase } from '../../../shared/montage/overlayPresets'
import { isSeeThrough, opacityOf } from '../../../shared/montage/panelOpacity'
import { anyPictureSolo, panelPictureShown } from '../../../shared/montage/trackState'
import { drawOrder } from '../../../shared/montage/panelLook'
import { bgVideoTime } from '../../../shared/montage/background'
import { bgAlpha, bgOf, panelBgItem } from '../../../shared/montage/panelBackground'
import { laneEdges } from '../../../shared/montage/panelEdges'
import {
  barBlurRadius,
  clipFrames,
  clipIndexAt,
  combineFlips,
  croppedSize,
  decodeTime,
  outputDuration,
  panelFraming,
  resolveFit,
  sceneAtFrame,
  sceneFrames,
  sourcePanel
} from '../../../shared/montage/resolve'
import { joinAt, laneJoins, mixAt, sceneJoins, type Join, type Joins } from '../../../shared/montage/transitions'
import { isRemapped, remapTime } from '../../../shared/montage/speed'
import type { ShapedKind } from '../../../shared/montage/txmath'
import { effectiveArrangement, type FilterStep } from '../../../shared/montage/effects'
import { dynamicIndex } from '../../../shared/montage/filters'
import { cueAt, placeTexts, scrollOf, scrollOffset, textAlpha, textScale, type PlacedText } from '../../../shared/montage/text'
import { burnInActive, burnInFps, burnInImageRect, burnInLinesAt, burnInNamesAt, cleanBurnIn, isBurnInImagePath } from '../../../shared/montage/burnIn'
import { cleanGenerator, effectiveGenerator, isMissingGenerator, paintGenerator, sineWavBytes } from '../../../shared/montage/generators'
import { getExportDraft } from '../store/exportRequest'
import { autoFrame, autoStart, choiceScale, type AutoState, type QualityChoice } from './quality'
import { panelProxyKey, panelProxyRequest } from '../../../shared/panelProxy'
import { CUT, PROXY_IMAGE_EXTS, proxyKey, type FitMode, type MediaItem, type Project, type ProxyRequest } from '../../../shared/types'
import { isProtectedPath } from '../../../shared/library'
import { frameAt, framePos, frameSeconds, isPlayRate, reverseSkipped, roundFrames } from '../../../shared/transport'
import { reportPlaying } from '../store/playback'
import { drawScrollBlock, drawTextBlock } from '../text/draw'
import { fontGeneration, fontsLoading, loadImportedFonts, onFontsChanged } from '../text/fonts'
import { mediaUrl } from '../util'
import { Clock } from './clock'
import { attachTransportFollow, type TransportFollow } from './followTransport'
import { AudioMixer, type MixLevels } from './audio'
import { measuredLufs, onLoudness } from './loudness'
import { BackgroundPainter } from './backgrounds'
import { gradeOf, hasGrade } from '../../../shared/colour/clipGrade'
import { hasLens, lensOf } from '../../../shared/colour/clipLens'
import { userLutOf } from '../../../shared/colour/clipUserLut'
import { ensureUserLutCube, peekUserLutCube } from '../store/userLutPreview'
import { blurSigma, COMPOSITE, cssFilter, filterFrame, paint, type PanelPaint } from './compositor'
import { ImageCache, VideoPool, type SyncStats, type VideoWant } from './decoders'
import { gradeBypass, gradeSplitView } from './gradePreview'
import { transitionGL } from './transitiongl'
import { visualAt, visualKeyframes } from '../../../shared/montage/kfVisual'
import { combinePanelMotion } from '../../../shared/montage/panelMotion'
import { combineLaneMod, modFilter, PictureModulation } from './visualModPreview'
import type { VisualModState } from '../../../shared/music/visualModTrack'

/** One clip of a panel at one frame. `want` is set for videos whose proxy is ready. */
interface Shot {
  clip?: ClipInstance
  clipIndex: number
  item?: MediaItem
  holding: boolean
  /** Frame of the clip shown (0 .. its last played frame), which drives flashing filters. */
  k?: number
  want?: VideoWant
  url?: string | false
}

/** How a panel's video elements serve a picture: playing (and preloading `next`), parked as the other side of a transition, or paused on a frame. */
type Deck = { kind: 'active'; next: VideoWant | null; playing: boolean } | { kind: 'still' } | { kind: 'paused' }

export type PreviewScale = 1 | 0.5 | 0.25

export interface PreviewState {
  time: number
  duration: number
  fps: number
  playing: boolean
  /** Playback speed and direction of the clock (1 and +1 unless the transport changed them). */
  rate?: number
  dir?: 1 | -1
  /** Playing backwards and frames were dropped because seeking could not keep up ("Reverse (frames skipped)"). */
  skipped?: boolean
  /** The resolution the preview is drawn at now (Auto changes it while playing). */
  scale?: PreviewScale
  /** The picture or music is waiting for data (shown as "Buffering…"). */
  buffering: boolean
  /** Proxies for the videos, GIFs and HEIC/TIFF photos the montage uses. */
  preparing: { ready: number; total: number; failed: number }
}

const ext = (p: string): string => p.slice(p.lastIndexOf('.')).toLowerCase()
export const needsProxy = (m: MediaItem): boolean => m.kind !== 'image' || PROXY_IMAGE_EXTS.includes(ext(m.path))

/** Moving overlay layers the preview plays at once (each keeps one video element). */
const MAX_LAYER_VIDEOS = 8
/** Pixels of drawn text blocks kept (about 128 MB). */
const MAX_TEXT_PIXELS = 32_000_000
/** Seconds of upcoming clips whose proxies are requested ahead (interactive priority). */
const LOOKAHEAD = 8
export { COMPOSITE }
/** How long the picture may lag during playback before the clock waits for it. */
const STALL_MS = 250

/**
 * The live preview: draws the stored arrangement on a canvas at the clock's time, using the same
 * shared frame maths (`resolve.ts`) and panel geometry (`layouts.ts`) as the export.
 */
/** The clip's primary vector mask sampled at clip-local time `tSec` (its mask keyframes applied), as paint fields. */
function primaryMaskFx(clip: NonNullable<Shot['clip']>, tSec: number): { masks?: ReturnType<typeof samplePrimaryMask> } {
  if (!masksActive(clip.masks)) return {}
  const primary = clip.masks![0]!
  const kf = clip.kf
  const mkf: NonNullable<Parameters<typeof samplePrimaryMask>[1]> = {}
  if (kf?.maskX?.length) mkf.maskX = sampleKeys(kf.maskX, tSec, primary.x ?? 0.1)
  if (kf?.maskY?.length) mkf.maskY = sampleKeys(kf.maskY, tSec, primary.y ?? 0.1)
  if (kf?.maskW?.length) mkf.maskW = sampleKeys(kf.maskW, tSec, primary.w ?? 0.8)
  if (kf?.maskH?.length) mkf.maskH = sampleKeys(kf.maskH, tSec, primary.h ?? 0.8)
  if (kf?.maskFeather?.length) mkf.maskFeather = sampleKeys(kf.maskFeather, tSec, primary.feather ?? 0)
  if (kf?.maskOpacity?.length) mkf.maskOpacity = sampleKeys(kf.maskOpacity, tSec, primary.opacity ?? 1)
  const sampled = samplePrimaryMask(clip.masks, Object.keys(mkf).length ? mkf : undefined)
  return sampled ? { masks: sampled } : {}
}

export class PreviewEngine {
  private canvas: HTMLCanvasElement
  private g: CanvasRenderingContext2D
  private clock = new Clock()
  private music: AudioMixer
  private events: AudioEvent[] = []
  private eventsFrom: unknown[] = []
  private audioKeys = new Set<string>()
  private images: ImageCache
  private videos: VideoPool
  private layerVideos: VideoPool
  /** Videos of per-panel backgrounds (G4): one element per panel number. */
  private panelBgVideos: VideoPool
  private bg: BackgroundPainter
  private project: Project | null = null
  private items = new Map<string, MediaItem>()
  /** Panel rectangles per scene, for the current output size and gutter. */
  private sceneRects = new WeakMap<Scene, PxRect[]>()
  private geometry = ''
  private rects: PxRect[] = []
  private proxies = new Map<string, string | false>()
  private proxyPaths: string[] = []
  /** CE-generators: blob URLs for synth sine WAV previews (keyed by hz|db|dur). */
  private synthUrls = new Map<string, string>()
  private asked = new Set<string>()
  private askBatch: ProxyRequest[] = []
  private scale: PreviewScale
  private choice: QualityChoice = 'half'
  private auto: AutoState = autoStart()
  private lastFrameAt = 0
  private raf = 0
  private dirty = true
  private exact = false
  private wantPlaying = false
  private stalled = false
  private notReadySince = 0
  /** Reverse: the frame last shown exactly, and whether frames were dropped since reverse started. */
  private revFrame = -1
  private revSkipped = false
  private lastAhead = 0
  private lastEmit = 0
  private listeners = new Set<(s: PreviewState) => void>()
  private state: PreviewState = { time: 0, duration: 0, fps: 30, playing: false, buffering: false, preparing: { ready: 0, total: 0, failed: 0 } }
  private offProxy: () => void
  private offFonts: () => void
  private offLoudness: () => void
  private settleWaiters: (() => void)[] = []
  /** R13: the combined preview following the audio master (null without an audio bridge). */
  private follow: TransportFollow | null = null
  /** The clock runs at a follower speed trim (not a user speed): the sound keeps playing and the state shows rate 1. */
  private followTrim = false

  constructor(canvas: HTMLCanvasElement, scale: PreviewScale) {
    this.canvas = canvas
    this.g = canvas.getContext('2d', { alpha: false })!
    this.scale = scale
    const redraw = (): void => {
      this.dirty = true
    }
    this.music = new AudioMixer(this.clock.ctx)
    this.images = new ImageCache(redraw)
    this.videos = new VideoPool(redraw)
    this.layerVideos = new VideoPool(redraw)
    this.panelBgVideos = new VideoPool(redraw)
    this.bg = new BackgroundPainter(
      {
        scale: () => this.scale,
        size: () => [this.canvas.width, this.canvas.height],
        images: this.images,
        // Never a raw decode of a file that needs a proxy: the base colour shows until it is ready.
        url: (m) => (needsProxy(m) ? this.proxies.get(m.path) : mediaUrl(m.path)),
        ask: (m) => this.ask(m, false)
      },
      redraw
    )
    this.offProxy = window.api.preview.onProxy((r) => {
      if (!this.proxyPaths.includes(r.path) && !this.asked.has(r.path) && !this.audioKeys.has(r.path)) return
      this.proxies.set(r.path, 'file' in r ? mediaUrl(r.file) : false)
      this.dirty = true
      this.updatePreparing()
    })
    this.offFonts = onFontsChanged(redraw)
    this.offLoudness = onLoudness(() => this.updateNormalize())
    this.follow = attachTransportFollow(
      this,
      {
        now: () => this.clock.now(),
        playing: () => this.wantPlaying,
        rate: () => this.clock.rate,
        durationSec: () => this.clock.duration,
        followSeek: (t) => this.followSeek(t),
        followPlay: () => void this.play(),
        followPause: () => this.pause(),
        followRate: (r) => this.followRate(r),
        userSpeed: () => this.clock.dir !== 1 || (this.clock.rate !== 1 && !this.followTrim)
      },
      () => this.project
    )
    this.raf = requestAnimationFrame(this.loop)
  }

  setProject(raw: Project): void {
    const prev = this.project
    // Effects resolved once per change (memoized), so drawing never resolves them per frame.
    const p: Project = { ...raw, arrangement: effectiveArrangement(raw) }
    this.project = p
    this.bg.setProject(p)
    if (prev?.media !== p.media) this.items = new Map(p.media.map((m) => [m.id, m]))
    const geometry = `${p.render.resolution}|${p.render.gutter ?? 0}`
    if (geometry !== this.geometry) {
      this.geometry = geometry
      this.sceneRects = new WeakMap()
    }
    const scene = p.arrangement.scenes[0]
    this.rects = scene ? this.rectsFor(scene) : []
    this.videos.setPanels(Math.max(0, ...p.arrangement.scenes.map((s) => s.panels.length)))
    this.panelBgVideos.setPanels(Math.max(0, ...p.arrangement.scenes.map((s) => s.panels.length)))
    this.resize()
    const duration = outputDuration(p.arrangement, p.render.fps)
    this.clock.duration = duration
    if (this.clock.now() > duration) this.clock.seek(duration)
    const from = [p.arrangement, p.audio, p.render, p.panels, p.media, p.layerMedia]
    if (from.some((v, i) => v !== this.eventsFrom[i])) {
      this.eventsFrom = from
      this.events = audioEvents(p, p.arrangement, this.items)
      this.music.setEvents(this.events, audioMix(p.render), (e) => this.audioUrl(e))
      this.updateNormalize()
    }
    if (p.fonts?.length && prev?.fonts !== p.fonts) void loadImportedFonts(p.fonts, window.api.text.readFont)
    this.requestProxies()
    this.dirty = true
    this.emit(true)
  }

  private rectsFor(scene: Scene): PxRect[] {
    let r = this.sceneRects.get(scene)
    if (!r) {
      const s = this.project!.render
      const [W, H] = parseResolution(s.resolution)
      r = panelRects(scene.layout, W, H, gutterPx(s, W, H))
      this.sceneRects.set(scene, r)
    }
    return r
  }

  private resize(): void {
    if (!this.project) return
    const [W, H] = parseResolution(this.project.render.resolution)
    const w = Math.max(2, Math.round(W * this.scale))
    const h = Math.max(2, Math.round(H * this.scale))
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
    }
  }

  /** Preview quality (display only). Auto starts at Full and steps down while playback drops frames. */
  setQuality(c: QualityChoice): void {
    this.choice = c
    this.auto = autoStart()
    this.lastFrameAt = 0
    this.setScale(choiceScale(c))
    this.emit(true)
  }

  /** Auto: judge the gap between drawn frames while playing; a heavy picture drops one step. */
  private autoTick(now: number, playing: boolean): void {
    if (this.choice !== 'auto' || !playing) {
      this.lastFrameAt = 0
      return
    }
    const dt = this.lastFrameAt ? now - this.lastFrameAt : 0
    this.lastFrameAt = now
    if (!dt) return
    const next = autoFrame(this.auto, dt)
    const dropped = next.scale !== this.auto.scale
    this.auto = next
    if (dropped) {
      this.setScale(next.scale)
      this.emit(true)
    }
  }

  setScale(s: PreviewScale): void {
    this.scale = s
    this.images.cancelQueued()
    this.resize()
    this.dirty = true
  }

  /**
   * Rapid-flashing filters only flash in the preview once asked to (never on their own); until
   * then each clip shows its first look.
   */
  private flashing = false

  setFlashing(on: boolean): void {
    this.flashing = on
    this.dirty = true
  }

  get isFlashing(): boolean {
    return this.flashing
  }

  /** Every item the arrangement shows that needs a proxy, requested in the background. */
  private requestProxies(): void {
    const p = this.project!
    const used = new Set<string>()
    for (const scene of p.arrangement.scenes) for (const panel of scene.panels) for (const c of panel.clips) if (c.sourceId) used.add(c.sourceId)
    const reqs: ProxyRequest[] = []
    const seen = new Set<string>()
    for (const id of used) {
      const m = this.items.get(id)
      if (!m || m.missing || !needsProxy(m) || seen.has(panelProxyKey(m))) continue
      seen.add(panelProxyKey(m))
      reqs.push(panelProxyRequest(m))
    }
    // Background videos, GIFs and HEIC/TIFF photos, like panel media.
    for (const m of this.bg.usedFiles()) {
      if (!needsProxy(m) || seen.has(m.path)) continue
      seen.add(m.path)
      reqs.push({ path: m.path, kind: m.kind })
    }
    for (const pl of this.placedLayers()) {
      const m = pl.item
      if (!m) continue
      const r: ProxyRequest = m.alpha ? { path: m.path, kind: 'alpha' } : { path: m.path, kind: m.kind }
      if (!m.alpha && !needsProxy(m)) continue
      if (m.alpha && m.kind === 'image' && !PROXY_IMAGE_EXTS.includes(ext(m.path))) continue
      if (seen.has(proxyKey(r))) continue
      seen.add(proxyKey(r))
      reqs.push(r)
    }
    const paths = reqs.map(proxyKey)
    // Sound of the videos that are heard (silent copies are what the picture plays).
      const sound: ProxyRequest[] = [
        ...new Set(this.events.filter((e) => e.channel !== 'music' && !e.synth && e.path).map((e) => e.path))
      ].map((path) => ({ path, kind: 'audio' }))
    const keys = sound.map(proxyKey)
    if (paths.join('\n') === this.proxyPaths.join('\n') && keys.every((k) => this.audioKeys.has(k))) return
    this.proxyPaths = paths
    this.audioKeys = new Set(keys)
    this.updatePreparing()
    if (!reqs.length && !sound.length) return
    void window.api.preview.proxies([...reqs, ...sound], 'background').then((ready) => {
      for (const [path, file] of Object.entries(ready)) if (file) this.proxies.set(path, mediaUrl(file))
      this.dirty = true
      this.updatePreparing()
    })
  }

  private audioUrl(e: AudioEvent): string | null {
    if (e.synth) {
      const key = `${e.synth.hz}|${e.synth.levelDb}|${e.duration.toFixed(4)}`
      let url = this.synthUrls.get(key)
      if (!url) {
        const bytes = sineWavBytes(e.synth.hz, e.synth.levelDb, 48000, Math.max(0.02, e.duration + 0.02))
        const copy = new Uint8Array(bytes.byteLength)
        copy.set(bytes)
        url = URL.createObjectURL(new Blob([copy], { type: 'audio/wav' }))
        this.synthUrls.set(key, url)
      }
      return url
    }
    if (e.channel === 'music') return mediaUrl(e.path)
    if (!e.path) return null
    const url = this.proxies.get(proxyKey({ path: e.path, kind: 'audio' }))
    return url || null
  }

  /**
   * The preview copy the editor holds for a file: its url, `false` when none can be made, `undefined` while not ready.
   * Panel monitors (D3.5) load only what the editor supplies from here (it is the single source of staged urls).
   */
  proxyUrl(key: string): string | false | undefined {
    return this.proxies.get(key)
  }

  /** Peak levels for the meters (since the last call). */
  levels(): MixLevels & { dropped: number } {
    return { ...this.music.levels(), dropped: this.music.dropped }
  }

  /** Peak levels of the mixer's visible channels (see `AudioMixer.channelLevels`). */
  channelLevels(ids: string[]): Record<string, number> {
    return this.music.channelLevels(ids)
  }

  /** What a loudness measurement of the current mix is filed under; null while normalization is off. */
  loudnessKey: string | null = null

  /** Applies the measured normalization gain when this exact mix has been measured. */
  private updateNormalize(): void {
    const p = this.project
    const mix = p ? audioMix(p.render) : null
    if (!p || !mix?.normalize) {
      this.loudnessKey = null
      this.music.setNormalize(0)
      return
    }
    this.loudnessKey = loudnessKey(this.events, mix, outputDuration(p.arrangement, p.render.fps))
    const lufs = measuredLufs(this.loudnessKey)
    this.music.setNormalize(lufs === undefined ? 0 : normalizeGain(lufs, mix.normalize.target))
  }

  /** Asks for a file's preview copy: a panel clip's (transparent stand-in for GIFs) or, with `panel` false, the plain one. */
  private ask(m: MediaItem, panel = true): void {
    const req = panel ? panelProxyRequest(m) : { path: m.path, kind: m.kind }
    const key = proxyKey(req)
    if (this.asked.has(key) || this.proxies.has(key)) return
    this.asked.add(key)
    this.askBatch.push(req)
    if (this.askBatch.length === 1) {
      queueMicrotask(() => {
        const batch = this.askBatch
        this.askBatch = []
        void window.api.preview.proxies(batch, 'interactive').then((ready) => {
          for (const [path, file] of Object.entries(ready)) if (file) this.proxies.set(path, mediaUrl(file))
          this.dirty = true
          this.updatePreparing()
        })
      })
    }
  }

  private updatePreparing(): void {
    let ready = 0
    let failed = 0
    for (const p of this.proxyPaths) {
      const v = this.proxies.get(p)
      if (v) ready++
      else if (v === false) failed++
    }
    this.state = { ...this.state, preparing: { ready, total: this.proxyPaths.length, failed } }
    this.emit(true)
  }

  // ---- Transport ----

  async play(): Promise<void> {
    if (!this.project) return
    this.wantPlaying = true
    // Waiting for frames still counts as playing, so background work doesn't take the time it needs.
    reportPlaying(this, true)
    // Play always runs forwards; Reverse (`playReverse`) is the only way backwards.
    this.setDir(1)
    if (this.clock.now() >= this.clock.duration - 1e-6) this.clock.seek(0)
    await this.clock.play()
    this.dirty = true
    this.emit(true)
  }

  pause(): void {
    this.wantPlaying = false
    reportPlaying(this, false)
    this.stalled = false
    this.revFrame = -1
    this.revSkipped = false
    this.clock.pause()
    this.videos.pauseAll()
    this.layerVideos.pauseAll()
    this.panelBgVideos.pauseAll()
    this.bg.pause()
    this.music.pause()
    this.dirty = true
    this.emit(true)
  }

  toggle(): void {
    if (this.wantPlaying) this.pause()
    else void this.play()
  }

  /** Pauses, goes back to the start and to normal speed. */
  stop(): void {
    this.pause()
    this.setRate(1)
    this.setDir(1)
    this.seek(0)
  }

  /**
   * Plays backwards from here (from the end when at 0 or the start), at the current speed, muted. Pressed while playing
   * backwards it pauses; while playing forwards it turns round without stopping.
   */
  async playReverse(): Promise<void> {
    if (!this.project) return
    if (this.wantPlaying && this.clock.dir < 0) {
      this.pause()
      return
    }
    this.setDir(-1)
    if (this.wantPlaying) return
    this.wantPlaying = true
    reportPlaying(this, true)
    await this.clock.play()
    this.dirty = true
    this.emit(true)
  }

  /** Direction of the clock. Backwards no sound plays (the music's sync is told in the frame loop) and videos are scrubbed, not played. */
  setDir(d: 1 | -1): void {
    if (d === this.clock.dir) return
    this.clock.setDir(d)
    this.videos.dir = d
    this.layerVideos.dir = d
    this.panelBgVideos.dir = d
    this.bg.setTransport(this.clock.rate, d)
    this.revFrame = -1
    this.revSkipped = false
    this.dirty = true
    this.emit(true)
  }

  /** Playback speed (one of `PLAY_RATES`; anything else is ignored). Music is silent at any rate other than 1. */
  setRate(r: number): void {
    if (!isPlayRate(r) || (r === this.clock.rate && !this.followTrim)) return
    this.followTrim = false
    this.applyRate(r)
  }

  /** ST6c: timecode sync resolve = varispeed. A small continuous trim (0.9..1.1) that pulls the picture onto the incoming
   *  timecode; video player only (the native audio engine has no varispeed). 1 returns to normal speed. */
  setSyncRate(r: number): void {
    if (!Number.isFinite(r) || r < 0.9 || r > 1.1 || (r === this.clock.rate && !this.followTrim)) return
    this.followTrim = false
    this.applyRate(r)
  }

  /**
   * R13 transport follower (renderer frame loop; units: rate multiplier, 0.95..1.05 from the drift policy, accepted
   * 0.9..1.1): the picture's speed trim toward the audio master. Unlike a user speed it keeps the preview's sound on
   * and is not shown as a speed. Ignored while a user speed other than 1 is set (the person's choice wins).
   */
  followRate(r: number): void {
    if (!Number.isFinite(r) || r < 0.9 || r > 1.1 || r === this.clock.rate) return
    if (!this.followTrim && this.clock.rate !== 1) return
    this.followTrim = r !== 1
    this.applyRate(r, false)
  }

  /** R13 follower seek (seconds of video time): not a user seek, no state burst. */
  private followSeek(t: number): void {
    this.clock.seek(t)
    this.images.cancelQueued()
    this.dirty = true
  }

  private applyRate(r: number, announce = true): void {
    this.clock.setRate(r)
    this.videos.rate = r
    this.layerVideos.rate = r
    this.panelBgVideos.rate = r
    this.bg.setTransport(r, this.clock.dir)
    this.revFrame = -1
    this.revSkipped = false
    this.music.setRateMuted(r !== 1 && !this.followTrim)
    this.dirty = true
    if (announce) this.emit(true)
  }

  get rate(): number {
    return this.clock.rate
  }

  seek(t: number): void {
    if (!this.capturing) this.userSeeks++
    this.clock.seek(t)
    this.images.cancelQueued()
    this.dirty = true
    this.emit(true)
  }

  /** Moves whole frames from the current one (and pauses). */
  step(frames: number): void {
    if (this.wantPlaying) this.pause()
    const fps = this.project?.render.fps ?? 30
    const n = frameAt(this.clock.now(), fps) + frames
    this.seek(frameSeconds(Math.max(0, Math.min(n, roundFrames(this.clock.duration, fps) - 1)), fps))
  }

  getState(): PreviewState {
    return this.state
  }

  /** The clock's time right now (state updates are throttled). */
  now(): number {
    return this.clock.now()
  }

  subscribe(cb: (s: PreviewState) => void): () => void {
    this.listeners.add(cb)
    cb(this.state)
    return () => this.listeners.delete(cb)
  }

  /** Resolves once the frame on screen is exactly the one for the current time (tests and capture). */
  settled(timeoutMs = 10000): Promise<boolean> {
    if (this.exact && !this.dirty) return Promise.resolve(true)
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => resolve(false), timeoutMs)
      this.settleWaiters.push(() => {
        window.clearTimeout(timer)
        resolve(true)
      })
    })
  }

  /**
   * Runs `take` on the canvas showing the frame at the playhead drawn at the project's full output size
   * (the same compositor path at 1x, every panel and layer exact), then puts the preview back: scale,
   * playhead and playing state. `take` must read the canvas synchronously (toBlob, drawImage); the scale
   * goes back as soon as it returns, so the larger frame is never shown. Null if the frame doesn't settle.
   */
  async withFullFrame<T>(take: (canvas: HTMLCanvasElement) => T): Promise<T | null> {
    return this.withFrameAt(null, take)
  }

  private capturing = false
  private userSeeks = 0

  /** True while the preview plays (picture captures of other times wait for it to pause). */
  get isPlaying(): boolean {
    return this.wantPlaying
  }

  /**
   * COLOUR-C2: downscaled RGBA of the current program canvas (post-colour / post-LUT).
   * Memory-only for scopes — never written to disk or the shared media cache.
   */
  private scopeScratch: HTMLCanvasElement | null = null
  sampleScopeRgba(maxEdge = 160): { width: number; height: number; data: Uint8ClampedArray } | null {
    const src = this.canvas
    if (!src.width || !src.height) return null
    const edge = Math.max(32, Math.min(512, maxEdge | 0))
    const scale = Math.min(1, edge / Math.max(src.width, src.height))
    const w = Math.max(1, Math.round(src.width * scale))
    const h = Math.max(1, Math.round(src.height * scale))
    if (!this.scopeScratch) this.scopeScratch = document.createElement('canvas')
    const sc = this.scopeScratch
    if (sc.width !== w || sc.height !== h) {
      sc.width = w
      sc.height = h
    }
    const g = sc.getContext('2d', { willReadFrequently: true })
    if (!g) return null
    g.imageSmoothingEnabled = true
    g.clearRect(0, 0, w, h)
    g.drawImage(src, 0, 0, w, h)
    const img = g.getImageData(0, 0, w, h)
    return { width: w, height: h, data: img.data }
  }

  /**
   * Like `withFullFrame` for another time `at` (null: the playhead). The playhead is put back afterwards;
   * a playing preview is not touched when `at` is given (null result).
   */
  async withFrameAt<T>(at: number | null, take: (canvas: HTMLCanvasElement) => T): Promise<T | null> {
    if (!this.project) return null
    if (at !== null && this.wantPlaying) return null
    const wasPlaying = this.wantPlaying
    const keep = this.scale
    const t = this.clock.now()
    // A capture of another time must not show: the picture on screen is held in a copy meanwhile.
    const release = at !== null ? this.holdPicture() : null
    try {
      if (wasPlaying) this.pause()
      if (keep !== 1) this.setScale(1)
      this.capturing = at !== null
      this.seek(at ?? t)
      const mine = this.userSeeks
      this.capturing = false
      const ok = await this.settled()
      let out: T | null = null
      if (ok) out = take(this.canvas)
      if (keep !== 1) this.setScale(keep)
      // A seek or play the user made meanwhile stays; only our own jump is undone.
      if (at === null || (this.userSeeks === mine && !this.wantPlaying)) {
        this.capturing = at !== null
        this.seek(t)
        this.capturing = false
      }
      if (release) await this.settled(1500)
      if (wasPlaying) void this.play()
      return out
    } finally {
      release?.()
    }
  }

  /** Lays a still copy of the canvas over it (no pointer events) until the returned function is called. */
  private holdPicture(): () => void {
    const cv = this.canvas
    if (!cv.width || !cv.height || !cv.isConnected) return () => {}
    const snap = document.createElement('canvas')
    snap.width = cv.width
    snap.height = cv.height
    snap.getContext('2d')?.drawImage(cv, 0, 0)
    const r = cv.getBoundingClientRect()
    Object.assign(snap.style, {
      position: 'fixed',
      left: `${r.left}px`,
      top: `${r.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
      pointerEvents: 'none',
      zIndex: '2'
    })
    document.body.appendChild(snap)
    return () => snap.remove()
  }

  diagnostics(): {
    videoElements: number
    backgroundVideos: number
    images: { entries: number; bytes: number }
    musicDrift: number | null
    time: number
    latency: number
    rects: PxRect[]
    canvas: [number, number]
    sync: { video: SyncStats; music: SyncStats }
  } {
    const t = this.clock.now()
    return {
      sync: { video: { ...this.videos.stats }, music: { ...this.music.stats } },
      videoElements: this.videos.count(),
      backgroundVideos: this.bg.count(),
      images: this.images.stats(),
      musicDrift: this.music.drift(t),
      time: t,
      latency: this.music.latency(),
      rects: this.rects,
      canvas: [this.canvas.width, this.canvas.height]
    }
  }

  resetSyncStats(): void {
    for (const s of [this.videos.stats, this.music.stats]) Object.assign(s, { max: 0, seeks: 0, samples: 0 })
  }

  private emit(force = false): void {
    const now = performance.now()
    if (!force && now - this.lastEmit < 100) return
    this.lastEmit = now
    this.state = {
      ...this.state,
      time: this.clock.now(),
      duration: this.clock.duration,
      fps: this.project?.render.fps ?? 30,
      playing: this.wantPlaying,
      rate: this.followTrim ? 1 : this.clock.rate,
      dir: this.clock.dir,
      skipped: this.revSkipped,
      scale: this.scale,
      buffering: this.notReadySince > 0 && now - this.notReadySince > 300
    }
    for (const l of this.listeners) l(this.state)
  }

  // ---- Frame loop ----

  private loop = (): void => {
    this.raf = requestAnimationFrame(this.loop)
    const p = this.project
    if (!p) return
    // R13: in the Music Video studio the audio master may start, stop, seek or trim the picture before this frame reads the clock.
    if (!this.capturing) this.follow?.tick(performance.now())
    const playing = this.clock.isPlaying
    if (!playing && !this.dirty && this.exact && !this.wantPlaying) return
    let t = this.clock.now()
    if (this.clock.atBoundary) {
      this.pause()
      t = this.clock.now()
    }
    const exact = this.render(t, playing)
    // Music only sounds at normal speed (or a follower trim); at other rates its elements stay paused (the sync's own path).
    const musicReady = this.music.sync(t, playing && (this.clock.rate === 1 || this.followTrim) && this.clock.dir === 1)
    const now = performance.now()
    this.autoTick(now, playing)
    // Backwards the clock never waits for a seek: frames the seeks can't keep up with are dropped and said so.
    const reversing = playing && this.clock.dir < 0
    if (reversing && exact) {
      const f = frameAt(t, this.project?.render.fps ?? 30)
      if (this.revFrame >= 0 && reverseSkipped(this.revFrame, f, this.clock.rate)) this.revSkipped = true
      this.revFrame = f
    }
    const ready = (exact || reversing) && musicReady
    if (!ready) {
      if (!this.notReadySince) this.notReadySince = now
      if (playing && now - this.notReadySince > STALL_MS) {
        this.clock.pause()
        this.stalled = true
        this.videos.pauseAll()
        this.layerVideos.pauseAll()
        this.panelBgVideos.pauseAll()
        this.bg.pause()
        this.music.pause()
      }
    } else {
      this.notReadySince = 0
      if (this.stalled && this.wantPlaying) {
        this.stalled = false
        void this.clock.play()
      }
    }
    this.exact = exact
    this.dirty = false
    if (exact && !playing) {
      const w = this.settleWaiters
      this.settleWaiters = []
      w.forEach((f) => f())
    }
    if (now - this.lastAhead > 400) {
      this.lastAhead = now
      this.lookAhead(t)
    }
    this.emit(!ready !== this.state.buffering)
  }

  private laneFrameTime(panel: ScenePanel, local: number, fps: number): number {
    return frameSeconds(roundFrames(panel.offset, fps) + frameAt(local, fps), fps)
  }

  /** Draws time `t`; returns true when every panel and layer shows its exact frame. */
  private render(t: number, playing: boolean): boolean {
    const fps = this.project!.render.fps
    const frameT = Math.max(0, Math.min(t, this.clock.duration - frameSeconds(1, fps)))
    const F = frameAt(frameT, fps)
    const frac = framePos(frameT, fps) - F
    const picture = this.renderPicture(F, frac, playing)
    const layers = this.drawLayers(F, frac, playing)
    const texts = this.drawTexts(F)
    // Music Video: music-driven whole-picture modulation, after layers and texts as in the export.
    this.pictureMod.apply(this.g, this.project!, F)
    // The review-copy burn-in goes on last, unmodulated, as in the export (FIX-REVIEW-1.6.16 M4).
    this.drawBurnIn(F)
    return picture && layers && texts
  }

  private burnImage: { path: string; img: HTMLImageElement } | null = null
  /** The burn-in watermark image (M7), loaded once per path; null until it is ready or when there is none. */
  private burnInImage(p: string): HTMLImageElement | null {
    const file = p.trim()
    if (!file || !isBurnInImagePath(file) || /^mmlib:/i.test(file)) return null
    if (this.burnImage?.path !== file) {
      const img = new Image()
      img.onload = () => {
        this.dirty = true
      }
      img.src = mediaUrl(file)
      this.burnImage = { path: file, img }
    }
    const img = this.burnImage.img
    return img.complete && img.naturalWidth > 0 ? img : null
  }

  /** Review-copy burn-in from the export draft (same lines as export). Off when the draft has none. */
  private drawBurnIn(F: number): void {
    const burn = cleanBurnIn(getExportDraft().burnIn)
    if (!burnInActive(burn) || !this.project) return
    const [W, H] = parseResolution(this.project.render.resolution)
    const fps = burnInFps(this.project.render.fps, this.project.render.fpsRational)
    const names = new Map(this.project.media.map((m) => [m.id, m.name]))
    const timeSec = frameSeconds(F, this.project.render.fps)
    const named = burnInNamesAt(this.project.arrangement, names, timeSec, fps)
    const lines = burnInLinesAt(burn, { frame: F, fps, ...named }, W, H)
    const wm = this.burnInImage(burn.watermark.imagePath)
    if (!lines.length && !wm) return
    const g = this.g
    const k = this.scale
    g.save()
    g.setTransform(k, 0, 0, k, 0, 0)
    for (const line of lines) {
      g.font = `${line.fontSize}px Consolas, Menlo, monospace`
      g.textAlign = line.align === 'right' ? 'right' : line.align === 'center' ? 'center' : 'left'
      g.textBaseline = 'top'
      g.lineWidth = Math.max(1, Math.round(line.fontSize / 12))
      g.strokeStyle = `rgba(0,0,0,${line.opacity})` // design-check-allow: canvas burn-in stroke matches export burn-in
      g.fillStyle = `rgba(255,255,255,${line.opacity})` // design-check-allow: canvas burn-in fill matches export burn-in
      g.strokeText(line.text, line.x, line.y)
      g.fillText(line.text, line.x, line.y)
    }
    if (wm) {
      // Same corner, size and opacity as the export's overlay (burnInImageRect == burnInImageOverlayXY).
      const r = burnInImageRect(burn.watermark.position, W, H, burn.watermark.size, wm.naturalWidth, wm.naturalHeight)
      g.globalAlpha = burn.watermark.opacity
      g.drawImage(wm, r.x, r.y, r.w, r.h)
    }
    g.restore()
  }
  private pictureMod = new PictureModulation()

  // ---- Texts ----

  private textFrom: unknown[] = []
  private texts: PlacedText[] = []
  /** Blocks drawn at the export's box size (exactly what the export's PNGs hold), least recently used first. */
  private textBitmaps = new Map<string, HTMLCanvasElement>()
  private textPixels = 0

  private placedTexts(): PlacedText[] {
    const p = this.project!
    const from = [p.arrangement, p.render]
    if (from.some((v, i) => v !== this.textFrom[i])) {
      this.textFrom = from
      this.texts = placeTexts(p)
    }
    return this.texts
  }

  private textBitmap(pt: PlacedText, block: number): HTMLCanvasElement {
    const { w, h } = pt.box
    const s = pt.script
    const text = s.blocks[block].text
    const scroll = scrollOf(pt)
    const key = `${fontGeneration()}|${w}x${h}|${scroll ?? ''}|${JSON.stringify(s.style)}|${text}`
    let c = this.textBitmaps.get(key)
    if (c) {
      this.textBitmaps.delete(key)
      this.textBitmaps.set(key, c)
      return c
    }
    const [W, H] = parseResolution(this.project!.render.resolution)
    if (scroll) c = drawScrollBlock(text, s.style, w, h, textScale(W, H), scroll)
    else {
      c = document.createElement('canvas')
      c.width = w
      c.height = h
      drawTextBlock(c.getContext('2d')!, text, s.style, w, h, textScale(W, H))
    }
    this.textBitmaps.set(key, c)
    this.textPixels += c.width * c.height
    for (const [k, old] of this.textBitmaps) {
      if (this.textPixels <= MAX_TEXT_PIXELS || this.textBitmaps.size <= 1) break
      this.textBitmaps.delete(k)
      this.textPixels -= old.width * old.height
    }
    return c
  }

  /** Draws the texts showing at frame `F`; false while fonts are still loading. */
  private drawTexts(F: number): boolean {
    const placed = this.placedTexts()
    if (!placed.length) return true
    const fps = this.project!.render.fps
    const g = this.g
    const k = this.scale
    for (const pt of placed) {
      const cue = cueAt(pt.cues, F)
      if (!cue) continue
      const alpha = textAlpha(pt.script, F - cue.f0, cue.f1 - cue.f0, fps)
      if (alpha <= 0) continue
      const bmp = this.textBitmap(pt, cue.block)
      const { box } = pt
      g.save()
      g.setTransform(k, 0, 0, k, 0, 0)
      if (pt.clip) {
        g.beginPath()
        g.rect(pt.clip.x, pt.clip.y, pt.clip.w, pt.clip.h)
        g.clip()
      }
      g.globalAlpha = Math.min(1, alpha)
      g.imageSmoothingQuality = 'high'
      const scroll = scrollOf(pt)
      if (scroll) {
        // The export's crop window, moved the same whole pixels.
        const off = scrollOffset(F - cue.f0, cue.f1 - cue.f0, scroll === 'up' ? bmp.height - box.h : bmp.width - box.w)
        g.beginPath()
        g.rect(box.x, box.y, box.w, box.h)
        g.clip()
        g.drawImage(bmp, scroll === 'left' ? off : 0, scroll === 'up' ? off : 0, box.w, box.h, box.x, box.y, box.w, box.h)
      } else g.drawImage(bmp, box.x, box.y, box.w, box.h)
      g.restore()
    }
    return !fontsLoading()
  }

  private renderPicture(F: number, frac: number, playing: boolean): boolean {
    const p = this.project!
    const fps = p.render.fps
    const background = p.render.background ?? '#000000' // design-check-allow: default of saved project data
    const at = sceneAtFrame(p.arrangement, F, fps)
    this.bg.begin()
    try {
      if (!at) {
        paint(this.g, this.scale, background, [])
        return true
      }
      const j = joinAt(this.sceneJoins().joins, F)
      if (j && p.arrangement.scenes[j.index - 1]) return this.renderSceneJoin(j, F, frac, playing)
      const { scene, index } = at
      this.rects = this.rectsFor(scene)
      this.videos.idleFrom(scene.panels.length)
      const r = this.scenePaints(index, F - sceneFrames(scene, fps).f0, frac, playing, { role: 'solo' })
      const b = this.bg.backdrop(scene, F, frac, playing, 0, true)
      paint(this.g, this.scale, b.backdrop, r.paints)
      this.filterScene(this.g, scene)
      return r.exact && b.exact
    } finally {
      this.bg.end()
    }
  }

  /** The scene's whole-picture filters (before overlays and texts, as in the export). */
  private filterScene(g: CanvasRenderingContext2D, scene: Scene): void {
    if (!scene.frameLook?.length) return
    const [W, H] = parseResolution(this.project!.render.resolution)
    filterFrame(g, scene.frameLook, W, H)
  }

  /**
   * Two scenes meeting: the one playing now (before the join the outgoing one, after it the
   * incoming one) uses each panel's current element; the other stands still on its edge frame in
   * the element parked next to it.
   */
  private renderSceneJoin(j: Join, F: number, frac: number, playing: boolean): boolean {
    const p = this.project!
    const fps = p.render.fps
    const A = p.arrangement.scenes[j.index - 1]
    const B = p.arrangement.scenes[j.index]
    const fA = Math.min(F, j.at - 1) - sceneFrames(A, fps).f0
    const fB = Math.max(F, j.at) - j.at
    const aActive = F < j.at
    const [actIndex, actFrame, stillIndex, stillFrame] = aActive ? [j.index - 1, fA, j.index, fB] : [j.index, fB, j.index - 1, fA]
    const stillScene = p.arrangement.scenes[stillIndex]
    const partners = stillScene.panels.map((panel) => this.shotAt(stillScene, panel, stillFrame, 0, false).want ?? null)
    const act = this.scenePaints(actIndex, actFrame, frac, playing, { role: 'active', partners })
    const still = this.scenePaints(stillIndex, stillFrame, 0, false, { role: 'still', activeVideos: act.videos })
    this.videos.idleFrom(Math.max(A.panels.length, B.panels.length))
    this.rects = this.rectsFor(p.arrangement.scenes[actIndex])
    const [pa, pb] = aActive ? [act, still] : [still, act]
    // Backgrounds as their scenes: the playing side's moves, the standing side's is frozen on its edge frame.
    const actScene = p.arrangement.scenes[actIndex]
    const bAct = this.bg.backdrop(actScene, sceneFrames(actScene, fps).f0 + actFrame, frac, playing, 0, false)
    const bStill = this.bg.backdrop(stillScene, sceneFrames(stillScene, fps).f0 + stillFrame, 0, false, 1, false)
    const [bgA, bgB] = aActive ? [bAct.backdrop, bStill.backdrop] : [bStill.backdrop, bAct.backdrop]
    const m = mixAt(j, F - (j.at - j.before))
    if (m.show === 'both' || m.show === 'shaped') {
      paint(this.g, this.scale, bgA, pa.paints)
      this.filterScene(this.g, A)
      const layer = this.layerCanvas()
      paint(layer, this.scale, bgB, pb.paints)
      this.filterScene(layer, B)
      this.g.setTransform(1, 0, 0, 1, 0, 0)
      const c = this.canvas
      const [W, H] = parseResolution(p.render.resolution)
      const whole = { x: 0, y: 0, w: c.width, h: c.height }
      const out =
        m.show === 'shaped'
          ? transitionGL()?.run(c, c.width, c.height, whole, layer.canvas, c.width, c.height, whole, c.width, c.height, { kind: j.kind as ShapedKind, params: j.params!, p: m.p, w: W, h: H, flip: 'none' })
          : null
      if (out) this.g.drawImage(out.canvas, out.x, out.y, out.w, out.h, 0, 0, c.width, c.height)
      else {
        // Without WebGL2 a shaped transition shows as a crossfade.
        this.g.globalAlpha = m.show === 'both' ? m.w : m.p
        this.g.drawImage(layer.canvas, 0, 0)
        this.g.globalAlpha = 1
      }
    } else {
      paint(this.g, this.scale, m.show === 'a' ? bgA : bgB, (m.show === 'a' ? pa : pb).paints)
      this.filterScene(this.g, m.show === 'a' ? A : B)
      this.g.setTransform(1, 0, 0, 1, 0, 0)
      this.g.globalAlpha = Math.min(1, m.veil)
      this.g.fillStyle = j.color
      this.g.fillRect(0, 0, this.canvas.width, this.canvas.height)
      this.g.globalAlpha = 1
    }
    return act.exact && still.exact && bAct.exact && bStill.exact
  }

  private layer: CanvasRenderingContext2D | null = null

  private layerCanvas(): CanvasRenderingContext2D {
    if (!this.layer) this.layer = document.createElement('canvas').getContext('2d', { alpha: false })!
    const c = this.layer.canvas
    if (c.width !== this.canvas.width || c.height !== this.canvas.height) {
      c.width = this.canvas.width
      c.height = this.canvas.height
    }
    return this.layer
  }

  // ---- Overlay layers ----

  private placedFrom: unknown[] = []
  private placed: PlacedLayer[] = []
  /** Moving layers keep their own video element (a slot each). */
  private layerSlots = new Map<string, number>()
  private shapes = new Map<string, HTMLImageElement>()

  private placedLayers(): PlacedLayer[] {
    const p = this.project!
    const from = [p.arrangement, p.layerMedia, p.render]
    if (from.some((v, i) => v !== this.placedFrom[i])) {
      this.placedFrom = from
      this.placed = placeLayers(p)
      const moving = this.placed.filter((pl) => pl.item && pl.item.kind !== 'image').map((pl) => pl.layer.id)
      this.layerSlots = new Map(moving.slice(0, MAX_LAYER_VIDEOS).map((id, i) => [id, i]))
      this.layerVideos.setPanels(this.layerSlots.size)
    }
    return this.placed
  }

  /** Where the preview gets a layer's picture: its transparent stand-in when it has transparency. */
  private layerUrl(m: MediaItem): string | false | undefined {
    if (m.alpha) {
      if (m.kind === 'image' && !PROXY_IMAGE_EXTS.includes(ext(m.path))) return mediaUrl(m.path)
      return this.proxies.get(proxyKey({ path: m.path, kind: 'alpha' }))
    }
    return needsProxy(m) ? this.proxies.get(m.path) : mediaUrl(m.path)
  }

  private shapeImage(l: Layer, w: number, h: number): HTMLImageElement | null {
    const [W, H] = parseResolution(this.project!.render.resolution)
    const svg = shapeSvg(l.shape!, w, h, shapeScale(W, H) * this.scale)
    let img = this.shapes.get(svg)
    if (!img) {
      if (this.shapes.size > 64) this.shapes.clear()
      img = new Image()
      img.onload = () => {
        this.dirty = true
      }
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
      this.shapes.set(svg, img)
    }
    return img.complete && img.naturalWidth > 0 ? img : null
  }

  /** Draws the layers showing at frame `F` over the picture; false while one isn't ready. */
  private drawLayers(F: number, frac: number, playing: boolean): boolean {
    const placed = this.placedLayers()
    const used = new Set<number>()
    const drawn = new Set<string>()
    let exact = true
    if (placed.length) {
      const fps = this.project!.render.fps
      for (const pl of placed) {
        if (F < pl.f0 || F >= pl.f1) continue
        const l = pl.layer
        const alpha = layerAlpha(l, F - pl.f0, pl.f1 - pl.f0, fps)
        // LAY-adjustment: grade the picture already drawn beneath this layer's box (below-only).
        if (isAdjustmentLayer(l)) {
          if (alpha <= 0) continue
          if (!this.drawAdjustmentLayer(pl, alpha)) exact = false
          continue
        }
        const got = this.layerSource(pl, F, frac, playing, used, drawn)
        if (got.inexact) exact = false
        if (got.skip || !got.src || alpha <= 0) continue
        this.paintLayer(pl, F, got.src, alpha)
      }
    }
    for (const slot of this.layerSlots.values()) if (!used.has(slot)) this.layerVideos.idle(slot)
    for (const id of this.presetCanvases.keys()) if (!drawn.has(id)) this.presetCanvases.delete(id)
    return exact
  }

  /** A canvas for per-layer pixel work (OffscreenCanvas where available). */
  private scratchCanvas(w: number, h: number): OffscreenCanvas | HTMLCanvasElement {
    return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h })
  }

  /** Clips to the layer's panel scope when it has one. */
  private clipToLayerScope(pl: PlacedLayer): void {
    if (!pl.clip) return
    const g = this.g
    g.beginPath()
    g.rect(pl.clip.x, pl.clip.y, pl.clip.w, pl.clip.h)
    g.clip()
  }

  /** LAY-adjustment: grades the picture already drawn beneath the layer's box (below-only). False when not exact. */
  private drawAdjustmentLayer(pl: PlacedLayer, alpha: number): boolean {
    const g = this.g
    const k = this.scale
    const { box, layer: l } = pl
    const tw = Math.max(1, Math.round(box.w * k))
    const th = Math.max(1, Math.round(box.h * k))
    try {
      const img = g.getImageData(Math.round(box.x * k), Math.round(box.y * k), tw, th)
      applyAdjustmentRgba8(img.data, tw, th, adjustmentGradeOf(l), alpha, l.masks)
      // putImageData ignores clip; draw via a temp canvas so panel scopes stay cut.
      const off = this.scratchCanvas(tw, th)
      const og = off.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null
      if (!og) return false
      og.putImageData(img, 0, 0)
      g.save()
      g.setTransform(k, 0, 0, k, 0, 0)
      this.clipToLayerScope(pl)
      g.drawImage(off as unknown as CanvasImageSource, box.x, box.y, box.w, box.h)
      g.restore()
      return true
    } catch {
      // Tainted canvas: skip this frame (CPU/offline export still applies). Honest fallback.
      return false
    }
  }

  /** The picture a non-adjustment layer shows at frame `F`: `skip` = nothing to draw yet, `inexact` = not the exact frame. */
  private layerSource(
    pl: PlacedLayer,
    F: number,
    frac: number,
    playing: boolean,
    used: Set<number>,
    drawn: Set<string>
  ): { src: CanvasImageSource | null; skip: boolean; inexact: boolean } {
    const k = this.scale
    const fps = this.project!.render.fps
    const { layer: l, box, item } = pl
    if (l.preset) {
      const src = this.presetFrame(l.id, l.preset, Math.max(1, Math.round(box.w * k)), Math.max(1, Math.round(box.h * k)), presetPhase(l.preset, F, fps))
      drawn.add(l.id)
      return { src, skip: false, inexact: false }
    }
    if (l.shape && !item) {
      const src = this.shapeImage(l, Math.max(1, Math.round(box.w * k)), Math.max(1, Math.round(box.h * k)))
      return { src, skip: false, inexact: !src }
    }
    if (!item) return { src: null, skip: false, inexact: false }
    const url = this.layerUrl(item)
    if (url === undefined) this.askLayer(item)
    if (!url) return { src: null, skip: true, inexact: false }
    if (item.kind === 'image') {
      const f = this.images.get(url, box.w * k, box.h * k)
      return { src: f ? f.source : null, skip: false, inexact: f === null }
    }
    const slot = this.layerSlots.get(l.id)
    if (slot === undefined) return { src: null, skip: true, inexact: false }
    used.add(slot)
    const kf = F - pl.f0
    const len = clipLength(l, item) ?? 0
    const time = layerSourceTime(l, kf, fps, item)
    const loop = (l.end ?? 'loop') === 'loop'
    const want: VideoWant = { clip: `layer:${l.id}:${l.in ?? 0}`, url, time, now: playing ? time - 0.5 / fps + frac / fps : undefined, period: loop ? (item.naturalDuration ?? undefined) : undefined }
    const holding = !loop && kf / fps >= len - 1 / fps
    const r = this.layerVideos.frame(slot, want, null, playing, holding, fps)
    return { src: r.frame?.source ?? null, skip: false, inexact: !r.exact }
  }

  /** Applies the layer's luma key / vector masks on a scratch canvas; the source itself when it has neither (or the canvas is tainted). */
  private keyMaskedSource(pl: PlacedLayer, src: CanvasImageSource): CanvasImageSource {
    const l = pl.layer
    if (!keyActive(l.key) && !masksActive(l.masks)) return src
    const tw = Math.max(1, Math.round(pl.box.w * this.scale))
    const th = Math.max(1, Math.round(pl.box.h * this.scale))
    const off = this.scratchCanvas(tw, th)
    const og = off.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null
    if (!og) return src
    og.clearRect(0, 0, tw, th)
    og.drawImage(src, 0, 0, tw, th)
    try {
      const img = og.getImageData(0, 0, tw, th)
      if (keyActive(l.key)) applyLumaKeyRgba(img.data, lumaParamsOf(l.key))
      if (masksActive(l.masks)) applyMasksRgba(img.data, tw, th, l.masks)
      og.putImageData(img, 0, 0)
      return off as unknown as CanvasImageSource
    } catch {
      // Tainted canvas: draw unmasked/unkeyed rather than break preview (honest CPU fallback).
      return src
    }
  }

  /** Draws one layer picture in its box with scope clip, panel-exclusion holes, blend, opacity and rotation. */
  private paintLayer(pl: PlacedLayer, F: number, src: CanvasImageSource, alpha: number): void {
    const g = this.g
    const k = this.scale
    const { layer: l, box } = pl
    const drawSrc = this.keyMaskedSource(pl, src)
    g.save()
    g.setTransform(k, 0, 0, k, 0, 0)
    this.clipToLayerScope(pl)
    const masks = pl.masks?.filter((m) => F >= m.f0 && F < m.f1)
    if (masks?.length) {
      g.beginPath()
      g.rect(0, 0, this.canvas.width / k, this.canvas.height / k)
      for (const m of masks) g.rect(m.rect.x, m.rect.y, m.rect.w, m.rect.h)
      g.clip('evenodd')
    }
    g.globalCompositeOperation = COMPOSITE[blendOf(l)]
    g.globalAlpha = Math.min(1, alpha)
    g.translate(box.x + box.w / 2, box.y + box.h / 2)
    if (l.rotation) g.rotate((l.rotation * Math.PI) / 180)
    g.drawImage(drawSrc, -box.w / 2, -box.h / 2, box.w, box.h)
    g.restore()
  }

  /** Preset overlays are drawn live, one canvas per layer, with the export's own drawing code. */
  private presetCanvases = new Map<string, { c: OffscreenCanvas; key: string }>()

  private presetFrame(id: string, p: OverlayPreset, w: number, h: number, phase: number): OffscreenCanvas {
    let e = this.presetCanvases.get(id)
    if (!e || e.c.width !== w || e.c.height !== h) this.presetCanvases.set(id, (e = { c: new OffscreenCanvas(w, h), key: '' }))
    const key = `${presetKey(p)}|${phase}`
    if (e.key !== key) {
      const g = e.c.getContext('2d')!
      g.clearRect(0, 0, w, h)
      drawPreset(g, p, w, h, phase)
      e.key = key
    }
    return e.c
  }

  private askLayer(m: MediaItem): void {
    if (!m.alpha) return this.ask(m, false)
    const key = proxyKey({ path: m.path, kind: 'alpha' })
    if (this.asked.has(key)) return
    this.asked.add(key)
    void window.api.preview.proxies([{ path: m.path, kind: 'alpha' }], 'interactive').then((ready) => {
      for (const [path, file] of Object.entries(ready)) if (file) this.proxies.set(path, mediaUrl(file))
      this.dirty = true
      this.updatePreparing()
    })
  }

  private transitionsKey = ''
  private sceneJoinCache: { a: Arrangement; joins: Joins } | null = null
  private laneJoinCache = new WeakMap<ScenePanel, Joins>()

  private checkTransitions(): void {
    const s = this.project!.render
    const key = String(s.fps)
    if (key === this.transitionsKey) return
    this.transitionsKey = key
    this.sceneJoinCache = null
    this.laneJoinCache = new WeakMap()
  }

  private sceneJoins(): Joins {
    this.checkTransitions()
    const p = this.project!
    if (this.sceneJoinCache?.a !== p.arrangement) {
      this.sceneJoinCache = { a: p.arrangement, joins: sceneJoins(p.arrangement, p.render.fps, CUT) }
    }
    return this.sceneJoinCache.joins
  }

  private laneJoins(lane: ScenePanel): Joins {
    this.checkTransitions()
    let j = this.laneJoinCache.get(lane)
    if (!j) {
      const p = this.project!
      j = laneJoins(lane.clips, p.render.fps, CUT)
      this.laneJoinCache.set(lane, j)
    }
    return j
  }

  /** One clip of a panel at a lane frame: outside the clip it stands on its first or last played frame. */
  private shotAt(scene: Scene, panel: ScenePanel, localFrame: number, frac: number, playing: boolean, clipIndex?: number): Shot {
    const fps = this.project!.render.fps
    const lane = sourcePanel(scene, panel)
    const L = roundFrames(panel.offset, fps) + localFrame
    const ci = clipIndex ?? clipIndexAt(lane.clips, frameSeconds(L, fps))
    const clip = lane.clips[ci]
    if (!clip) return { clipIndex: -1, holding: false }
    // Disabled clips keep sourceId stored but paint as black (same as sceneTimeline item:null).
    const item = !clip.disabled && clip.sourceId ? this.items.get(clip.sourceId) : undefined
    const f = clipFrames(clip, fps)
    const k = L - f.f0
    const holding = k >= f.play || k < 0
    // Generators (and plain black fillers) have no MediaItem; still pass clip-local frame for countdown paint.
    if (!item || item.missing) return { clip, clipIndex: ci, holding, k: Math.max(0, Math.min(k, Math.max(0, f.play - 1))) }
    const shown = Math.max(0, Math.min(k, f.play - 1))
    if (item.kind === 'image') return { clip, clipIndex: ci, item, holding, k: shown }
    const kk = Math.min(Math.max(0, k), f.play - 1)
    // Speed, reverse and freeze (K4): the same mapped source time as the export; such a clip is seeked per frame, never played natively.
    const mapped = isRemapped(clip)
    const sourceTime = mapped ? remapTime(clip, kk, f.play, fps, item.naturalDuration ?? null) : decodeTime(kk, fps, item.naturalDuration, clip.in ?? 0)
    const url = this.proxies.get(panelProxyKey(item))
    const want: VideoWant | undefined = url
      ? {
          clip: clip.id,
          url,
          time: sourceTime,
          now: playing && !mapped ? sourceTime - 0.5 / fps + frac / fps : undefined,
          period: item.naturalDuration ?? undefined,
          ...(mapped ? { mapped: true } : {})
        }
      : undefined
    return { clip, clipIndex: ci, item, holding, want, url, k: shown }
  }

  /**
   * Paints for one scene at a frame of it. `solo`: the only scene on screen; `active`/`still`: one
   * side of a scene transition, where a clip transition shows as a cut if the other side's panel
   * is also using video decks.
   */
  private scenePaints(
    sceneIndex: number,
    localFrame: number,
    frac: number,
    playing: boolean,
    mode: { role: 'solo' } | { role: 'active'; partners: (VideoWant | null)[] } | { role: 'still'; activeVideos: Set<number> }
  ): { paints: PanelPaint[]; exact: boolean; videos: Set<number> } {
    const scene = this.project!.arrangement.scenes[sceneIndex]
    const rects = this.rectsFor(scene)
    const videos = new Set<number>()
    let exact = true
    const paints: PanelPaint[] = []
    const cfgs = this.project!.panels
    const anySolo = anyPictureSolo(cfgs)
    // Back to front in the scene's stacking order (the export orders its lanes the same way).
    drawOrder(scene.panels).forEach((i) => {
      const panel = scene.panels[i]
      // Mute, persisted hide, picture-solo, or opacity 0: skip decode/draw (export parity).
      if (!panelPictureShown(panel, cfgs[panel.index], anySolo)) {
        this.videos.idle(i)
        return
      }
      const start = paints.length
      this.panelPaints(scene, sceneIndex, panel, i, rects[i] ?? rects[0], localFrame, frac, playing, mode, paints, videos, () => (exact = false))
      // Panel motion (M2): ScenePanel.kf at scene-local time, composed outer like lane modulation (same rule as export visualChain on the cell).
      const pvk = visualKeyframes(panel.kf)
      const pst = pvk ? visualAt(pvk, localFrame / this.project!.render.fps) : undefined
      if (pst) {
        for (let k = start; k < paints.length; k++) {
          const cur = paints[k]
          const combined = combinePanelMotion(cur.kf, pst)
          paints[k] = { ...cur, ...(combined ? { kf: combined } : {}) }
        }
      }
      // A see-through panel: its paints are drawn on their own and laid over what is behind them.
      if (isSeeThrough(panel)) for (let k = start; k < paints.length; k++) paints[k] = { ...paints[k], opacity: opacityOf(panel) }
      if (keyActive(panel.key)) for (let k = start; k < paints.length; k++) paints[k] = { ...paints[k], panelKey: panel.key }
      if (masksActive(panel.masks)) {
        const tSec = localFrame / this.project!.render.fps
        const primary = panel.masks![0]!
        const mkf: Parameters<typeof samplePrimaryMask>[1] = {}
        if (panel.kf?.maskX?.length) mkf!.maskX = sampleKeys(panel.kf.maskX, tSec, primary.x ?? 0.1)
        if (panel.kf?.maskY?.length) mkf!.maskY = sampleKeys(panel.kf.maskY, tSec, primary.y ?? 0.1)
        if (panel.kf?.maskW?.length) mkf!.maskW = sampleKeys(panel.kf.maskW, tSec, primary.w ?? 0.8)
        if (panel.kf?.maskH?.length) mkf!.maskH = sampleKeys(panel.kf.maskH, tSec, primary.h ?? 0.8)
        if (panel.kf?.maskFeather?.length) mkf!.maskFeather = sampleKeys(panel.kf.maskFeather, tSec, primary.feather ?? 0)
        if (panel.kf?.maskOpacity?.length) mkf!.maskOpacity = sampleKeys(panel.kf.maskOpacity, tSec, primary.opacity ?? 1)
        const sampled = samplePrimaryMask(panel.masks, Object.keys(mkf!).length ? mkf : undefined)
        if (sampled) for (let k = start; k < paints.length; k++) paints[k] = { ...paints[k], panelMasks: sampled }
      }
      // Empty cell + keyed opacity: no paintKeyed path, so fold into the panel opacity field (with static opacity).
      else if (pst && pst.opacity < 1) {
        for (let k = start; k < paints.length; k++) {
          if (!paints[k].frame) paints[k] = { ...paints[k], opacity: opacityOf(panel) * pst.opacity }
        }
      }
      // Border, rounded corners, shadow (G3): one shared object per panel so the compositor groups its paints.
      const edges = laneEdges(panel).edges
      if (edges) for (let k = start; k < paints.length; k++) paints[k] = { ...paints[k], edges }
      // The panel's own background (G4): under its picture, one shared object per panel.
      const bg = this.panelBgPaint(scene, panel, i, localFrame, frac, playing, mode.role === 'still', () => (exact = false))
      if (bg) for (let k = start; k < paints.length; k++) paints[k] = { ...paints[k], bg }
    })
    return { paints, exact, videos }
  }

  /** What a panel's own background shows at scene frame `localFrame`: a colour, or the picture of its file (a video loops, muted). */
  private panelBgPaint(scene: Scene, panel: ScenePanel, i: number, localFrame: number, frac: number, playing: boolean, still: boolean, notExact: () => void): PanelPaint['bg'] {
    const b = bgOf(panel)
    if (!b) {
      if (!still) this.panelBgVideos.idle(i)
      return undefined
    }
    const a = bgAlpha(b)
    if (!('media' in b)) {
      if (!still) this.panelBgVideos.idle(i)
      return { color: b.color, a }
    }
    const item = this.project!.layerMedia?.find((m) => m.id === b.media)
    if (!item || item.missing) {
      if (!still) this.panelBgVideos.idle(i)
      return { a }
    }
    const url = this.layerUrl(item)
    if (url === undefined) {
      // Its proxy is being made: the frame isn't exact until it is there.
      this.askLayer(item)
      notExact()
    }
    if (!url) return { a }
    const rect = this.rectsFor(scene)[i]
    if (item.kind === 'image') {
      if (!still) this.panelBgVideos.idle(i)
      const f = this.images.get(url, (rect?.w ?? 1) * this.scale, (rect?.h ?? 1) * this.scale)
      if (f === null) notExact()
      return { a, frame: f || null }
    }
    if (still) return { a }
    const fps = this.project!.render.fps
    const dur = item.naturalDuration && item.naturalDuration > 0 ? item.naturalDuration : null
    const vt = bgVideoTime(panelBgItem(scene.id, panel.id, b, 0, 0), localFrame, fps, dur)
    if (!vt) return { a }
    const want: VideoWant = { clip: `panelbg:${scene.id}:${panel.id}:${item.id}`, url, time: vt.time, now: playing ? vt.time - 0.5 / fps + frac / fps : undefined, period: dur ?? undefined }
    const r = this.panelBgVideos.frame(i, want, null, playing, !playing, fps)
    if (!r.exact) notExact()
    return { a, frame: r.frame }
  }

  private panelPaints(
    scene: Scene,
    sceneIndex: number,
    panel: ScenePanel,
    i: number,
    rect: PxRect,
    localFrame: number,
    frac: number,
    playing: boolean,
    mode: { role: 'solo' } | { role: 'active'; partners: (VideoWant | null)[] } | { role: 'still'; activeVideos: Set<number> },
    paints: PanelPaint[],
    videos: Set<number>,
    inexact: () => void
  ): void {
    const p = this.project!
    const fps = p.render.fps
    // (One panel's paints; a see-through panel's are laid over what is behind them by the caller.)
    {
      const framing = panelFraming(p.render, p.panels[panel.index])
      const lane = sourcePanel(scene, panel)
      const L = roundFrames(panel.offset, fps) + localFrame
      // A panel has two video decks; inside a scene transition the other scene may need one of them.
      const free = mode.role === 'solo' || (mode.role === 'active' ? !mode.partners[i] : !mode.activeVideos.has(i))
      const j = free ? joinAt(this.laneJoins(lane).joins, L) : null
      // Music-driven lane modulation (R14-modulation-video-c), at the output frame the export's scene window gives it.
      const mod = this.pictureMod.laneAt(p, panel.id, sceneFrames(scene, fps).f0 + localFrame)
      const draw = (shot: Shot, deck: Deck): PanelPaint => {
        const r = this.paintShot(i, panel, rect, framing, shot, deck, mod)
        if (!r.exact) inexact()
        if (r.video) videos.add(i)
        return r.paint
      }
      if (!j) {
        const shot = this.shotAt(scene, panel, localFrame, frac, playing)
        let deck: Deck
        if (mode.role === 'still') deck = mode.activeVideos.has(i) ? { kind: 'still' } : { kind: 'paused' }
        else {
          const next = mode.role === 'active' ? (mode.partners[i] ?? null) : shot.clip ? this.nextVideo(sceneIndex, panel, shot.clipIndex) : null
          deck = { kind: 'active', next, playing }
        }
        paints.push(draw(shot, deck))
        if (!videos.has(i)) this.videos.idle(i)
        return
      }
      // A transition between two clips of this panel.
      const outgoing = this.shotAt(scene, panel, localFrame, frac, playing && L < j.at, j.index - 1)
      const incoming = this.shotAt(scene, panel, localFrame, frac, playing && L >= j.at, j.index)
      const [act, still] = L < j.at ? [outgoing, incoming] : [incoming, outgoing]
      const actPaint = draw(act, { kind: 'active', next: still.want ?? null, playing })
      const stillPaint = draw(still, act.want ? { kind: 'still' } : { kind: 'paused' })
      if (!videos.has(i)) this.videos.idle(i)
      const [pa, pb] = L < j.at ? [actPaint, stillPaint] : [stillPaint, actPaint]
      const m = mixAt(j, L - (j.at - j.before))
      if (m.show === 'both') paints.push(pa, { ...pb, alpha: m.w })
      else if (m.show === 'shaped') paints.push(pa, { ...pb, shaped: { kind: j.kind as ShapedKind, params: j.params!, p: m.p, w: rect.w, h: rect.h, flip: panel.flip } })
      else paints.push({ ...(m.show === 'a' ? pa : pb), veil: { color: j.color, alpha: m.veil } })
    }
  }

  /** The clip's imported-LUT paint fields; kicks off the cube load (and a repaint) when it is not cached yet. */
  private userLutFxOf(clip: Shot['clip']): Pick<PanelPaint, 'userLutCube' | 'userLutIntensity' | 'userLutOrder'> {
    const ul = userLutOf(clip)
    if (!ul.id) return {}
    const peeked = peekUserLutCube(ul.id)
    if (peeked === undefined) {
      void ensureUserLutCube(ul.id).then(() => {
        this.dirty = true
      })
    }
    return { userLutCube: peeked ?? null, userLutIntensity: ul.intensity, userLutOrder: ul.order }
  }

  private paintShot(
    i: number,
    panel: ScenePanel,
    rect: PxRect,
    framing: { fit: FitMode; focusX: number; focusY: number },
    shot: Shot,
    deck: Deck,
    /** The lane's music-driven modulation at this frame (none: the clip's own keyframes only). */
    mod?: VisualModState
  ): { paint: PanelPaint; exact: boolean; video: boolean } {
    const p = this.project!
    const fps = p.render.fps
    const item = shot.item
    // CM-6 preview: when the 9:16 / 1:1 aspect chip is chosen, use the same focus chain as the Also-make reframe export.
    // M8: only the explicit chip reframes; a square or tall project previews with its own fit, as it exports.
    const viewAspect: AspectId | null = reframeAspectOf(p)
    const reframe = viewAspect
      ? (() => {
          const f = focusFor(shot.clip, viewAspect, framing)
          return { fit: 'cover' as const, focusX: f.x, focusY: f.y }
        })()
      : framing
    const paintOf = (extra: Partial<PanelPaint>, it?: MediaItem): PanelPaint => {
      const crop = it ? shot.clip?.crop : undefined
      const size = it ? croppedSize(it.width, it.height, crop) : null
      const fit = size ? resolveFit(reframe.fit, size.w, size.h, rect.w, rect.h) : 'contain'
      const blur = p.render.letterbox === 'blur' && fit === 'contain' ? blurSigma(barBlurRadius(rect.w, rect.h)) : 0
      // The export flips the clip inside its cell, then the panel's cell: together, one combined flip.
      const flip = it ? combineFlips(panel.flip, shot.clip?.flip ?? 'none') : panel.flip
      // Picture keyframes (K1d): the same sampler as the export, at the clip-local time of the frame shown.
      const vk = it ? visualKeyframes(shot.clip?.kf) : undefined
      const clipKf = vk ? visualAt(vk, (shot.k ?? 0) / fps) : undefined
      // The lane's modulation on top (position adds, scale/opacity multiply, rotation adds; colour/blur as a cell filter).
      const mf = it && mod ? modFilter(mod, this.scale) : 'none'
      const kf = it ? (combineLaneMod(clipKf, mod) ?? (mf !== 'none' ? visualAt(undefined, 0) : undefined)) : undefined
      return { rect, flip, frame: null, filter: 'none', fit, focusX: reframe.focusX, focusY: reframe.focusY, blur, crop, ...(kf ? { kf } : {}), ...(mf !== 'none' ? { modFilter: mf } : {}), ...extra }
    }
    // CE-generators: null-source clip with generator → paint shared canvas (same branch as black filler).
    if (shot.clip && !item) {
      const gen = effectiveGenerator(shot.clip) ?? (isMissingGenerator(shot.clip) ? null : cleanGenerator(shot.clip.generator))
      if (gen || isMissingGenerator(shot.clip) || shot.clip.generator) {
        const w = Math.max(2, Math.round(rect.w))
        const h = Math.max(2, Math.round(rect.h))
        const canvas = this.scratchCanvas(w, h)
        const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null
        if (ctx) {
          paintGenerator(ctx as CanvasRenderingContext2D, gen ?? null, { w, h, fps }, (shot.k ?? 0) / fps, shot.clip.duration)
          return { paint: paintOf({ frame: { source: canvas as unknown as CanvasImageSource, w, h }, fit: 'contain' }), exact: true, video: false }
        }
      }
      return { paint: paintOf({}), exact: true, video: false }
    }
    if (!shot.clip || !item) return { paint: paintOf({}), exact: true, video: false }
    const d = shot.clip.dynamic
    const steps: FilterStep[] = [
      ...(item.filter !== 'inherit' && item.filter !== 'none' ? [{ name: item.filter }] : []),
      ...(shot.clip.look ?? []),
      ...(d ? (d.options[dynamicIndex(d, this.flashing ? (shot.k ?? 0) : 0)] ?? []) : [])
    ]
    const g = gradeOf(shot.clip)
    const gradeFx = hasGrade({ grade: g })
      ? { grade: g, gradeBypass: gradeBypass(), gradeSplit: gradeSplitView() }
      : {}
    const lensSpec = lensOf(shot.clip)
    const lensFx = hasLens({ lens: lensSpec }) ? { lens: lensSpec } : {}
    const userLutFx = this.userLutFxOf(shot.clip)
    const keyFx = keyActive(shot.clip.key) ? { key: shot.clip.key } : {}
    const masksFx = primaryMaskFx(shot.clip, (shot.k ?? 0) / fps)
    const fx = { filter: cssFilter(steps), steps, ...gradeFx, ...lensFx, ...userLutFx, ...keyFx, ...masksFx }
    if (item.kind === 'image') {
      const url = needsProxy(item) ? this.proxies.get(item.path) : mediaUrl(item.path)
      if (url === false) return { paint: paintOf({ label: "Can't preview this photo" }), exact: true, video: false }
      if (!url) {
        this.ask(item)
        return { paint: paintOf({ label: 'Preparing preview…' }), exact: true, video: false }
      }
      const f = this.images.get(url, rect.w * this.scale, rect.h * this.scale)
      if (f === false) return { paint: paintOf({ label: "Can't preview this photo" }), exact: true, video: false }
      return { paint: paintOf({ frame: f || null, ...fx }, item), exact: !!f, video: false }
    }
    if (!shot.want) {
      if (shot.url === undefined) this.ask(item)
      // Waiting for a proxy doesn't hold playback up; the panel says so instead.
      return { paint: paintOf({ label: shot.url === false ? "Can't preview this file" : 'Preparing preview…' }), exact: true, video: false }
    }
    const r =
      deck.kind === 'still'
        ? this.videos.still(i, shot.want, fps)
        : this.videos.frame(i, shot.want, deck.kind === 'active' ? deck.next : null, deck.kind === 'active' && deck.playing, deck.kind !== 'active' || shot.holding, fps)
    return { paint: paintOf({ frame: r.frame, ...fx }, item), exact: r.exact, video: deck.kind !== 'still' }
  }

  /** The clip this panel plays next: later in its lane, or first in the same panel of the next scene. */
  private nextVideo(sceneIndex: number, panel: ScenePanel, clipIndex: number): VideoWant | null {
    const a = this.project!.arrangement
    const scene = a.scenes[sceneIndex]
    let c = sourcePanel(scene, panel).clips[clipIndex + 1]
    if (!c) {
      const after = a.scenes[sceneIndex + 1]
      const p = after?.panels[scene.panels.indexOf(panel)]
      c = p ? sourcePanel(after, p).clips[0] : undefined!
    }
    const m = c?.sourceId ? this.items.get(c.sourceId) : undefined
    if (!c || !m || m.kind === 'image' || m.missing) return null
    const url = this.proxies.get(panelProxyKey(m))
    const fps = this.project!.render.fps
    const first = isRemapped(c) ? remapTime(c, 0, clipFrames(c, fps).play, fps, m.naturalDuration ?? null) : decodeTime(0, fps, m.naturalDuration, c.in ?? 0)
    return url ? { clip: c.id, url, time: first, ...(isRemapped(c) ? { mapped: true } : {}) } : null
  }

  /** Requests proxies and decodes photos for the next few seconds of every panel, into the next scene too. */
  private lookAhead(t: number): void {
    const p = this.project!
    const fps = p.render.fps
    const at = sceneAtFrame(p.arrangement, frameAt(t, fps), fps)
    if (!at) return
    const visit = (scene: Scene, from: number, until: number): void => {
      const rects = this.rectsFor(scene)
      scene.panels.forEach((panel, i) => {
        const lane = sourcePanel(scene, panel)
        const laneT = this.laneFrameTime(panel, from, fps)
        let k = Math.max(0, clipIndexAt(lane.clips, laneT))
        let photos = 0
        for (; k < lane.clips.length && lane.clips[k].start < laneT + until; k++) {
          const m = lane.clips[k].sourceId ? this.items.get(lane.clips[k].sourceId!) : undefined
          if (!m || m.missing) continue
          if (needsProxy(m) && !this.proxies.get(panelProxyKey(m))) this.ask(m)
          if (m.kind === 'image' && photos < 4) {
            const url = needsProxy(m) ? this.proxies.get(m.path) : mediaUrl(m.path)
            const r = rects[i] ?? rects[0]
            if (url) this.images.request(url, r.w * this.scale, r.h * this.scale)
            photos++
          }
        }
      })
    }
    visit(at.scene, at.local, LOOKAHEAD)
    const left = at.scene.duration - at.local
    const after = p.arrangement.scenes[at.index + 1]
    if (after && left < LOOKAHEAD) visit(after, 0, LOOKAHEAD - left)
  }

  /** Protected Library items were locked: stop, and drop every frame, element and preview loaded from them. */
  forgetProtected(): void {
    this.pause()
    this.videos.destroy()
    this.layerVideos.destroy()
    this.panelBgVideos.destroy()
    this.bg.destroy()
    this.images.clear()
    this.music.unloadAll()
    for (const k of [...this.proxies.keys()]) if (isProtectedPath(k)) this.proxies.delete(k)
    for (const k of [...this.asked]) if (isProtectedPath(k)) this.asked.delete(k)
    this.dirty = true
  }

  destroy(): void {
    cancelAnimationFrame(this.raf)
    this.offProxy()
    this.offFonts()
    this.offLoudness()
    this.follow?.dispose()
    this.follow = null
    this.videos.destroy()
    this.layerVideos.destroy()
    this.panelBgVideos.destroy()
    this.bg.destroy()
    this.images.clear()
    this.music.destroy()
    reportPlaying(this, false)
    this.clock.close()
    this.listeners.clear()
  }
}
