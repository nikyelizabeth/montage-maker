import { createHash, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { FFPROBE, runCapture, runFfmpeg } from './ffmpeg'
import { cachedThumbnail, sealThumbnail, thumbsDir } from './storage'
import {
  AUDIO_EXTS,
  GIF_EXTS,
  IMAGE_EXTS,
  VIDEO_EXTS,
  type AudioTrack,
  type ImportResult,
  type MediaItem,
  type MediaKind
} from '../shared/types'

type Classified = MediaKind | 'audio' | null

function classify(file: string): Classified {
  const ext = path.extname(file).toLowerCase()
  if (IMAGE_EXTS.includes(ext)) return 'image'
  if (GIF_EXTS.includes(ext)) return 'gif'
  if (VIDEO_EXTS.includes(ext)) return 'video'
  if (AUDIO_EXTS.includes(ext)) return 'audio'
  return null
}

async function expand(paths: string[], recursive: boolean): Promise<string[]> {
  const out: string[] = []
  for (const p of paths) {
    const info = await stat(p).catch(() => null)
    if (!info) continue
    if (info.isDirectory()) {
      const entries = await readdir(p, { withFileTypes: true })
      entries.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
      for (const e of entries) {
        const full = path.join(p, e.name)
        if (e.isDirectory()) {
          if (recursive) out.push(...(await expand([full], true)))
        } else {
          out.push(full)
        }
      }
    } else {
      out.push(p)
    }
  }
  return out
}

interface ProbeInfo {
  duration: number | null
  width: number
  height: number
}

async function probe(file: string): Promise<ProbeInfo> {
  const json = await runCapture(FFPROBE, [
    '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file
  ])
  const data = JSON.parse(json)
  const video = (data.streams ?? []).find((s: { codec_type: string }) => s.codec_type === 'video')
  const candidates = [data.format?.duration, video?.duration].map(Number).filter((n) => isFinite(n) && n > 0)
  let width = Number(video?.width) || 0
  let height = Number(video?.height) || 0
  const rotation = Math.abs(
    Number(video?.side_data_list?.find((d: { rotation?: number }) => d.rotation != null)?.rotation ?? video?.tags?.rotate ?? 0)
  )
  if (rotation === 90 || rotation === 270) [width, height] = [height, width]
  return { duration: candidates[0] ?? (video ? await packetDuration(file) : null), width, height }
}

/** GIFs often report no container duration, so sum per-frame delays instead. */
async function packetDuration(file: string): Promise<number | null> {
  const csv = await runCapture(FFPROBE, [
    '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=duration_time', '-of', 'csv=p=0', file
  ]).catch(() => '')
  const total = csv.split(/\r?\n/).reduce((sum, line) => sum + (Number(line) || 0), 0)
  return total > 0 ? total : null
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let next = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++
      results[i] = await fn(items[i])
    }
  })
  await Promise.all(workers)
  return results
}

export async function importPaths(paths: string[], recursive: boolean): Promise<ImportResult> {
  const files = await expand(paths, recursive)
  const media: MediaItem[] = []
  const audio: AudioTrack[] = []
  const skipped: string[] = []

  const probed = await mapLimit(files, 6, async (file) => {
    const kind = classify(file)
    if (!kind) return { file, kind, info: null }
    const info = await probe(file).catch(() => null)
    return { file, kind, info }
  })

  for (const { file, kind, info } of probed) {
    const name = path.basename(file)
    if (!kind || (!info && kind !== 'image')) {
      skipped.push(file)
      continue
    }
    if (kind === 'audio') {
      if (!info?.duration) skipped.push(file)
      else audio.push({ id: randomUUID(), path: file, name, duration: info.duration })
      continue
    }
    media.push({
      id: randomUUID(),
      path: file,
      name,
      kind,
      naturalDuration: kind === 'image' ? null : (info?.duration ?? null),
      width: info?.width ?? 0,
      height: info?.height ?? 0,
      durationOverride: null,
      filter: 'inherit',
      panels: []
    })
  }
  return { media, audio, skipped }
}

export async function videoThumbnail(file: string): Promise<string | null> {
  const dir = thumbsDir()
  await mkdir(dir, { recursive: true })
  const info = await stat(file).catch(() => null)
  if (!info) return null
  const key = createHash('sha1').update(`${file}|${info.mtimeMs}|${info.size}`).digest('hex')
  const out = path.join(dir, `${key}.jpg`)
  const cached = cachedThumbnail(out)
  if (cached) return cached
  for (const seek of ['1', '0']) {
    try {
      await runFfmpeg(['-ss', seek, '-i', file, '-frames:v', '1', '-vf', 'scale=320:-2', '-q:v', '4', out])
      if (existsSync(out)) return sealThumbnail(out)
    } catch {
      // Clips shorter than the seek point produce no frame; retry from the start.
    }
  }
  return null
}
