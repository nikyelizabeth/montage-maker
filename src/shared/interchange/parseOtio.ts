/**
 * OpenTimelineIO (.otio) reader — schema knowledge only (Apache-2.0 OTIO schema names), own JSON walk.
 * Supports Timeline / Stack / Track / Clip / Gap / Transition / Marker / ExternalReference / MissingReference /
 * LinearTimeWarp / FreezeFrame that our writer emits.
 */
import { resolveMediaRef } from './paths'
import type { IxClip, IxMarker, IxParseResult, IxTimeline, IxTrack } from './types'

export interface ParseOpts {
  exists?: (p: string) => boolean
  mediaRoot?: string
}

type Json = Record<string, unknown>

const isObj = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v)
const num = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d)
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d)

function framesOf(rt: unknown): { value: number; rate: number } | null {
  if (!isObj(rt)) return null
  const value = num(rt['value'], NaN)
  const rate = num(rt['rate'], NaN)
  if (!Number.isFinite(value) || !Number.isFinite(rate) || rate <= 0) return null
  return { value, rate }
}

function seconds(rt: unknown, fallbackRate: number): number {
  const f = framesOf(rt)
  if (!f) return 0
  return f.value / f.rate
}

function rangeSeconds(range: unknown, fallbackRate: number): { start: number; duration: number; rate: number } {
  if (!isObj(range)) return { start: 0, duration: 0, rate: fallbackRate }
  const st = framesOf(range['start_time'])
  const dur = framesOf(range['duration'])
  const rate = st?.rate || dur?.rate || fallbackRate
  return {
    start: st ? st.value / rate : 0,
    duration: dur ? dur.value / rate : 0,
    rate
  }
}

function clipSpeed(effects: unknown): number {
  if (!Array.isArray(effects)) return 1
  for (const e of effects) {
    if (!isObj(e)) continue
    const schema = str(e['OTIO_SCHEMA'])
    if (schema.startsWith('FreezeFrame')) return 0
    if (schema.startsWith('LinearTimeWarp')) {
      const s = num(e['time_scalar'], 1)
      return Number.isFinite(s) ? s : 1
    }
  }
  return 1
}

function mediaOf(clip: Json, missing: string[], opts?: ParseOpts): { path: string | null; offline?: IxClip['offline']; name: string } {
  const refs = isObj(clip['media_references']) ? clip['media_references'] : {}
  const key = str(clip['active_media_reference_key'], 'DEFAULT_MEDIA')
  const ref = isObj(refs[key]) ? refs[key]! : isObj(refs['DEFAULT_MEDIA']) ? refs['DEFAULT_MEDIA']! : null
  if (!ref) return { path: null, offline: 'removed', name: str(clip['name'], 'Clip') }
  const schema = str(ref['OTIO_SCHEMA'])
  const name = str(ref['name']) || str(clip['name'], 'Clip')
  if (schema.startsWith('MissingReference')) return { path: null, offline: 'removed', name }
  const url = str(ref['target_url'])
  const path = resolveMediaRef(url || null, missing, opts)
  if (!path) return { path: null, offline: 'missing', name }
  const meta = isObj(ref['metadata']) ? ref['metadata'] : null
  const mm = meta && isObj(meta['montage_mirage']) ? meta['montage_mirage'] : null
  if (mm && mm['missing'] === true) return { path, offline: 'missing', name }
  return { path, name }
}

function trackOf(node: Json, kind: 'video' | 'audio', fps: number, missing: string[], warnings: string[], opts?: ParseOpts): IxTrack {
  const children = Array.isArray(node['children']) ? node['children'] : []
  const clips: IxClip[] = []
  let at = 0
  let pendingDissolve: number | undefined
  for (const ch of children) {
    if (!isObj(ch)) continue
    const schema = str(ch['OTIO_SCHEMA'])
    if (schema.startsWith('Gap')) {
      at += rangeSeconds(ch['source_range'], fps).duration
      pendingDissolve = undefined
      continue
    }
    if (schema.startsWith('Transition')) {
      const inn = seconds(ch['in_offset'], fps)
      const out = seconds(ch['out_offset'], fps)
      pendingDissolve = Math.max(0, inn + out)
      continue
    }
    if (!schema.startsWith('Clip')) continue
    const src = rangeSeconds(ch['source_range'], fps)
    const media = mediaOf(ch, missing, opts)
    const speed = clipSpeed(ch['effects'])
    const meta = isObj(ch['metadata']) ? ch['metadata'] : null
    const mm = meta && isObj(meta['montage_mirage']) ? (meta['montage_mirage'] as Json) : null
    const gainDb = mm ? num(mm['gain_db'], 0) : 0
    const fadeIn = mm ? num(mm['fade_in'], 0) : 0
    const fadeOut = mm ? num(mm['fade_out'], 0) : 0
    const duration = src.duration
    const clip: IxClip = {
      name: media.name || str(ch['name'], 'Clip'),
      path: media.path,
      ...(media.offline ? { offline: media.offline } : {}),
      kind: kind === 'audio' ? 'audio' : 'video',
      at,
      duration,
      sourceIn: src.start,
      speed,
      sourceLength: null,
      gainDb,
      ...(fadeIn > 0 ? { fadeIn } : {}),
      ...(fadeOut > 0 ? { fadeOut } : {}),
      ...(pendingDissolve && pendingDissolve > 0 ? { transitionIn: { kind: 'dissolve' as const, duration: pendingDissolve } } : {})
    }
    clips.push(clip)
    at += duration
    pendingDissolve = undefined
  }
  if (clips.some((c) => c.kind === 'video' && c.speed !== 1 && c.speed !== 0 && Math.abs(c.speed) !== 1)) {
    /* speed other than 1 already represented */
  }
  return { kind, name: str(node['name'], kind === 'video' ? 'Video' : 'Audio'), clips }
}

function markersOf(list: unknown, fps: number): IxMarker[] {
  if (!Array.isArray(list)) return []
  const COLOUR: Record<string, string> = {
    RED: '#e53935',
    PINK: '#ec407a',
    ORANGE: '#fb8c00',
    YELLOW: '#fdd835',
    GREEN: '#43a047',
    CYAN: '#00bcd4',
    BLUE: '#1e88e5',
    PURPLE: '#8e24aa',
    MAGENTA: '#d81b60',
    BLACK: '#000000',
    WHITE: '#ffffff'
  }
  const out: IxMarker[] = []
  for (const m of list) {
    if (!isObj(m) || !str(m['OTIO_SCHEMA']).startsWith('Marker')) continue
    const r = rangeSeconds(m['marked_range'], fps)
    out.push({
      at: r.start,
      duration: r.duration,
      name: str(m['name'], 'Marker'),
      color: COLOUR[str(m['color'], 'RED').toUpperCase()] ?? '#e53935',
      ...(str(m['comment']) ? { note: str(m['comment']) } : {})
    })
  }
  return out
}

/** Parse an OTIO JSON document we (or a compatible writer) produced. */
export function parseOtio(text: string, opts?: ParseOpts): IxParseResult {
  const missing: string[] = []
  const warnings: string[] = []
  let doc: unknown
  try {
    if (text.length > 8 * 1024 * 1024) throw new Error('too large')
    doc = JSON.parse(text)
  } catch {
    return {
      timeline: emptyTimeline('Montage'),
      missingMedia: [],
      warnings: ['This OTIO file could not be read.']
    }
  }
  if (!isObj(doc) || !str(doc['OTIO_SCHEMA']).startsWith('Timeline')) {
    return { timeline: emptyTimeline('Montage'), missingMedia: [], warnings: ['Not an OTIO Timeline document.'] }
  }
  const meta = isObj(doc['metadata']) ? doc['metadata'] : null
  const mm = meta && isObj(meta['montage_mirage']) ? (meta['montage_mirage'] as Json) : null
  const fps = num(mm?.['fps'], framesOf(doc['global_start_time'])?.rate ?? 30) || 30
  const width = Math.max(1, Math.round(num(mm?.['width'], 1920)))
  const height = Math.max(1, Math.round(num(mm?.['height'], 1080)))
  const stack = isObj(doc['tracks']) ? doc['tracks'] : null
  const children = stack && Array.isArray(stack['children']) ? stack['children'] : []
  const video: IxTrack[] = []
  const audio: IxTrack[] = []
  for (const ch of children) {
    if (!isObj(ch) || !str(ch['OTIO_SCHEMA']).startsWith('Track')) continue
    const kind = str(ch['kind']).toLowerCase() === 'audio' ? 'audio' : 'video'
    const tr = trackOf(ch, kind, fps, missing, warnings, opts)
    if (kind === 'audio') audio.push(tr)
    else video.push(tr)
  }
  const duration = Math.max(
    0,
    ...[...video, ...audio].flatMap((t) => t.clips.map((c) => c.at + c.duration)),
    0
  )
  const timeline: IxTimeline = {
    name: str(doc['name'], 'Montage') || 'Montage',
    fps,
    width,
    height,
    duration,
    video,
    audio,
    markers: markersOf(stack?.['markers'], fps),
    notTranslated: []
  }
  return { timeline, missingMedia: [...new Set(missing)], warnings }
}

function emptyTimeline(name: string): IxTimeline {
  return { name, fps: 30, width: 1920, height: 1080, duration: 0, video: [], audio: [], markers: [], notTranslated: [] }
}
