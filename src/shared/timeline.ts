import type { AudioTrack, FilterName, MediaItem, RenderSettings } from './types'

export interface Frame {
  index: number
  /** One item per panel. */
  items: MediaItem[]
  start: number
  duration: number
  filter: FilterName
}

export interface Timeline {
  frames: Frame[]
  /** Length of one pass through the media at the configured durations. */
  mediaDuration: number
  audioDuration: number
  videoDuration: number
}

const MIN_FRAME = 0.1

export function itemDuration(item: MediaItem, s: RenderSettings): number {
  if (item.durationOverride != null && item.durationOverride > 0) return item.durationOverride
  switch (item.kind) {
    case 'image':
      return s.photoDuration
    case 'gif':
      if (s.gifUseNatural && item.naturalDuration) {
        return Math.max(item.naturalDuration, s.gifMinDuration)
      }
      return s.gifDuration
    case 'video':
      if (s.videoUseNatural && item.naturalDuration) return item.naturalDuration
      return s.videoDuration
  }
}

export function audioDuration(audio: AudioTrack[]): number {
  return audio.reduce((sum, t) => sum + (t.duration || 0), 0)
}

function frameFilter(index: number, s: RenderSettings): FilterName {
  if (s.filterMode !== 'alternate') return s.filterMode
  const list = s.alternateFilters.length ? s.alternateFilters : (['none'] as FilterName[])
  return list[index % list.length]
}

/** Groups media into frames of `layout` panels; a frame lasts as long as its longest item. */
function groupFrames(media: MediaItem[], s: RenderSettings): { items: MediaItem[]; duration: number }[] {
  const n = s.layout
  const groups: { items: MediaItem[]; duration: number }[] = []
  for (let i = 0; i < media.length; i += n) {
    const items = media.slice(i, i + n)
    // Fill the last frame's empty panels by wrapping around to the start.
    for (let j = 0; items.length < n && media.length > 0; j++) items.push(media[j % media.length])
    const duration = Math.max(...items.map((it) => itemDuration(it, s)), MIN_FRAME)
    groups.push({ items, duration })
  }
  return groups
}

export function buildTimeline(media: MediaItem[], audio: AudioTrack[], s: RenderSettings): Timeline {
  const groups = groupFrames(media, s)
  const mediaDuration = groups.reduce((sum, g) => sum + g.duration, 0)
  const audioLen = audioDuration(audio)

  let sized = groups
  if (audioLen > 0 && mediaDuration > 0) {
    if (s.lengthMode === 'audio') {
      const scale = audioLen / mediaDuration
      sized = groups.map((g) => ({ ...g, duration: Math.max(g.duration * scale, MIN_FRAME) }))
    } else if (s.lengthMode === 'loopMedia') {
      sized = []
      let total = 0
      for (let i = 0; total < audioLen - 0.01; i++) {
        const g = groups[i % groups.length]
        const duration = Math.min(g.duration, audioLen - total)
        if (duration < MIN_FRAME) break
        sized.push({ ...g, duration })
        total += duration
      }
    }
  }

  const frames: Frame[] = []
  let start = 0
  sized.forEach((g, index) => {
    frames.push({ index, items: g.items, start, duration: g.duration, filter: frameFilter(index, s) })
    start += g.duration
  })

  return { frames, mediaDuration, audioDuration: audioLen, videoDuration: start }
}

export function shuffle<T>(list: T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) seconds = 0
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const sec = Math.floor(seconds % 60)
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m)
  return `${h > 0 ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`
}
