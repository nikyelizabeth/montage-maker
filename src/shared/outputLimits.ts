import type { ExportFormat, VideoCodecId } from './exportFormats'
import { ENCODER_LABELS, type EncoderKind } from './perf'
import type { Resolution } from './types'

/**
 * Output sizes and frame rates: preset sizes, custom-size rules, and what each encoder and codec can
 * make. Checked in the export dialog before anything is queued; the export itself never hands a
 * hardware encoder a size it can't take (it uses the CPU instead, see `fitEncoder`).
 */

export type ResolutionGroup = 'landscape' | 'ultrawide' | 'vertical'

export interface ResolutionPreset {
  id: Resolution
  label: string
  group: ResolutionGroup
}

export const RESOLUTION_GROUP_LABELS: Record<ResolutionGroup, string> = {
  landscape: 'Landscape 16:9',
  ultrawide: 'Ultrawide',
  vertical: 'Vertical and square'
}

/** Every preset size, in the order shown: landscape, ultrawide, then vertical and square. */
export const RESOLUTION_PRESETS: ResolutionPreset[] = [
  { id: '1920x1080', label: '1080p landscape', group: 'landscape' },
  { id: '1280x720', label: '720p landscape', group: 'landscape' },
  { id: '2560x1440', label: '1440p landscape', group: 'landscape' },
  { id: '3840x2160', label: '4K landscape', group: 'landscape' },
  { id: '5120x1440', label: 'Ultrawide 32:9 (5120×1440)', group: 'ultrawide' },
  { id: '3840x1080', label: 'Ultrawide 32:9 (3840×1080)', group: 'ultrawide' },
  { id: '3440x1440', label: 'Ultrawide 21:9 (3440×1440)', group: 'ultrawide' },
  { id: '2560x1080', label: 'Ultrawide 21:9 (2560×1080)', group: 'ultrawide' },
  { id: '1080x1920', label: '1080p vertical', group: 'vertical' },
  { id: '1080x1080', label: 'Square', group: 'vertical' }
]

export const resolutionLabel = (r: string): string => RESOLUTION_PRESETS.find((p) => p.id === r)?.label ?? r.replace('x', '×')

// ---------- custom sizes ----------

export const RES_MIN = 16
export const RES_MAX = 8192

/** Why a custom width × height can't be used, or null when it can. */
export function resolutionProblem(w: number, h: number): string | null {
  if (!Number.isFinite(w) || !Number.isFinite(h) || !Number.isInteger(w) || !Number.isInteger(h)) return 'Width and height must be whole numbers of pixels.'
  if (w < RES_MIN || h < RES_MIN) return `Width and height must each be at least ${RES_MIN} pixels.`
  if (w > RES_MAX || h > RES_MAX) return `Width and height can each be at most ${RES_MAX.toLocaleString('en-US')} pixels.`
  if (w % 2 || h % 2) return 'Width and height must be even numbers (video encoders need them even).'
  return null
}

/** The custom size as typed ("5120", "1440"), or why it can't be used. */
export function parseCustomResolution(width: string, height: string): { resolution: Resolution } | { problem: string } {
  const w = width.trim() === '' ? NaN : Number(width.trim())
  const h = height.trim() === '' ? NaN : Number(height.trim())
  if (!Number.isFinite(w) || !Number.isFinite(h)) return { problem: 'Type a width and a height in pixels.' }
  const problem = resolutionProblem(w, h)
  return problem ? { problem } : { resolution: `${w}x${h}` as Resolution }
}

/** A saved size that can be used as it is ("WxH", within the custom-size rules). */
export function isValidResolution(r: unknown): r is Resolution {
  const m = typeof r === 'string' ? /^(\d{1,5})x(\d{1,5})$/.exec(r) : null
  return !!m && resolutionProblem(Number(m[1]), Number(m[2])) === null
}

// ---------- encoder and codec limits ----------

/** Largest width and height the encoder makes for a codec (NVENC/Quick Sync/AMF H.264: 4096). */
export function encoderMaxSide(video: VideoCodecId, kind: EncoderKind): number {
  if (video === 'h264' && kind !== 'x264') return 4096
  return RES_MAX
}

/** The highest level of H.264 (6.2), HEVC (6.2), VP9 (6.2) and AV1 (6.3): picture size in luma samples and samples per second. */
export const TOP_LEVEL_PICTURE = 35_651_584
export const TOP_LEVEL_RATE = 4_278_190_080
const LEVEL_NAMES: Partial<Record<VideoCodecId, string>> = { h264: 'H.264 level 6.2', hevc: 'HEVC level 6.2', vp9: 'VP9 level 6.2', av1: 'AV1 level 6.3' }
const CODEC_NAMES: Record<VideoCodecId, string> = { h264: 'H.264', hevc: 'HEVC', prores: 'Edit master', vp9: 'VP9', av1: 'AV1', jpeg2000: 'JPEG 2000' }

export interface OutputCheck {
  /** The chosen encoder can't make this size: export only after picking another format, or the CPU. */
  sizeProblem: string | null
  /** The CPU can make this format at this size (offered when `sizeProblem` is set). */
  cpuCanDo: boolean
  /** Worth knowing but not a reason to stop (beyond the codec's highest level, high frame rates). */
  notes: string[]
}

/** What the chosen format and encoder can do at this size and frame rate. */
export function checkOutput(f: ExportFormat, enc: EncoderKind, W: number, H: number, fps: number, cpuCodec = true): OutputCheck {
  const notes: string[] = []
  const max = encoderMaxSide(f.video, enc)
  let sizeProblem: string | null = null
  if (W > max || H > max) {
    const others = f.video === 'h264' ? ' Choose an HEVC or AV1 format (they go up to 8,192), or encode this export on the CPU (slower).' : ''
    sizeProblem = `${CODEC_NAMES[f.video]} on ${ENCODER_LABELS[enc]} goes up to ${max.toLocaleString('en-US')} pixels wide or high; this size is ${W}×${H}.${others}`
  }
  // Containers hold up to 65,535 a side, far beyond the largest size offered, so only the codec's levels are checked.
  const level = LEVEL_NAMES[f.video]
  if (level && W * H > TOP_LEVEL_PICTURE) notes.push(`${W}×${H} is larger than ${level} allows for one picture. Computer players usually play it; TVs, phones and hardware decoders may not.`)
  else if (level && W * H * fps > TOP_LEVEL_RATE)
    notes.push(`${W}×${H} at ${fps} fps is more than ${level} allows per second. Computer players usually play it; TVs, phones and hardware decoders may not. A lower frame rate or size stays within it.`)
  return { sizeProblem, cpuCanDo: cpuCodec && encoderMaxSide(f.video, 'x264') >= Math.max(W, H), notes }
}
