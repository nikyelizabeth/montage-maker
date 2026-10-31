import { knownFailure, qsvDeviceArgs } from './hardware'
import { X264_CRF, type EncoderRef, type OutputQuality } from '../shared/perf'
import {
  AV1_NVENC_CQ,
  H264_AMF_QP,
  H264_NVENC_CQ,
  H264_QSV_QUALITY,
  HEVC_NVENC_CQ,
  PRORES_PROFILE,
  VP9_CRF,
  X265_CRF,
  type ExportFormat
} from '../shared/exportFormats'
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

const QSV_UPLOAD = ',format=nv12,hwupload=extra_hw_frames=64'

export function videoEncodeArgs(e: EncoderRef, o: EncodeOptions, injectFailures = true): EncodeArgs {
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
    case 'amf': {
      const qp = String(AMF_QP[o.quality])
      return {
        pre: decodeThreads,
        filterSuffix: '',
        codec: inject(e, ['-c:v', 'h264_amf', '-quality', 'balanced', '-rc', 'cqp', '-qp_i', qp, '-qp_p', qp, '-qp_b', qp, '-pix_fmt', 'yuv420p'])
      }
    }
    default:
      return {
        pre: [],
        filterSuffix: '',
        codec: ['-c:v', 'libx264', '-preset', o.preset, '-crf', String(o.crf ?? X264_CRF[o.quality]), '-pix_fmt', 'yuv420p', '-threads', String(o.threads)]
      }
  }
}

/**
 * The final encode for an export format. H.264 uses `videoEncodeArgs` unchanged. HEVC and AV1 use
 * NVENC when it was chosen; HEVC otherwise uses x265, ProRes and VP9 always use the CPU.
 */
export function formatEncodeArgs(f: ExportFormat, e: EncoderRef, o: EncodeOptions, injectFailures = true): EncodeArgs {
  const inject = injectFailures ? injectFailure : (_e: EncoderRef, c: string[]): string[] => c
  const threads = String(o.threads)
  const q = o.quality
  switch (f.video) {
    case 'h264':
      return videoEncodeArgs(e, o, injectFailures)
    case 'hevc':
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
      return {
        pre: ['-threads', threads],
        filterSuffix: '',
        codec: inject(e, ['-c:v', 'av1_nvenc', '-gpu', String(e.device), '-preset', 'p5', '-tune', 'hq', '-rc', 'vbr', '-cq', String(AV1_NVENC_CQ[q]), '-b:v', '0', '-pix_fmt', 'yuv420p'])
      }
    case 'prores':
      return { pre: [], filterSuffix: '', codec: ['-c:v', 'prores_ks', '-profile:v', String(PRORES_PROFILE[q]), '-vendor', 'apl0', '-pix_fmt', 'yuv422p10le', '-threads', threads] }
    case 'vp9':
      return {
        pre: [],
        filterSuffix: '',
        codec: ['-c:v', 'libvpx-vp9', '-crf', String(VP9_CRF[q]), '-b:v', '0', '-deadline', 'good', '-cpu-used', '4', '-row-mt', '1', '-threads', threads, '-pix_fmt', 'yuv420p']
      }
  }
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
  if (/^(libx264|libx265|h264_nvenc|hevc_nvenc|av1_nvenc)$/.test(name)) return ['-forced-idr', '1']
  return name === 'h264_qsv' ? ['-forced_idr', '1'] : []
}

/** Codec names FFprobe reports for a finished file of each video codec. */
export const PROBE_NAMES: Record<string, string> = { h264: 'h264', hevc: 'hevc', prores: 'prores', vp9: 'vp9', av1: 'av1' }

/** Montage clip segments. The CPU arguments are exactly the ones used before hardware support existed. */
export function segmentEncodeArgs(e: EncoderRef, threads: number): EncodeArgs {
  const args = rawSegmentArgs(e, threads)
  return { ...args, codec: e.kind === 'x264' ? args.codec : injectFailure(e, args.codec) }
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

/** Cache tag for non-CPU segments, so segments from different encoders are never mixed. Empty for the CPU. */
export function segmentCacheTag(e: EncoderRef): string {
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

// ---------- session state ----------

/** Encoders that failed during this session; later work goes straight to the CPU. */
const blocked = new Map<string, string>()
const blockListeners = new Set<() => void>()

export function blockEncoder(testId: string, reason: string): void {
  if (blocked.has(testId)) return
  blocked.set(testId, reason)
  for (const cb of blockListeners) cb()
}

export const isBlocked = (e: EncoderRef): boolean => !!e.testId && blocked.has(e.testId)
export const blockedEncoders = (): { id: string; reason: string }[] => [...blocked].map(([id, reason]) => ({ id, reason }))
export const onBlockedChange = (cb: () => void): void => void blockListeners.add(cb)

/** Plain-language reason when FFmpeg's error is recognised, otherwise its first useful line; for job notes. */
export function shortReason(err: unknown): string {
  const text = String((err as Error)?.message ?? err)
  const known = knownFailure(text)
  if (known) return known
  const lines = text.split('\n').map((l) => l.replace(/^\[[^\]]+\]\s*/, '').trim()).filter(Boolean)
  const line = lines.find((l) => /error|fail|cannot|not|invalid|no /i.test(l) && !/^ffmpeg exited/i.test(l)) ?? lines[lines.length - 1] ?? 'unknown error'
  return line.slice(0, 200)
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

function injectFailure(e: EncoderRef, codec: string[]): string[] {
  if (!failSpec || failSpec.kind !== e.kind) return codec
  if (++hwEncodes <= failSpec.after) return codec
  const i = codec.indexOf('-gpu')
  return i >= 0 ? [...codec.slice(0, i), '-gpu', '97', ...codec.slice(i + 2)] : [...codec, '-gpu', '97']
}
