import type { OsId } from './codecBackends'
import type { OutputQuality } from './perf'

/**
 * Routing for the patent-licensed codecs (H.264, HEVC, AAC), owner decision 2026-11-12 19:40: they are encoded by the
 * operating system's encoder by default (Windows Media Foundation: h264_mf / hevc_mf / aac_mf). GPU and software
 * encoders for them stay reachable only through the Advanced "Encoder" choice. This is a routing decision for the legal
 * review, not a clearance claim. Pure: no I/O; availability comes from the caller's FFmpeg encoder probe.
 */
export type LicensedCodec = 'h264' | 'hevc' | 'aac'
export type EncoderChoice = 'os' | 'gpu' | 'software'

export const OS_ENCODER_NAME: Record<OsId, Partial<Record<LicensedCodec, string>>> = {
  win: { h264: 'h264_mf', hevc: 'hevc_mf', aac: 'aac_mf' },
  mac: {},
  linux: {}
}

export interface LicensedRoute {
  /** 'os' = the OS encoder; 'gpu' | 'software' = the Advanced choice; 'none' = nothing usable (see notice). */
  route: EncoderChoice | 'none'
  /** FFmpeg encoder name for the OS route, otherwise null (the caller's existing GPU / CPU selection applies). */
  osEncoder: string | null
  /** Text for the user when the OS encoder is not usable or an alternative was refused. */
  notice: string | null
}

export interface RouteInput {
  codec: LicensedCodec
  os: OsId
  /** Names from `ffmpeg -encoders` that passed a test encode; null = not probed yet (assume the OS encoder works). */
  available: ReadonlySet<string> | null
  /** The Advanced "Encoder" choice; ignored unless `advanced` is true. */
  choice?: EncoderChoice
  advanced?: boolean
  /** Dev builds keep their old behaviour for the Advanced choice; public builds hide it (default off). */
  advancedAllowed?: boolean
}

const CODEC_NAME: Record<LicensedCodec, string> = { h264: 'H.264', hevc: 'HEVC', aac: 'AAC' }

/** Pick the encoder for H.264/HEVC/AAC. Never silently falls back to a non-OS encoder when the OS one is missing. */
export function routeLicensedEncoder(i: RouteInput): LicensedRoute {
  if (i.advanced && i.advancedAllowed && (i.choice === 'gpu' || i.choice === 'software')) {
    return { route: i.choice, osEncoder: null, notice: null }
  }
  const name = OS_ENCODER_NAME[i.os][i.codec] ?? null
  if (!name) {
    return {
      route: 'none',
      osEncoder: null,
      notice: `${CODEC_NAME[i.codec]} is not available through this operating system's encoder. Choose AV1 or another format.`
    }
  }
  if (i.available && !i.available.has(name)) {
    const ext = i.codec === 'hevc' ? " HEVC needs Microsoft's \"HEVC Video Extensions\" from the Microsoft Store." : ''
    return {
      route: 'none',
      osEncoder: null,
      notice: `The Windows ${CODEC_NAME[i.codec]} encoder is not available on this computer.${ext} You can export as AV1 or H.264 instead.`
    }
  }
  return { route: 'os', osEncoder: name, notice: null }
}

/** Media Foundation quality (0-100, higher = better) per Quality level; tuned against the CRF presets (docs/benchmarks/os-encoders.md). */
export const MF_QUALITY: Record<OutputQuality, number> = { high: 85, standard: 70, small: 55 }
/** AAC bitrate per Quality level for aac_mf (it accepts only fixed bitrates: 96/128/160/192 kbps stereo). */
export const MF_AAC_BITRATE: Record<OutputQuality, string> = { high: '192k', standard: '160k', small: '128k' }

/** `-c:v` arguments for h264_mf / hevc_mf: hardware MFT when present, quality rate control. */
export function mfVideoArgs(codec: 'h264' | 'hevc', quality: OutputQuality): string[] {
  return ['-c:v', codec === 'h264' ? 'h264_mf' : 'hevc_mf', '-rate_control', 'quality', '-quality', String(MF_QUALITY[quality]), '-hw_encoding', '1', '-pix_fmt', 'nv12']
}

/** `-c:a` arguments for aac_mf. */
export function mfAudioArgs(quality: OutputQuality): string[] {
  return ['-c:a', 'aac_mf', '-b:a', MF_AAC_BITRATE[quality]]
}

/** The pros and cons shown in the export info tip (Normal mode) and next to the Advanced encoder picker. */
export const OS_ENCODER_PROS = [
  'The patent licence is handled by the operating system.',
  'Usually hardware-accelerated: fast, low CPU use.',
  'Very compatible files that play everywhere.'
] as const
export const OS_ENCODER_CONS = [
  'Fewer quality and tuning controls than our other encoders.',
  'Quality varies by PC and graphics driver.',
  'HEVC needs the Microsoft HEVC Video Extensions.',
  'Not available on Linux (use AV1 there).'
] as const
export const OS_ENCODER_BADGE = 'Uses Windows encoder'
