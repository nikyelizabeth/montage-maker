import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { runFfmpeg } from './ffmpeg'
import { buildTimeline, shuffle, type Frame } from '../shared/timeline'
import type {
  AudioTrack,
  FilterName,
  Layout,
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

const SEGMENT_WEIGHT = 0.92

function grid(layout: Layout, w: number, h: number): { cols: number; rows: number } {
  const portrait = h > w
  switch (layout) {
    case 1:
      return { cols: 1, rows: 1 }
    case 2:
      return portrait ? { cols: 1, rows: 2 } : { cols: 2, rows: 1 }
    case 3:
      return portrait ? { cols: 1, rows: 3 } : { cols: 3, rows: 1 }
    case 4:
      return { cols: 2, rows: 2 }
    case 8:
      return portrait ? { cols: 2, rows: 4 } : { cols: 4, rows: 2 }
  }
}

const even = (n: number): number => Math.max(2, Math.floor(n / 2) * 2)

function inputArgs(item: MediaItem, duration: number, fps: number): string[] {
  const t = duration.toFixed(3)
  switch (item.kind) {
    case 'image':
      return ['-loop', '1', '-framerate', String(fps), '-t', t, '-i', item.path]
    case 'gif':
      return ['-ignore_loop', '0', '-t', t, '-i', item.path]
    case 'video':
      return ['-stream_loop', '-1', '-t', t, '-i', item.path]
  }
}

function segmentArgs(frame: Frame, s: RenderSettings, out: string): string[] {
  const [W, H] = s.resolution.split('x').map(Number)
  const { cols, rows } = grid(s.layout, W, H)
  const cw = even(W / cols)
  const ch = even(H / rows)
  const scale =
    s.fitMode === 'cover'
      ? `scale=${cw}:${ch}:force_original_aspect_ratio=increase,crop=${cw}:${ch}`
      : `scale=${cw}:${ch}:force_original_aspect_ratio=decrease:force_divisible_by=2`
  const pad = s.fitMode === 'cover' ? '' : `,pad=${cw}:${ch}:(ow-iw)/2:(oh-ih)/2:color=black`

  const args: string[] = []
  const chains: string[] = []
  frame.items.forEach((item, i) => {
    args.push(...inputArgs(item, frame.duration, s.fps))
    // Filters run before padding so letterbox bars stay black (e.g. under invert).
    const filters = [item.filter === 'inherit' ? 'none' : item.filter, frame.filter]
      .filter((f) => f !== 'none')
      .map((f) => `,${FILTERS[f]}`)
      .join('')
    chains.push(`[${i}:v]${scale},format=yuv420p${filters}${pad},setsar=1,fps=${s.fps},format=yuv420p[p${i}]`)
  })

  const n = frame.items.length
  let graph = chains.join(';')
  if (n === 1) {
    graph += `;[p0]null[v]`
  } else {
    const layout = frame.items.map((_, i) => `${(i % cols) * cw}_${Math.floor(i / cols) * ch}`).join('|')
    const inputs = frame.items.map((_, i) => `[p${i}]`).join('')
    graph +=
      `;${inputs}xstack=inputs=${n}:layout=${layout}:fill=black,` +
      `pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=black[v]`
  }

  return [
    ...args,
    '-filter_complex', graph,
    '-map', '[v]',
    '-an',
    '-t', frame.duration.toFixed(3),
    '-r', String(s.fps),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
    '-video_track_timescale', '90000',
    out
  ]
}

function finalArgs(listFile: string, audio: AudioTrack[], s: RenderSettings, duration: number, out: string): string[] {
  const args = ['-f', 'concat', '-safe', '0', '-i', listFile]
  const audioLen = audio.reduce((sum, t) => sum + t.duration, 0)
  if (audio.length === 0 || audioLen <= 0) {
    return [...args, '-map', '0:v', '-c:v', 'copy', '-an', '-t', duration.toFixed(3), '-movflags', '+faststart', out]
  }

  const repeats = s.loopAudio && audioLen < duration ? Math.ceil(duration / audioLen) : 1
  const tracks = Array.from({ length: repeats }, () => audio).flat()
  tracks.forEach((t) => args.push('-i', t.path))

  const fade = Math.min(s.audioFadeOut, duration / 2)
  const prep = tracks.map((_, i) => `[${i + 1}:a]aformat=sample_rates=48000:channel_layouts=stereo[a${i}]`)
  const inputs = tracks.map((_, i) => `[a${i}]`).join('')
  let tail = `${inputs}concat=n=${tracks.length}:v=0:a=1,apad,atrim=end=${duration.toFixed(3)}`
  if (fade > 0) tail += `,afade=t=out:st=${(duration - fade).toFixed(3)}:d=${fade.toFixed(3)}`
  const graph = [...prep, `${tail}[aout]`].join(';')

  return [
    ...args,
    '-filter_complex', graph,
    '-map', '0:v', '-map', '[aout]',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
    '-t', duration.toFixed(3),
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
    const timeline = buildTimeline(media, project.audio, s)
    if (timeline.frames.length === 0) throw new Error('Add at least one photo, gif or video first.')

    const tmp = await mkdtemp(path.join(os.tmpdir(), 'montage-maker-'))
    const total = timeline.videoDuration
    const report = (stage: RenderProgress['stage'], videoTime: number, local: number, segmentIndex: number): void => {
      const fraction = (b + local) / batchCount
      const elapsed = (Date.now() - started) / 1000
      onProgress({
        batchIndex: b,
        batchCount,
        stage,
        fraction,
        videoTime,
        videoDuration: total,
        segmentIndex,
        segmentCount: timeline.frames.length,
        elapsed,
        eta: fraction > 0.01 ? (elapsed / fraction) * (1 - fraction) : null
      })
    }

    try {
      const segments: string[] = []
      for (const frame of timeline.frames) {
        const seg = path.join(tmp, `seg_${String(frame.index).padStart(5, '0')}.mp4`)
        await runFfmpeg(segmentArgs(frame, s, seg), {
          signal,
          onTime: (t) => {
            const done = Math.min(frame.start + t, total)
            report('segments', done, (done / total) * SEGMENT_WEIGHT, frame.index)
          }
        })
        segments.push(seg)
        report('segments', frame.start + frame.duration, ((frame.start + frame.duration) / total) * SEGMENT_WEIGHT, frame.index)
      }

      const listFile = path.join(tmp, 'list.txt')
      await writeFile(listFile, segments.map((f) => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'))

      const out = path.join(outputDir, outputName(b, batchCount))
      await runFfmpeg(finalArgs(listFile, project.audio, s, total, out), {
        signal,
        onTime: (t) => report('final', total, SEGMENT_WEIGHT + (Math.min(t, total) / total) * (1 - SEGMENT_WEIGHT), timeline.frames.length - 1)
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
    segmentIndex: 0,
    segmentCount: 0,
    elapsed: (Date.now() - started) / 1000,
    eta: 0
  })
  return { ok: true, outputs }
}
