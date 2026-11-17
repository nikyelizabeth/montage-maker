/**
 * Final Cut Pro 7 XML (xmeml) reader — own walk of the sequence we write (version 5).
 * Tracks, clipitems, pathurl, Time Remap speed, Audio Levels, markers.
 */
import { resolveMediaRef } from './paths'
import { parseInterchangeXml, xmlKid, xmlKids, xmlText, type XNode } from './safeXml'
import type { IxClip, IxMarker, IxParseResult, IxTimeline, IxTrack } from './types'
import type { ParseOpts } from './parseOtio'

function rateOf(node: XNode | undefined, fallback = 30): { fps: number; timebase: number } {
  const r = xmlKid(node, 'rate')
  const timebase = Math.max(1, Number(xmlText(xmlKid(r, 'timebase'))) || Math.round(fallback))
  const ntsc = xmlText(xmlKid(r, 'ntsc')).toUpperCase() === 'TRUE'
  return { timebase, fps: ntsc ? (timebase * 1000) / 1001 : timebase }
}

function frames(n: XNode | undefined, tag: string): number {
  const v = Number(xmlText(xmlKid(n, tag)))
  return Number.isFinite(v) ? v : 0
}

function filePath(file: XNode | undefined, files: Map<string, { path: string | null; name: string; hasAudio: boolean }>, missing: string[], opts?: ParseOpts): { path: string | null; name: string; hasAudio: boolean } {
  if (!file) return { path: null, name: 'Clip', hasAudio: true }
  const id = file.attrs['id']
  if (id && files.has(id) && !xmlKid(file, 'pathurl') && !xmlKid(file, 'name')) return files.get(id)!
  const pathurl = xmlText(xmlKid(file, 'pathurl'))
  const name = xmlText(xmlKid(file, 'name')) || 'Clip'
  const path = resolveMediaRef(pathurl || null, missing, opts)
  const hasAudio = !!xmlKid(xmlKid(file, 'media'), 'audio')
  const info = { path, name, hasAudio }
  if (id) files.set(id, info)
  return info
}

function speedOf(clip: XNode): { speed: number } {
  for (const filter of xmlKids(clip, 'filter')) {
    const effect = xmlKid(filter, 'effect')
    if (xmlText(xmlKid(effect, 'effectid')) !== 'timeremap') continue
    let pct = 100
    let reverse = false
    for (const p of xmlKids(effect, 'parameter')) {
      const id = xmlText(xmlKid(p, 'parameterid'))
      if (id === 'speed') pct = Number(xmlText(xmlKid(p, 'value'))) || 100
      if (id === 'reverse') reverse = xmlText(xmlKid(p, 'value')).toUpperCase() === 'TRUE'
    }
    const speed = (pct / 100) * (reverse ? -1 : 1)
    return { speed: pct === 0 ? 0 : speed }
  }
  return { speed: 1 }
}

function gainOf(clip: XNode): number {
  for (const filter of xmlKids(clip, 'filter')) {
    const effect = xmlKid(filter, 'effect')
    if (xmlText(xmlKid(effect, 'effectid')) !== 'audiolevels') continue
    for (const p of xmlKids(effect, 'parameter')) {
      if (xmlText(xmlKid(p, 'parameterid')) !== 'level') continue
      const linear = Number(xmlText(xmlKid(p, 'value')))
      if (!Number.isFinite(linear) || linear <= 0) return -120
      return 20 * Math.log10(linear)
    }
  }
  return 0
}

function clipItem(node: XNode, kind: 'video' | 'audio', fps: number, files: Map<string, { path: string | null; name: string; hasAudio: boolean }>, missing: string[], opts?: ParseOpts): IxClip | null {
  const start = frames(node, 'start')
  const end = frames(node, 'end')
  if (end <= start) return null
  const inn = frames(node, 'in')
  const file = filePath(xmlKid(node, 'file'), files, missing, opts)
  const { speed } = speedOf(node)
  const gainDb = kind === 'audio' ? gainOf(node) : 0
  return {
    name: xmlText(xmlKid(node, 'name')) || file.name,
    path: file.path,
    ...(file.path ? {} : { offline: 'missing' as const }),
    kind: kind === 'audio' ? 'audio' : file.hasAudio === false && kind === 'video' ? 'video' : kind,
    at: start / fps,
    duration: (end - start) / fps,
    sourceIn: inn / fps,
    speed,
    sourceLength: null,
    gainDb,
    ...(kind === 'video' ? { fileHasSound: file.hasAudio } : {})
  }
}

function trackOf(track: XNode, kind: 'video' | 'audio', fps: number, files: Map<string, { path: string | null; name: string; hasAudio: boolean }>, missing: string[], opts?: ParseOpts): IxTrack {
  const clips: IxClip[] = []
  for (const c of xmlKids(track, 'clipitem')) {
    const clip = clipItem(c, kind, fps, files, missing, opts)
    if (clip) clips.push(clip)
  }
  return { kind, name: kind === 'video' ? 'Panel' : 'Audio', clips: clips.sort((a, b) => a.at - b.at) }
}

/** Parse FCP 7 / xmeml sequence XML. */
export function parseFcp7(text: string, opts?: ParseOpts): IxParseResult {
  const missing: string[] = []
  const warnings: string[] = []
  const root = parseInterchangeXml(text)
  if (!root || root.name !== 'xmeml') {
    return {
      timeline: { name: 'Montage', fps: 30, width: 1920, height: 1080, duration: 0, video: [], audio: [], markers: [], notTranslated: [] },
      missingMedia: [],
      warnings: ['Not a Final Cut Pro 7 (xmeml) XML file.']
    }
  }
  const seq = xmlKid(root, 'sequence') ?? xmlKids(root, 'project').flatMap((p) => xmlKids(p, 'sequence'))[0]
  if (!seq) {
    return {
      timeline: { name: 'Montage', fps: 30, width: 1920, height: 1080, duration: 0, video: [], audio: [], markers: [], notTranslated: [] },
      missingMedia: [],
      warnings: ['No sequence was found in this XML file.']
    }
  }
  const { fps } = rateOf(seq)
  const media = xmlKid(seq, 'media')
  const format = xmlKid(xmlKid(media, 'video'), 'format')
  const sc = xmlKid(format, 'samplecharacteristics')
  const width = Math.max(1, Number(xmlText(xmlKid(sc, 'width'))) || 1920)
  const height = Math.max(1, Number(xmlText(xmlKid(sc, 'height'))) || 1080)
  const files = new Map<string, { path: string | null; name: string; hasAudio: boolean }>()
  const videoTracks = xmlKids(xmlKid(media, 'video'), 'track').map((t, i) => {
    const tr = trackOf(t, 'video', fps, files, missing, opts)
    tr.name = `Panel ${i + 1}`
    return tr
  })
  const audioTracks = xmlKids(xmlKid(media, 'audio'), 'track').map((t, i) => {
    const tr = trackOf(t, 'audio', fps, files, missing, opts)
    tr.name = i === 0 ? 'Music' : `Music ${String.fromCharCode(65 + i)}`
    return tr
  })
  const markers: IxMarker[] = xmlKids(seq, 'marker').map((m) => {
    const inn = frames(m, 'in')
    const out = frames(m, 'out')
    return {
      at: inn / fps,
      duration: out > inn ? (out - inn) / fps : 0,
      name: xmlText(xmlKid(m, 'name')) || 'Marker',
      color: '#1e88e5',
      ...(xmlText(xmlKid(m, 'comment')) ? { note: xmlText(xmlKid(m, 'comment')) } : {})
    }
  })
  const durationSec = Math.max(
    frames(seq, 'duration') / fps,
    ...[...videoTracks, ...audioTracks].flatMap((t) => t.clips.map((c) => c.at + c.duration)),
    0
  )
  if ([...videoTracks, ...audioTracks].some((t) => t.clips.some((c) => c.speed !== 1))) {
    /* speed carried */
  } else {
    warnings.push('Dissolves and fades (cuts only)')
  }
  const timeline: IxTimeline = {
    name: xmlText(xmlKid(seq, 'name')) || 'Montage',
    fps,
    width,
    height,
    duration: durationSec,
    video: videoTracks,
    audio: audioTracks,
    markers,
    notTranslated: ['Marker colours', 'Dissolves and fades (cuts only)']
  }
  return { timeline, missingMedia: [...new Set(missing)], warnings }
}
