/**
 * OpenTimelineIO (.otio, JSON) writer. Schemas: Timeline.1, Stack.1, Track.1, Clip.2, Gap.1,
 * Transition.1, Marker.2, ExternalReference.1, MissingReference.1, LinearTimeWarp.1, FreezeFrame.1.
 * Clip `source_range.duration` is the length on the timeline; speed is a time-warp effect.
 */
import { pathToFileURL } from 'node:url'
import type { IxClip, IxMarker, IxTimeline, IxTrack } from './model'
import { placeTrack, toFrames, type Rate, rateOf } from './time'

type Json = Record<string, unknown>

const rt = (value: number, r: Rate): Json => ({ OTIO_SCHEMA: 'RationalTime.1', rate: r.fps, value })
const range = (start: number, dur: number, r: Rate): Json => ({ OTIO_SCHEMA: 'TimeRange.1', start_time: rt(start, r), duration: rt(dur, r) })

/** OTIO marker colours (the fixed list editors map). */
const COLOURS: [string, [number, number, number]][] = [
  ['RED', [229, 57, 53]],
  ['PINK', [236, 64, 122]],
  ['ORANGE', [251, 140, 0]],
  ['YELLOW', [253, 216, 53]],
  ['GREEN', [67, 160, 71]],
  ['CYAN', [0, 188, 212]],
  ['BLUE', [30, 136, 229]],
  ['PURPLE', [142, 36, 170]],
  ['MAGENTA', [216, 27, 96]],
  ['BLACK', [0, 0, 0]],
  ['WHITE', [255, 255, 255]]
]

export function markerColour(hex: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex ?? '')
  if (!m) return 'RED'
  const c = [1, 2, 3].map((i) => parseInt(m[i], 16))
  let best = 'RED'
  let d = Infinity
  for (const [name, v] of COLOURS) {
    const e = (v[0] - c[0]) ** 2 + (v[1] - c[1]) ** 2 + (v[2] - c[2]) ** 2
    if (e < d) [best, d] = [name, e]
  }
  return best
}

export function fileUrl(p: string): string {
  return pathToFileURL(p).href
}

function reference(c: IxClip, r: Rate): Json {
  if (!c.path || c.offline === 'protected' || c.offline === 'removed')
    return { OTIO_SCHEMA: 'MissingReference.1', name: c.name, available_range: null, metadata: {} }
  const len = c.sourceLength && c.sourceLength > 0 ? toFrames(c.sourceLength, r) : 0
  return {
    OTIO_SCHEMA: 'ExternalReference.1',
    name: c.name,
    target_url: fileUrl(c.path),
    available_range: len > 0 ? range(0, len, r) : null,
    metadata: c.offline === 'missing' ? { montage_mirage: { missing: true } } : {}
  }
}

function effects(c: IxClip): Json[] {
  if (c.speed === 1) return []
  if (c.speed === 0) return [{ OTIO_SCHEMA: 'FreezeFrame.1', name: '', effect_name: 'FreezeFrame', time_scalar: 0, metadata: {} }]
  return [{ OTIO_SCHEMA: 'LinearTimeWarp.1', name: '', effect_name: 'LinearTimeWarp', time_scalar: c.speed, metadata: {} }]
}

function track(t: IxTrack, r: Rate): Json {
  const children: Json[] = []
  let cursor = 0
  for (const p of placeTrack(t, r)) {
    if (p.from > cursor) {
      children.push({ OTIO_SCHEMA: 'Gap.1', name: '', source_range: range(0, p.from - cursor, r), effects: [], markers: [], enabled: true, metadata: {} })
    }
    const tr = p.clip.transitionIn
    if (tr && children.length && p.from === cursor) {
      const half = Math.max(1, Math.round(toFrames(tr.duration, r) / 2))
      children.push({
        OTIO_SCHEMA: 'Transition.1',
        name: tr.kind === 'fade' ? 'Fade' : 'Dissolve',
        transition_type: 'SMPTE_Dissolve',
        in_offset: rt(half, r),
        out_offset: rt(half, r),
        metadata: {}
      })
    }
    const level = p.clip.gainDb !== 0 ? { montage_mirage: { gain_db: p.clip.gainDb } } : {}
    const fades = p.clip.fadeIn || p.clip.fadeOut ? { fade_in: p.clip.fadeIn ?? 0, fade_out: p.clip.fadeOut ?? 0 } : null
    children.push({
      OTIO_SCHEMA: 'Clip.2',
      name: p.clip.name,
      source_range: range(p.srcIn, p.to - p.from, r),
      effects: effects(p.clip),
      markers: [],
      enabled: true,
      media_references: { DEFAULT_MEDIA: reference(p.clip, r) },
      active_media_reference_key: 'DEFAULT_MEDIA',
      metadata: fades ? { montage_mirage: { ...(level.montage_mirage ?? {}), ...fades } } : level
    })
    cursor = p.to
  }
  return {
    OTIO_SCHEMA: 'Track.1',
    name: t.name,
    kind: t.kind === 'video' ? 'Video' : 'Audio',
    source_range: null,
    effects: [],
    markers: [],
    enabled: true,
    children,
    metadata: {}
  }
}

function marker(m: IxMarker, r: Rate): Json {
  return {
    OTIO_SCHEMA: 'Marker.2',
    name: m.name,
    color: markerColour(m.color),
    comment: m.note ?? '',
    marked_range: range(toFrames(m.at, r), toFrames(m.duration, r), r),
    metadata: {}
  }
}

export function writeOtio(t: IxTimeline): string {
  const r = rateOf(t.fps)
  const doc = {
    OTIO_SCHEMA: 'Timeline.1',
    name: t.name,
    global_start_time: rt(0, r),
    metadata: {
      montage_mirage: { width: t.width, height: t.height, fps: t.fps, not_translated: t.notTranslated }
    },
    tracks: {
      OTIO_SCHEMA: 'Stack.1',
      name: 'tracks',
      source_range: null,
      effects: [],
      enabled: true,
      // OTIO stacks list tracks bottom first; editors show video track 1 at the bottom.
      children: [...t.video.map((v) => track(v, r)), ...t.audio.map((a) => track(a, r))],
      markers: t.markers.map((m) => marker(m, r)),
      metadata: {}
    }
  }
  return JSON.stringify(doc, null, 2) + '\n'
}
