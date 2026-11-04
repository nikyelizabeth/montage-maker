import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { runFfmpeg } from './ffmpeg'
import { webpTiming } from '../shared/animatedWebp'

/**
 * Animated WebP: FFmpeg (the build shipped here) can't decode it, so it is converted once into a
 * lossless-ish video that the GIF/video path already plays: H.264 (crf 14) when opaque, PNG-in-MOV
 * (lossless RGBA, decoded natively by every FFmpeg build) when it has transparency. Frame timing is
 * kept exactly (constant rate at the delays' common step). The conversion is reached through
 * `localFile`/`localArgs`, so every FFmpeg/ffprobe read of the .webp sees the video instead.
 */
export interface WebpAnimation {
  frames: number
  width: number
  height: number
  hasAlpha: boolean
  /** Seconds. */
  duration: number
  delays: number[]
}

/** More decoded pixels than this (RGBA, all frames) is refused rather than exhausting memory. */
const MAX_BYTES = 1_200_000_000

/** Frames/size/length of an animated WebP; null for a still (one frame) or a file sharp can't read. */
export async function webpAnimation(input: string | Buffer): Promise<WebpAnimation | null> {
  try {
    const m = await sharp(input, { animated: true, failOn: 'none', limitInputPixels: false }).metadata()
    const pages = m.pages ?? 1
    if (pages <= 1 || !m.width) return null
    const height = m.pageHeight ?? Math.round((m.height ?? 0) / pages)
    const t = webpTiming(m.delay, pages)
    return { frames: pages, width: m.width, height, hasAlpha: !!m.hasAlpha, duration: t.duration, delays: t.delays }
  } catch {
    return null
  }
}

export interface ConvertedWebp {
  file: string
  release: () => void
}

/**
 * Converts the animated WebP at `local` (a readable file) into `out`'s folder. Cached copies are
 * keyed by path+size+mtime. With `cache` false (protected items) the output goes to `tempOut`
 * and is removed on release: never a lasting plaintext copy.
 */
export async function convertAnimatedWebp(local: string, anim: WebpAnimation, outFile: string, signal?: AbortSignal): Promise<void> {
  if (anim.width * anim.height * anim.frames * 4 > MAX_BYTES) throw new Error('This animated WebP is too large to convert (too many frames at this size).')
  const t = webpTiming(anim.delays, anim.frames)
  const raw = await sharp(local, { animated: true, failOn: 'none', limitInputPixels: false }).ensureAlpha().raw().toBuffer()
  const frameBytes = anim.width * anim.height * 4
  if (raw.length < frameBytes * anim.frames) throw new Error('The animated WebP could not be decoded.')
  const frames = (function* (): Generator<Uint8Array> {
    for (let i = 0; i < anim.frames; i++) {
      const f = raw.subarray(i * frameBytes, (i + 1) * frameBytes)
      for (let r = 0; r < t.repeats[i]; r++) yield f
    }
  })()
  const alpha = anim.hasAlpha
  const codec = alpha ? ['-c:v', 'png', '-pix_fmt', 'rgba'] : ['-c:v', 'libx264', '-preset', 'fast', '-crf', '14', '-pix_fmt', 'yuv420p']
  await mkdir(path.dirname(outFile), { recursive: true })
  const part = `${outFile}.part${path.extname(outFile)}`
  try {
    await runFfmpeg(
      [
        '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${anim.width}x${anim.height}`, '-framerate', String(t.fps), '-i', 'pipe:0',
        '-vf', alpha ? 'format=rgba' : 'crop=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p,setsar=1',
        ...codec, '-an', ...(alpha ? [] : ['-movflags', '+faststart']), part
      ],
      { signal, input: frames }
    )
    if (!(await stat(part)).size) throw new Error('empty conversion')
    await rename(part, outFile)
  } catch (err) {
    await rm(part, { force: true }).catch(() => {})
    throw err
  }
}

export const convertedExt = (anim: WebpAnimation): string => (anim.hasAlpha ? '.mov' : '.mp4')

const jobs = new Map<string, Promise<void>>()

/**
 * The playable video for an animated WebP, or null when `local` is not an animated WebP.
 * `plainOk` false = the source is a decrypted protected copy: the result is a temporary file.
 */
export async function playableWebp(local: string, original: string, opts: { cache: boolean; tempFolder?: string; signal?: AbortSignal }): Promise<ConvertedWebp | null> {
  if (path.extname(original).toLowerCase() !== '.webp') return null
  const anim = await webpAnimation(local)
  if (!anim) return null
  const ext = convertedExt(anim)
  if (!opts.cache) {
    const dir = opts.tempFolder ?? path.dirname(local)
    const out = path.join(dir, `anim-${createHash('sha1').update(local + Date.now()).digest('hex').slice(0, 16)}${ext}`)
    await convertAnimatedWebp(local, anim, out, opts.signal)
    return { file: out, release: () => void rm(out, { force: true }).catch(() => {}) }
  }
  const st = await stat(local)
  const key = createHash('sha1').update(`${path.resolve(original).toLowerCase()}|${st.size}|${Math.round(st.mtimeMs)}|v1`).digest('hex').slice(0, 24)
  const { proxiesDir } = await import('./storage')
  const out = path.join(proxiesDir(), 'animated-webp', `${key}${ext}`)
  if (!existsSync(out)) {
    let job = jobs.get(out)
    if (!job) {
      job = convertAnimatedWebp(local, anim, out, opts.signal).finally(() => jobs.delete(out))
      jobs.set(out, job)
    }
    await job
  }
  return { file: out, release: () => {} }
}
