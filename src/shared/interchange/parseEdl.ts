/**
 * CMX 3600 EDL reader (own parser). Picture (V) and up to two sound channels (A / A2).
 * Uses FROM CLIP NAME / SOURCE FILE comments and M2 speed lines the way our writer emits them.
 */
import { resolveMediaRef } from './paths'
import type { IxClip, IxParseResult, IxTimeline, IxTrack } from './types'
import type { ParseOpts } from './parseOtio'

const EVENT =
  /^(\d{3})\s+(\S+)\s+(V|A|A2|AA|B)\s+([A-Z]\/?C?)\s+(\d{2}:\d{2}:\d{2}:\d{2})\s+(\d{2}:\d{2}:\d{2}:\d{2})\s+(\d{2}:\d{2}:\d{2}:\d{2})\s+(\d{2}:\d{2}:\d{2}:\d{2})\s*$/i
const M2 = /^M2\s+\S+\s+(-?\d+(?:\.\d+)?)\s+(\d{2}:\d{2}:\d{2}:\d{2})\s*$/i
const FROM_NAME = /^\*\s*FROM CLIP NAME:\s*(.*)$/i
const SOURCE_FILE = /^\*\s*SOURCE FILE:\s*(.*)$/i
const TITLE = /^TITLE:\s*(.*)$/i

function tcToFrames(tc: string, timebase: number): number {
  const m = /^(\d{2}):(\d{2}):(\d{2}):(\d{2})$/.exec(tc)
  if (!m) return 0
  const h = Number(m[1])
  const mi = Number(m[2])
  const s = Number(m[3])
  const f = Number(m[4])
  return ((h * 3600 + mi * 60 + s) * timebase + f)
}

function channelKind(ch: string): 'video' | 'audio' | 'both' {
  const c = ch.toUpperCase()
  if (c === 'V') return 'video'
  if (c === 'A' || c === 'A2' || c === 'AA') return 'audio'
  return 'both' // B = video+audio in some EDLs
}

/** Parse a CMX 3600 EDL. Assumes non-drop frame; fps defaults to 30 when not inferable. */
export function parseEdl(text: string, opts?: ParseOpts & { fps?: number }): IxParseResult {
  const missing: string[] = []
  const warnings: string[] = []
  if (text.length > 2 * 1024 * 1024) {
    return {
      timeline: { name: 'Montage', fps: 30, width: 1920, height: 1080, duration: 0, video: [], audio: [], markers: [], notTranslated: [] },
      missingMedia: [],
      warnings: ['This EDL file is too large.']
    }
  }
  const fps = opts?.fps && opts.fps > 0 ? opts.fps : 30
  const timebase = Math.max(1, Math.round(fps))
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  let name = 'Montage'
  type Ev = {
    channel: string
    recIn: number
    recOut: number
    srcIn: number
    srcOut: number
    speed: number
    clipName: string
    path: string | null
  }
  const events: Ev[] = []
  let cur: Ev | null = null

  const flush = (): void => {
    if (!cur) return
    events.push(cur)
    cur = null
  }

  for (const raw of lines) {
    const line = raw.trimEnd()
    if (!line.trim()) {
      flush()
      continue
    }
    const title = TITLE.exec(line.trim())
    if (title) {
      name = title[1]!.trim() || name
      continue
    }
    if (/^FCM:/i.test(line.trim())) continue
    const m2 = M2.exec(line.trim())
    if (m2 && cur) {
      const fpsSpeed = Number(m2[1])
      cur.speed = timebase > 0 ? fpsSpeed / timebase : 1
      continue
    }
    const from = FROM_NAME.exec(line.trim())
    if (from && cur) {
      cur.clipName = from[1]!.trim() || cur.clipName
      continue
    }
    const src = SOURCE_FILE.exec(line.trim())
    if (src && cur) {
      cur.path = resolveMediaRef(src[1]!.trim(), missing, opts)
      continue
    }
    const ev = EVENT.exec(line.trim())
    if (ev) {
      flush()
      const ch = ev[3]!.toUpperCase()
      cur = {
        channel: ch,
        srcIn: tcToFrames(ev[5]!, timebase),
        srcOut: tcToFrames(ev[6]!, timebase),
        recIn: tcToFrames(ev[7]!, timebase),
        recOut: tcToFrames(ev[8]!, timebase),
        speed: 1,
        clipName: 'Clip',
        path: null
      }
      continue
    }
  }
  flush()

  const videoClips: IxClip[] = []
  const audioA: IxClip[] = []
  const audioA2: IxClip[] = []

  for (const e of events) {
    const kind = channelKind(e.channel)
    const duration = Math.max(0, (e.recOut - e.recIn) / fps)
    if (duration <= 0) continue
    const clip: IxClip = {
      name: e.clipName,
      path: e.path,
      ...(e.path ? {} : { offline: 'missing' as const }),
      kind: kind === 'audio' ? 'audio' : 'video',
      at: e.recIn / fps,
      duration,
      sourceIn: e.srcIn / fps,
      speed: e.speed,
      sourceLength: null,
      gainDb: 0
    }
    if (!e.path) missing.push(e.clipName)
    if (kind === 'video' || kind === 'both') videoClips.push({ ...clip, kind: 'video' })
    if (kind === 'audio' || kind === 'both') {
      const a = { ...clip, kind: 'audio' as const }
      if (e.channel === 'A2') audioA2.push(a)
      else audioA.push(a)
    }
  }

  if (!videoClips.length && !audioA.length) warnings.push('No editable events were found in this EDL.')

  const video: IxTrack[] = videoClips.length ? [{ kind: 'video', name: 'Panel 1', clips: videoClips.sort((a, b) => a.at - b.at) }] : []
  const audio: IxTrack[] = []
  if (audioA.length) audio.push({ kind: 'audio', name: 'Music', clips: audioA.sort((a, b) => a.at - b.at) })
  if (audioA2.length) audio.push({ kind: 'audio', name: 'Music B', clips: audioA2.sort((a, b) => a.at - b.at) })

  const duration = Math.max(0, ...[...videoClips, ...audioA, ...audioA2].map((c) => c.at + c.duration), 0)
  const timeline: IxTimeline = {
    name,
    fps,
    width: 1920,
    height: 1080,
    duration,
    video,
    audio,
    markers: [],
    notTranslated: ['Markers', 'Dissolves and fades (cuts only)']
  }
  return { timeline, missingMedia: [...new Set(missing)], warnings }
}
