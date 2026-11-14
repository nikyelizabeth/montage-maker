import { copyFile, readFile, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { videoEncodeArgs } from './encoders'
import { assertGifEncoder } from './encoderArgs'
import { probeMedia, runFfmpeg } from './ffmpeg'
import { canSeal, runSealedTo, sealBuffer, type SealedTarget } from './sealedOutput'
import { toSdrPrefix } from './hdr'
import { imageMeta, openImage } from './images'
import { canCopyAudio, convertAudio, outputExt, planUnit, type ConvertSettings, type ConvertSource } from '../shared/convert'
import { aacArgs, audioEncodeArgs } from '../shared/audioQuality'
import { VP9_CRF } from '../shared/exportFormats'
import { qualityFromCrf, type EncoderRef } from '../shared/perf'

const even = 'scale=trunc(iw/2)*2:trunc(ih/2)*2'

/** How one unit is encoded: decided by the job's plan (and any fallback). */
export interface ConvertContext {
  encoder: EncoderRef
  threads: number
  /** Decode and scale on the GPU where it pays off (verified CUDA decoder with NVENC). */
  hwDecode: boolean
  /** Outputs go into this protected area as sealed (MMENC2) files and never exist as plain files; unset = ordinary output. */
  sealed?: SealedTarget
}

/** Ops whose output is encoded with the video encoder (so a hardware encoder can apply). */
export const VIDEO_ENCODE_OPS: ConvertSettings['op'][] = ['videoToMp4', 'gifToMp4', 'resizeVideo', 'videoToMov']

// Shorter or smaller sources gain nothing from GPU decoding: copying frames to and from the GPU costs more.
const HW_DECODE_MIN_SECONDS = 20
const HW_DECODE_MIN_PIXELS = 1280 * 720

/** `scale` that fits inside the box, never enlarging unless allowed. */
function fitScale(w: number | null, h: number | null, upscale: boolean, filter = 'scale'): string {
  const W = w ?? 100000
  const H = h ?? 100000
  const tw = upscale ? `${W}` : `min(iw\\,${W})`
  const th = upscale ? `${H}` : `min(ih\\,${H})`
  return `${filter}=w='${tw}':h='${th}':force_original_aspect_ratio=decrease:force_divisible_by=2`
}

/** Even sizes, and the size limit when the settings carry one. */
const sizeFilter = (s: ConvertSettings): string => (s.maxWidth != null || s.maxHeight != null ? fitScale(s.maxWidth, s.maxHeight, s.allowUpscale) : even)

/** Path of the temporary file a unit writes before it is validated and renamed. */
export const partPath = (out: string): string => {
  const ext = path.extname(out)
  return `${out.slice(0, -ext.length)}.part${ext}`
}

/** With `seal`, `part` is the final name: the picture is sealed straight from memory. */
async function convertImage(src: string, part: string, s: ConvertSettings, seal?: SealedTarget): Promise<string | undefined> {
  const ext = outputExt(s, src)
  if (s.op === 'resizeImage' && !s.allowUpscale) {
    const m = await imageMeta(src)
    const fits = (s.maxWidth == null || m.width <= s.maxWidth) && (s.maxHeight == null || m.height <= s.maxHeight)
    if (fits && ext === path.extname(src).toLowerCase() && m.orientation === 1) {
      if (seal) await sealBuffer(seal, part, await readFile(src))
      else await copyFile(src, part)
      return 'copied unchanged (already within the size)'
    }
  }
  let img = await openImage(src)
  if (s.op === 'resizeImage' || (s.op === 'imageConvert' && (s.maxWidth != null || s.maxHeight != null))) {
    img = img.resize(s.maxWidth ?? undefined, s.maxHeight ?? undefined, { fit: 'inside', withoutEnlargement: !s.allowUpscale })
  }
  if (ext === '.png') img = img.png({ compressionLevel: 6 })
  else if (ext === '.jpg') img = img.flatten({ background: '#ffffff' }).jpeg({ quality: s.quality, mozjpeg: true })
  else if (ext === '.webp') img = img.webp({ quality: s.quality })
  else if (ext === '.avif') img = img.avif({ quality: Math.round(s.quality * 0.7) })
  else if (ext === '.tif' || ext === '.tiff') img = img.tiff()
  else img = img.toFormat(ext.slice(1) as 'jpeg')
  if (seal) {
    const { data, info } = await img.toBuffer({ resolveWithObject: true })
    if (!info.width || !info.height) throw new Error('Output image is unreadable')
    await sealBuffer(seal, part, data)
    return undefined
  }
  await img.toFile(part)
  return undefined
}

/** True when this source can be decoded and scaled entirely on an NVIDIA GPU, and is big enough to benefit. */
async function gpuDecodable(src: string, signal: AbortSignal): Promise<boolean> {
  const p = await probeMedia(src, signal).catch(() => null)
  return (
    !!p &&
    (p.videoCodec === 'h264' || p.videoCodec === 'hevc') &&
    p.pixFmt === 'yuv420p' &&
    p.rotation === 0 &&
    p.width * p.height >= HW_DECODE_MIN_PIXELS &&
    (p.duration ?? 0) >= HW_DECODE_MIN_SECONDS
  )
}

async function convertAv(item: ConvertSource, part: string, s: ConvertSettings, ctx: ConvertContext, signal: AbortSignal): Promise<string | undefined> {
  const src = item.path
  const T = ['-threads', String(ctx.threads)]
  const enc = (): ReturnType<typeof videoEncodeArgs> =>
    videoEncodeArgs(ctx.encoder, { quality: s.videoQuality ?? qualityFromCrf(s.crf), crf: s.crf, preset: 'medium', threads: ctx.threads })
  const audio = aacArgs(160)
  // Every call ends with the output path. Sealed: that path is the final name and FFmpeg writes to a pipe.
  const go = (a: string[]): Promise<void> => (ctx.sealed ? runSealedTo(ctx.sealed, a, { signal }) : runFfmpeg(a, { signal }))
  // HDR (and BT.2020) sources become SDR BT.709 (plan §2.1); SDR sources: nothing is added and nothing is probed.
  const color = s.op === 'extractAudio' ? undefined : (await probeMedia(src, signal).catch(() => null))?.color ?? undefined
  const tone = toSdrPrefix(color)

  // There is no tonemap_cuda, so HDR sources take the CPU path.
  if (!tone && ctx.hwDecode && ctx.encoder.kind === 'nvenc' && (s.op === 'videoToMp4' || s.op === 'resizeVideo') && (await gpuDecodable(src, signal))) {
    const scale =
      s.op === 'resizeVideo' ? `${fitScale(s.maxWidth, s.maxHeight, s.allowUpscale, 'scale_cuda')}:format=yuv420p` : 'scale_cuda=w=trunc(iw/2)*2:h=trunc(ih/2)*2:format=yuv420p'
    // Frames stay on the GPU, so the CPU pixel-format option is left out.
    const codec = enc().codec.filter((a, i, all) => a !== '-pix_fmt' && all[i - 1] !== '-pix_fmt')
    try {
      await go(['-hwaccel', 'cuda', '-hwaccel_device', String(ctx.encoder.device), '-hwaccel_output_format', 'cuda', '-i', src, '-map', '0:v:0', '-map', '0:a:0?', '-vf', scale, ...codec, ...audio, '-movflags', '+faststart', part])
      return undefined
    } catch (err) {
      if (signal.aborted) throw err
      // Some files decode differently than their probe suggests; decode on the CPU instead.
      await rm(part, { force: true })
    }
  }

  switch (s.op) {
    case 'videoToMp4': {
      const e = enc()
      await go([...e.pre, '-i', src, '-map', '0:v:0', '-map', '0:a:0?', '-vf', tone + even + e.filterSuffix, ...e.codec, ...audio, '-movflags', '+faststart', part])
      return undefined
    }
    case 'gifToMp4': {
      const e = enc()
      await go([...e.pre, '-i', src, '-vf', tone + even + e.filterSuffix, ...e.codec, '-an', '-movflags', '+faststart', part])
      return undefined
    }
    case 'resizeVideo': {
      const e = enc()
      await go([...e.pre, '-i', src, '-map', '0:v:0', '-map', '0:a:0?', '-vf', tone + fitScale(s.maxWidth, s.maxHeight, s.allowUpscale) + e.filterSuffix, ...e.codec, ...audio, '-movflags', '+faststart', part])
      return undefined
    }
    case 'videoToMov': {
      const e = enc()
      await go([...e.pre, '-i', src, '-map', '0:v:0', '-map', '0:a:0?', '-vf', tone + sizeFilter(s) + e.filterSuffix, ...e.codec, ...audio, '-movflags', '+faststart', part])
      return undefined
    }
    case 'videoToWebm': {
      const crf = VP9_CRF[s.videoQuality ?? qualityFromCrf(s.crf)]
      await go(['-i', src, '-map', '0:v:0', '-map', '0:a:0?', '-vf', tone + sizeFilter(s), '-c:v', 'libvpx-vp9', '-crf', String(crf), '-b:v', '0', '-deadline', 'good', '-cpu-used', '4', '-row-mt', '1', ...T, '-pix_fmt', 'yuv420p', '-c:a', 'libopus', '-b:a', '128k', part])
      return undefined
    }
    case 'videoToGif': {
      assertGifEncoder()
      const plan = planUnit(item, s)
      const length = plan.ok ? plan.length : undefined
      const trim = [...(s.trimStart > 0 ? ['-ss', String(s.trimStart)] : []), ...(length ? ['-t', length.toFixed(3)] : [])]
      const width = s.allowUpscale ? `${s.gifWidth}` : `min(iw\\,${s.gifWidth})`
      const graph =
        `[0:v]${tone}fps=${s.gifFps},scale=w='${width}':h=-1:flags=lanczos,split[a][b];` +
        `[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`
      await go([...trim, '-i', src, '-filter_complex', graph, '-loop', '0', ...T, part])
      return undefined
    }
    case 'extractAudio': {
      const info = await probeMedia(src, signal)
      if (!info.hasAudio) throw new Error('Has no audio track')
      const copy = canCopyAudio(s, info.audioCodec)
      // Lossy sources have no bit depth of their own; "same as the source" writes them as 16-bit.
      const codec = copy ? ['-c:a', 'copy'] : audioEncodeArgs(convertAudio(s), { rate: info.sampleRate, channels: info.channels, bits: info.audioBits ?? 16 })
      await go(['-i', src, '-vn', '-sn', '-dn', '-map', '0:a:0', ...codec, ...T, part])
      return copy ? 'audio copied without re-encoding' : undefined
    }
    default:
      throw new Error(`Unsupported conversion ${s.op}`)
  }
}

/** Checks a finished temporary file before it is given its real name. */
async function validate(part: string, s: ConvertSettings, expected?: number | null, seal?: SealedTarget): Promise<void> {
  const info = await stat(part).catch(() => null)
  if (!info || info.size === 0) throw new Error('Output file is empty')
  const ext = path.extname(part).toLowerCase()
  if (['.jpg', '.png', '.webp', '.avif', '.tif', '.tiff', '.bmp'].includes(ext)) {
    // A sealed picture was checked from memory before it was sealed.
    if (seal) return
    const m = await imageMeta(part)
    if (!m.width || !m.height) throw new Error('Output image is unreadable')
    return
  }
  // A sealed output is read back through a loopback stream: it is never decrypted to a file.
  const p = seal ? await seal.readable(part, (url) => probeMedia(url)) : await probeMedia(part)
  if (s.op === 'extractAudio' ? !p.hasAudio : !p.hasVideo) throw new Error('Output has no usable stream')
  if (!p.duration || p.duration <= 0) throw new Error('Output has no duration')
  // A damaged source can still "succeed" with a cut-off output.
  if (expected && s.op !== 'extractAudio' && p.duration < expected * 0.9 - 0.5) {
    throw new Error(`Output is ${p.duration.toFixed(1)}s but should be ${expected.toFixed(1)}s (the source may be damaged)`)
  }
}

/** Converts one file: writes `*.part`, validates it, then renames it into place. */
export async function convertOne(item: ConvertSource, out: string, s: ConvertSettings, ctx: ConvertContext, signal: AbortSignal): Promise<string | undefined> {
  const plan = planUnit(item, s)
  if (!plan.ok) throw Object.assign(new Error(plan.reason), { skip: true })
  // Sealed when the target container streams (or the output is a picture); AVI, GIF, WAV... need a seekable file and stay on
  // the restricted staging path, which the note says.
  const seal = ctx.sealed && (item.kind === 'image' || canSeal(out)) ? ctx.sealed : undefined
  const sealNote = ctx.sealed && !seal ? 'this format needs a seekable file, so it was written to the protected folder\'s restricted staging first' : undefined
  const run: ConvertContext = { ...ctx, sealed: seal }
  // Sealed outputs are written under their final name: the encrypted `.part` is renamed by the writer when complete.
  const part = seal ? out : partPath(out)
  await rm(part, { force: true })
  try {
    const image = item.kind === 'image'
    const note = image ? await convertImage(item.path, part, s, seal) : await convertAv(item, part, s, run, signal)
    if (signal.aborted) throw new Error('cancelled')
    await validate(part, s, image ? null : (plan.length ?? item.naturalDuration), seal)
    if (!seal) await rename(part, out)
    return [note, sealNote].filter(Boolean).join('; ') || undefined
  } catch (err) {
    await rm(part, { force: true }).catch(() => {})
    throw err
  }
}
