import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readdir, rename, rm, stat, utimes, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { probeMedia, runFfmpeg } from './ffmpeg'
import { imageMeta, needsImagePipe, openImage } from './images'
import { CPU_COUNT, mapLimit, Semaphore, taskLimit } from './limits'
import { getMeta, putMeta } from './metaCache'
import { classify } from './scan'
import { renderCacheDir } from './storage'
import { checkSpace, makeWorkDir, markOutputDir } from './work'
import { buildTimeline, panelGrid, shuffle, type Clip, type Lane, type Timeline } from '../shared/timeline'
import type { AudioTrack, FilterName, Flip, MediaItem, Project, RenderProgress, RenderSettings } from '../shared/types'

const FILTERS: Record<FilterName, string> = {
  none: 'null',
  colorBoost: 'eq=saturation=1.6:contrast=1.08:brightness=0.02',
  contrastSharpen: 'eq=contrast=1.3:saturation=1.1,unsharp=5:5:1.5:5:5:0',
  invert: 'negate'
}

const FLIPS: Record<Flip, string> = { none: '', h: ',hflip', v: ',vflip', hv: ',hflip,vflip' }

/** Bump when segment encoding changes so old cache entries aren't reused. */
const SEGMENT_VERSION = 2
const SEGMENT_CRF = 18
const CONCAT_CHUNK = 500
const CACHE_CAP_BYTES = 8e9

const even = (n: number): number => Math.max(2, Math.floor(n / 2) * 2)
const sec = (n: number): string => n.toFixed(3)

/** One clip encoded at panel size: exactly `frames` frames. */
interface Segment {
  key: string
  file: string
  clip: Clip
  frames: number
  /** Frames taken from the source before freezing on the last one. */
  play: number
}

interface LanePlan {
  lane: Lane
  segments: Segment[]
  frames: number
}

export interface BatchHooks {
  signal: AbortSignal
  /** Resolves when the job isn't paused (pausing takes effect between segments). */
  waitIfPaused: () => Promise<void>
  onProgress: (p: Omit<RenderProgress, 'batchIndex' | 'batchCount' | 'fraction' | 'elapsed' | 'eta'> & { local: number }) => void
  /** Source path -> "size|mtime" captured by the pre-render check. */
  signatures: Map<string, string>
}

const listLine = (f: string): string => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`

function segmentKey(clip: Clip, frames: number, play: number, s: RenderSettings, cw: number, ch: number, sig: string): string {
  const parts = [
    SEGMENT_VERSION,
    clip.item ? `${clip.item.path}|${sig}|${clip.item.kind}|${clip.item.filter}` : 'black',
    clip.filter,
    frames,
    play,
    s.fitMode,
    cw,
    ch,
    s.fps,
    SEGMENT_CRF
  ]
  return createHash('sha1').update(parts.join('\n')).digest('hex')
}

/** Turns clip times into whole frames so lanes with thousands of clips stay in sync. */
function planLanes(timeline: Timeline, s: RenderSettings, cw: number, ch: number, signatures: Map<string, string>): LanePlan[] {
  const F = s.fps
  return timeline.lanes
    .filter((l) => l.mirrorOf === null)
    .map((lane) => {
      const segments: Segment[] = []
      for (const clip of lane.clips) {
        const f0 = Math.round(clip.start * F)
        const f1 = Math.round((clip.start + clip.duration) * F)
        const frames = f1 - f0
        if (frames <= 0) continue
        const hold = Math.min(frames - 1, Math.round(clip.hold * F))
        const play = Math.max(1, frames - Math.max(0, hold))
        const sig = clip.item ? (signatures.get(clip.item.path) ?? '') : ''
        const key = segmentKey(clip, frames, play, s, cw, ch, sig)
        segments.push({ key, file: path.join(renderCacheDir(), `${key}.mp4`), clip, frames, play })
      }
      return { lane, segments, frames: segments.reduce((n, g) => n + g.frames, 0) }
    })
}

async function encodeSegment(seg: Segment, s: RenderSettings, cw: number, ch: number, threads: number, signal: AbortSignal): Promise<void> {
  const F = s.fps
  const part = `${seg.file.slice(0, -4)}.part.mp4`
  const out = ['-an', '-frames:v', String(seg.frames), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(SEGMENT_CRF)]
  out.push('-pix_fmt', 'yuv420p', '-r', String(F), '-threads', String(threads), '-video_track_timescale', '90000', part)
  const item = seg.clip.item
  let input: string[]
  let stdin: Buffer | undefined
  let graph: string

  if (!item) {
    input = ['-f', 'lavfi', '-i', `color=c=black:s=${cw}x${ch}:r=${F}`]
    graph = '[0:v]format=yuv420p[v]'
  } else {
    const playSeconds = seg.play / F + 1
    if (item.kind === 'image' && needsImagePipe(item.path, item.orientation)) {
      // HEIC/AVIF or EXIF-rotated: decode upright with sharp, piped in (no plaintext copy on disk).
      const img = await openImage(item.path)
      stdin = await img.resize(cw * 2, ch * 2, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 92 }).toBuffer()
      input = ['-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(F), '-i', 'pipe:0']
    } else if (item.kind === 'image') {
      input = ['-framerate', String(F), '-i', item.path]
    } else if (item.kind === 'gif') {
      input = ['-ignore_loop', '0', '-t', sec(playSeconds), '-i', item.path]
    } else {
      input = ['-stream_loop', '-1', '-t', sec(playSeconds), '-i', item.path]
    }
    const scale =
      s.fitMode === 'cover'
        ? `scale=${cw}:${ch}:force_original_aspect_ratio=increase,crop=${cw}:${ch}`
        : `scale=${cw}:${ch}:force_original_aspect_ratio=decrease:force_divisible_by=2`
    const pad = s.fitMode === 'cover' ? '' : `,pad=${cw}:${ch}:(ow-iw)/2:(oh-ih)/2:color=black`
    // Filters run before padding so letterbox bars stay black (e.g. under invert).
    const filters = [item.filter === 'inherit' ? 'none' : item.filter, seg.clip.filter]
      .filter((f) => f !== 'none')
      .map((f) => `,${FILTERS[f as FilterName]}`)
      .join('')
    // Play `play` frames, then hold the last frame; `-frames:v` makes the length exact.
    graph = `[0:v]${scale},format=yuv420p${filters}${pad},setsar=1,fps=${F},trim=end_frame=${seg.play},tpad=stop_mode=clone:stop=-1,format=yuv420p[v]`
  }

  try {
    await runFfmpeg([...input, '-filter_complex', graph, '-map', '[v]', ...out], { signal, input: stdin })
    const info = await stat(part)
    if (!info.size) throw new Error('empty segment')
    await rename(part, seg.file)
  } catch (err) {
    await rm(part, { force: true }).catch(() => {})
    if (signal.aborted) throw new Error('cancelled')
    const name = item ? path.basename(item.path) : 'black filler'
    throw new Error(`Couldn't read ${name}: ${(err as Error).message.split('\n').slice(-1)[0]}`)
  }
}

/** Joins many segments without re-encoding, in chunks so no single list or process gets huge. */
async function concatCopy(files: string[], out: string, work: string, tag: string, signal: AbortSignal): Promise<void> {
  if (files.length <= CONCAT_CHUNK) {
    const list = path.join(work, `${tag}.txt`)
    await writeFile(list, files.map(listLine).join('\n'))
    await runFfmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', out], { signal })
    return
  }
  const chunks: string[] = []
  for (let i = 0; i < files.length; i += CONCAT_CHUNK) {
    const chunk = path.join(work, `${tag}_c${chunks.length}.mp4`)
    await concatCopy(files.slice(i, i + CONCAT_CHUNK), chunk, work, `${tag}_c${chunks.length}`, signal)
    chunks.push(chunk)
  }
  await concatCopy(chunks, out, work, `${tag}_all`, signal)
  for (const c of chunks) await rm(c, { force: true })
}

/** Mixes the music into one AAC file so the final encode has a single audio input. */
async function renderAudio(audio: AudioTrack[], s: RenderSettings, duration: number, work: string, signal: AbortSignal): Promise<string | null> {
  const audioLen = audio.reduce((sum, t) => sum + t.duration, 0)
  if (!audio.length || audioLen <= 0) return null
  const distinct = [...new Set(audio.map((t) => t.path))]
  const normalized = new Map<string, string>()
  await mapLimit(distinct, 2, async (p, i) => {
    const out = path.join(work, `track_${i}.wav`)
    await taskLimit.run(() => runFfmpeg(['-i', p, '-vn', '-ac', '2', '-ar', '48000', '-c:a', 'pcm_s16le', out], { signal }), signal)
    normalized.set(p, out)
  }, signal)
  const repeats = s.loopAudio && audioLen < duration ? Math.ceil(duration / audioLen) : 1
  const sequence = Array.from({ length: repeats }, () => audio.map((t) => normalized.get(t.path)!)).flat()
  const list = path.join(work, 'audio.txt')
  await writeFile(list, sequence.map(listLine).join('\n'))
  const fade = Math.min(s.audioFadeOut, duration / 2)
  let af = `apad,atrim=end=${sec(duration)}`
  if (fade > 0) af += `,afade=t=out:st=${sec(duration - fade)}:d=${sec(fade)}`
  const out = path.join(work, 'audio.m4a')
  await runFfmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-af', af, '-c:a', 'aac', '-b:a', '192k', out], { signal })
  return out
}

function composeArgs(timeline: Timeline, laneFiles: Map<number, string>, audioFile: string | null, s: RenderSettings, out: string): string[] {
  const [W, H] = s.resolution.split('x').map(Number)
  const { cols, rows } = panelGrid(s.layout, W, H)
  const cw = even(W / cols)
  const ch = even(H / rows)
  const duration = Math.round(timeline.videoDuration * s.fps) / s.fps
  const lanes = timeline.lanes
  const sources = [...laneFiles.keys()]
  const inputIndex = new Map(sources.map((panel, i) => [panel, i]))
  const args = sources.flatMap((panel) => ['-i', laneFiles.get(panel)!])

  const users = new Map<number, number[]>()
  lanes.forEach((lane) => {
    const src = lane.mirrorOf ?? lane.panel
    users.set(src, [...(users.get(src) ?? []), lane.panel])
  })
  const parts: string[] = []
  const labelFor = new Map<number, string>()
  for (const [src, panels] of users) {
    const input = `[${inputIndex.get(src)}:v]`
    if (panels.length === 1) labelFor.set(panels[0], input)
    else {
      parts.push(`${input}split=${panels.length}${panels.map((p) => `[s${p}]`).join('')}`)
      panels.forEach((p) => labelFor.set(p, `[s${p}]`))
    }
  }
  lanes.forEach((lane) => {
    // Offsets are whole frames, matching the frame-exact lanes.
    const offset = Math.round(lane.offset * s.fps)
    parts.push(`${labelFor.get(lane.panel)}trim=start_frame=${offset},setpts=PTS-STARTPTS${FLIPS[lane.flip]}[p${lane.panel}]`)
  })
  const padFull = `pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=black`
  if (lanes.length === 1) parts.push(`[p0]${padFull}[v]`)
  else {
    const layout = lanes.map((_, i) => `${(i % cols) * cw}_${Math.floor(i / cols) * ch}`).join('|')
    parts.push(`${lanes.map((l) => `[p${l.panel}]`).join('')}xstack=inputs=${lanes.length}:layout=${layout}:fill=black,${padFull}[v]`)
  }
  return [
    ...args,
    ...(audioFile ? ['-i', audioFile] : []),
    '-filter_complex', parts.join(';'),
    '-map', '[v]',
    ...(audioFile ? ['-map', `${sources.length}:a`, '-c:a', 'copy'] : ['-an']),
    '-r', String(s.fps), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
    '-threads', String(Math.min(16, CPU_COUNT)),
    '-t', sec(duration),
    '-movflags', '+faststart',
    out
  ]
}

export function outputName(index: number, count: number, d = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0')
  const stampText = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`
  return `Montage_${stampText}${count > 1 ? `_${index + 1}` : ''}.mp4`
}

/** The timeline a batch video uses (shuffled per video when that option is on). */
export function batchTimeline(project: Project, b: number): Timeline {
  const s = project.render
  const media = s.shuffleEachRender ? shuffle(project.media) : project.media
  return buildTimeline(media, project.audio, project.panels, s, project.seed + b)
}

/** Rough bytes for the disk check: segments + panel streams in the cache/work area, plus the final file. */
export function estimateBytes(project: Project): { work: number; output: number } {
  const s = project.render
  const [W, H] = s.resolution.split('x').map(Number)
  const t = batchTimeline(project, 0)
  const pixelsPerSecond = W * H * s.fps
  const output = t.videoDuration * (pixelsPerSecond * 0.08 + 192_000) / 8
  const laneSeconds = t.lanes.reduce((n, l) => n + l.length, 0)
  const work = (laneSeconds * pixelsPerSecond * 0.12) / 8 / Math.max(1, t.lanes.length) * 2
  return { work, output: output * Math.max(1, s.batchCount) }
}

/** Renders one video of a (possibly batch) render job. Writes `*.part.mp4`, validates, then renames. */
export async function renderBatch(project: Project, b: number, outFile: string, hooks: BatchHooks): Promise<void> {
  const s = project.render
  const { signal } = hooks
  const timeline = batchTimeline(project, b)
  const total = Math.round(timeline.videoDuration * s.fps) / s.fps
  if (total <= 0) throw new Error('Add at least one photo, gif or video first.')

  const [W, H] = s.resolution.split('x').map(Number)
  const { cols, rows } = panelGrid(s.layout, W, H)
  const cw = even(W / cols)
  const ch = even(H / rows)
  await mkdir(renderCacheDir(), { recursive: true })
  await markOutputDir(path.dirname(outFile))

  const est = estimateBytes({ ...project, render: { ...s, batchCount: 1 } })
  const space = await checkSpace([
    { dir: renderCacheDir(), bytes: est.work },
    { dir: path.dirname(outFile), bytes: est.output }
  ])
  if (space) throw new Error(space)

  const plans = planLanes(timeline, s, cw, ch, hooks.signatures)
  const unique = new Map<string, Segment>()
  for (const p of plans) for (const g of p.segments) if (!unique.has(g.key)) unique.set(g.key, g)
  const allSegments = [...unique.values()]
  const totalFrames = allSegments.reduce((n, g) => n + g.frames, 0) || 1

  let doneFrames = 0
  let segmentsDone = 0
  let segmentsCached = 0
  const report = (stage: RenderProgress['stage'], local: number, encodeTime = 0): void =>
    hooks.onProgress({
      stage,
      local,
      segmentsDone,
      segmentsTotal: allSegments.length,
      segmentsCached,
      encodeTime,
      encodeDuration: total
    })

  // Segments: reuse cached ones, encode the rest in parallel with bounded processes and threads.
  const todo: Segment[] = []
  for (const g of allSegments) {
    if (existsSync(g.file)) {
      segmentsDone++
      segmentsCached++
      doneFrames += g.frames
      const now = new Date()
      await utimes(g.file, now, now).catch(() => {})
    } else todo.push(g)
  }
  report('segments', (doneFrames / totalFrames) * 0.8)

  const workers = Math.max(1, Math.min(6, taskLimit.size + 1))
  const threads = Math.max(1, Math.floor(CPU_COUNT / workers))
  const segLimit = new Semaphore(workers)
  // One failure stops the remaining segment encodes instead of letting them run on.
  const stop = new AbortController()
  const onAbort = (): void => stop.abort()
  signal.addEventListener('abort', onAbort, { once: true })
  let firstError: Error | null = null
  try {
    await Promise.all(
      todo.map((g) =>
        segLimit
          .run(async () => {
            await hooks.waitIfPaused()
            if (stop.signal.aborted) throw new Error('cancelled')
            await encodeSegment(g, s, cw, ch, threads, stop.signal)
            segmentsDone++
            doneFrames += g.frames
            report('segments', (doneFrames / totalFrames) * 0.8)
          }, stop.signal)
          .catch((err: Error) => {
            if (!firstError && err.message !== 'cancelled') firstError = err
            stop.abort()
          })
      )
    )
  } finally {
    signal.removeEventListener('abort', onAbort)
  }
  if (signal.aborted) throw new Error('cancelled')
  if (firstError) throw firstError

  const work = await makeWorkDir('render')
  try {
    report('assemble', 0.8)
    const laneFiles = new Map<number, string>()
    for (const p of plans) {
      await hooks.waitIfPaused()
      const laneFile = path.join(work, `lane_${p.lane.panel}.mp4`)
      await concatCopy(p.segments.map((g) => g.file), laneFile, work, `lane_${p.lane.panel}`, signal)
      laneFiles.set(p.lane.panel, laneFile)
    }

    report('audio', 0.83)
    const audioFile = await renderAudio(project.audio, s, total, work, signal)

    const part = `${outFile.slice(0, -4)}.part.mp4`
    report('compose', 0.85)
    await runFfmpeg(composeArgs(timeline, laneFiles, audioFile, s, part), {
      signal,
      onTime: (t) => report('compose', 0.85 + (Math.min(t, total) / total) * 0.15, Math.min(t, total))
    })

    // Validate before giving the file its real name.
    const info = await probeMedia(part).catch(() => null)
    const tolerance = 2 / s.fps + 0.05
    if (!info?.hasVideo || !info.duration || Math.abs(info.duration - total) > tolerance + (audioFile ? 0.05 : 0)) {
      await rm(part, { force: true })
      throw new Error(`The finished video failed validation (expected ${total.toFixed(2)}s, got ${info?.duration?.toFixed(2) ?? 'nothing'}).`)
    }
    if (audioFile && !info.hasAudio) {
      await rm(part, { force: true })
      throw new Error('The finished video is missing its audio track.')
    }
    await rename(part, outFile)
    report('done', 1, total)
  } finally {
    await rm(work, { recursive: true, force: true }).catch(() => {})
  }
}

/** Keeps the segment cache under its size cap, deleting least recently used segments first. */
export async function pruneRenderCache(capBytes = CACHE_CAP_BYTES): Promise<void> {
  const dir = renderCacheDir()
  const names = await readdir(dir).catch(() => [] as string[])
  const files = await Promise.all(
    names.map(async (n) => {
      const full = path.join(dir, n)
      const st = await stat(full).catch(() => null)
      return st ? { full, size: st.size, mtime: st.mtimeMs, part: n.includes('.part.') } : null
    })
  )
  const list = files.filter((f): f is NonNullable<typeof f> => !!f)
  for (const f of list) if (f.part && Date.now() - f.mtime > 3600_000) await rm(f.full, { force: true })
  let total = list.reduce((n, f) => n + f.size, 0)
  for (const f of list.sort((a, b) => a.mtime - b.mtime)) {
    if (total <= capBytes) break
    await rm(f.full, { force: true }).catch(() => {})
    total -= f.size
  }
}

/** Startup only (nothing is rendering yet): removes segments a crash left half-written. */
export async function removeRenderParts(): Promise<void> {
  const dir = renderCacheDir()
  const names = await readdir(dir).catch(() => [] as string[])
  for (const n of names) if (n.includes('.part')) await rm(path.join(dir, n), { force: true }).catch(() => {})
}

export async function clearRenderCache(): Promise<void> {
  await rm(renderCacheDir(), { recursive: true, force: true }).catch(() => {})
}

/** Checks every input exists and can be read, before a render starts. */
export async function checkInputs(project: Project, signal: AbortSignal): Promise<{ missing: string[]; corrupt: string[]; signatures: Map<string, string> }> {
  const items: (MediaItem | AudioTrack)[] = [...project.media, ...project.audio]
  const paths = [...new Set(items.map((i) => i.path))]
  const missing: string[] = []
  const corrupt: string[] = []
  const signatures = new Map<string, string>()
  await mapLimit(
    paths,
    8,
    async (p) => {
      const st = await stat(p).catch(() => null)
      if (!st?.isFile()) {
        missing.push(p)
        return
      }
      const size = st.size
      const mtime = Math.round(st.mtimeMs)
      signatures.set(p, `${size}|${mtime}`)
      const cached = await getMeta(p, size, mtime)
      if (cached) {
        if (cached.failed) corrupt.push(p)
        return
      }
      const kind = classify(p)
      try {
        if (kind === 'image') {
          const m = await imageMeta(p)
          await putMeta(p, { size, mtime, kind, duration: null, width: m.width, height: m.height, orientation: m.orientation, hasAudio: false, hasAlpha: m.hasAlpha })
        } else {
          const m = await probeMedia(p, signal)
          const ok = kind === 'audio' ? m.hasAudio : m.hasVideo
          await putMeta(p, { size, mtime, kind: kind ?? 'video', duration: m.duration, width: m.width, height: m.height, orientation: 1, hasAudio: m.hasAudio, hasAlpha: false, failed: ok ? undefined : true })
          if (!ok) corrupt.push(p)
        }
      } catch {
        if (signal.aborted) throw new Error('cancelled')
        corrupt.push(p)
      }
    },
    signal
  )
  return { missing, corrupt, signatures }
}
