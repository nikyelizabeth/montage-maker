import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { runFfmpeg } from './ffmpeg'
import { buildTimeline, panelGrid, shuffle, type Clip, type Lane, type Timeline } from '../shared/timeline'
import type {
  AudioTrack,
  FilterName,
  Flip,
  MediaItem,
  Project,
  RenderProgress,
  RenderResult,
  RenderSettings
} from '../shared/types'

const FILTERS: Record<FilterName, string> = {
  none: 'null',
  colorBoost: 'eq=saturation=1.6:contrast=1.08:brightness=0.02',
  contrastSharpen: 'eq=contrast=1.3:saturation=1.1,unsharp=5:5:1.5:5:5:0',
  invert: 'negate'
}

const FLIPS: Record<Flip, string> = {
  none: '',
  h: ',hflip',
  v: ',vflip',
  hv: ',hflip,vflip'
}

const LANE_WEIGHT = 0.85

const even = (n: number): number => Math.max(2, Math.floor(n / 2) * 2)
const sec = (n: number): string => n.toFixed(3)

function encodeArgs(s: RenderSettings, crf: number): string[] {
  return ['-r', String(s.fps), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(crf), '-pix_fmt', 'yuv420p']
}

function inputArgs(item: MediaItem, duration: number, fps: number): string[] {
  const t = sec(duration)
  switch (item.kind) {
    case 'image':
      return ['-loop', '1', '-framerate', String(fps), '-t', t, '-i', item.path]
    case 'gif':
      return ['-ignore_loop', '0', '-t', t, '-i', item.path]
    case 'video':
      return ['-stream_loop', '-1', '-t', t, '-i', item.path]
  }
}

function clipArgs(clip: Clip, s: RenderSettings, cw: number, ch: number, out: string): string[] {
  const tail = ['-an', '-t', sec(clip.duration), ...encodeArgs(s, 18), '-video_track_timescale', '90000', out]
  if (!clip.item) {
    return ['-f', 'lavfi', '-i', `color=c=black:s=${cw}x${ch}:r=${s.fps}:d=${sec(clip.duration)}`, ...tail]
  }
  const item = clip.item
  const scale =
    s.fitMode === 'cover'
      ? `scale=${cw}:${ch}:force_original_aspect_ratio=increase,crop=${cw}:${ch}`
      : `scale=${cw}:${ch}:force_original_aspect_ratio=decrease:force_divisible_by=2`
  const pad = s.fitMode === 'cover' ? '' : `,pad=${cw}:${ch}:(ow-iw)/2:(oh-ih)/2:color=black`
  // Filters run before padding so letterbox bars stay black (e.g. under invert).
  const filters = [item.filter === 'inherit' ? 'none' : item.filter, clip.filter]
    .filter((f) => f !== 'none')
    .map((f) => `,${FILTERS[f]}`)
    .join('')
  const hold = clip.hold > 0 ? `,tpad=stop_mode=clone:stop_duration=${sec(clip.hold)}` : ''
  const play = Math.max(0.05, clip.duration - clip.hold)
  const graph = `[0:v]${scale},format=yuv420p${filters}${pad},setsar=1,fps=${s.fps},format=yuv420p${hold}[v]`
  return [...inputArgs(item, play, s.fps), '-filter_complex', graph, '-map', '[v]', ...tail]
}

function clipKey(clip: Clip): string {
  if (!clip.item) return `black|${sec(clip.duration)}`
  return [clip.item.path, sec(clip.duration), sec(clip.hold), clip.item.filter, clip.filter].join('|')
}

function audioPart(
  audio: AudioTrack[],
  s: RenderSettings,
  duration: number,
  firstInput: number
): { inputs: string[]; graph: string | null } {
  const audioLen = audio.reduce((sum, t) => sum + t.duration, 0)
  if (audio.length === 0 || audioLen <= 0) return { inputs: [], graph: null }

  const repeats = s.loopAudio && audioLen < duration ? Math.ceil(duration / audioLen) : 1
  const tracks = Array.from({ length: repeats }, () => audio).flat()
  const inputs = tracks.flatMap((t) => ['-i', t.path])
  const fade = Math.min(s.audioFadeOut, duration / 2)
  const prep = tracks.map(
    (_, i) => `[${firstInput + i}:a]aformat=sample_rates=48000:channel_layouts=stereo[a${i}]`
  )
  const labels = tracks.map((_, i) => `[a${i}]`).join('')
  let tail = `${labels}concat=n=${tracks.length}:v=0:a=1,apad,atrim=end=${sec(duration)}`
  if (fade > 0) tail += `,afade=t=out:st=${sec(duration - fade)}:d=${sec(fade)}`
  return { inputs, graph: [...prep, `${tail}[aout]`].join(';') }
}

function composeArgs(
  timeline: Timeline,
  laneFiles: Map<number, string>,
  audio: AudioTrack[],
  s: RenderSettings,
  out: string
): string[] {
  const [W, H] = s.resolution.split('x').map(Number)
  const { cols, rows } = panelGrid(s.layout, W, H)
  const cw = even(W / cols)
  const ch = even(H / rows)
  const duration = timeline.videoDuration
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
    if (panels.length === 1) {
      labelFor.set(panels[0], input)
    } else {
      parts.push(`${input}split=${panels.length}${panels.map((p) => `[s${p}]`).join('')}`)
      panels.forEach((p) => labelFor.set(p, `[s${p}]`))
    }
  }
  lanes.forEach((lane) => {
    parts.push(
      `${labelFor.get(lane.panel)}trim=start=${sec(lane.offset)},setpts=PTS-STARTPTS${FLIPS[lane.flip]}[p${lane.panel}]`
    )
  })

  const padFull = `pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=black`
  if (lanes.length === 1) {
    parts.push(`[p0]${padFull}[v]`)
  } else {
    const layout = lanes.map((_, i) => `${(i % cols) * cw}_${Math.floor(i / cols) * ch}`).join('|')
    parts.push(
      `${lanes.map((l) => `[p${l.panel}]`).join('')}xstack=inputs=${lanes.length}:layout=${layout}:fill=black,${padFull}[v]`
    )
  }

  const a = audioPart(audio, s, duration, sources.length)
  if (a.graph) parts.push(a.graph)
  return [
    ...args,
    ...a.inputs,
    '-filter_complex', parts.join(';'),
    '-map', '[v]',
    ...(a.graph ? ['-map', '[aout]', '-c:a', 'aac', '-b:a', '192k'] : ['-an']),
    ...encodeArgs(s, 20),
    '-t', sec(duration),
    '-movflags', '+faststart',
    out
  ]
}

function outputName(index: number, count: number): string {
  const d = new Date()
  const p = (n: number): string => String(n).padStart(2, '0')
  const stamp = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`
  return `Montage_${stamp}${count > 1 ? `_${index + 1}` : ''}.mp4`
}

export async function renderProject(
  project: Project,
  outputDir: string,
  onProgress: (p: RenderProgress) => void,
  signal: AbortSignal
): Promise<RenderResult> {
  const s = project.render
  const batchCount = Math.max(1, Math.floor(s.batchCount))
  const outputs: string[] = []
  const started = Date.now()
  await mkdir(outputDir, { recursive: true })

  for (let b = 0; b < batchCount; b++) {
    const media = s.shuffleEachRender ? shuffle(project.media) : project.media
    const timeline = buildTimeline(media, project.audio, project.panels, s, project.seed + b)
    const total = timeline.videoDuration
    if (total <= 0) throw new Error('Add at least one photo, gif or video first.')

    const [W, H] = s.resolution.split('x').map(Number)
    const { cols, rows } = panelGrid(s.layout, W, H)
    const cw = even(W / cols)
    const ch = even(H / rows)
    const sourceLanes: Lane[] = timeline.lanes.filter((l) => l.mirrorOf === null)
    const laneWork = sourceLanes.reduce((sum, l) => sum + l.length, 0) || 1

    const report = (
      stage: RenderProgress['stage'],
      local: number,
      laneIndex: number,
      videoTime: number,
      videoDuration: number
    ): void => {
      const fraction = (b + local) / batchCount
      const elapsed = (Date.now() - started) / 1000
      onProgress({
        batchIndex: b,
        batchCount,
        stage,
        fraction,
        videoTime,
        videoDuration,
        laneIndex,
        laneCount: sourceLanes.length,
        elapsed,
        eta: fraction > 0.01 ? (elapsed / fraction) * (1 - fraction) : null
      })
    }

    const tmp = await mkdtemp(path.join(os.tmpdir(), 'montage-maker-'))
    try {
      const rendered = new Map<string, string>()
      const laneFiles = new Map<number, string>()
      let workDone = 0

      for (const [li, lane] of sourceLanes.entries()) {
        const segments: string[] = []
        for (const clip of lane.clips) {
          const key = clipKey(clip)
          let file = rendered.get(key)
          if (!file) {
            file = path.join(tmp, `seg_${rendered.size}.mp4`)
            await runFfmpeg(clipArgs(clip, s, cw, ch, file), {
              signal,
              onTime: (t) => {
                const local = clip.start + Math.min(t, clip.duration)
                report('lanes', ((workDone + Math.min(t, clip.duration)) / laneWork) * LANE_WEIGHT, li, local, lane.length)
              }
            })
            rendered.set(key, file)
          }
          segments.push(file)
          workDone += clip.duration
          report('lanes', (workDone / laneWork) * LANE_WEIGHT, li, clip.start + clip.duration, lane.length)
        }

        const listFile = path.join(tmp, `lane_${lane.panel}.txt`)
        await writeFile(listFile, segments.map((f) => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'))
        const laneFile = path.join(tmp, `lane_${lane.panel}.mp4`)
        await runFfmpeg(['-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', laneFile], { signal })
        laneFiles.set(lane.panel, laneFile)
      }

      const out = path.join(outputDir, outputName(b, batchCount))
      await runFfmpeg(composeArgs(timeline, laneFiles, project.audio, s, out), {
        signal,
        onTime: (t) => {
          const done = Math.min(t, total)
          report('compose', LANE_WEIGHT + (done / total) * (1 - LANE_WEIGHT), sourceLanes.length - 1, done, total)
        }
      })
      outputs.push(out)
    } finally {
      await rm(tmp, { recursive: true, force: true }).catch(() => {})
    }
  }

  onProgress({
    batchIndex: batchCount - 1,
    batchCount,
    stage: 'done',
    fraction: 1,
    videoTime: 0,
    videoDuration: 0,
    laneIndex: 0,
    laneCount: 0,
    elapsed: (Date.now() - started) / 1000,
    eta: 0
  })
  return { ok: true, outputs }
}
