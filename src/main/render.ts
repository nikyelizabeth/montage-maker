import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readdir, rename, rm, stat, utimes, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { blockEncoder, isBlocked, segmentCacheTag, segmentEncodeArgs, shortReason, videoEncodeArgs, withSuffix } from './encoders'
import { probeMedia, runFfmpeg } from './ffmpeg'
import { imageMeta, needsImagePipe, openImage } from './images'
import { mapLimit } from './limits'
import { getMeta, putMeta } from './metaCache'
import { classify } from './scan'
import { scheduler, type Want } from './scheduler'
import { renderCacheDir } from './storage'
import { checkSpace, makeWorkDir, markOutputDir } from './work'
import { CPU_ENCODER, encoderLabel, type Budget, type EncoderRef } from '../shared/perf'
import { generateArrangement, sceneTimeline } from '../shared/montage/generate'
import { panelRects, parseResolution, type PxRect } from '../shared/montage/layouts'
import type { Arrangement } from '../shared/montage/model'
import { clipFrames } from '../shared/montage/resolve'
import type { Clip, Lane, Timeline } from '../shared/timeline'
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
  /** Encoders and limits fixed when the job was queued. */
  plan: Budget
  /** A hardware encoder failed and the stage finished on the CPU instead. */
  onFallback: (stage: 'segments' | 'final', from: EncoderRef, reason: string) => void
  /** Benchmark only: time each stage, plus a composition pass whose frames are discarded. */
  onTiming?: (stage: 'segments' | 'stitch' | 'composeOnly' | 'final', ms: number) => void
  /** Benchmark only: also write a lossless 20 s composite here, after timing. */
  referenceOut?: string
}

const listLine = (f: string): string => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`

/** `tag` is empty for CPU segments, so their keys (and existing caches) are unchanged. */
function segmentKey(clip: Clip, frames: number, play: number, s: RenderSettings, cw: number, ch: number, sig: string, tag: string): string {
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
    SEGMENT_CRF,
    ...(tag ? [tag] : [])
  ]
  return createHash('sha1').update(parts.join('\n')).digest('hex')
}

/** Turns clip times into whole frames so lanes with thousands of clips stay in sync. */
function planLanes(timeline: Timeline, s: RenderSettings, cw: number, ch: number, signatures: Map<string, string>, tag: string): LanePlan[] {
  const F = s.fps
  return timeline.lanes
    .filter((l) => l.mirrorOf === null)
    .map((lane) => {
      const segments: Segment[] = []
      for (const clip of lane.clips) {
        const { frames, play } = clipFrames(clip, F)
        if (frames <= 0) continue
        const sig = clip.item ? (signatures.get(clip.item.path) ?? '') : ''
        const key = segmentKey(clip, frames, play, s, cw, ch, sig, tag)
        segments.push({ key, file: path.join(renderCacheDir(), `${key}.mp4`), clip, frames, play })
      }
      return { lane, segments, frames: segments.reduce((n, g) => n + g.frames, 0) }
    })
}

async function encodeSegment(seg: Segment, s: RenderSettings, cw: number, ch: number, enc: EncoderRef, threads: number, signal: AbortSignal): Promise<void> {
  const F = s.fps
  const part = `${seg.file.slice(0, -4)}.part.mp4`
  const e = segmentEncodeArgs(enc, threads)
  const out = ['-an', '-frames:v', String(seg.frames), ...e.codec, '-r', String(F), '-video_track_timescale', '90000', part]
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
    await runFfmpeg([...e.pre, ...input, '-filter_complex', withSuffix(graph, e.filterSuffix), '-map', '[v]', ...out], { signal, input: stdin })
    const info = await stat(part)
    if (!info.size) throw new Error('empty segment')
    await rename(part, seg.file)
  } catch (err) {
    await rm(part, { force: true }).catch(() => {})
    if (signal.aborted) throw new Error('cancelled')
    const name = item ? path.basename(item.path) : 'black filler'
    const what = enc.kind === 'x264' ? `Couldn't read ${name}` : `Couldn't prepare ${name} with ${encoderLabel(enc)}`
    throw Object.assign(new Error(`${what}: ${(err as Error).message.split('\n').slice(-1)[0]}`), { detail: (err as Error).message })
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
    await scheduler.run(
      { lane: 'work', priority: 'background', threads: 1, memMB: 100 },
      () => runFfmpeg(['-i', p, '-vn', '-ac', '2', '-ar', '48000', '-c:a', 'pcm_s16le', out], { signal }),
      signal
    )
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

function composeArgs(
  timeline: Timeline,
  rects: PxRect[],
  laneFiles: Map<number, string>,
  audioFile: string | null,
  s: RenderSettings,
  out: string,
  /** null: lay the panels out but discard the frames (times composition without encoding). */
  enc: EncoderRef | null,
  threads: number
): string[] {
  const [W, H] = parseResolution(s.resolution)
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
    // xstack's block is padded to the centre, so positions are relative to the top-left cell.
    const x0 = Math.min(...rects.map((r) => r.x))
    const y0 = Math.min(...rects.map((r) => r.y))
    const layout = lanes.map((_, i) => `${rects[i].x - x0}_${rects[i].y - y0}`).join('|')
    parts.push(`${lanes.map((l) => `[p${l.panel}]`).join('')}xstack=inputs=${lanes.length}:layout=${layout}:fill=black,${padFull}[v]`)
  }
  if (!enc) {
    // Without `out` the frames are discarded; with it, the first 20 s are kept losslessly as a quality reference.
    const sink = out
      ? ['-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '0', '-t', sec(Math.min(20, duration)), out]
      : ['-t', sec(duration), '-f', 'null', '-']
    return ['-threads', String(threads), ...args, '-filter_complex', parts.join(';'), '-map', '[v]', '-an', '-r', String(s.fps), ...sink]
  }
  const e = videoEncodeArgs(enc, { quality: s.quality ?? 'standard', preset: 'veryfast', threads })
  return [
    ...e.pre,
    ...args,
    ...(audioFile ? ['-i', audioFile] : []),
    '-filter_complex', withSuffix(parts.join(';'), e.filterSuffix),
    '-map', '[v]',
    ...(audioFile ? ['-map', `${sources.length}:a`, '-c:a', 'copy'] : ['-an']),
    '-r', String(s.fps), ...e.codec,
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

/**
 * The arrangement a batch video uses: the project's own (what the preview shows) for the first,
 * then seed + batch for the rest, shuffled per video when that option is on.
 */
export function batchArrangement(project: Project, b: number): Arrangement {
  return b === 0 ? project.arrangement : generateArrangement(project, { batch: b })
}

/** Rough bytes for the disk check: segments + panel streams in the cache/work area, plus the final file. */
export function estimateBytes(project: Project, timeline?: Timeline): { work: number; output: number } {
  const s = project.render
  const [W, H] = parseResolution(s.resolution)
  const t = timeline ?? sceneTimeline(project.arrangement, project.media)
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
  const arrangement = batchArrangement(project, b)
  if (arrangement.scenes.length !== 1) throw new Error('This version can only render single-scene montages.')
  const timeline = sceneTimeline(arrangement, project.media)
  const total = Math.round(timeline.videoDuration * s.fps) / s.fps
  if (total <= 0) throw new Error('Add at least one photo, gif or video first.')

  const [W, H] = parseResolution(s.resolution)
  const rects = panelRects(arrangement.scenes[0].layout, W, H)
  if (rects.some((r) => r.w !== rects[0].w || r.h !== rects[0].h)) throw new Error('Panels of different sizes are not supported yet.')
  const cw = rects[0].w
  const ch = rects[0].h
  await mkdir(renderCacheDir(), { recursive: true })
  await markOutputDir(path.dirname(outFile))

  const est = estimateBytes({ ...project, render: { ...s, batchCount: 1 } }, timeline)
  const space = await checkSpace([
    { dir: renderCacheDir(), bytes: est.work },
    { dir: path.dirname(outFile), bytes: est.output }
  ])
  if (space) throw new Error(space)

  const plan = hooks.plan
  let doneFrames = 0
  let segmentsDone = 0
  let segmentsCached = 0
  let segmentsTotal = 0
  let totalFrames = 1
  const report = (stage: RenderProgress['stage'], local: number, encodeTime = 0): void =>
    hooks.onProgress({
      stage,
      local,
      segmentsDone,
      segmentsTotal,
      segmentsCached,
      encodeTime,
      encodeDuration: total
    })

  /** Reuses cached segments and encodes the rest with a bounded pool of workers. */
  const prepareSegments = async (enc: EncoderRef): Promise<LanePlan[]> => {
    const plans = planLanes(timeline, s, cw, ch, hooks.signatures, segmentCacheTag(enc))
    const unique = new Map<string, Segment>()
    for (const p of plans) for (const g of p.segments) if (!unique.has(g.key)) unique.set(g.key, g)
    const allSegments = [...unique.values()]
    totalFrames = allSegments.reduce((n, g) => n + g.frames, 0) || 1
    segmentsTotal = allSegments.length
    doneFrames = segmentsDone = segmentsCached = 0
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

    const hw = enc.kind !== 'x264'
    const want: Want = {
      lane: 'segment',
      priority: 'background',
      // A hardware encoder does the encoding itself; the CPU only decodes and filters.
      threads: hw ? Math.min(2, plan.threadsPerSegment) : plan.threadsPerSegment,
      memMB: 100 + Math.round((cw * ch * 80) / 1048576),
      gpu: hw ? `${enc.kind}:${enc.device}` : null,
      gpuMemMB: 200
    }
    // One failure stops the remaining segment encodes instead of letting them run on.
    const stop = new AbortController()
    const onAbort = (): void => stop.abort()
    signal.addEventListener('abort', onAbort, { once: true })
    let failure: { seg: Segment; err: Error } | null = null
    let next = 0
    try {
      await Promise.all(
        Array.from({ length: Math.min(Math.max(1, plan.segmentWorkers), todo.length) }, async () => {
          while (next < todo.length && !stop.signal.aborted) {
            const g = todo[next++]
            await hooks.waitIfPaused()
            if (stop.signal.aborted) return
            try {
              await scheduler.run(want, () => encodeSegment(g, s, cw, ch, enc, want.threads!, stop.signal), stop.signal)
              segmentsDone++
              doneFrames += g.frames
              report('segments', (doneFrames / totalFrames) * 0.8)
            } catch (err) {
              if (!failure && (err as Error).message !== 'cancelled') failure = { seg: g, err: err as Error }
              stop.abort()
            }
          }
        })
      )
    } finally {
      signal.removeEventListener('abort', onAbort)
    }
    if (signal.aborted) throw new Error('cancelled')
    if (failure) throw Object.assign((failure as { err: Error }).err, { segment: (failure as { seg: Segment }).seg })
    return plans
  }

  let segEnc = isBlocked(plan.segmentEncoder) ? CPU_ENCODER : plan.segmentEncoder
  let plans: LanePlan[]
  let t0 = Date.now()
  try {
    plans = await prepareSegments(segEnc)
  } catch (err) {
    const seg = (err as { segment?: Segment }).segment
    if (segEnc.kind === 'x264' || !seg || signal.aborted) throw err
    // Encode the failing clip on the CPU: if that fails too, the clip itself is the problem.
    const reason = shortReason((err as { detail?: string }).detail ?? err)
    const sig = seg.clip.item ? (hooks.signatures.get(seg.clip.item.path) ?? '') : ''
    const cpuFile = path.join(renderCacheDir(), `${segmentKey(seg.clip, seg.frames, seg.play, s, cw, ch, sig, '')}.mp4`)
    if (!existsSync(cpuFile)) await encodeSegment({ ...seg, file: cpuFile }, s, cw, ch, CPU_ENCODER, plan.threadsPerSegment, signal)
    blockEncoder(segEnc.testId!, reason)
    hooks.onFallback('segments', segEnc, reason)
    // Lanes must not mix encoders, so every clip is prepared on the CPU (cached CPU clips are reused).
    segEnc = CPU_ENCODER
    plans = await prepareSegments(segEnc)
  }
  hooks.onTiming?.('segments', Date.now() - t0)

  const work = await makeWorkDir('render')
  try {
    t0 = Date.now()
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
    hooks.onTiming?.('stitch', Date.now() - t0)
    if (hooks.onTiming) {
      t0 = Date.now()
      await runFfmpeg(composeArgs(timeline, rects, laneFiles, null, s, '', null, plan.composeThreads), { signal })
      hooks.onTiming('composeOnly', Date.now() - t0)
      if (hooks.referenceOut) await runFfmpeg(composeArgs(timeline, rects, laneFiles, null, s, hooks.referenceOut, null, plan.composeThreads), { signal })
    }

    const part = `${outFile.slice(0, -4)}.part.mp4`
    const compose = async (enc: EncoderRef): Promise<void> => {
      report('compose', 0.85)
      const hw = enc.kind !== 'x264'
      // Even with a hardware encoder the CPU decodes every panel stream and lays them out.
      const threads = plan.composeThreads
      const want: Want = { lane: 'encode', priority: 'background', threads, memMB: 300 + Math.round((W * H * 120) / 1048576), gpu: hw ? `${enc.kind}:${enc.device}` : null, gpuMemMB: 500 }
      await scheduler.run(
        want,
        () =>
          runFfmpeg(composeArgs(timeline, rects, laneFiles, audioFile, s, part, enc, threads), {
            signal,
            onTime: (t) => report('compose', 0.85 + (Math.min(t, total) / total) * 0.15, Math.min(t, total))
          }),
        signal
      )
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
    }
    const finalEnc = isBlocked(plan.encoder) ? CPU_ENCODER : plan.encoder
    t0 = Date.now()
    try {
      await compose(finalEnc)
      hooks.onTiming?.('final', Date.now() - t0)
    } catch (err) {
      if (finalEnc.kind === 'x264' || signal.aborted) throw err
      await rm(part, { force: true }).catch(() => {})
      // One retry on the CPU; if that fails as well, the problem isn't the hardware encoder.
      await compose(CPU_ENCODER)
      const reason = shortReason(err)
      blockEncoder(finalEnc.testId!, reason)
      hooks.onFallback('final', finalEnc, reason)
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
