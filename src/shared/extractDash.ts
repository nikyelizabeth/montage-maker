/**
 * DASH manifests (D7). Pure: a small XML reader and the reading of a static, on-demand MPD with one Period into one video and one
 * audio track, each a list of parts like an HLS playlist (so `main/extract.ts` downloads and joins them the same way).
 * Refused with a reason: live (dynamic) manifests, any ContentProtection (DRM), several Periods, addressing forms that are not
 * supported. The XML reader accepts no DOCTYPE or entity declarations (nothing is expanded, so no entity bombs or external
 * references), and is bounded in size, depth and element count.
 */
import type { FailureCode } from './extractCompat'
import { MAX_PLAYLIST_BYTES, MAX_SEGMENTS, type HlsSegment } from './extract'

export interface XNode {
  name: string
  attrs: Record<string, string>
  children: XNode[]
  text: string
}

const MAX_ELEMENTS = 100_000
const MAX_DEPTH = 40
const MAX_REPRESENTATIONS = 200

function decode(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos);/g, (_m, e: string) => {
    if (e === 'amp') return '&'
    if (e === 'lt') return '<'
    if (e === 'gt') return '>'
    if (e === 'quot') return '"'
    if (e === 'apos') return "'"
    const n = e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))
    return n > 0 && n < 0x110000 && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : ''
  })
}

const local = (n: string): string => n.slice(n.indexOf(':') + 1)

/** Reads XML into a tree; null when it is malformed, uses a DOCTYPE/entity declaration, or is too large or deep. */
export function parseXml(src: string): XNode | null {
  if (src.length > MAX_PLAYLIST_BYTES) return null
  const text = src.replace(/^﻿/, '')
  const root: XNode = { name: '#root', attrs: {}, children: [], text: '' }
  const stack: XNode[] = [root]
  let i = 0
  let count = 0
  while (i < text.length) {
    const lt = text.indexOf('<', i)
    const top = stack[stack.length - 1]!
    if (lt < 0) {
      top.text += decode(text.slice(i))
      break
    }
    if (lt > i) top.text += decode(text.slice(i, lt))
    if (text.startsWith('<!--', lt)) {
      const e = text.indexOf('-->', lt + 4)
      if (e < 0) return null
      i = e + 3
    } else if (text.startsWith('<![CDATA[', lt)) {
      const e = text.indexOf(']]>', lt + 9)
      if (e < 0) return null
      top.text += text.slice(lt + 9, e)
      i = e + 3
    } else if (text.startsWith('<?', lt)) {
      const e = text.indexOf('?>', lt + 2)
      if (e < 0) return null
      i = e + 2
    } else if (text.startsWith('<!', lt)) {
      return null // DOCTYPE, ENTITY and anything else declared
    } else if (text.startsWith('</', lt)) {
      const e = text.indexOf('>', lt)
      if (e < 0 || stack.length < 2) return null
      if (local(text.slice(lt + 2, e).trim()) !== top.name) return null
      stack.pop()
      i = e + 1
    } else {
      const m = /^<([A-Za-z_][\w.:-]*)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/.exec(text.slice(lt, lt + 20_000))
      if (!m) return null
      if (++count > MAX_ELEMENTS) return null
      const node: XNode = { name: local(m[1]!), attrs: {}, children: [], text: '' }
      for (const a of m[2]!.matchAll(/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
        const key = local(a[1]!)
        if (a[1]!.startsWith('xmlns')) continue
        node.attrs[key] = decode(a[2] ?? a[3] ?? '')
      }
      top.children.push(node)
      if (!m[3]) {
        if (stack.length > MAX_DEPTH) return null
        stack.push(node)
      }
      i = lt + m[0].length
    }
  }
  return stack.length === 1 && root.children.length === 1 ? root.children[0]! : null
}

const kids = (n: XNode | undefined, name: string): XNode[] => n?.children.filter((c) => c.name === name) ?? []
const kid = (n: XNode | undefined, name: string): XNode | undefined => n?.children.find((c) => c.name === name)

/** ISO 8601 duration (PT1H2M3.5S, P1DT2H) in seconds, or null. */
export function isoDuration(v: string | undefined): number | null {
  const m = v?.match(/^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/)
  if (!m || v === 'P' || v?.endsWith('T')) return null
  return Number(m[1] ?? 0) * 86400 + Number(m[2] ?? 0) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0)
}

const rangeOf = (v: string | undefined): { start: number; end: number } | undefined => {
  const m = v?.match(/^(\d{1,15})-(\d{1,15})$/)
  return m && Number(m[2]) >= Number(m[1]) ? { start: Number(m[1]), end: Number(m[2]) } : undefined
}

function join(base: string, ref: string | undefined): string {
  if (!ref) return base
  try {
    return new URL(ref, base).href
  } catch {
    return ''
  }
}

/** Fills a SegmentTemplate address; null when it uses an identifier that is not supported. */
export function fillTemplate(tpl: string, v: { id: string; number?: number; bandwidth: number; time?: number }): string | null {
  let bad = false
  const out = tpl.replace(/\$(?:(\$)|(RepresentationID|Number|Bandwidth|Time)(?:%0(\d{1,2})d)?\$)/g, (_m, dollar: string | undefined, name: string | undefined, width: string | undefined) => {
    if (dollar) return '$'
    const val = name === 'RepresentationID' ? v.id : name === 'Number' ? v.number : name === 'Bandwidth' ? v.bandwidth : v.time
    if (val === undefined) {
      bad = true
      return ''
    }
    return width ? String(val).padStart(Number(width), '0') : String(val)
  })
  return bad || /\$[A-Za-z]/.test(out) ? null : out
}

export interface DashTrack {
  segments: HlsSegment[]
  id: string
  bandwidth: number
  height: number
  lang: string
  codecs: string
  /** The track is the whole file (BaseURL/SegmentBase), with no part lengths. */
  whole: boolean
}
export type MpdParse = { type: 'mpd'; video: DashTrack | null; audio: DashTrack | null } | { type: 'refused'; reason: string; code: FailureCode }

const refuse = (reason: string, code: FailureCode): MpdParse => ({ type: 'refused', reason, code })

export const isMpd = (text: string): boolean => /^\s*(?:<\?xml[^>]*\?>\s*)?(?:<!--[\s\S]{0,2000}?-->\s*)*<(?:\w+:)?MPD[\s>]/.test(text.slice(0, 4000))

const kindOf = (aset: XNode, rep: XNode): 'video' | 'audio' | null => {
  const t = (rep.attrs['contentType'] ?? aset.attrs['contentType'] ?? '').toLowerCase()
  const m = (rep.attrs['mimeType'] ?? aset.attrs['mimeType'] ?? '').toLowerCase()
  if (t === 'video' || m.startsWith('video/')) return 'video'
  if (t === 'audio' || m.startsWith('audio/')) return 'audio'
  const c = (rep.attrs['codecs'] ?? aset.attrs['codecs'] ?? '').toLowerCase()
  if (/^(avc|hev|hvc|vp0?[89]|av01)/.test(c)) return 'video'
  if (/^(mp4a|opus|ac-3|ec-3|flac|vorbis)/.test(c)) return 'audio'
  return null
}

/** Reads a static MPD (one Period). The best video and the preferred audio representation become tracks. */
export function parseMpd(text: string, mpdUrl: string): MpdParse {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) return refuse('This stream manifest uses features that are not supported.', 'dash')
  const mpd = parseXml(text)
  if (!mpd || mpd.name !== 'MPD') return refuse('This is not a valid DASH manifest.', 'dash')
  if (mpd.attrs['type'] === 'dynamic') return refuse('This looks like a live stream, which cannot be saved as a file.', 'live')
  const periods = kids(mpd, 'Period')
  if (!periods.length) return refuse('This is not a valid DASH manifest.', 'dash')
  if (periods.length > 1) return refuse('This stream has several parts (periods, for example adverts), which are not supported.', 'dash-periods')
  const period = periods[0]!
  const hasProtection = (n: XNode): boolean => n.name === 'ContentProtection' || n.children.some(hasProtection)
  if (hasProtection(mpd)) return refuse('This stream is protected (DRM), so it cannot be saved.', 'drm')
  const total = isoDuration(period.attrs['duration']) ?? isoDuration(mpd.attrs['mediaPresentationDuration'])
  const mpdBase = join(mpdUrl, kid(mpd, 'BaseURL')?.text.trim())
  const periodBase = join(mpdBase, kid(period, 'BaseURL')?.text.trim())
  if (!mpdBase || !periodBase) return refuse('This is not a valid DASH manifest.', 'dash')
  let unsupported = false
  interface Cand { kind: 'video' | 'audio'; role: string; aset: XNode; rep: XNode; base: string; id: string; bandwidth: number; height: number }
  const cands: Cand[] = []
  for (const aset of kids(period, 'AdaptationSet')) {
    if (kids(aset, 'EssentialProperty').some((p) => /trickmode/i.test(p.attrs['schemeIdUri'] ?? ''))) continue
    const role = kids(aset, 'Role')[0]?.attrs['value'] ?? ''
    const asetBase = join(periodBase, kid(aset, 'BaseURL')?.text.trim())
    for (const rep of kids(aset, 'Representation')) {
      const kind = kindOf(aset, rep)
      if (!kind) continue
      if (cands.length >= MAX_REPRESENTATIONS) return refuse('This is not a valid DASH manifest.', 'dash')
      const base = join(asetBase, kid(rep, 'BaseURL')?.text.trim())
      if (!base) {
        unsupported = true
        continue
      }
      cands.push({ kind, role, aset, rep, base, id: rep.attrs['id'] ?? '', bandwidth: Number(rep.attrs['bandwidth']) || 0, height: Number(rep.attrs['height'] ?? aset.attrs['height']) || 0 })
    }
  }
  // Choose first, build the parts only for the chosen ones (a manifest cannot make the app build parts for thousands of versions).
  const order = (kind: 'video' | 'audio'): Cand[] => {
    const all = cands.filter((c) => c.kind === kind)
    if (kind === 'video') return all.sort((x, y) => y.height - x.height || y.bandwidth - x.bandwidth)
    const pool = all.filter((c) => !/^(description|commentary|alternate|dub)$/i.test(c.role))
    return (pool.length ? pool : all).sort((x, y) => Number(/^main$/i.test(y.role)) - Number(/^main$/i.test(x.role)) || y.bandwidth - x.bandwidth)
  }
  const build = (kind: 'video' | 'audio'): DashTrack | null | 'too-many' => {
    for (const c of order(kind).slice(0, 3)) {
      const segs = segmentsOf(c.aset, c.rep, c.base, c.id, c.bandwidth, total)
      if (segs === 'too-many') return 'too-many'
      if (!segs) {
        unsupported = true
        continue
      }
      return { segments: segs.list, whole: segs.whole, id: c.id, bandwidth: c.bandwidth, height: c.height, lang: (c.aset.attrs['lang'] ?? '').slice(0, 20), codecs: (c.rep.attrs['codecs'] ?? c.aset.attrs['codecs'] ?? '').slice(0, 80) }
    }
    return null
  }
  const video = build('video')
  const audio = build('audio')
  if (video === 'too-many' || audio === 'too-many') return refuse('The stream has too many parts to save.', 'hls-too-many')
  if (!video && !audio) return unsupported ? refuse('This stream uses a way of listing its parts that is not supported.', 'dash-unsupported') : refuse('The stream has no playable version.', 'hls-empty')
  return { type: 'mpd', video, audio }
}

interface Addressed {
  list: HlsSegment[]
  whole: boolean
}

/** The parts of one representation, or null if its addressing is not supported. */
function segmentsOf(aset: XNode, rep: XNode, base: string, id: string, bandwidth: number, total: number | null): Addressed | 'too-many' | null {
  const repTpl = kid(rep, 'SegmentTemplate')
  const asetTpl = kid(aset, 'SegmentTemplate')
  const list = kid(rep, 'SegmentList') ?? kid(aset, 'SegmentList')
  const mk = (url: string, seq: number, duration: number, extra: Partial<HlsSegment> = {}): HlsSegment => ({ url, seq, key: null, map: '', duration, ...extra })

  if (repTpl || asetTpl) {
    const a = { ...(asetTpl?.attrs ?? {}), ...(repTpl?.attrs ?? {}) }
    const timeline = kid(repTpl, 'SegmentTimeline') ?? kid(asetTpl, 'SegmentTimeline')
    const mediaTpl = a['media']
    if (!mediaTpl) return null
    const timescale = Number(a['timescale'] ?? 1) || 1
    const startNumber = Number(a['startNumber'] ?? 1)
    if (!Number.isFinite(startNumber) || startNumber < 0) return null
    let map = ''
    if (a['initialization']) {
      const filled = fillTemplate(a['initialization'], { id, bandwidth })
      map = filled === null ? '' : join(base, filled)
      if (filled === null || !map) return null
    }
    const out: HlsSegment[] = []
    if (timeline) {
      let t = 0
      let n = startNumber
      for (const s of kids(timeline, 'S')) {
        const d = Number(s.attrs['d'])
        if (!(d > 0)) return null
        if (s.attrs['t'] !== undefined) t = Number(s.attrs['t'])
        let r = Number(s.attrs['r'] ?? 0)
        if (!Number.isFinite(r) || !Number.isFinite(t)) return null
        if (r < 0) {
          if (total === null) return null
          r = Math.max(0, Math.ceil((total * timescale - t) / d) - 1)
        }
        for (let k = 0; k <= r; k++) {
          const filled = fillTemplate(mediaTpl, { id, bandwidth, number: n, time: t })
          const url = filled === null ? '' : join(base, filled)
          if (!url) return null
          out.push(mk(url, out.length, d / timescale, map ? { map } : {}))
          if (out.length > MAX_SEGMENTS) return 'too-many'
          t += d
          n++
        }
      }
    } else {
      const d = Number(a['duration'])
      if (!(d > 0) || total === null) return null
      const each = d / timescale
      const count = Math.ceil(total / each - 1e-9)
      if (count > MAX_SEGMENTS) return 'too-many'
      for (let k = 0; k < count; k++) {
        const filled = fillTemplate(mediaTpl, { id, bandwidth, number: startNumber + k, time: Math.round(k * d) })
        const url = filled === null ? '' : join(base, filled)
        if (!url) return null
        out.push(mk(url, k, Math.min(each, total - k * each), map ? { map } : {}))
      }
    }
    return out.length ? { list: out, whole: false } : null
  }

  if (list) {
    const timescale = Number(list.attrs['timescale'] ?? 1) || 1
    const each = Number(list.attrs['duration']) > 0 ? Number(list.attrs['duration']) / timescale : 0
    const init = kid(list, 'Initialization')
    const initUrl = init ? join(base, init.attrs['sourceURL'] ?? '') : ''
    const initRange = rangeOf(init?.attrs['range'])
    const out: HlsSegment[] = []
    for (const s of kids(list, 'SegmentURL')) {
      const url = join(base, s.attrs['media'])
      if (!url) return null
      const range = rangeOf(s.attrs['mediaRange'])
      if (s.attrs['mediaRange'] && !range) return null
      out.push(mk(url, out.length, each, { ...(initUrl ? { map: initUrl } : {}), ...(initUrl && initRange ? { mapRange: initRange } : {}), ...(range ? { range } : {}) }))
      if (out.length > MAX_SEGMENTS) return 'too-many'
    }
    return out.length ? { list: out, whole: false } : null
  }

  // SegmentBase or a bare BaseURL: one file (usually a complete MP4 with its own index).
  const hasBaseUrl = !!kid(rep, 'BaseURL') || !!kid(aset, 'BaseURL')
  if (kid(rep, 'SegmentBase') || kid(aset, 'SegmentBase') || hasBaseUrl) {
    if (!hasBaseUrl || base.endsWith('/')) return null
    return { list: [mk(base, 0, 0)], whole: true }
  }
  return null
}
