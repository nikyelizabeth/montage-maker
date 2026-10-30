import path from 'node:path'
import { normalizeProject } from '../shared/montage/migrate'
import type { OutputQuality } from '../shared/perf'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../shared/types'

export const BENCH_CLIPS = 60
export const BENCH_CLIP_SECONDS = 2
export const BENCH_STILLS = 90

/** The benchmark montage: 2 panels at 720p30 from the generated clips and photos. */
export function benchmarkProject(media: MediaItem[], quality: OutputQuality): Project {
  return normalizeProject({
    media,
    audio: [],
    render: { ...DEFAULT_RENDER_SETTINGS, layout: 2, resolution: '1280x720', fps: 30, photoDuration: 1, videoUseNatural: true, quality },
    seed: 20261030
  })
}

/** The benchmark's media list without the files (same names, kinds, sizes and order), for estimates. */
export function benchmarkMedia(dir = 'bench'): MediaItem[] {
  const media: MediaItem[] = []
  for (let i = 0; i < Math.max(BENCH_CLIPS, BENCH_STILLS); i++) {
    const n = String(i).padStart(3, '0')
    const pairs: [string, 'video' | 'image'][] = []
    if (i < BENCH_CLIPS) pairs.push([`clip_${n}.mp4`, 'video'])
    if (i < BENCH_STILLS) pairs.push([`photo_${String(i + 1).padStart(3, '0')}.jpg`, 'image'])
    for (const [name, kind] of pairs) {
      media.push({
        id: `bench-${name}`,
        path: path.join(dir, name),
        name,
        kind,
        naturalDuration: kind === 'video' ? BENCH_CLIP_SECONDS : null,
        width: kind === 'video' ? 1280 : 1920,
        height: kind === 'video' ? 720 : 1080,
        durationOverride: null,
        filter: 'inherit',
        panels: [],
        orientation: 1,
        hasAudio: false
      })
    }
  }
  return media
}
