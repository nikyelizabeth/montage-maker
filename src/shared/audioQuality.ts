/**
 * Audio encoding options: which codecs each container can hold and, per codec, the bitrates,
 * sample rates, channel counts and bit depths offered. Used by the montage export, Convert and
 * Split / Trim. Encoding quality is separate from the mix (EQ, loudness), which happens before it.
 */
import { resolveBuildProfile, type BuildProfileId } from './codecBackends'

export type AudioCodec = 'aac' | 'opus' | 'mp3' | 'pcm' | 'flac'
/** Video containers (montage export) and audio-only files (Convert, Split / Trim). */
export type AudioContainer = 'mp4' | 'mov' | 'mkv' | 'webm' | 'm4a' | 'mp3' | 'wav' | 'flac'
export type AudioFileFormat = 'm4a' | 'mp3' | 'wav' | 'flac'

export interface AudioQuality {
  codec: AudioCodec
  /** Kilobits per second, lossy codecs only. */
  bitrate?: number
  /** Hz. Unset keeps the source's rate when the codec supports it. */
  rate?: number
  /** Unset keeps the source's channels when the codec supports them. */
  channels?: 1 | 2
  /** PCM and FLAC. Unset keeps the source's depth where it can (16 or 24 bits). */
  depth?: 16 | 24 | 32
}

export interface CodecInfo {
  label: string
  lossy: boolean
  bitrates?: number[]
  defaultBitrate?: number
  rates: number[]
  depths?: (16 | 24 | 32)[]
  maxChannels: number
  /** File extension of a standalone file in this codec (the export's audio is encoded to one first). */
  ext: string
}

export const AUDIO_CODECS: Record<AudioCodec, CodecInfo> = {
  aac: { label: 'AAC', lossy: true, bitrates: [96, 128, 160, 192, 256, 320], defaultBitrate: 192, rates: [44100, 48000, 88200, 96000], maxChannels: 8, ext: '.m4a' },
  opus: { label: 'Opus', lossy: true, bitrates: [64, 96, 128, 160, 192, 256], defaultBitrate: 160, rates: [48000], maxChannels: 2, ext: '.ogg' },
  mp3: { label: 'MP3', lossy: true, bitrates: [128, 160, 192, 256, 320], defaultBitrate: 192, rates: [32000, 44100, 48000], maxChannels: 2, ext: '.mp3' },
  pcm: { label: 'PCM (uncompressed)', lossy: false, rates: [44100, 48000, 88200, 96000, 192000], depths: [16, 24, 32], maxChannels: 8, ext: '.wav' },
  flac: { label: 'FLAC (lossless)', lossy: false, rates: [44100, 48000, 88200, 96000, 192000], depths: [16, 24], maxChannels: 8, ext: '.flac' }
}

/** Only combinations that play widely: MP4 holds AAC; Opus and FLAC go in MKV / WebM. */
export const CONTAINER_CODECS: Record<AudioContainer, AudioCodec[]> = {
  mp4: ['aac'],
  mov: ['pcm', 'aac'],
  mkv: ['aac', 'opus', 'flac', 'pcm'],
  webm: ['opus'],
  m4a: ['aac'],
  mp3: ['mp3'],
  wav: ['pcm'],
  flac: ['flac']
}

export const AUDIO_FILE_FORMATS: { id: AudioFileFormat; label: string }[] = [
  { id: 'm4a', label: 'M4A (AAC)' },
  { id: 'mp3', label: 'MP3' },
  { id: 'wav', label: 'WAV (uncompressed)' },
  { id: 'flac', label: 'FLAC (lossless)' }
]

/**
 * Public-safe builds (owner 2026-11-13 02:15) encode AAC only with the Windows encoder aac_mf, which takes 96/128/160/192
 * kbps at 44.1 or 48 kHz, mono or stereo. They have no MP3 encoder (libmp3lame is not in that FFmpeg).
 */
export const AAC_MF_BITRATES = [96, 128, 160, 192] as const
export const MP3_NOT_IN_BUILD = "MP3 isn't included in this build. Choose M4A (AAC), WAV or FLAC."

/** What a codec offers in this build profile (public-safe AAC is limited to what aac_mf accepts). */
export function codecInfo(codec: AudioCodec, profile: BuildProfileId = resolveBuildProfile()): CodecInfo {
  const info = AUDIO_CODECS[codec]
  if (codec !== 'aac' || profile !== 'public-safe') return info
  return { ...info, bitrates: [...AAC_MF_BITRATES], defaultBitrate: 192, rates: [44100, 48000], maxChannels: 2 }
}

/**
 * `-c:a` arguments for a fixed-bitrate AAC track (proxies, previews, Convert's video outputs). Private keeps FFmpeg's own
 * `aac` exactly as before; public-safe uses aac_mf at the nearest bitrate it accepts and forces 48 kHz stereo, because the
 * caller does not know the source's layout and aac_mf refuses other rates (and some channel layouts).
 */
export function aacArgs(kbps: number, profile: BuildProfileId = resolveBuildProfile()): string[] {
  if (profile !== 'public-safe') return ['-c:a', 'aac', '-b:a', `${kbps}k`]
  return ['-c:a', 'aac_mf', '-b:a', `${nearest(AAC_MF_BITRATES, kbps)}k`, '-ar', '48000', '-ac', '2']
}

/** Audio file formats this build can write (public-safe has no MP3). */
export const audioFileFormats = (profile: BuildProfileId = resolveBuildProfile()): { id: AudioFileFormat; label: string }[] =>
  profile === 'public-safe' ? AUDIO_FILE_FORMATS.filter((f) => f.id !== 'mp3') : AUDIO_FILE_FORMATS

/** What each container used before audio options existed (the montage export keeps these by default). */
const DEFAULTS: Record<AudioContainer, AudioQuality> = {
  mp4: { codec: 'aac', bitrate: 192 },
  mov: { codec: 'pcm', depth: 24 },
  mkv: { codec: 'aac', bitrate: 192 },
  webm: { codec: 'opus', bitrate: 160 },
  m4a: { codec: 'aac', bitrate: 192 },
  mp3: { codec: 'mp3', bitrate: 192 },
  wav: { codec: 'pcm' },
  flac: { codec: 'flac' }
}

export const defaultAudio = (c: AudioContainer): AudioQuality => ({ ...DEFAULTS[c] })

const nearest = <T extends number>(list: readonly T[], v: number): T => list.reduce((best, x) => (Math.abs(x - v) < Math.abs(best - v) ? x : best), list[0])

/** A valid choice for the container: the codec, then each value snapped to what that codec offers. */
export function cleanAudio(c: AudioContainer, q: Partial<AudioQuality> | null | undefined, profile: BuildProfileId = resolveBuildProfile()): AudioQuality {
  const codecs = CONTAINER_CODECS[c]
  const codec = q?.codec && codecs.includes(q.codec) ? q.codec : DEFAULTS[c].codec
  const info = codecInfo(codec, profile)
  const base = codec === q?.codec ? q : DEFAULTS[c].codec === codec ? DEFAULTS[c] : {}
  const out: AudioQuality = { codec }
  if (info.bitrates) out.bitrate = nearest(info.bitrates, base?.bitrate ?? info.defaultBitrate!)
  if (base?.rate != null && Number.isFinite(base.rate)) out.rate = nearest(info.rates, base.rate)
  if (base?.channels === 1 || base?.channels === 2) out.channels = base.channels
  if (info.depths && base?.depth != null) out.depth = nearest(info.depths, base.depth)
  return out
}

/** The source's audio, as far as it is known. */
export interface AudioSource {
  rate?: number | null
  channels?: number | null
  /** Bits per sample (32 for float). */
  bits?: number | null
}

/** The montage mix: 48 kHz stereo. It is float inside FFmpeg but counts as 24-bit, the export's long-standing PCM depth. */
export const MIX_SOURCE: AudioSource = { rate: 48000, channels: 2, bits: 24 }

/**
 * The rate, channels and depth that will be written: the source's unless the choice or the codec
 * needs another. A chosen rate or channel count is never above the source's (that adds size, not detail).
 */
export function resolveAudio(q: AudioQuality, src: AudioSource, profile: BuildProfileId = resolveBuildProfile()): { rate: number; channels: number; depth: number | null } {
  const info = codecInfo(q.codec, profile)
  const srcRate = src.rate ?? 48000
  const keepRate = info.rates.includes(srcRate) ? srcRate : nearest(info.rates, srcRate)
  const chosen = q.rate == null || (src.rate != null && q.rate > src.rate && info.rates.includes(src.rate)) ? keepRate : q.rate
  // A public-safe AAC choice saved by a private build may name a rate aac_mf refuses (e.g. 96 kHz).
  const rate = profile === 'public-safe' && !info.rates.includes(chosen) ? nearest(info.rates, chosen) : chosen
  const srcCh = src.channels ?? 2
  const keepCh = srcCh <= info.maxChannels ? srcCh : 2
  const channels = q.channels == null || (src.channels != null && q.channels > src.channels) ? keepCh : q.channels
  let depth: number | null = null
  if (info.depths) {
    const bits = src.bits ?? 24
    depth = q.depth ?? (bits <= 16 ? 16 : bits >= 32 && info.depths.includes(32) ? 32 : 24)
  }
  return { rate, channels, depth }
}

const PCM_CODEC: Record<number, string> = { 16: 'pcm_s16le', 24: 'pcm_s24le', 32: 'pcm_f32le' }

/**
 * FFmpeg output options. `-ar` and `-ac` appear only when the rate or channels change, so nothing
 * is resampled or remixed unless it has to be. Public-safe: AAC goes to aac_mf (bitrate, rate and channels snapped to
 * what it accepts; more than two channels are downmixed to stereo) and MP3 throws MP3_NOT_IN_BUILD.
 */
export function audioEncodeArgs(q: AudioQuality, src: AudioSource, profile: BuildProfileId = resolveBuildProfile()): string[] {
  const r = resolveAudio(q, src, profile)
  const args: string[] = []
  const safe = profile === 'public-safe'
  switch (q.codec) {
    case 'aac':
      if (safe) args.push('-c:a', 'aac_mf', '-b:a', `${nearest(AAC_MF_BITRATES, q.bitrate ?? 192)}k`)
      else args.push('-c:a', 'aac', '-b:a', `${q.bitrate ?? 192}k`)
      break
    case 'opus':
      args.push('-c:a', 'libopus', '-b:a', `${q.bitrate ?? 160}k`)
      break
    case 'mp3':
      if (safe) throw new Error(MP3_NOT_IN_BUILD)
      args.push('-c:a', 'libmp3lame', '-b:a', `${q.bitrate ?? 192}k`)
      break
    case 'pcm':
      args.push('-c:a', PCM_CODEC[r.depth ?? 24])
      break
    case 'flac':
      args.push('-c:a', 'flac', ...(r.depth === 16 ? ['-sample_fmt', 's16'] : ['-sample_fmt', 's32', '-bits_per_raw_sample', '24']))
      break
  }
  if (src.rate == null ? q.rate != null : r.rate !== src.rate) args.push('-ar', String(r.rate))
  if (src.channels == null ? q.channels != null : r.channels !== src.channels) args.push('-ac', String(r.channels))
  return args
}

/** The codec name FFprobe reports for a file encoded with this choice. */
export function probeCodec(q: AudioQuality, src: AudioSource): string {
  if (q.codec === 'pcm') return PCM_CODEC[resolveAudio(q, src).depth ?? 24]
  return q.codec
}

/** Bits per second of the encoded sound, and how far real files stray from it (as a fraction). */
export function audioBitrate(q: AudioQuality, src: AudioSource, profile: BuildProfileId = resolveBuildProfile()): { bps: number; spread: number } {
  const r = resolveAudio(q, src, profile)
  if (q.codec === 'pcm') return { bps: r.rate * r.channels * (r.depth ?? 24), spread: 0.01 }
  // FLAC typically stores music at 50-70 % of PCM.
  if (q.codec === 'flac') return { bps: r.rate * r.channels * (r.depth ?? 24) * 0.6, spread: 0.3 }
  const info = codecInfo(q.codec, profile)
  const kbps = q.bitrate ?? info.defaultBitrate!
  return { bps: (q.codec === 'aac' && profile === 'public-safe' ? nearest(info.bitrates!, kbps) : kbps) * 1000, spread: q.codec === 'opus' ? 0.15 : 0.03 }
}

export interface AudioPreset {
  id: string
  label: string
  q: AudioQuality
}

/** Quick choices for a container: a few sensible settings of each codec it can hold. */
export function audioPresets(c: AudioContainer, opts: { keepSource?: boolean; profile?: BuildProfileId } = {}): AudioPreset[] {
  const profile = opts.profile ?? resolveBuildProfile()
  const out: AudioPreset[] = []
  for (const codec of CONTAINER_CODECS[c]) {
    if (codec === 'mp3' && profile === 'public-safe') continue
    const name = AUDIO_CODECS[codec].label
    if (codec === 'aac' || codec === 'opus' || codec === 'mp3') {
      const levels: [string, number][] =
        codec === 'opus'
          ? [['Small', 96], ['Standard', 160], ['High', 256]]
          : codec === 'mp3'
            ? [['Small', 128], ['Standard', 192], ['High', 320]]
            : profile === 'public-safe'
              ? [['Small', 128], ['Standard', 160], ['High', 192]]
              : [['Small', 128], ['Standard', 192], ['High', 256], ['Highest', 320]]
      for (const [level, kbps] of levels) out.push({ id: `${codec}-${kbps}`, label: `${level} · ${name} ${kbps} kbps`, q: { codec, bitrate: kbps } })
    } else {
      if (opts.keepSource) out.push({ id: `${codec}-source`, label: `${name} · same depth as the source`, q: { codec } })
      for (const depth of AUDIO_CODECS[codec].depths!) {
        if (codec === 'pcm' && depth === 32 && !opts.keepSource) continue
        out.push({ id: `${codec}-${depth}`, label: `${name} · ${depth === 32 ? '32-bit float' : `${depth}-bit`}`, q: { codec, depth } })
      }
    }
  }
  return out
}

/** The preset matching a choice exactly (rate and channels left to the source), or null. */
export function presetOfAudio(c: AudioContainer, q: AudioQuality, opts: { keepSource?: boolean; profile?: BuildProfileId } = {}): string | null {
  if (q.rate != null || q.channels != null) return null
  return audioPresets(c, opts).find((p) => p.q.codec === q.codec && p.q.bitrate === q.bitrate && p.q.depth === q.depth)?.id ?? null
}

export const kHz = (rate: number): string => `${rate % 1000 === 0 ? rate / 1000 : (rate / 1000).toFixed(1)} kHz`

/** e.g. "AAC 192 kbps", "PCM 24-bit, 44.1 kHz, mono". */
export function audioSummary(q: AudioQuality): string {
  const parts = [AUDIO_CODECS[q.codec].label.replace(/ \(.*\)$/, '')]
  if (q.bitrate) parts[0] += ` ${q.bitrate} kbps`
  if (q.depth) parts[0] += q.depth === 32 ? ' 32-bit float' : ` ${q.depth}-bit`
  if (q.rate) parts.push(kHz(q.rate))
  if (q.channels) parts.push(q.channels === 1 ? 'mono' : 'stereo')
  return parts.join(', ')
}
