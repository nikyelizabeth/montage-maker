import { CPU_ENCODER, X264_CRF, type EncoderRef, type OutputQuality } from '../shared/perf'
import { mfVideoArgs } from '../shared/osEncoders'
import type { HdrSettings } from '../shared/color'
import { hdrKeyPart, hdrMetaFor, hdrOutTags, x265OutParams } from './hdr'
import {
  AV1_NVENC_CQ,
  AV1_SVT_CRF,
  H264_AMF_QP,
  H264_NVENC_CQ,
  H264_QSV_QUALITY,
  HEVC_NVENC_CQ,
  PRORES_PROFILE,
  VP9_CRF,
  X265_CRF,
  guardHevcEncodeFormat,
  hdrRefusal,
  resolveBuildProfile,
  type BuildProfileId,
  type ExportFormat
} from '../shared/exportFormats'
import { cpuEncoderOrder, type OsId } from '../shared/codecBackends'
import { AUDIO_CODECS, audioEncodeArgs, MIX_SOURCE, type AudioQuality } from '../shared/audioQuality'

/**
 * FFmpeg arguments per encoder. Quality is mapped separately for each encoder: CPU (x264) CRF values
 * are never reused for hardware encoders, whose scales mean something different.
 *
 * NVENC values were matched to x264 by SSIM on test footage (NVENC files come out about 20–25% larger
 * at similar quality). Quick Sync and AMF values are reasonable starting points but have not been
 * tuned on real hardware.
 */
const NVENC_CQ: Record<OutputQuality, number> = H264_NVENC_CQ
const QSV_GLOBAL_QUALITY: Record<OutputQuality, number> = H264_QSV_QUALITY
const AMF_QP: Record<OutputQuality, number> = H264_AMF_QP
/** Intermediate montage segments are re-encoded later, so they're kept at high quality. */
const SEGMENT_NVENC_CQ = 21

export interface EncodeArgs {
  /** Global/input options placed before the inputs (device setup, decoder threads). */
  pre: string[]
  /** Appended to the end of the video filter chain (uploads frames for encoders that need it). */
  filterSuffix: string
  /** Output video codec options. */
  codec: string[]
}

export interface EncodeOptions {
  quality: OutputQuality
  /** CPU fine-tune: overrides the x264 CRF for the quality level (converter presets). */
  crf?: number
  preset: 'veryfast' | 'medium'
  threads: number
}

/** Device set-up options for Quick Sync (none for the default device). */
export function qsvDeviceArgs(device: number): string[] {
  return device >= 0 ? ['-init_hw_device', `qsv=qs:hw_any,child_device_type=d3d11va,child_device=${device}`, '-filter_hw_device', 'qs'] : []
}

const QSV_UPLOAD = ',format=nv12,hwupload=extra_hw_frames=64'

/**
 * H.264 final-encode arguments. The CPU kind is libx264 in private builds; public-safe builds have no libx264 (GPL), so
 * their CPU-kind H.264 is the Windows encoder (h264_mf), per the owner's public-safe profile decision.
 */
export function videoEncodeArgs(e: EncoderRef, o: EncodeOptions, injectFailures = true, profile: BuildProfileId = resolveBuildProfile()): EncodeArgs {
  const inject = injectFailures ? injectFailure : (_e: EncoderRef, c: string[]): string[] => c
  const decodeThreads = ['-threads', String(o.threads)]
  switch (e.kind) {
    case 'nvenc':
      return {
        pre: decodeThreads,
        filterSuffix: '',
        codec: inject(e, [
          '-c:v', 'h264_nvenc', '-gpu', String(e.device), '-preset', 'p5', '-tune', 'hq',
          '-rc', 'vbr', '-cq', String(NVENC_CQ[o.quality]), '-b:v', '0', '-spatial-aq', '1', '-pix_fmt', 'yuv420p'
        ])
      }
    case 'qsv':
      return {
        pre: [...decodeThreads, ...qsvDeviceArgs(e.device)],
        filterSuffix: e.device >= 0 ? QSV_UPLOAD : '',
        codec: inject(e, ['-c:v', 'h264_qsv', '-preset', 'medium', '-global_quality', String(QSV_GLOBAL_QUALITY[o.quality]), ...(e.device >= 0 ? [] : ['-pix_fmt', 'nv12'])])
      }
    case 'mf':
      return { pre: decodeThreads, filterSuffix: '', codec: inject(e, mfVideoArgs('h264', o.quality)) }
    case 'amf': {
      const qp = String(AMF_QP[o.quality])
      return {
        pre: decodeThreads,
        filterSuffix: '',
        codec: inject(e, ['-c:v', 'h264_amf', '-quality', 'balanced', '-rc', 'cqp', '-qp_i', qp, '-qp_p', qp, '-qp_b', qp, '-pix_fmt', 'yuv420p'])
      }
    }
    default:
      if (profile === 'public-safe') return { pre: decodeThreads, filterSuffix: '', codec: mfVideoArgs('h264', o.quality) }
      return {
        pre: [],
        filterSuffix: '',
        codec: ['-c:v', 'libx264', '-preset', o.preset, '-crf', String(o.crf ?? X264_CRF[o.quality]), '-pix_fmt', 'yuv420p', '-threads', String(o.threads)]
      }
  }
}

// ---------- generated material (benchmark, demo media, animated WebP conversion) ----------
// Private builds keep their exact x264/AAC arguments. Public-safe builds have no x264 and no FFmpeg AAC encoder, so
// they use royalty-free encoders that are on the public-safe allow-list (scripts/ffmpeg/profiles.json).

/** VP9 tuned for speed (realtime, cpu-used 8): generated sources only, where encode time matters more than size. */
const vp9Fast = (crf: number): string[] => ['-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8', '-crf', String(crf), '-b:v', '0', '-row-mt', '1', '-pix_fmt', 'yuv420p']

/**
 * Benchmark source clips and conversion source. `crf` is the x264 CRF of the private build; public-safe uses VP9 in
 * MKV (natively decoded, honours forced key frames for the segment split). FFV1 would be lossless but grain makes it
 * hundreds of MB at 1080p.
 */
export function benchSourceArgs(crf: number, profile: BuildProfileId = resolveBuildProfile()): { codec: string[]; ext: '.mp4' | '.mov' | '.mkv' } {
  return profile === 'public-safe' ? { codec: vp9Fast(crf + 14), ext: '.mkv' } : { codec: ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', String(crf), '-pix_fmt', 'yuv420p'], ext: '.mp4' }
}

/** Benchmark test photos (several frames, `photo_%03d<ext>`): mjpeg JPEGs in private, PNGs in public-safe (no mjpeg). */
export function benchStillArgs(profile: BuildProfileId = resolveBuildProfile()): { codec: string[]; ext: '.jpg' | '.png' } {
  return profile === 'public-safe' ? { codec: ['-c:v', 'png', '-pix_fmt', 'rgb24'], ext: '.png' } : { codec: ['-q:v', '3'], ext: '.jpg' }
}

/** Demo-media clip and music encoders with their file extensions (the demo folder is regenerated when names change). */
export function demoMediaArgs(profile: BuildProfileId = resolveBuildProfile()): { video: string[]; videoExt: '.mp4' | '.webm'; music: string[]; musicExt: '.m4a' | '.opus' } {
  return profile === 'public-safe'
    ? { video: vp9Fast(33), videoExt: '.webm', music: ['-c:a', 'libopus', '-b:a', '128k'], musicExt: '.opus' }
    : { video: ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'], videoExt: '.mp4', music: ['-c:a', 'aac', '-b:a', '160k'], musicExt: '.m4a' }
}

/**
 * Animated WebP → video. Alpha (and every public-safe conversion): lossless PNG frames in MOV. Private opaque: x264
 * CRF 14 MP4 as before.
 */
export function webpConvertArgs(hasAlpha: boolean, profile: BuildProfileId = resolveBuildProfile()): { codec: string[]; vf: string; ext: '.mov' | '.mp4'; mux: string[] } {
  if (hasAlpha || profile === 'public-safe') return { codec: ['-c:v', 'png', '-pix_fmt', 'rgba'], vf: 'format=rgba', ext: '.mov', mux: [] }
  return {
    codec: ['-c:v', 'libx264', '-preset', 'fast', '-crf', '14', '-pix_fmt', 'yuv420p'],
    vf: 'crop=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p,setsar=1',
    ext: '.mp4',
    mux: ['-movflags', '+faststart']
  }
}

/**
 * Home-screen Music Video preview segments (small, low quality, joined by stream copy). Public-safe: realtime VP9 in
 * the same .mp4 (Chromium plays it); every segment uses the same args, so the concat copy stays valid.
 */
export function homePreviewVideoArgs(profile: BuildProfileId = resolveBuildProfile()): string[] {
  return profile === 'public-safe' ? vp9Fast(38) : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28']
}

/**
 * The one-second H.264 sample the hardware decode tests read (the QSV test names the h264_qsv decoder, so it must stay
 * H.264). Public-safe has no x264: Windows' own software H.264 encoder (h264_mf without -hw_encoding, present on every
 * Windows with Media Foundation) makes it instead.
 */
export function hardwareSampleArgs(profile: BuildProfileId = resolveBuildProfile()): string[] {
  return profile === 'public-safe' ? ['-c:v', 'h264_mf', '-pix_fmt', 'nv12'] : ['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p']
}

// ---------- JPEG stills (thumbnails, frame strips, home frames, library frames) ----------

/**
 * Public-safe has no mjpeg encoder (not on its allow-list), so a still comes out as one 8-bit PNG on stdout and the
 * caller re-encodes it with sharp (stillFrame.ts) or uses the PNG bytes as they are.
 */
export const STILL_PNG_PIPE: readonly string[] = ['-pix_fmt', 'rgb24', '-threads', '1', '-f', 'image2pipe', '-c:v', 'png', 'pipe:1']

/**
 * Output options for one JPEG still, placed after the input and filter options. `q` = FFmpeg mjpeg quality (2 best ..
 * 31); `out` = a `.jpg` file or 'pipe:1' (stdout). Private keeps its mjpeg arguments; public-safe returns the PNG pipe
 * (`png: true`) whatever `out` is, so the caller writes the file itself.
 */
export function jpegStillArgs(q: number, out: string, profile: BuildProfileId = resolveBuildProfile()): { args: string[]; png: boolean } {
  if (profile === 'public-safe') return { args: [...STILL_PNG_PIPE], png: true }
  const enc = out === 'pipe:1' ? ['-f', 'image2pipe', '-c:v', 'mjpeg', 'pipe:1'] : ['-update', '1', out]
  return { args: ['-q:v', String(q), '-threads', '1', ...enc], png: false }
}

/** FFmpeg's gif encoder is not on the public-safe allow-list, so Convert → GIF is refused there with this reason. */
export const GIF_NOT_IN_BUILD = "GIF conversion isn't available in this build. Convert to MP4 or WebM instead."

/** Throws GIF_NOT_IN_BUILD in public-safe; private keeps its implicit gif encoder (output named .gif). */
export function assertGifEncoder(profile: BuildProfileId = resolveBuildProfile()): void {
  if (profile === 'public-safe') throw new Error(GIF_NOT_IN_BUILD)
}

/** sharp JPEG quality (0..100) close to an FFmpeg mjpeg `-q:v` (2 → 90, 3 → 85, 5 → 75). */
export const jpegQualityFor = (q: number): number => Math.min(95, Math.max(60, Math.round(100 - 5 * q)))

// ---------- Split / Trim keep-format re-encode in public-safe builds ----------

/** Codecs whose encoder is not in the public-safe FFmpeg (GPL, patent pools, or pending legal review). */
const PUBLIC_SAFE_NO_VIDEO = new Set(['hevc', 'prores', 'mpeg4', 'mjpeg'])
const PUBLIC_SAFE_NO_AUDIO = new Set(['mp3', 'ac3', 'eac3', 'alac'])
const notInBuild = (codec: string, what: string): Error =>
  new Error(`${codec.toUpperCase()} ${what} can't be re-encoded in its own format in this build. Keep it unchanged, or choose another format.`)

/**
 * Public-safe keep-format video: H.264 through the Windows encoder, AV1 on the CPU (no GPU driver encoder is on the
 * public allow-list yet), refused codecs throw a plain reason. null = the private arguments are already allowed.
 */
export function publicSafeKeepVideo(codec: string, threads: number): (EncodeArgs & { label: string }) | null {
  if (PUBLIC_SAFE_NO_VIDEO.has(codec)) throw notInBuild(codec, 'video')
  if (codec === 'h264') return { ...videoEncodeArgs(CPU_ENCODER, { quality: 'high', preset: 'medium', threads }, true, 'public-safe'), label: 'Windows (H.264)' }
  if (codec === 'av1') return { pre: [], filterSuffix: '', codec: ['-c:v', 'libaom-av1', '-crf', '24', '-b:v', '0', '-cpu-used', '6', '-row-mt', '1', '-threads', String(threads), '-pix_fmt', 'yuv420p'], label: 'CPU (AV1, slow)' }
  return null
}

/**
 * Public-safe keep-format sound: AAC through aac_mf (nearest accepted bitrate, at most 192 kbps; 44.1/48 kHz; up to
 * stereo), refused codecs throw a plain reason. `bps` = source bits per second. null = the private arguments are allowed.
 */
export function publicSafeKeepAudio(codec: string, bps: number | undefined, rate: number | undefined, channels: number | undefined): string[] | null {
  if (PUBLIC_SAFE_NO_AUDIO.has(codec)) throw notInBuild(codec, 'sound')
  if (codec === 'aac') return audioEncodeArgs({ codec: 'aac', bitrate: bps ? bps / 1000 : 192 }, { rate, channels }, 'public-safe')
  return null
}

/** The CPU AV1 encoder in use: SVT-AV1, or libaom when the FFmpeg build has no SVT-AV1 (set by the format test). */
export type Av1CpuEncoder = 'libsvtav1' | 'libaom-av1'
/** This machine's OS for the backend registry. */
export const HOST_OS: OsId = process.platform === 'darwin' ? 'mac' : process.platform === 'linux' ? 'linux' : 'win'
/** CPU AV1 implementations in preference order, from the backend registry (SVT-AV1, then libaom). */
export const av1CpuOrder = (profile: BuildProfileId = resolveBuildProfile(), os: OsId = HOST_OS): Av1CpuEncoder[] =>
  cpuEncoderOrder('av1', profile, os).filter((n): n is Av1CpuEncoder => n === 'libsvtav1' || n === 'libaom-av1')
let av1CpuEncoder: Av1CpuEncoder = av1CpuOrder()[0] ?? 'libsvtav1'
export const setAv1CpuEncoder = (name: Av1CpuEncoder): void => {
  av1CpuEncoder = name
}
export const getAv1CpuEncoder = (): Av1CpuEncoder => av1CpuEncoder
/**
 * The CPU AV1 encoder for the running FFmpeg's encoder list (`ffmpeg -encoders`): the first of `av1CpuOrder()` that is
 * present; null when none is (the format test then reports AV1 as unavailable). `present` null = not probed: preferred.
 */
export function pickAv1CpuEncoder(present: ReadonlySet<string> | null, profile: BuildProfileId = resolveBuildProfile(), os: OsId = HOST_OS): Av1CpuEncoder | null {
  const order = av1CpuOrder(profile, os)
  return order.find((n) => !present || present.has(n)) ?? null
}

/**
 * CPU AV1: SVT-AV1 preset 8 (fast) or 6 (quality), CRF from the quality level, 10-bit for HDR; libaom (cpu-used 6, row-mt)
 * only as the last fallback.
 */
export function av1CpuArgs(o: EncodeOptions, pixFmt: string, tags: string[] = [], name: Av1CpuEncoder = av1CpuEncoder): string[] {
  const crf = String(AV1_SVT_CRF[o.quality])
  if (name === 'libaom-av1') return ['-c:v', 'libaom-av1', '-crf', crf, '-b:v', '0', '-cpu-used', '6', '-row-mt', '1', '-threads', String(o.threads), '-pix_fmt', pixFmt, ...tags]
  const preset = o.preset === 'veryfast' ? '8' : '6'
  return ['-c:v', 'libsvtav1', '-preset', preset, '-crf', crf, '-pix_fmt', pixFmt, '-svtav1-params', `lp=${o.threads}`, ...tags]
}

/**
 * The final encode for an export format. H.264 uses `videoEncodeArgs` unchanged. HEVC and AV1 use
 * NVENC when it was chosen; HEVC otherwise uses x265, ProRes and VP9 always use the CPU.
 */
export function formatEncodeArgs(f: ExportFormat, e: EncoderRef, o: EncodeOptions, injectFailures = true, hdr?: HdrSettings | null): EncodeArgs {
  // Public-safe profile: HEVC encode requests from any caller map to the H.264 sibling (3514d / UX-hide-hevc-export).
  f = guardHevcEncodeFormat(f)
  const inject = injectFailures ? injectFailure : (_e: EncoderRef, c: string[]): string[] => c
  if (hdr) return hdrFormatArgs(f, e, o, hdr, inject)
  const threads = String(o.threads)
  const q = o.quality
  switch (f.video) {
    case 'h264':
      return videoEncodeArgs(e, o, injectFailures)
    case 'hevc':
      if (e.kind === 'mf') return { pre: ['-threads', threads], filterSuffix: '', codec: inject(e, mfVideoArgs('hevc', q)) }
      if (e.kind === 'nvenc') {
        return {
          pre: ['-threads', threads],
          filterSuffix: '',
          codec: inject(e, ['-c:v', 'hevc_nvenc', '-gpu', String(e.device), '-preset', 'p5', '-tune', 'hq', '-rc', 'vbr', '-cq', String(HEVC_NVENC_CQ[q]), '-b:v', '0', '-spatial-aq', '1', '-pix_fmt', 'yuv420p'])
        }
      }
      return {
        pre: [],
        filterSuffix: '',
        codec: ['-c:v', 'libx265', '-preset', o.preset === 'veryfast' ? 'fast' : 'medium', '-crf', String(X265_CRF[q]), '-pix_fmt', 'yuv420p', '-x265-params', `log-level=error:pools=${threads}`]
      }
    case 'av1':
      if (e.kind !== 'nvenc') return { pre: [], filterSuffix: '', codec: av1CpuArgs(o, 'yuv420p') }
      return {
        pre: ['-threads', threads],
        filterSuffix: '',
        codec: inject(e, ['-c:v', 'av1_nvenc', '-gpu', String(e.device), '-preset', 'p5', '-tune', 'hq', '-rc', 'vbr', '-cq', String(AV1_NVENC_CQ[q]), '-b:v', '0', '-pix_fmt', 'yuv420p'])
      }
    case 'prores':
      return { pre: [], filterSuffix: '', codec: ['-c:v', 'prores_ks', '-profile:v', String(PRORES_PROFILE[q]), '-pix_fmt', 'yuv422p10le', '-threads', threads] }
    case 'vp9':
      return {
        pre: [],
        filterSuffix: '',
        codec: ['-c:v', 'libvpx-vp9', '-crf', String(VP9_CRF[q]), '-b:v', '0', '-deadline', 'good', '-cpu-used', '4', '-row-mt', '1', '-threads', threads, '-pix_fmt', 'yuv420p']
      }
    case 'jpeg2000':
      // JPEG 2000 master: the pipeline writes a lossless FFV1 intermediate (MOV, the public-safe segment family); the
      // master is encoded from it in one last step (jpeg2000Export.ts). The picture keeps the graph's own pixel format.
      return { pre: [], filterSuffix: '', codec: J2K_INTERMEDIATE_ARGS(threads) }
  }
}

/** The JPEG 2000 master's lossless intermediate (FFV1 level 3, sliced so it encodes on several threads). */
export const J2K_INTERMEDIATE_ARGS = (threads: string): string[] => ['-c:v', 'ffv1', '-level', '3', '-slices', '16', '-slicecrc', '1', '-threads', threads]

/**
 * The final encode with HDR export on (10-bit, explicit colour tags). HEVC: libx265 (PQ also writes the HDR10
 * mastering display and MaxCLL), or NVENC Main10 for HLG; AV1: NVENC for HLG; ProRes: tags on the usual 4:2:2 10-bit.
 * H.264 and VP9 are refused (see `hdrRefusal`).
 */
function hdrFormatArgs(f: ExportFormat, e: EncoderRef, o: EncodeOptions, h: HdrSettings, inject: (e: EncoderRef, c: string[]) => string[]): EncodeArgs {
  const refusal = hdrRefusal(f, h)
  if (refusal) throw new Error(refusal)
  const threads = String(o.threads)
  const q = o.quality
  const tags = hdrOutTags(h)
  switch (f.video) {
    case 'hevc':
      if (e.kind === 'nvenc' && h.transfer === 'hlg') {
        return {
          pre: ['-threads', threads],
          filterSuffix: '',
          codec: inject(e, ['-c:v', 'hevc_nvenc', '-gpu', String(e.device), '-preset', 'p5', '-tune', 'hq', '-rc', 'vbr', '-cq', String(HEVC_NVENC_CQ[q]), '-b:v', '0', '-spatial-aq', '1', '-profile:v', 'main10', '-pix_fmt', 'p010le', ...tags])
        }
      }
      return {
        pre: [],
        filterSuffix: '',
        codec: [
          '-c:v', 'libx265', '-preset', o.preset === 'veryfast' ? 'fast' : 'medium', '-crf', String(X265_CRF[q]), '-pix_fmt', 'yuv420p10le', ...tags,
          '-x265-params', `log-level=error:pools=${threads}:${x265OutParams(h, h.meta ?? hdrMetaFor([]))}`
        ]
      }
    case 'av1':
      if (e.kind !== 'nvenc') return { pre: [], filterSuffix: '', codec: av1CpuArgs(o, 'yuv420p10le', tags) }
      return {
        pre: ['-threads', threads],
        filterSuffix: '',
        codec: inject(e, ['-c:v', 'av1_nvenc', '-gpu', String(e.device), '-preset', 'p5', '-tune', 'hq', '-rc', 'vbr', '-cq', String(AV1_NVENC_CQ[q]), '-b:v', '0', '-pix_fmt', 'p010le', ...tags])
      }
    default:
      return { pre: [], filterSuffix: '', codec: ['-c:v', 'prores_ks', '-profile:v', String(PRORES_PROFILE[q]), '-pix_fmt', 'yuv422p10le', ...tags, '-threads', threads] }
  }
}

/** The encoder that will really make an HDR final file: PQ HEVC needs x265 (hardware encoders write no HDR10 data). */
export function hdrEncoderFor(f: ExportFormat, e: EncoderRef, h: HdrSettings): EncoderRef {
  return f.video === 'hevc' && h.transfer === 'pq' && e.kind !== 'x264' ? CPU_ENCODER : e
}

/** Muxer options for a finished file (fast start for MP4/MOV, the usual HEVC tag in MP4/MOV). */
export function containerArgs(f: ExportFormat): string[] {
  if (f.container === 'mkv' || f.container === 'webm') return []
  return [...(f.video === 'hevc' ? ['-tag:v', 'hvc1'] : []), '-movflags', '+faststart']
}

/** The mixed sound (48 kHz stereo) is encoded once with the export's audio settings and copied into the video. */
export function audioOut(q: AudioQuality): { file: string; args: string[] } {
  // WAV switches to RF64 past 4 GB (about three hours of 32-bit float stereo).
  return { file: `audio${AUDIO_CODECS[q.codec].ext}`, args: [...audioEncodeArgs(q, MIX_SOURCE), ...(q.codec === 'pcm' ? ['-rf64', 'auto'] : [])] }
}

/**
 * Options that make forced keyframes real IDR frames, so every part of an equal-part export decodes
 * on its own. ProRes is all key frames; VP9 key frames always reset; AMF has no such option here.
 */
export function forcedIdrArgs(codec: string[]): string[] {
  const name = codec[codec.indexOf('-c:v') + 1] ?? ''
  if (/^(libx264|libx265|libsvtav1|h264_nvenc|hevc_nvenc|av1_nvenc)$/.test(name)) return ['-forced-idr', '1']
  return name === 'h264_qsv' ? ['-forced_idr', '1'] : []
}

/** Codec names FFprobe reports for a finished file of each video codec. */
export const PROBE_NAMES: Record<string, string> = { h264: 'h264', hevc: 'hevc', prores: 'prores', vp9: 'vp9', av1: 'av1', jpeg2000: 'ffv1' }

/**
 * The lossless reference/temp file encoder (benchmark quality reference, written as `.mkv`): x264 -qp 0, FFV1 in
 * public-safe (INTERNAL_ENCODER_USES: a public build has no x264). Private keeps its exact arguments.
 * Montage segments use `segmentEncodeArgs` (FFV1 in a `.mov` chain in public-safe).
 */
export function losslessTempArgs(profile: BuildProfileId = resolveBuildProfile()): string[] {
  return profile === 'public-safe' ? ['-c:v', 'ffv1', '-level', '3'] : ['-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '0']
}

/**
 * Container of every montage segment file (clip/transition segments, background pieces, joined backgrounds, lane files,
 * concat chunks). FFV1 can't be muxed into MP4, so public-safe uses MOV: the same muxer family, so the 1/90000 track
 * timescale and the frame-exact concat/overlay timing stay as they are (MKV's 1 ms timestamps duplicate frames after
 * overlay; verified in test/segmentContainer.test.ts). Private keeps `.mp4`.
 */
export const segmentExt = (profile: BuildProfileId = resolveBuildProfile()): '.mp4' | '.mov' => (profile === 'public-safe' ? '.mov' : '.mp4')

/**
 * Rough bits per output pixel of a segment, for the export's disk check (`estimateBytes`): x264 CRF 18 ≈ 0.12 (as
 * before). Public-safe FFV1 is lossless, so it is sized near raw: 8 of raw 4:2:0's 12 bits (10 for 10-bit HDR), so
 * a public-safe export never starts on a disk its segments would fill.
 */
export const segmentBitsPerPixel = (hdr?: HdrSettings | null, profile: BuildProfileId = resolveBuildProfile()): number =>
  profile === 'public-safe' ? (hdr ? 10 : 8) : 0.12

/** Montage clip segments. The CPU arguments are exactly the ones used before hardware support existed. Public-safe: FFV1 (lossless, CPU). */
export function segmentEncodeArgs(e: EncoderRef, threads: number, hdr?: HdrSettings | null, profile: BuildProfileId = resolveBuildProfile()): EncodeArgs {
  if (profile === 'public-safe') return { pre: [], filterSuffix: '', codec: ffv1SegmentCodec(threads, hdr) }
  const args = hdr ? hdrSegmentArgs(e, threads, hdr) : rawSegmentArgs(e, threads)
  return { ...args, codec: e.kind === 'x264' ? args.codec : injectFailure(e, args.codec) }
}

/** Public-safe segments: FFV1 level 3, 4 slices (threaded), 8-bit 4:2:0 or, for HDR, 10-bit with the output's colour tags. */
function ffv1SegmentCodec(threads: number, hdr?: HdrSettings | null): string[] {
  return ['-c:v', 'ffv1', '-level', '3', '-slices', '4', '-pix_fmt', hdr ? 'yuv420p10le' : 'yuv420p', ...(hdr ? hdrOutTags(hdr) : []), '-threads', String(threads)]
}

function rawSegmentArgs(e: EncoderRef, threads: number): EncodeArgs {
  if (e.kind === 'x264') {
    return { pre: [], filterSuffix: '', codec: ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-threads', String(threads)] }
  }
  if (e.kind === 'nvenc') {
    return {
      pre: ['-threads', String(threads)],
      filterSuffix: '',
      codec: ['-c:v', 'h264_nvenc', '-gpu', String(e.device), '-preset', 'p4', '-tune', 'hq', '-rc', 'vbr', '-cq', String(SEGMENT_NVENC_CQ), '-b:v', '0', '-pix_fmt', 'yuv420p']
    }
  }
  return videoEncodeArgs(e, { quality: 'high', preset: 'veryfast', threads }, false)
}

/**
 * HDR export's intermediate segments: 10-bit in the output's colour tags, same CRF. CPU: x264 High 10; NVENC: HEVC
 * Main10 (h264_nvenc has no 10-bit). Quick Sync and AMF make them on the CPU (`hdrSegmentEncoder`).
 */
function hdrSegmentArgs(e: EncoderRef, threads: number, h: HdrSettings): EncodeArgs {
  const tags = hdrOutTags(h)
  if (e.kind === 'nvenc') {
    return {
      pre: ['-threads', String(threads)],
      filterSuffix: '',
      codec: ['-c:v', 'hevc_nvenc', '-gpu', String(e.device), '-preset', 'p4', '-tune', 'hq', '-rc', 'vbr', '-cq', String(SEGMENT_NVENC_CQ), '-b:v', '0', '-profile:v', 'main10', '-pix_fmt', 'p010le', ...tags]
    }
  }
  return { pre: [], filterSuffix: '', codec: ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p10le', ...tags, '-threads', String(threads)] }
}

/** Segment encoder for HDR export: Quick Sync and AMF have no 10-bit path here, so they fall back to the CPU. */
export const hdrSegmentEncoder = (e: EncoderRef): EncoderRef => (e.kind === 'qsv' || e.kind === 'amf' ? CPU_ENCODER : e)

/**
 * Cache tag for non-CPU segments, so segments from different encoders are never mixed. Empty for the CPU (and SDR).
 * HDR export adds its settings. Public-safe segments are FFV1 whatever encoder was asked for: tag `ffv1` (+ HDR part).
 */
export function segmentCacheTag(e: EncoderRef, hdr?: HdrSettings | null, profile: BuildProfileId = resolveBuildProfile()): string {
  if (profile === 'public-safe') return ['ffv1', hdr ? hdrKeyPart(hdr) : ''].filter(Boolean).join('|')
  if (hdr) {
    const { codec } = hdrSegmentArgs(e, 1, hdr)
    const i = codec.indexOf('-gpu')
    return [e.kind === 'nvenc' ? 'nvenc' : '', hdrKeyPart(hdr), ...(e.kind === 'nvenc' ? [(i >= 0 ? [...codec.slice(0, i), ...codec.slice(i + 2)] : codec).join(' ')] : [])].filter(Boolean).join('|')
  }
  if (e.kind === 'x264') return ''
  const { codec } = rawSegmentArgs(e, 1)
  // The device number doesn't change the output format, so it's left out of the key.
  const i = codec.indexOf('-gpu')
  return `${e.kind}|${(i >= 0 ? [...codec.slice(0, i), ...codec.slice(i + 2)] : codec).join(' ')}`
}

/** Puts the encoder's upload step (if any) at the end of a filter graph whose output is labelled `[v]`. */
export function withSuffix(graph: string, suffix: string): string {
  return suffix ? graph.replace(/\[v\]$/, `${suffix}[v]`) : graph
}

// ---------- test-only failure injection ----------

/**
 * MONTAGE_HW_FAIL=nvenc:after=N makes every NVENC encode after the first N fail for real, by pointing
 * FFmpeg at a GPU that doesn't exist. Only honoured with a throwaway data folder (MONTAGE_USER_DATA).
 */
const failSpec = ((): { kind: string; after: number } | null => {
  const v = process.env['MONTAGE_USER_DATA'] ? process.env['MONTAGE_HW_FAIL'] : undefined
  const m = v ? /^(nvenc|qsv|amf)(?::after=(\d+))?$/.exec(v.trim()) : null
  return m ? { kind: m[1], after: Number(m[2] ?? 0) } : null
})()
let hwEncodes = 0

export function injectFailure(e: EncoderRef, codec: string[]): string[] {
  if (!failSpec || failSpec.kind !== e.kind) return codec
  if (++hwEncodes <= failSpec.after) return codec
  const i = codec.indexOf('-gpu')
  return i >= 0 ? [...codec.slice(0, i), '-gpu', '97', ...codec.slice(i + 2)] : [...codec, '-gpu', '97']
}
