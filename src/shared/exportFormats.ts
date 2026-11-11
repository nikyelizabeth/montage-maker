import { audioBitrate, cleanAudio, MIX_SOURCE, type AudioCodec, type AudioQuality } from './audioQuality'
import { resolveBackend, type BuildProfileId, type Resolution, type ResolveContext, type WorkflowCategory } from './codecBackends'
import { cleanHdr, type HdrSettings } from './color'
import { backgroundSoundOn } from './montage/audio'
import type { DeliverableVariant } from './estimate'
import type { EffectScopes } from './montage/effects'
import { gutterPx, panelRects, parseResolution } from './montage/layouts'
import { partSuffix, type PartSplit } from './parts'
import { encoderLabel, X264_CRF, type EncoderKind, type EncoderRef, type OutputQuality } from './perf'
import { defaultPanel } from './project'
import { DEFAULT_AUDIO_MIX, type Project, type RenderSettings } from './types'

/**
 * Video export formats. Each is a container with one video and one audio codec; every combination
 * of format and encoder is checked with a short test encode before it is offered.
 */

export type ExportFormatId = 'mp4-h264' | 'mp4-hevc' | 'mov-prores' | 'mkv-h264' | 'mkv-hevc' | 'webm-vp9' | 'mp4-av1'
export type VideoCodecId = 'h264' | 'hevc' | 'prores' | 'vp9' | 'av1'
export type AudioCodecId = AudioCodec
export type Container = 'mp4' | 'mov' | 'mkv' | 'webm'

export interface ExportFormat {
  id: ExportFormatId
  label: string
  container: Container
  ext: string
  video: VideoCodecId
  audio: AudioCodecId
  note: string
}

export const DEFAULT_FORMAT: ExportFormatId = 'mp4-h264'

export const EXPORT_FORMATS: ExportFormat[] = [
  { id: 'mp4-h264', label: 'MP4 · H.264 + AAC', container: 'mp4', ext: '.mp4', video: 'h264', audio: 'aac', note: 'Plays almost everywhere.' },
  { id: 'mp4-hevc', label: 'MP4 · HEVC (H.265) + AAC', container: 'mp4', ext: '.mp4', video: 'hevc', audio: 'aac', note: 'Smaller files at similar quality; some older devices and browsers can’t play it.' },
  {
    id: 'mov-prores',
    label: 'Edit master (MOV)',
    container: 'mov',
    ext: '.mov',
    video: 'prores',
    audio: 'pcm',
    note: 'High-quality editing format with independently compressed frames, designed for smooth editing, color grading and finishing. Produces larger files than typical delivery formats.'
  },
  { id: 'mkv-h264', label: 'MKV · H.264 + AAC', container: 'mkv', ext: '.mkv', video: 'h264', audio: 'aac', note: 'Same picture as MP4 in a Matroska file.' },
  { id: 'mkv-hevc', label: 'MKV · HEVC + AAC', container: 'mkv', ext: '.mkv', video: 'hevc', audio: 'aac', note: 'HEVC in a Matroska file.' },
  { id: 'webm-vp9', label: 'WebM · VP9 + Opus', container: 'webm', ext: '.webm', video: 'vp9', audio: 'opus', note: 'For the web. Encoded on the CPU, which is slow.' },
  { id: 'mp4-av1', label: 'MP4 · AV1 + AAC', container: 'mp4', ext: '.mp4', video: 'av1', audio: 'aac', note: 'Smallest files; needs a recent player. Uses an NVIDIA RTX 40 card when there is one, otherwise the CPU (slower).' }
]

/**
 * Build-profile codec capabilities (3514d public-safe distribution). Same shape is reusable for Edit master later.
 * Default = private/dev/milestone-private → HEVC encode ON. `MM_BUILD_PROFILE=public-safe` turns it OFF.
 * Not a Labs flag.
 */
export type { BuildProfileId }

export interface ExportCodecCapabilities {
  hevcEncode: boolean
}

export const HEVC_ENCODE_FALLBACK_NOTICE = "H.265 export isn't available; using H.264."

const HEVC_TO_H264: Record<'mp4-hevc' | 'mkv-hevc', ExportFormatId> = {
  'mp4-hevc': 'mp4-h264',
  'mkv-hevc': 'mkv-h264'
}

let exportCodecsOverride: ExportCodecCapabilities | null = null

/** Profile baked in at bundle time (electron.vite.config define, from MM_BUILD_PROFILE when packaging). */
declare const __MM_BUILD_PROFILE__: string | undefined
const bakedBuildProfile = (): string | undefined => (typeof __MM_BUILD_PROFILE__ !== 'undefined' ? __MM_BUILD_PROFILE__ : undefined)

/**
 * The distribution profile: public-safe when the bundle was built as public-safe (baked, so a packaged app needs no env
 * var and cannot be switched back to private by one) or when MM_BUILD_PROFILE says so (dev runs, tests).
 */
export function resolveBuildProfile(env: NodeJS.ProcessEnv | Record<string, string | undefined> = typeof process !== 'undefined' ? process.env : {}, baked: string | undefined = bakedBuildProfile()): BuildProfileId {
  return baked === 'public-safe' || env['MM_BUILD_PROFILE'] === 'public-safe' ? 'public-safe' : 'private'
}

export function exportCodecsForProfile(profile: BuildProfileId): ExportCodecCapabilities {
  return { hevcEncode: profile !== 'public-safe' }
}

/** Active export-codec capabilities for this process (override, else env profile, else private/ON). */
export function exportCodecs(): ExportCodecCapabilities {
  return exportCodecsOverride ?? exportCodecsForProfile(resolveBuildProfile())
}

/** Test / package-time override. Pass `null` to restore the env-based default. */
export function setExportCodecs(caps: ExportCodecCapabilities | null): void {
  exportCodecsOverride = caps
}

/** Formats shown in user-facing encode/export pickers for the active profile. Catalog stays complete. */
export function offeredExportFormats(caps: ExportCodecCapabilities = exportCodecs()): ExportFormat[] {
  return caps.hevcEncode ? EXPORT_FORMATS : EXPORT_FORMATS.filter((f) => f.video !== 'hevc')
}

/**
 * Resolve a saved or requested format id. When HEVC encode is off, map to the matching H.264 sibling
 * and return the one-line notice (does not drop other settings).
 */
export function resolveExportFormatId(
  id: string | undefined | null,
  caps: ExportCodecCapabilities = exportCodecs()
): { id: ExportFormatId; remappedFromHevc: boolean; notice: string | null } {
  const raw = exportFormat(id)
  if (!caps.hevcEncode && (raw.id === 'mp4-hevc' || raw.id === 'mkv-hevc')) {
    return { id: HEVC_TO_H264[raw.id], remappedFromHevc: true, notice: HEVC_ENCODE_FALLBACK_NOTICE }
  }
  return { id: raw.id, remappedFromHevc: false, notice: null }
}

/** Map an HEVC ExportFormat to its H.264 sibling when encode is disabled (main-process guard). */
export function guardHevcEncodeFormat(f: ExportFormat, caps: ExportCodecCapabilities = exportCodecs()): ExportFormat {
  if (caps.hevcEncode || f.video !== 'hevc') return f
  return exportFormat(f.container === 'mkv' ? 'mkv-h264' : 'mp4-h264')
}

export function exportFormat(id: string | undefined | null): ExportFormat {
  return EXPORT_FORMATS.find((f) => f.id === id) ?? EXPORT_FORMATS[0]
}

/** Effective format for render/export: remaps HEVC → H.264 when `exportCodecs.hevcEncode` is off. */
export const formatOf = (s: Pick<RenderSettings, 'format'>): ExportFormat => exportFormat(resolveExportFormatId(s.format).id)

/** The export's audio encoding: the chosen settings when the format's container can hold them, else the format's default. */
export const exportAudio = (s: Pick<RenderSettings, 'format' | 'audioQuality'>): AudioQuality => cleanAudio(formatOf(s).container, s.audioQuality)

// ---------- HDR ----------

/** The HDR setting of an export (null: SDR). Unset, off and malformed values all read as SDR. */
export const hdrOf = (s: Pick<RenderSettings, 'hdr'>): HdrSettings | null => cleanHdr(s.hdr)

/**
 * Why this format can't carry the HDR setting, or null when it can. HEVC (HLG, PQ) and Edit master / prores_ks (HLG, PQ) work;
 * AV1 only as HLG (NVENC writes no HDR10 metadata and the CPU path is not set up for it); H.264 and VP9 are 8-bit here.
 */
export function hdrRefusal(f: ExportFormat, h: HdrSettings): string | null {
  switch (f.video) {
    case 'h264':
      return "H.264 can't carry HDR here. Choose HEVC, AV1 or Edit master."
    case 'vp9':
      return "WebM VP9 can't be used for HDR yet. Choose HEVC, AV1 or Edit master."
    case 'av1':
      return h.transfer === 'pq' ? 'AV1 can only make HLG HDR here (it writes no HDR10 data). Choose HLG, HEVC or Edit master.' : null
    default:
      return null
  }
}

/** Which encoders can make each video codec. AV1: NVENC (RTX 40+) when it passes its test, otherwise the CPU (SVT-AV1, then libaom). */
export function codecEncoders(video: VideoCodecId): EncoderKind[] {
  switch (video) {
    case 'h264':
      return ['x264', 'nvenc', 'qsv', 'amf']
    case 'hevc':
      return ['x264', 'nvenc']
    case 'av1':
      return ['x264', 'nvenc']
    default:
      return ['x264']
  }
}

/** e.g. "CPU (x265)" or "NVIDIA NVENC (AV1) on RTX 4080". */
export function formatEncoderLabel(f: ExportFormat, e: EncoderRef): string {
  if (f.video === 'h264') return encoderLabel(e)
  const name = { hevc: 'HEVC', av1: 'AV1', prores: 'Edit master', vp9: 'VP9' }[f.video]
  if (e.kind === 'x264') return `CPU (${f.video === 'hevc' ? 'x265' : f.video === 'av1' ? 'SVT-AV1' : name})`
  return `${encoderLabel(e).replace(/^(NVIDIA NVENC|Intel Quick Sync|AMD AMF)/, `$1 (${name})`)}`
}

// ---------- workflow categories + backends (ARCH-codec-backends-and-build-profiles) ----------

/** Export workflow category: labels only, same pipeline; the backend behind each stays swappable. */
export function workflowCategory(f: ExportFormat): WorkflowCategory {
  const v: string = f.video // dnxhr / ffv1 formats are reserved (registry 'planned')
  return v === 'prores' || v === 'dnxhr' ? 'edit-master' : v === 'ffv1' ? 'lossless-master' : 'delivery'
}
export const WORKFLOW_CATEGORY_LABELS: Record<WorkflowCategory, string> = {
  delivery: 'Delivery export',
  'edit-master': 'Edit master',
  'lossless-master': 'Lossless master'
}

/**
 * The video and audio implementations a format would use in a build profile on an OS (backend registry). Projects and
 * presets store only the format id, so swapping the backend never changes them.
 */
export function formatBackends(f: ExportFormat, ctx: ResolveContext): { video: Resolution; audio: Resolution } {
  return { video: resolveBackend(f.video, ctx), audio: resolveBackend(f.audio, ctx) }
}

// ---------- quality ----------

/** H.264 values; NVENC values were matched to x264 by SSIM on test footage. */
export const H264_NVENC_CQ: Record<OutputQuality, number> = { high: 23, standard: 25, small: 28 }
export const H264_QSV_QUALITY: Record<OutputQuality, number> = { high: 22, standard: 25, small: 28 }
export const H264_AMF_QP: Record<OutputQuality, number> = { high: 20, standard: 23, small: 26 }
export const X265_CRF: Record<OutputQuality, number> = { high: 20, standard: 22, small: 25 }
export const HEVC_NVENC_CQ: Record<OutputQuality, number> = { high: 25, standard: 27, small: 30 }
export const VP9_CRF: Record<OutputQuality, number> = { high: 28, standard: 31, small: 35 }
export const AV1_NVENC_CQ: Record<OutputQuality, number> = { high: 28, standard: 31, small: 35 }
/** SVT-AV1 CRF (0–63) for the CPU path; libaom uses the same numbers. */
export const AV1_SVT_CRF: Record<OutputQuality, number> = { high: 27, standard: 32, small: 37 }
/** prores_ks profiles used by export quality: 1 = LT, 2 = Standard, 3 = HQ (internal numbers unchanged). */
export const PRORES_PROFILE: Record<OutputQuality, number> = { high: 3, standard: 2, small: 1 }
/**
 * User-facing Edit master profile labels. Verified encode facts for profiles we write (1–3):
 * yuv422p10le, 10-bit, no alpha. Proxy / 4:4:4:4 names are reserved for future profiles we do not export yet.
 */
export const EDIT_MASTER_PROFILE_NAMES: Record<number, string> = {
  0: 'Proxy',
  1: 'Light',
  2: 'Standard',
  3: 'High',
  4: '4:4:4:4 (with alpha)',
  5: '4:4:4:4 Extra'
}
/** Quality-row detail: profile name plus verified chroma/bit depth for profiles 1–3. */
const EDIT_MASTER_QUALITY_DETAIL: Record<number, string> = {
  1: 'Light (4:2:2 10-bit)',
  2: 'Standard (4:2:2 10-bit)',
  3: 'High (4:2:2 10-bit)'
}

/** What a quality level means for this format and encoder, e.g. "x265 CRF 22". */
export function qualityDetail(f: ExportFormat, q: OutputQuality, enc: EncoderKind): string {
  switch (f.video) {
    case 'h264':
      return enc === 'nvenc' ? `NVENC CQ ${H264_NVENC_CQ[q]}` : enc === 'qsv' ? `Quick Sync quality ${H264_QSV_QUALITY[q]}` : enc === 'amf' ? `AMF QP ${H264_AMF_QP[q]}` : `x264 CRF ${X264_CRF[q]}`
    case 'hevc':
      return enc === 'nvenc' ? `NVENC CQ ${HEVC_NVENC_CQ[q]}` : `x265 CRF ${X265_CRF[q]}`
    case 'vp9':
      return `VP9 CRF ${VP9_CRF[q]}`
    case 'av1':
      return enc === 'nvenc' ? `NVENC AV1 CQ ${AV1_NVENC_CQ[q]}` : `SVT-AV1 CRF ${AV1_SVT_CRF[q]}`
    case 'prores':
      return EDIT_MASTER_QUALITY_DETAIL[PRORES_PROFILE[q]]
  }
}

// ---------- size estimate ----------

/** Typical bits per pixel per frame at Standard quality for montage footage (photos move little). */
const BPP: Record<VideoCodecId, number> = { h264: 0.08, hevc: 0.05, vp9: 0.055, av1: 0.04, prores: 0 }
const QUALITY_FACTOR: Record<OutputQuality, number> = { high: 1.35, standard: 1, small: 0.7 }
/** Apple's target rates at 1920×1080, 29.97 fps, in bits per second. */
const PRORES_BPS: Record<number, number> = { 1: 102e6, 2: 147e6, 3: 220e6 }
/** A rough output size in bytes. Only an estimate: real sizes depend on the pictures. */
export function estimateOutputBytes(
  f: ExportFormat,
  q: OutputQuality,
  W: number,
  H: number,
  fps: number,
  seconds: number,
  withAudio: boolean,
  audio: AudioQuality = cleanAudio(f.container, null)
): number {
  const pixelsPerSecond = W * H * fps
  const video = f.video === 'prores' ? (PRORES_BPS[PRORES_PROFILE[q]] * pixelsPerSecond) / (1920 * 1080 * 29.97) : pixelsPerSecond * BPP[f.video] * QUALITY_FACTOR[q]
  return (Math.max(0, seconds) * (video + (withAudio ? audioBitrate(audio, MIX_SOURCE).bps : 0))) / 8
}

// ---------- format tests ----------

/** A 1-second test encode of one format with one encoder (cached with the hardware tests). */
export interface FormatTest {
  /** `<format>@<encoder test id or cpu>`, e.g. `mp4-hevc@nvenc:0`. */
  id: string
  format: ExportFormatId
  encoder: EncoderKind
  /** The H.264 hardware test this encoder belongs to; null for the CPU. */
  testId: string | null
  device: number
  ok: boolean
  reason?: string
  ms?: number
}

export const formatTestId = (format: ExportFormatId, testId: string | null): string => `${format}@${testId ?? 'cpu'}`

export interface FormatAvailability {
  /** Some encoder passed (or tests haven't run yet for a format that has a CPU encoder). */
  ok: boolean
  /** Tests for this format are still running. */
  checking: boolean
  encoders: FormatTest[]
  reason?: string
}

export function formatAvailability(f: ExportFormat, tests: FormatTest[] | undefined, testing: boolean): FormatAvailability {
  const mine = (tests ?? []).filter((t) => t.format === f.id)
  const passed = mine.filter((t) => t.ok)
  if (passed.length) return { ok: true, checking: false, encoders: passed }
  if (!mine.length) {
    // Not tested yet: H.264 MP4 always works (it is what the app has always made); others wait.
    if (testing) return { ok: f.id === DEFAULT_FORMAT, checking: true, encoders: [] }
    return { ok: f.id === DEFAULT_FORMAT, checking: false, encoders: [], reason: f.id === DEFAULT_FORMAT ? undefined : 'Not checked on this computer.' }
  }
  return { ok: false, checking: false, encoders: [], reason: mine.find((t) => t.reason)?.reason ?? 'The test encode failed.' }
}

// ---------- export requests ----------

export type ExportScope = 'full' | 'range' | 'panels'
export type PanelSound = 'both' | 'music' | 'panel' | 'none'

/** What goes into one panel's file. */
export interface PanelFile {
  /** Panel number (ScenePanel.index). */
  panel: number
  sound: PanelSound
  /** Overlays and texts placed on this panel. */
  overlays: boolean
}

export interface ExportRequest {
  scope: ExportScope
  /** Seconds of the montage, for `range`. */
  range?: { start: number; end: number }
  panels?: PanelFile[]
  /** File name without extension; numbered or suffixed per file. */
  name: string
  /** `number`: never touch existing files. `replace`: overwrite a previous export with the same name. */
  collision: 'number' | 'replace'
  /** `range` scope: one file, or the whole montage or the range cut into equal parts. */
  split?: PartSplit
  /**
   * More versions of the same picture, written next to the main file (3514nbb): a smaller copy, a vertical
   * 9:16 crop. Only for the whole of a single-scene montage made as one file (`versionsProblem`).
   */
  versions?: DeliverableVariant[]
}

/** The "Also make" choices of the Export window. */
export const VERSION_720P: DeliverableVariant = { kind: 'scale', height: 720 }
export const VERSION_VERTICAL: DeliverableVariant = { kind: 'vertical' }

/** Added to the main file's name for a version: " (720p)", " (vertical)". */
export function versionSuffix(v: DeliverableVariant): string {
  return v.kind === 'scale' ? ` (${v.height}p)` : v.kind === 'vertical' ? ' (vertical)' : ''
}

const sameVariant = (a: DeliverableVariant, b: DeliverableVariant): boolean => a.kind === b.kind && (a.kind !== 'scale' || a.height === (b as { height: number }).height)

/** Versions read from outside (IPC, saved jobs): known kinds only, no main, no repeats, at most 4. */
export function cleanVersions(v: unknown): DeliverableVariant[] | undefined {
  if (!Array.isArray(v)) return undefined
  const out: DeliverableVariant[] = []
  for (const x of v.slice(0, 8) as { kind?: unknown; height?: unknown }[]) {
    const d: DeliverableVariant | null =
      x?.kind === 'vertical'
        ? { kind: 'vertical' }
        : x?.kind === 'scale' && typeof x.height === 'number' && Number.isInteger(x.height) && x.height >= 144 && x.height <= 4320
          ? { kind: 'scale', height: x.height }
          : null
    if (d && !out.some((o) => sameVariant(o, d)) && out.length < 4) out.push(d)
  }
  return out.length ? out : undefined
}

/** Why this version can't be made of a `W`x`H` picture (null: it can). */
export function variantProblem(v: DeliverableVariant, W: number, H: number): string | null {
  if (v.kind === 'scale' && v.height >= H) return `The video is already ${H} pixels high or smaller.`
  if (v.kind === 'vertical' && W * 16 <= H * 9) return 'The video is already vertical.'
  return null
}

/**
 * Why extra versions can't be made with this request (null: they can). They are made from the one picture of a
 * single-scene montage: the whole montage, one file, no equal parts.
 */
export function versionsProblem(p: Pick<Project, 'arrangement' | 'render'>, req: Pick<ExportRequest, 'scope' | 'split'>): string | null {
  if (req.scope !== 'full') return 'Other versions are made only when the whole montage is exported as one file.'
  if (Math.max(1, Math.floor(p.render.batchCount)) > 1) return 'Other versions are made only when the export makes one video.'
  if (p.arrangement.scenes.length !== 1) return 'Other versions are made only for a montage with one layout and no inserted scenes.'
  return null
}

/** Number of equal parts the request makes (0: not split). */
export const splitCount = (req: ExportRequest | undefined): number => (req?.scope === 'range' && req.split?.mode === 'equal' ? req.split.count : 0)

/** Seconds of the montage the request covers, or undefined for all of it. */
export function exportRange(req: ExportRequest | undefined): { start: number; end: number } | undefined {
  if (req?.scope !== 'range') return undefined
  return splitCount(req) && req.split!.over === 'all' ? undefined : req.range
}

export interface ExportTargets {
  /** The files the export will write, in order. */
  files: string[]
  /** Of those, the ones that exist now (replaced only with `collision: 'replace'`). */
  existing: string[]
  error?: string
}

/** Characters Windows refuses in file names, and trailing dots/spaces. */
export function cleanFileName(name: string): string {
  const s = name
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .replace(/[. ]+$/, '')
    .trim()
    .slice(0, 150)
  return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(s) ? `${s}_` : s
}

/** One output per entry: the suffix added to the name ('' for a single file). */
export function exportSuffixes(req: ExportRequest, batchCount: number): string[] {
  if (req.scope === 'panels') return (req.panels ?? []).map((p) => `_P${p.panel + 1}`)
  const parts = splitCount(req)
  if (parts) return Array.from({ length: parts }, (_, i) => partSuffix(i, parts))
  if (req.scope === 'range') return ['']
  const n = Math.max(1, Math.floor(batchCount))
  if (n === 1 && req.versions?.length) return ['', ...req.versions.map(versionSuffix)]
  return n > 1 ? Array.from({ length: n }, (_, i) => `_${i + 1}`) : ['']
}

/** Why per-panel files can't be made for this montage, or null when they can. */
export function panelFilesProblem(p: Project): string | null {
  const content = p.arrangement.scenes.filter((s) => !s.card)
  if (content.length !== 1) return 'Each panel as its own file needs a single layout (this montage changes layout between scenes).'
  if (!content[0].panels.length) return 'This montage has no panels.'
  return null
}

const even = (n: number): number => Math.max(2, Math.floor(n / 2) * 2)

/**
 * The project for one panel's own file: that panel alone, at its own size, on the same timeline (title
 * cards stay as their plain backgrounds, so the music stays in step). Overlays and texts on the panel
 * and the sound are included as chosen; anything on the whole frame is left out.
 */
export function panelProject(p: Project, file: PanelFile): Project {
  const problem = panelFilesProblem(p)
  if (problem) throw new Error(problem)
  const a = p.arrangement
  const scene = a.scenes.find((s) => !s.card)!
  const pos = scene.panels.findIndex((x) => x.index === file.panel)
  if (pos < 0) throw new Error(`Panel ${file.panel + 1} isn't in this montage.`)
  const panel = scene.panels[pos]
  const [W, H] = parseResolution(p.render.resolution)
  const r = panelRects(scene.layout, W, H, gutterPx(p.render, W, H))[pos]
  const src = panel.mirrorOf === null ? panel : (scene.panels.find((x) => x.index === panel.mirrorOf) ?? panel)
  const music = file.sound === 'both' || file.sound === 'music'
  const own = file.sound === 'both' || file.sound === 'panel'
  const onPanel = <T extends { target: string; scene?: string; panel?: number }>(list: T[] | undefined): T[] =>
    file.overlays ? (list ?? []).filter((l) => l.target === 'panel' && l.scene === scene.id && l.panel === file.panel).map((l) => ({ ...l, panel: 0 })) : []
  const settings = p.panels[file.panel] ?? defaultPanel()
  // The background is whole-frame: a panel file shows the base colour behind its panel (and in its bars).
  const noBg = <T extends { effects?: EffectScopes | null }>(x: T): T => {
    if (!x.effects?.background) return x
    const { background: _, ...rest } = x.effects
    return { ...x, effects: rest }
  }
  return {
    ...p,
    audio: music ? p.audio : [],
    panels: [{ ...settings, mute: !own, solo: false }],
    render: {
      ...noBg(p.render),
      resolution: `${even(r?.w ?? W)}x${even(r?.h ?? H)}` as RenderSettings['resolution'],
      gutter: 0,
      batchCount: 1,
      // The background is whole-frame: its sound is left out like the picture's other whole-frame parts.
      audioMix: p.render.audioMix ? { ...p.render.audioMix, musicSolo: false, bgSolo: false, bgMute: true } : backgroundSoundOn(p.render, a) ? { ...DEFAULT_AUDIO_MIX, bgMute: true } : p.render.audioMix
    },
    arrangement: {
      ...a,
      scenes: a.scenes.map(noBg).map((s, i) =>
        a.scenes[i] !== scene
          ? // Inserted scenes stay as their plain backgrounds (their own panels belong to the whole frame).
            s.card && s.panels.length
            ? { ...s, layout: { kind: 'custom', rects: [] }, panels: [] }
            : s
          : {
              ...s,
              layout: { kind: 'custom', rects: [{ x: 0, y: 0, w: 1, h: 1 }] },
              // A panel file shows the panel's own media fully: its opacity in the montage doesn't apply.
              panels: [{ ...panel, opacity: undefined, index: 0, mirrorOf: null, clips: src.clips, length: src.length, itemCount: src.itemCount, passLength: src.passLength }]
            }
      ),
      music: music ? a.music : [],
      layers: onPanel(a.layers),
      texts: onPanel(a.texts)
    }
  }
}
