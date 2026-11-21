import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { Worker } from 'node:worker_threads'
import sharp, { type Sharp } from 'sharp'
import createImageWorker from './workers/image-worker?nodeWorker'
import { CPU_COUNT } from './limits'
import { isProtectedPath } from '../shared/library'
import { DECODE_EXTS, needsImagePipeFor } from '../shared/stillGif'
import type { Budget } from '../shared/perf'
import { localFile, protectedBuffer } from './protectedPaths'
import { FFMPEG } from './ffmpeg'
import { decodeJ2k } from './j2kDecode'
import { isJ2kExt } from '../shared/jpeg2000'
import type { WorkerRequest, WorkerResponse } from './workers/image-worker'
import { decodeHeicViaOs, probeOsHeicAvailable } from './heicOs'
import { heicPrefersOs, selectHeicDecoder, type HeicDecoderId } from '../shared/stillGif'

// libvips keeps its own decode cache; thousands of files would otherwise pile up in RAM.
sharp.cache(false)
sharp.concurrency(Math.max(1, Math.min(4, Math.floor(CPU_COUNT / 4))))

export const HEIF_EXTS = ['.heic', '.heif']
export { DECODE_EXTS }

export const extOf = (file: string): string => path.extname(file).toLowerCase()
export const isHeif = (file: string): boolean => HEIF_EXTS.includes(extOf(file))

/** Small pool of HEIC decode threads; decoding is CPU-heavy WebAssembly. */
class HeicPool {
  private workers: { worker: Worker; busy: boolean }[] = []
  private queue: { req: Omit<WorkerRequest, 'id'>; resolve: (r: WorkerResponse) => void }[] = []
  private pending = new Map<number, (r: WorkerResponse) => void>()
  private nextId = 1
  private idleTimer: NodeJS.Timeout | undefined

  private size: number

  constructor(size: number) {
    this.size = size
  }

  /** Takes effect as workers are created; busy workers above the new size finish their current file. */
  setSize(n: number): void {
    this.size = Math.max(1, n)
    this.pump()
  }

  run(req: Omit<WorkerRequest, 'id'>): Promise<WorkerResponse> {
    return new Promise((resolve) => {
      this.queue.push({ req, resolve })
      this.pump()
    })
  }

  private pump(): void {
    clearTimeout(this.idleTimer)
    while (this.queue.length) {
      let slot = this.workers.find((w) => !w.busy)
      if (!slot && this.workers.length < this.size) {
        const worker = createImageWorker({})
        slot = { worker, busy: false }
        const s = slot
        worker.on('message', (res: WorkerResponse) => {
          s.busy = false
          this.pending.get(res.id)?.(res)
          this.pending.delete(res.id)
          this.pump()
        })
        worker.on('error', () => {
          this.workers = this.workers.filter((w) => w !== s)
          for (const [id, cb] of this.pending) cb({ id, error: 'HEIC decoder crashed' })
          this.pending.clear()
          this.pump()
        })
        this.workers.push(slot)
      }
      if (!slot) return
      const { req, resolve } = this.queue.shift()!
      const id = this.nextId++
      slot.busy = true
      this.pending.set(id, resolve)
      slot.worker.postMessage({ ...req, id })
    }
    // Free the WebAssembly heaps once nothing has needed them for a while.
    if (this.workers.every((w) => !w.busy)) {
      this.idleTimer = setTimeout(() => {
        for (const w of this.workers) void w.worker.terminate()
        this.workers = []
      }, 15_000)
    }
  }
}

const heicPool = new HeicPool(Math.max(1, Math.min(3, Math.floor(CPU_COUNT / 4))))

/** Last HEIC decode path used in this process (for UI / diagnostics labels). */
let lastHeicDecoder: HeicDecoderId = heicPrefersOs(process.platform) ? 'os' : 'libheif'
let osHeicKnown: boolean | null = null

/** HEIC decoders and libvips threads follow the performance budget. */
export function applyImageBudget(b: Budget): void {
  heicPool.setSize(b.heicWorkers)
  sharp.concurrency(Math.max(1, Math.min(4, Math.floor(b.threads / 4))))
}

/** Active (or preferred-before-first-decode) HEIC decoder id for labelling. */
export function getHeicDecoderId(): HeicDecoderId {
  return selectHeicDecoder(process.platform, osHeicKnown)
}

/** Last path that actually decoded a HEIC in this process. */
export function getLastHeicDecoderId(): HeicDecoderId {
  return lastHeicDecoder
}

async function resolveOsHeic(): Promise<boolean> {
  if (osHeicKnown != null) return osHeicKnown
  osHeicKnown = heicPrefersOs(process.platform) ? await probeOsHeicAvailable() : false
  return osHeicKnown
}

export interface ImageMeta {
  width: number
  height: number
  /** EXIF orientation (1 = upright). */
  orientation: number
  hasAlpha: boolean
}

/**
 * sharp's input: the path, or the decrypted bytes of an encrypted Library photo (kept in memory only). JPEG 2000
 * (no OpenJPEG in libvips) comes back as PNG bytes decoded by our FFmpeg from the file's (decrypted) bytes.
 */
export const sharpInput = async (file: string): Promise<string | Buffer> =>
  isJ2kExt(extOf(file)) ? j2kPng(file) : isProtectedPath(file) ? protectedBuffer(file) : file

/** The last decoded JPEG 2000 still, so header read + thumbnail + proxy of one import decode once (memory only). */
let j2kLast: { file: string; png: Promise<Buffer>; timer: NodeJS.Timeout } | null = null
function j2kPng(file: string): Promise<Buffer> {
  if (j2kLast?.file === file) return j2kLast.png
  if (j2kLast) clearTimeout(j2kLast.timer)
  const png = (isProtectedPath(file) ? protectedBuffer(file) : readFile(file)).then((data) => decodeJ2k(FFMPEG, data))
  const entry = { file, png, timer: setTimeout(() => j2kLast === entry && (j2kLast = null), 20_000) }
  j2kLast = entry
  png.catch(() => j2kLast === entry && (j2kLast = null))
  return png
}

/** HEIC decoding needs a file, so an encrypted HEIC is read from a temporary decrypted copy. */
async function withHeifFile<T>(file: string, fn: (f: string) => Promise<T>): Promise<T> {
  const l = await localFile(file)
  try {
    return await fn(l.file)
  } finally {
    l.release()
  }
}

/** Reads dimensions from the file header without decoding pixels. */
export async function imageMeta(file: string): Promise<ImageMeta> {
  if (isHeif(file) && isProtectedPath(file)) return withHeifFile(file, imageMeta)
  if (isHeif(file)) {
    // libheif applies the container's rotation, so the header size is already upright.
    const m = await sharp(file, { failOn: 'none' })
      .metadata()
      .catch(() => null)
    if (m?.width && m.height) return { width: m.width, height: m.height, orientation: 1, hasAlpha: false }
    const r = await heicPool.run({ op: 'heicInfo', file })
    if (r.error) throw new Error(r.error)
    return { width: r.width!, height: r.height!, orientation: 1, hasAlpha: false }
  }
  const m = await sharp(await sharpInput(file), { failOn: 'none' }).metadata()
  const orientation = m.orientation ?? 1
  const swap = orientation >= 5 && orientation <= 8
  return {
    width: (swap ? m.height : m.width) ?? 0,
    height: (swap ? m.width : m.height) ?? 0,
    orientation,
    hasAlpha: !!m.hasAlpha
  }
}

/**
 * When a photo was taken, from its EXIF dates (the earliest one, so an edit date doesn't win over
 * the original). Null when there is none or it can't be read.
 */
export async function imageCaptureDate(file: string): Promise<string | null> {
  if (isHeif(file) && isProtectedPath(file)) return withHeifFile(file, imageCaptureDate)
  const m = await sharp(await sharpInput(file), { failOn: 'none' })
    .metadata()
    .catch(() => null)
  if (!m?.exif) return null
  const dates = [...m.exif.toString('latin1').matchAll(/(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/g)]
    .map(([, y, mo, d, h, mi, s]) => `${y}-${mo}-${d}T${h}:${mi}:${s}`)
    .filter((t) => !t.startsWith('0000') && !isNaN(Date.parse(t)))
    .sort()
  return dates[0] ?? null
}

/** A sharp pipeline for any supported still image, already upright. */
export async function openImage(file: string): Promise<Sharp> {
  if (isHeif(file)) {
    return withHeifFile(file, async (f) => {
      // Prefer Windows WIC/OS HEIF when present (owner codec decision 2026-11-12); else heic-decode/libheif.
      // REVIEW-1.6.19: never for protected media; the OS path writes a plaintext PNG into the shared temp folder.
      if (!isProtectedPath(file) && (await resolveOsHeic())) {
        const os = await decodeHeicViaOs(f)
        if (os) {
          lastHeicDecoder = 'os'
          return sharp(os.png)
        }
        osHeicKnown = false
      }
      lastHeicDecoder = 'libheif'
      const r = await heicPool.run({ op: 'heicDecode', file: f })
      if (r.error || !r.data) throw new Error(r.error ?? 'Could not decode HEIC')
      return sharp(Buffer.from(r.data), { raw: { width: r.width!, height: r.height!, channels: 4 } })
    })
  }
  return sharp(await sharpInput(file), { failOn: 'none', limitInputPixels: 0x3fff * 0x3fff }).rotate()
}

/**
 * A still decoded by the app for FFmpeg's stdin (never a plaintext copy on disk): JPEG, or PNG when the
 * picture has transparency. An animated WebP gives its first frame.
 */
export async function pipeStill(file: string, w: number, h: number): Promise<{ data: Buffer; args: string[] }> {
  const img = (await openImage(file)).resize(w, h, { fit: 'inside', withoutEnlargement: true })
  const alpha = !isHeif(file) && (await imageMeta(file).catch(() => null))?.hasAlpha
  if (alpha) return { data: await img.png({ compressionLevel: 1 }).toBuffer(), args: ['-f', 'image2pipe', '-c:v', 'png'] }
  return { data: await img.jpeg({ quality: 92 }).toBuffer(), args: ['-f', 'image2pipe', '-c:v', 'mjpeg'] }
}

/** True when FFmpeg can't read the file directly or would show it sideways. */
export const needsImagePipe = (file: string, orientation = 1): boolean => needsImagePipeFor(extOf(file), orientation)
