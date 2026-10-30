import { copyFile, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { probeMedia, runFfmpeg } from './ffmpeg'
import { imageMeta, openImage } from './images'
import { threadsPerTask } from './limits'
import { outputExt, planUnit, type ConvertSettings } from '../shared/convert'
import type { MediaItem } from '../shared/types'

const even = 'scale=trunc(iw/2)*2:trunc(ih/2)*2'

/** `scale` that fits inside the box, never enlarging unless allowed. */
function fitScale(w: number | null, h: number | null, upscale: boolean): string {
  const W = w ?? 100000
  const H = h ?? 100000
  const tw = upscale ? `${W}` : `min(iw\\,${W})`
  const th = upscale ? `${H}` : `min(ih\\,${H})`
  return `scale=w='${tw}':h='${th}':force_original_aspect_ratio=decrease:force_divisible_by=2`
}

const H264 = (s: ConvertSettings): string[] => [
  '-c:v', 'libx264', '-preset', 'medium', '-crf', String(s.crf), '-pix_fmt', 'yuv420p', '-threads', String(threadsPerTask())
]

/** Path of the temporary file a unit writes before it is validated and renamed. */
export const partPath = (out: string): string => {
  const ext = path.extname(out)
  return `${out.slice(0, -ext.length)}.part${ext}`
}

async function convertImage(src: string, part: string, s: ConvertSettings): Promise<string | undefined> {
  const ext = outputExt(s, src)
  if (s.op === 'resizeImage' && !s.allowUpscale) {
    const m = await imageMeta(src)
    const fits = (s.maxWidth == null || m.width <= s.maxWidth) && (s.maxHeight == null || m.height <= s.maxHeight)
    if (fits && ext === path.extname(src).toLowerCase() && m.orientation === 1) {
      await copyFile(src, part)
      return 'copied unchanged (already within the size)'
    }
  }
  let img = await openImage(src)
  if (s.op === 'resizeImage') {
    img = img.resize(s.maxWidth ?? undefined, s.maxHeight ?? undefined, { fit: 'inside', withoutEnlargement: !s.allowUpscale })
  }
  if (ext === '.png') img = img.png({ compressionLevel: 6 })
  else if (ext === '.jpg') img = img.flatten({ background: '#ffffff' }).jpeg({ quality: s.quality, mozjpeg: true })
  else if (ext === '.webp') img = img.webp({ quality: s.quality })
  else if (ext === '.avif') img = img.avif({ quality: Math.round(s.quality * 0.7) })
  else if (ext === '.tif' || ext === '.tiff') img = img.tiff()
  else img = img.toFormat(ext.slice(1) as 'jpeg')
  await img.toFile(part)
  return undefined
}

async function convertAv(item: MediaItem, part: string, s: ConvertSettings, signal: AbortSignal): Promise<string | undefined> {
  const src = item.path
  const T = ['-threads', String(threadsPerTask())]
  switch (s.op) {
    case 'videoToMp4':
      await runFfmpeg(
        ['-i', src, '-map', '0:v:0', '-map', '0:a:0?', '-vf', even, ...H264(s), '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', part],
        { signal }
      )
      return undefined
    case 'gifToMp4':
      await runFfmpeg(['-i', src, '-vf', even, ...H264(s), '-an', '-movflags', '+faststart', part], { signal })
      return undefined
    case 'resizeVideo':
      await runFfmpeg(
        ['-i', src, '-map', '0:v:0', '-map', '0:a:0?', '-vf', fitScale(s.maxWidth, s.maxHeight, s.allowUpscale), ...H264(s), '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', part],
        { signal }
      )
      return undefined
    case 'videoToGif': {
      const plan = planUnit(item, s)
      const length = plan.ok ? plan.length : undefined
      const trim = [...(s.trimStart > 0 ? ['-ss', String(s.trimStart)] : []), ...(length ? ['-t', length.toFixed(3)] : [])]
      const width = s.allowUpscale ? `${s.gifWidth}` : `min(iw\\,${s.gifWidth})`
      const graph =
        `[0:v]fps=${s.gifFps},scale=w='${width}':h=-1:flags=lanczos,split[a][b];` +
        `[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`
      await runFfmpeg([...trim, '-i', src, '-filter_complex', graph, '-loop', '0', ...T, part], { signal })
      return undefined
    }
    case 'extractAudio': {
      const info = await probeMedia(src, signal)
      if (!info.hasAudio) throw new Error('Has no audio track')
      const codec =
        s.audioFormat === 'wav'
          ? ['-c:a', 'pcm_s16le']
          : s.audioFormat === 'mp3'
            ? ['-c:a', 'libmp3lame', '-b:a', '192k']
            : info.audioCodec === 'aac'
              ? ['-c:a', 'copy']
              : ['-c:a', 'aac', '-b:a', '192k']
      await runFfmpeg(['-i', src, '-vn', '-map', '0:a:0', ...codec, ...T, part], { signal })
      return codec.includes('copy') ? 'audio copied without re-encoding' : undefined
    }
    default:
      throw new Error(`Unsupported conversion ${s.op}`)
  }
}

/** Checks a finished temporary file before it is given its real name. */
async function validate(part: string, s: ConvertSettings, expected?: number | null): Promise<void> {
  const info = await stat(part).catch(() => null)
  if (!info || info.size === 0) throw new Error('Output file is empty')
  const ext = path.extname(part).toLowerCase()
  if (['.jpg', '.png', '.webp', '.avif', '.tif', '.tiff', '.bmp'].includes(ext)) {
    const m = await imageMeta(part)
    if (!m.width || !m.height) throw new Error('Output image is unreadable')
    return
  }
  const p = await probeMedia(part)
  if (s.op === 'extractAudio' ? !p.hasAudio : !p.hasVideo) throw new Error('Output has no usable stream')
  if (!p.duration || p.duration <= 0) throw new Error('Output has no duration')
  // A damaged source can still "succeed" with a cut-off output.
  if (expected && s.op !== 'extractAudio' && p.duration < expected * 0.9 - 0.5) {
    throw new Error(`Output is ${p.duration.toFixed(1)}s but should be ${expected.toFixed(1)}s (the source may be damaged)`)
  }
}

/** Converts one file: writes `*.part`, validates it, then renames it into place. */
export async function convertOne(item: MediaItem, out: string, s: ConvertSettings, signal: AbortSignal): Promise<string | undefined> {
  const plan = planUnit(item, s)
  if (!plan.ok) throw Object.assign(new Error(plan.reason), { skip: true })
  const part = partPath(out)
  await rm(part, { force: true })
  try {
    const image = item.kind === 'image'
    const note = image ? await convertImage(item.path, part, s) : await convertAv(item, part, s, signal)
    if (signal.aborted) throw new Error('cancelled')
    await validate(part, s, image ? null : (plan.length ?? item.naturalDuration))
    await rename(part, out)
    return note
  } catch (err) {
    await rm(part, { force: true }).catch(() => {})
    throw err
  }
}
