/**
 * Export goals (3511b / UX-export-normal-and-advanced): the "What's it for?" model behind the Normal export view.
 *
 * Pure: no Electron, Node I/O or UI. A goal + where-option + quality level resolves to a RECIPE that only uses
 * paths that are offered by this build AND verified on this PC (the per-format test encodes in FormatTest).
 * Nothing is recommended from licensing assumptions: a format that is not offered (public-safe HEVC off) or not
 * verified is skipped; when no candidate is left the option is unavailable with a one-line reason.
 *
 * Both views edit the SAME settings: a recipe becomes a patch of existing RenderSettings fields (format,
 * resolution, fps, quality) or of the existing audio RenderRequest fields; no new wire fields.
 *
 * Offered = allowed by the build profile AND resolvable through the codec backend registry (codecBackends.ts, 3495u2);
 * verified = this PC's test encode passed. Swapping a backend never changes a goal or a saved setting.
 */
import type { ResolveContext } from './codecBackends'
import { MP3_KBPS, type RenderBitDepth, type RenderContainer, type StemMode } from './audioRender'
import { audioSummary as audioQualitySummary, cleanAudio, type AudioQuality } from './audioQuality'
import {
  DEFAULT_FORMAT,
  EXPORT_FORMATS,
  exportAudio,
  exportCodecs,
  exportFormat,
  formatAvailability,
  formatBackends,
  hdrOf,
  offeredExportFormats,
  qualityDetail,
  resolveBuildProfile,
  resolveExportFormatId,
  type ExportCodecCapabilities,
  type ExportFormat,
  type ExportFormatId,
  type FormatTest
} from './exportFormats'
import type { EncoderKind, OutputQuality } from './perf'
import type { RenderSettings, Resolution } from './types'

// ---------- vocabulary ----------

/** Internal studio ids; "combined" is shown as Music Video. */
export type ExportStudio = 'video' | 'music' | 'combined'
export type GoalQuality = 'smaller' | 'balanced' | 'best'
export const GOAL_QUALITIES: readonly GoalQuality[] = ['smaller', 'balanced', 'best']
export const GOAL_QUALITY_LABEL: Record<GoalQuality, string> = { smaller: 'Smaller file', balanced: 'Balanced', best: 'Best' }
/** Normal-view quality level -> the existing per-encoder quality setting. */
export const GOAL_TO_OUTPUT_QUALITY: Record<GoalQuality, OutputQuality> = { smaller: 'small', balanced: 'standard', best: 'high' }

export type VideoGoalId = 'share' | 'play' | 'editor' | 'best' | 'archive'
export type AudioGoalId = 'audio' | 'stems' | 'mix'
export type ExportGoalId = VideoGoalId | AudioGoalId

/** `'project'` = same as the project (the default size/fps). */
export type GoalSize = 'project' | Resolution
export type GoalFps = 'project' | number

export interface VideoWhere {
  id: string
  label: string
  size: GoalSize
  fps: GoalFps
  /** Candidate formats in preference order; the first offered + verified one wins. */
  formats: ExportFormatId[]
  quality: GoalQuality
  /** Loudness the destination aims for (advice only; the export does not change the audio). */
  lufs?: number
  why: string
}

export interface AudioWhere {
  id: string
  label: string
  /** Lossless containers ignore `kbps`; MP3 ignores `bitDepth`. */
  container: RenderContainer
  stems?: StemMode
  quality: GoalQuality
  why: string
}

export interface VideoGoal {
  id: VideoGoalId
  kind: 'video'
  label: string
  blurb: string
  where: VideoWhere[]
}

export interface AudioGoal {
  id: AudioGoalId
  kind: 'audio'
  label: string
  blurb: string
  where: AudioWhere[]
}

export type ExportGoal = VideoGoal | AudioGoal

// ---------- catalogue ----------

export const VIDEO_GOALS: Record<VideoGoalId, VideoGoal> = {
  share: {
    id: 'share',
    kind: 'video',
    label: 'Share online',
    blurb: 'YouTube, Shorts, Reels and other sites',
    where: [
      { id: 'youtube', label: 'YouTube', size: 'project', fps: 'project', formats: ['mp4-h264', 'webm-vp9'], quality: 'balanced', lufs: -14, why: 'H.264 MP4 uploads everywhere and YouTube re-encodes it anyway.' },
      { id: 'vertical', label: 'Shorts · TikTok · Reels (9:16)', size: '1080x1920', fps: 'project', formats: ['mp4-h264'], quality: 'balanced', lufs: -14, why: 'Vertical 1080×1920 fills a phone screen; H.264 is accepted by every short-video site.' },
      { id: 'square', label: 'Square post (1:1)', size: '1080x1080', fps: 'project', formats: ['mp4-h264'], quality: 'balanced', lufs: -14, why: 'Square 1080×1080 suits feed posts; H.264 is accepted everywhere.' }
    ]
  },
  play: {
    id: 'play',
    kind: 'video',
    label: 'Play anywhere',
    blurb: 'Phones, TVs and computers',
    where: [
      { id: 'computer', label: 'Computer', size: 'project', fps: 'project', formats: ['mp4-h264', 'webm-vp9'], quality: 'balanced', why: 'H.264 MP4 plays on almost every computer without extra software.' },
      { id: 'phone', label: 'Phone or tablet', size: '1920x1080', fps: 'project', formats: ['mp4-h264'], quality: 'smaller', why: 'Full HD H.264 plays on every phone and keeps the file small to copy.' },
      { id: 'tv', label: 'TV', size: 'project', fps: 'project', formats: ['mp4-hevc', 'mp4-h264'], quality: 'best', lufs: -23, why: 'Smart TVs play HEVC at high quality; TV loudness is about −23 LUFS.' }
    ]
  },
  editor: {
    id: 'editor',
    kind: 'video',
    label: 'Another editor',
    blurb: 'Keep editing in another app',
    where: [
      { id: 'any', label: 'Any editing app', size: 'project', fps: 'project', formats: ['mov-prores'], quality: 'best', why: 'Edit master (MOV) compresses every frame on its own, so other editors scrub and grade it smoothly.' }
    ]
  },
  best: {
    id: 'best',
    kind: 'video',
    label: 'Best quality',
    blurb: 'Highest quality you can still play',
    where: [
      { id: 'delivery', label: 'Playable file', size: 'project', fps: 'project', formats: ['mp4-hevc', 'mp4-h264', 'webm-vp9'], quality: 'best', why: 'HEVC keeps more detail than H.264 at the same size; the file still plays on most devices.' }
    ]
  },
  archive: {
    id: 'archive',
    kind: 'video',
    label: 'Archive',
    blurb: 'Keep a high-quality copy for later',
    where: [
      { id: 'keep', label: 'Long-term copy', size: 'project', fps: 'project', formats: ['mkv-hevc', 'mp4-hevc', 'mkv-h264', 'mp4-h264', 'webm-vp9'], quality: 'best', why: 'High quality in an open container; HEVC when this PC can make it, so the copy stays small.' }
    ]
  }
}

export const AUDIO_GOALS: Record<AudioGoalId, AudioGoal> = {
  audio: {
    id: 'audio',
    kind: 'audio',
    label: 'Audio only',
    blurb: 'A song file to share or play',
    where: [
      { id: 'mp3', label: 'Share (MP3)', container: 'mp3', quality: 'best', why: 'MP3 plays everywhere and is small enough to send.' },
      { id: 'flac', label: 'Lossless (FLAC)', container: 'flac', quality: 'balanced', why: 'FLAC keeps every sample and is about half the size of WAV.' }
    ]
  },
  stems: {
    id: 'stems',
    kind: 'audio',
    label: 'Stems',
    blurb: 'One file per track or group',
    where: [
      { id: 'tracks', label: 'One file per track', container: 'wav', stems: 'tracks', quality: 'balanced', why: '24-bit WAV per track is what mixing engineers and other DAWs expect.' },
      { id: 'groups', label: 'One file per group', container: 'wav', stems: 'groups', quality: 'balanced', why: 'One 24-bit WAV per folder or group keeps the session small.' }
    ]
  },
  mix: {
    id: 'mix',
    kind: 'audio',
    label: 'Mix',
    blurb: 'The full mix for mastering or release',
    where: [
      { id: 'master', label: 'For mastering (WAV)', container: 'wav', quality: 'best', why: '32-bit float WAV keeps all headroom for the mastering step.' },
      { id: 'release', label: 'Release master (WAV 24-bit)', container: 'wav', quality: 'balanced', why: '24-bit WAV is what distributors ask for.' },
      { id: 'cd', label: 'CD (WAV 16-bit)', container: 'wav', quality: 'smaller', why: 'CDs hold 16-bit audio; the render adds dither so quiet parts stay clean.' }
    ]
  }
}

export const goalOf = (id: ExportGoalId): ExportGoal => (id in VIDEO_GOALS ? VIDEO_GOALS[id as VideoGoalId] : AUDIO_GOALS[id as AudioGoalId])

/** Cards in the order each studio shows them (Music: audio first; Music Video: both). */
export const STUDIO_GOALS: Record<ExportStudio, readonly ExportGoalId[]> = {
  video: ['share', 'play', 'editor', 'best', 'audio', 'archive'],
  music: ['audio', 'stems', 'mix'],
  combined: ['share', 'play', 'editor', 'best', 'audio', 'stems', 'mix', 'archive']
}

// ---------- capabilities ----------

export interface FormatCapability {
  /** Offered by this build (public-safe hides HEVC encode). */
  offered: boolean
  /** A test encode passed on this PC. */
  verified: boolean
  /** Not tested yet but always made by the app (MP4 H.264 only). */
  assumed: boolean
  checking: boolean
  /** Encoders whose test encode passed. */
  encoders: EncoderKind[]
  reason?: string
}

export interface GoalCapabilities {
  formats: Record<ExportFormatId, FormatCapability>
  /** The project uses the music engine and it can render offline (video-only projects never start it). */
  audioRender: boolean
  /** Video projects can write a sound-only file through the video pipeline (not built yet). */
  videoAudioOnly: boolean
}

/** Registry context for goal resolution: profile, OS and the encoders really present (null = not probed yet). */
export type GoalBackendContext = Pick<ResolveContext, 'profile' | 'os' | 'present'>

/**
 * Build the capabilities from what the app already knows: the backend registry (3495u2: a format is offered only when
 * its video AND audio codec resolve to an implemented backend allowed in this build profile on this OS and present on
 * this machine), the build profile's codec switches, and this PC's format test encodes.
 * `backends` defaults to the active build profile on Windows with no encoder probe (the app is Windows-first; the main
 * process passes its probed context when it has one).
 */
export function goalCapabilities(
  tests: FormatTest[] | undefined,
  testing: boolean,
  opts: { audioRender: boolean; codecs?: ExportCodecCapabilities; backends?: GoalBackendContext }
): GoalCapabilities {
  const codecs = opts.codecs ?? exportCodecs()
  const ctx: GoalBackendContext = opts.backends ?? { profile: opts.codecs ? (codecs.hevcEncode ? 'private' : 'public-safe') : resolveBuildProfile(), os: 'win', present: null }
  const offered = new Set(offeredExportFormats(codecs).map((f) => f.id))
  const formats = {} as Record<ExportFormatId, FormatCapability>
  for (const f of EXPORT_FORMATS) {
    const a = formatAvailability(f, tests, testing)
    const verified = a.ok && a.encoders.length > 0
    const b = formatBackends(f, ctx)
    const missing = !offered.has(f.id) ? 'Not included in this build.' : (b.video.reason ?? b.audio.reason)
    formats[f.id] = {
      offered: missing === null,
      verified,
      assumed: !verified && a.ok && f.id === DEFAULT_FORMAT,
      checking: a.checking,
      encoders: [...new Set(a.encoders.map((t) => t.encoder))],
      reason: missing ?? a.reason
    }
  }
  return { formats, audioRender: opts.audioRender, videoAudioOnly: false }
}

const usable = (c: FormatCapability): boolean => c.offered && (c.verified || c.assumed)

// ---------- resolution ----------

export type EncoderPlace = 'gpu' | 'cpu'

export interface VideoRecipe {
  kind: 'video'
  goal: VideoGoalId
  where: string
  quality: GoalQuality
  format: ExportFormatId
  resolution: Resolution
  fps: number
  outputQuality: OutputQuality
  /** Where the encode runs: the graphics card when a hardware encoder passed (and the user allows it), else the CPU. */
  encoder: EncoderPlace
  /** True when the format's test encode passed on this PC; false = MP4 H.264 not tested yet. */
  tested: boolean
  /** The preferred format that was skipped because it is not offered or verified. */
  fallbackFrom?: ExportFormatId
  /** The skipped format is not part of this build (vs. not ready on this PC). */
  fallbackNotInBuild?: boolean
  lufs?: number
  why: string
}

export interface AudioRecipe {
  kind: 'audio'
  goal: AudioGoalId
  where: string
  quality: GoalQuality
  container: RenderContainer
  bitDepth: RenderBitDepth
  dither: 'none' | 'tpdf'
  kbps?: number
  stems?: StemMode
  why: string
}

export type ExportRecipe = VideoRecipe | AudioRecipe
export type Resolved<T> = { ok: true; recipe: T } | { ok: false; reason: string }

export interface ProjectShape {
  resolution: Resolution
  fps: number
}

const NO_FORMAT = "This PC hasn't passed a test export for this yet."

function pickFormat(w: VideoWhere, caps: GoalCapabilities): { id: ExportFormatId; fallbackFrom?: ExportFormatId; fallbackInBuild?: boolean } | { reason: string } {
  const first = w.formats[0]
  for (const id of w.formats) if (usable(caps.formats[id])) return id === first ? { id } : { id, fallbackFrom: first, fallbackInBuild: caps.formats[first].offered }
  if (w.formats.some((id) => caps.formats[id].checking)) return { reason: 'Still checking what this PC can export.' }
  const c = caps.formats[first]
  return { reason: c.offered ? (c.reason ?? NO_FORMAT) : 'Not included in this build.' }
}

/** When a goal falls back to a format whose reason differs from the destination's first choice, say why this one. */
const FALLBACK_WHY: Partial<Record<ExportFormatId, string>> = {
  'webm-vp9': 'WebM · VP9 is an open format that web browsers, YouTube and most computer players accept.'
}

const encoderPlace =(c: FormatCapability, allowGpu: boolean): EncoderPlace => (allowGpu && c.encoders.some((e) => e !== 'x264') ? 'gpu' : 'cpu')

export function resolveVideoGoal(
  goal: VideoGoalId,
  whereId: string,
  quality: GoalQuality | null,
  project: ProjectShape,
  caps: GoalCapabilities,
  opts: { allowGpu?: boolean } = {}
): Resolved<VideoRecipe> {
  const w = VIDEO_GOALS[goal].where.find((x) => x.id === whereId)
  if (!w) return { ok: false, reason: 'Unknown destination.' }
  const f = pickFormat(w, caps)
  if ('reason' in f) return { ok: false, reason: f.reason }
  const c = caps.formats[f.id]
  const q = quality ?? w.quality
  const recipe: VideoRecipe = {
    kind: 'video',
    goal,
    where: w.id,
    quality: q,
    format: f.id,
    resolution: w.size === 'project' ? project.resolution : w.size,
    fps: w.fps === 'project' ? project.fps : w.fps,
    outputQuality: GOAL_TO_OUTPUT_QUALITY[q],
    encoder: encoderPlace(c, opts.allowGpu !== false),
    tested: c.verified,
    why: (f.fallbackFrom && FALLBACK_WHY[f.id]) || w.why
  }
  if (f.fallbackFrom) {
    recipe.fallbackFrom = f.fallbackFrom
    if (f.fallbackInBuild === false) recipe.fallbackNotInBuild = true
  }
  if (w.lufs !== undefined) recipe.lufs = w.lufs
  return { ok: true, recipe }
}

const LOSSLESS_DEPTH: Record<GoalQuality, RenderBitDepth> = { smaller: 16, balanced: 24, best: 32 }
const MP3_FOR: Record<GoalQuality, number> = { smaller: MP3_KBPS[1], balanced: MP3_KBPS[2], best: MP3_KBPS[3] }

export function resolveAudioGoal(goal: AudioGoalId, whereId: string, quality: GoalQuality | null, caps: GoalCapabilities): Resolved<AudioRecipe> {
  const w = AUDIO_GOALS[goal].where.find((x) => x.id === whereId)
  if (!w) return { ok: false, reason: 'Unknown destination.' }
  if (!caps.audioRender) return { ok: false, reason: NO_AUDIO_RENDER }
  const q = quality ?? w.quality
  // AIFF/FLAC hold 16/24 bit; 32-bit float is WAV only.
  const depth = LOSSLESS_DEPTH[q] === 32 && w.container !== 'wav' ? 24 : LOSSLESS_DEPTH[q]
  const recipe: AudioRecipe = {
    kind: 'audio',
    goal,
    where: w.id,
    quality: q,
    container: w.container,
    bitDepth: w.container === 'mp3' ? 16 : depth,
    dither: w.container !== 'mp3' && depth === 16 ? 'tpdf' : 'none',
    why: w.why
  }
  if (w.container === 'mp3') recipe.kbps = MP3_FOR[q]
  if (w.stems) recipe.stems = w.stems
  return { ok: true, recipe }
}

/** Sound-only files are rendered by the music engine; video-only projects never start it. */
export const NO_AUDIO_RENDER = 'Sound-only files come from the Music engine, which this project does not use.'

export function resolveGoal(goal: ExportGoalId, whereId: string, quality: GoalQuality | null, project: ProjectShape, caps: GoalCapabilities, opts: { allowGpu?: boolean } = {}): Resolved<ExportRecipe> {
  return goalOf(goal).kind === 'video' ? resolveVideoGoal(goal as VideoGoalId, whereId, quality, project, caps, opts) : resolveAudioGoal(goal as AudioGoalId, whereId, quality, caps)
}

// ---------- what the Normal view lists ----------

export interface WhereChoice {
  id: string
  label: string
  available: boolean
  reason?: string
}

export interface GoalChoice {
  id: ExportGoalId
  label: string
  blurb: string
  available: boolean
  /** One line shown instead of a dead card. */
  reason?: string
  where: WhereChoice[]
}

/** The goal cards for a studio; a goal is available when at least one of its destinations resolves. */
export function goalChoices(studio: ExportStudio, project: ProjectShape, caps: GoalCapabilities): GoalChoice[] {
  return STUDIO_GOALS[studio].map((id) => {
    const g = goalOf(id)
    const where: WhereChoice[] = g.where.map((w) => {
      const r = resolveGoal(id, w.id, null, project, caps)
      return r.ok ? { id: w.id, label: w.label, available: true } : { id: w.id, label: w.label, available: false, reason: r.reason }
    })
    const firstOk = where.find((w) => w.available)
    const choice: GoalChoice = { id, label: g.label, blurb: g.blurb, available: !!firstOk, where }
    if (!firstOk) choice.reason = where[0]?.reason ?? NO_FORMAT
    return choice
  })
}

// ---------- applying and recognising (view sync) ----------

export type VideoPatch = Pick<RenderSettings, 'format' | 'resolution' | 'fps' | 'quality' | 'hdr' | 'audioQuality'>

/** The settings patch a video recipe applies. Existing fields only; HDR and custom audio go back to the format defaults. */
export function videoRecipePatch(r: VideoRecipe): VideoPatch {
  return { format: r.format, resolution: r.resolution, fps: r.fps, quality: r.outputQuality, hdr: null, audioQuality: null }
}

type ExportSettings = Pick<RenderSettings, 'format' | 'resolution' | 'fps' | 'quality' | 'hdr' | 'audioQuality'>

const sameAudio = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/** True when the settings are exactly what the recipe makes (Advanced has not changed anything Normal can't show). */
export function matchesVideoRecipe(s: ExportSettings, r: VideoRecipe): boolean {
  const f = exportFormat(resolveExportFormatId(s.format).id)
  return (
    f.id === r.format &&
    s.resolution === r.resolution &&
    s.fps === r.fps &&
    s.quality === r.outputQuality &&
    hdrOf(s) === null &&
    sameAudio(exportAudio(s), cleanAudio(f.container, null))
  )
}

export interface GoalSelection {
  goal: VideoGoalId
  where: string
  quality: GoalQuality
}

/**
 * Which Normal-view selection the current settings correspond to, or null = "Custom settings".
 * Prefers `hint` (the selection the user last made) so two goals with the same recipe don't flip.
 */
export function recognizeVideoGoal(
  s: ExportSettings,
  studio: ExportStudio,
  project: ProjectShape,
  caps: GoalCapabilities,
  hint?: GoalSelection | null,
  opts: { allowGpu?: boolean } = {}
): GoalSelection | null {
  const tries: GoalSelection[] = []
  if (hint) tries.push(hint)
  for (const id of STUDIO_GOALS[studio]) {
    const g = goalOf(id)
    if (g.kind !== 'video') continue
    for (const w of g.where) for (const q of GOAL_QUALITIES) tries.push({ goal: g.id, where: w.id, quality: q })
  }
  for (const t of tries) {
    if (!STUDIO_GOALS[studio].includes(t.goal)) continue
    const r = resolveVideoGoal(t.goal, t.where, t.quality, project, caps, opts)
    if (r.ok && matchesVideoRecipe(s, r.recipe)) return t
  }
  return null
}

// ---------- summary and "Why this?" ----------

const ENCODER_WORDS: Record<EncoderPlace, string> = { gpu: 'graphics card', cpu: 'CPU' }

/** e.g. "MP4 · H.264 + AAC · 1920×1080 · 30 fps · graphics card". */
export function videoSummary(r: VideoRecipe): string {
  return `${exportFormat(r.format).label} · ${r.resolution.replace('x', '×')} · ${r.fps} fps · ${ENCODER_WORDS[r.encoder]}`
}

export function audioSummary(r: AudioRecipe): string {
  const what = r.container === 'mp3' ? `MP3 ${r.kbps} kb/s` : `${r.container.toUpperCase()} ${r.bitDepth === 32 ? '32-bit float' : `${r.bitDepth}-bit`}`
  return r.stems ? `${what} · ${r.stems === 'tracks' ? 'one file per track' : 'one file per group'}` : what
}

// ---------- Advanced view ----------

export type AdvancedSectionId = 'format' | 'video' | 'audio' | 'colour' | 'range' | 'captions' | 'meta' | 'batch' | 'after' | 'presets'

/** The spec's 10 sections in order; `built: false` = needs render-pipeline work, never listed (no fake controls). */
export const ADVANCED_SECTIONS: readonly { id: AdvancedSectionId; label: string; built: boolean; music: boolean }[] = [
  { id: 'format', label: 'Format and encoder', built: true, music: false },
  { id: 'video', label: 'Video', built: true, music: false },
  { id: 'audio', label: 'Audio', built: true, music: true },
  { id: 'colour', label: 'Colour and HDR', built: true, music: false },
  { id: 'range', label: 'Range and parts', built: true, music: true },
  { id: 'captions', label: 'Captions and chapters', built: false, music: false },
  // Video metadata (title, artist, copyright) needs pipeline work; Music has its title tag.
  { id: 'meta', label: 'Metadata', built: false, music: true },
  { id: 'batch', label: 'Several videos', built: true, music: false },
  { id: 'after', label: 'After export', built: true, music: true },
  { id: 'presets', label: 'Presets', built: true, music: true }
]

/** Sections the video Advanced view lists. Quick mode keeps HDR out of the export window, as before. */
export function advancedSections(opts: { quick: boolean }): { id: AdvancedSectionId; label: string }[] {
  return ADVANCED_SECTIONS.filter((x) => x.built && !(opts.quick && x.id === 'colour')).map(({ id, label }) => ({ id, label }))
}

/** Read-only "Show technical summary" rows for the video export (no command-line editing). */
export function technicalSummary(o: {
  fmt: ExportFormat
  quality: OutputQuality
  encoder: EncoderKind
  resolution: Resolution
  fps: number
  audio: AudioQuality
  hdr: ReturnType<typeof hdrOf>
  tests: FormatTest[] | undefined
}): [string, string][] {
  const [vc] = o.fmt.label.split(' + ')
  const test = o.tests?.find((t) => t.ok && t.format === o.fmt.id && t.encoder === o.encoder) ?? o.tests?.find((t) => t.ok && t.format === o.fmt.id)
  return [
    ['Container', o.fmt.ext.slice(1).toUpperCase()],
    ['Video', `${vc.split(' · ').pop()} · ${o.resolution.replace('x', '×')} · ${o.fps} fps · ${qualityDetail(o.fmt, o.quality, o.encoder)}`],
    ['Audio', audioQualitySummary(o.audio)],
    ['Colour', o.hdr ? `HDR ${o.hdr.transfer === 'pq' ? 'PQ (HDR10)' : 'HLG'}, BT.2020 10-bit, reference white ${o.hdr.refWhite} nits` : 'SDR, BT.709 8-bit'],
    ['Test export', test ? `passed on this PC (${test.id}${test.ms ? `, ${test.ms} ms` : ''})` : o.fmt.id === DEFAULT_FORMAT ? 'not tested yet (always made by the app)' : 'not passed on this PC yet']
  ]
}

/** One or two plain sentences: why this recipe, and whether this PC has proven it. */
export function whyThis(r: ExportRecipe): string {
  if (r.kind === 'audio') return r.why
  const parts = [r.why]
  if (r.fallbackFrom) parts.push(`${exportFormat(r.fallbackFrom).label.split(' + ')[0]} ${r.fallbackNotInBuild ? "isn't included in this build" : "isn't ready on this PC"}, so ${exportFormat(r.format).label.split(' + ')[0]} is used.`)
  parts.push(r.tested ? `Tested on this PC (${ENCODER_WORDS[r.encoder]}).` : 'Not tested on this PC yet; the app has always made this format.')
  return parts.join(' ')
}
