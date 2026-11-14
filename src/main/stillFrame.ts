import sharp from 'sharp'
import { jpegQualityFor, jpegStillArgs } from './encoderArgs'
import { runFfmpeg, runFfmpegBuffer } from './ffmpeg'

/**
 * One FFmpeg still frame as JPEG, in every build profile. Private builds encode with FFmpeg's mjpeg exactly as before;
 * public-safe builds have no mjpeg encoder, so FFmpeg writes a PNG to stdout and sharp (libvips, already in the
 * product) turns it into the JPEG the caches expect (`<hash>.jpg`, `.jpg.mmenc`, image/jpeg).
 * `input` = everything before the output options (seek, `-i`, `-frames:v 1`, `-vf …`).
 */

const PNG_MAX_BYTES = 64 * 1024 * 1024

/** JPEG bytes on stdout: no file exists, so protected inputs stay off the disk. Empty buffer = no frame. */
export async function ffmpegJpegBuffer(input: string[], q: number, opts: { signal?: AbortSignal; maxBytes?: number } = {}): Promise<Buffer> {
  const s = jpegStillArgs(q, 'pipe:1')
  if (!s.png) return runFfmpegBuffer([...input, ...s.args], opts)
  const png = await runFfmpegBuffer([...input, ...s.args], { signal: opts.signal, maxBytes: Math.max(opts.maxBytes ?? 0, PNG_MAX_BYTES) })
  if (!png.length) return png
  try {
    return await sharp(png, { failOn: 'none' }).jpeg({ quality: jpegQualityFor(q) }).toBuffer()
  } finally {
    png.fill(0)
  }
}

/** A JPEG file at `out` (plain inputs only). No frame (seek past the end) leaves no file, like FFmpeg's image2 does. */
export async function ffmpegJpegFile(input: string[], q: number, out: string, opts: { signal?: AbortSignal } = {}): Promise<void> {
  const s = jpegStillArgs(q, out)
  if (!s.png) return runFfmpeg([...input, ...s.args], opts)
  const png = await runFfmpegBuffer([...input, ...s.args], { signal: opts.signal, maxBytes: PNG_MAX_BYTES })
  if (!png.length) return
  await sharp(png, { failOn: 'none' }).jpeg({ quality: jpegQualityFor(q) }).toFile(out)
}
