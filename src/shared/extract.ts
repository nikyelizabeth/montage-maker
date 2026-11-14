/**
 * Extraction (D7). Pure rules, no Electron or Node: address checks, HLS playlist reading, file names, the options a
 * sidebar sends, how Extract & Convert maps items to converter presets, and the wording. `main/extract.ts` runs them.
 * Addresses can carry signed tokens, so nothing here (or in any message built here) shows a query string.
 */
import { cleanAudio, type AudioQuality } from './audioQuality'
import { resolveBuildProfile, type BuildProfileId } from './codecBackends'
import { GIF_NOT_IN_BUILD, gifConvertAvailable } from './convert'
import { alternateRef, tolerantPlaylist, type CompatRules, type FailureCode } from './extractCompat'
import type { OutputQuality } from './perf'
import type { LibraryOutputChoice } from './jobs'
import type { OutputTarget } from './outputTarget'
import type { MediaKind } from './pageMedia'
import type { BrowserDownloadPrefs } from './types'
import { redactUrl } from './redactUrl'

export type { BrowserDownloadPrefs }

export const MAX_FILE_BYTES = 40 * 1024 ** 3
export const MAX_PLAYLIST_BYTES = 2 * 1024 * 1024
export const MAX_SEGMENTS = 30_000
export const MAX_HOPS = 5
export const MAX_REQUESTS = 3
export const MAX_ITEMS_PER_JOB = 50

export const EXTRACT_NOTICE = 'Only download media you have the right to save. Montage Mirage saves files and standard streams a page itself offers; it does not bypass copy protection (DRM), paywalls or "no download" protections.'

export type ExtractStage = 'waiting' | 'downloading' | 'converting' | 'validating' | 'saving'
export type ConvertTarget = 'mp4' | 'webm' | 'mov' | 'gif' | 'audio' | 'png' | 'jpeg' | 'webp'
export type AudioTarget = 'm4a' | 'mp3' | 'wav' | 'flac'
const TARGETS: readonly string[] = ['mp4', 'webm', 'mov', 'gif', 'audio', 'png', 'jpeg', 'webp']

export interface ExtractOptions {
  /** Quality level for converted video (and the picture quality of JPEG / WebP). */
  videoQuality: OutputQuality
  /** Size limit (pixels, the longer side of the box) for converted video and photos; null: keep the size. */
  maxSize: number | null
  /** Sound encoding for audio-only output; null: the format's default. */
  audioQuality: AudioQuality | null
  /** File name (without extension) for a single item; '' keeps the name the page gives. */
  name: string
  /** Normal files in the Downloads folder. */
  keepFile: boolean
  /** Also (or only) in this Library folder. */
  library: LibraryOutputChoice | null
  /** null: keep the original format. */
  convert: ConvertTarget | null
  audio: AudioTarget
  /** Range in seconds (From/To); null: from the start / to the end. */
  from: number | null
  to: number | null
  /** Precise cut (re-encodes the cut part) or fast (no re-encode; may start a little before From). */
  precise: boolean
}

const secs = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1_000_000 ? v : null)

/** "90", "1:30", "1:02:03.5" as seconds; '' is null (not set); anything else is 'bad'. */
export function parseClock(text: string): number | null | 'bad' {
  const t = text.trim()
  if (!t) return null
  if (!/^\d+(?::\d{1,2}){0,2}(?:\.\d{1,3})?$/.test(t) && !/^\d*\.\d+$/.test(t)) return 'bad'
  const parts = t.split(':').map(Number)
  if (parts.length > 1 && parts.slice(1).some((n) => n >= 60)) return 'bad'
  const v = parts.reduce((a, n) => a * 60 + n, 0)
  return v <= 1_000_000 ? v : 'bad'
}

/** Seconds as 1:02 / 1:02:03.5 (for messages). */
export function formatClock(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = Math.round((sec - h * 3600 - m * 60) * 10) / 10
  const ss = (Number.isInteger(s) ? String(s) : s.toFixed(1)).padStart(Number.isInteger(s) ? 2 : 4, '0')
  return h ? h + ':' + String(m).padStart(2, '0') + ':' + ss : m + ':' + ss
}

/** A message when the range cannot be used, else null. */
export function rangeProblem(o: Pick<ExtractOptions, 'from' | 'to'>): string | null {
  if (o.to !== null && o.to <= (o.from ?? 0)) return 'The end of the range must be after its start.'
  return null
}

/** Reads what the sidebar sent (it comes from a renderer, so every field is checked). */
export function parseOptions(raw: unknown, mode: 'download' | 'convert'): ExtractOptions {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const lib = o['library'] && typeof o['library'] === 'object' ? (o['library'] as Record<string, unknown>) : null
  const library: LibraryOutputChoice | null = lib ? { folderId: typeof lib['folderId'] === 'string' ? lib['folderId'].slice(0, 80) : null, keepFile: o['keepFile'] !== false } : null
  const keepFile = library ? library.keepFile : true
  const c = o['convert']
  // 'keep' (or null) in convert mode: save the original format.
  const convert: ConvertTarget | null = mode !== 'convert' || c === 'keep' ? null : typeof c === 'string' && TARGETS.includes(c) ? (c as ConvertTarget) : 'mp4'
  const a = o['audio']
  const audio: AudioTarget = a === 'mp3' || a === 'wav' || a === 'flac' ? a : 'm4a'
  const from = secs(o['from'])
  const q = o['videoQuality']
  const size = o['maxSize']
  const aq = o['audioQuality']
  const name = typeof o['name'] === 'string' ? o['name'].trim() : ''
  return {
    keepFile,
    library,
    convert,
    audio,
    from: from === 0 ? null : from,
    to: secs(o['to']),
    precise: o['precise'] !== false,
    videoQuality: q === 'high' || q === 'small' ? q : 'standard',
    maxSize: typeof size === 'number' && Number.isFinite(size) && size >= 16 && size <= 16384 ? Math.round(size) : null,
    audioQuality: aq && typeof aq === 'object' ? cleanAudio(audio, aq as Partial<AudioQuality>) : null,
    name: name ? safeBase(name) : ''
  }
}

// --- Addresses ---------------------------------------------------------------------------------------------------------

/** Host and a redacted path (no query, fragment, credentials, or token-like path segments): safe to show or put in a message. */
export const redact = redactUrl


function privateV4(a: number, b: number, c: number): boolean {
  // 198.18.0.0/15 (benchmarking) is deliberately NOT private: TUN proxies (Clash, Surge, sing-box) answer every name with a "fake-ip" in it.
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0 && c === 0) || (a === 100 && b >= 64 && b <= 127) || a >= 224
}

/** The 8 groups of an IPv6 text address (zone id and a dotted IPv4 tail handled), or null. */
function groupsV6(text: string): number[] | null {
  let v = text.split('%')[0]!
  const dot = v.match(/^(.*:)(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (dot) {
    const n = [dot[2], dot[3], dot[4], dot[5]].map(Number)
    if (n.some((x) => x > 255)) return null
    v = `${dot[1]}${((n[0]! << 8) | n[1]!).toString(16)}:${((n[2]! << 8) | n[3]!).toString(16)}`
  }
  const halves = v.split('::')
  if (halves.length > 2) return null
  const head = halves[0] ? halves[0].split(':') : []
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : []
  const fill = 8 - head.length - tail.length
  if ((halves.length === 1 && fill !== 0) || fill < 0 || (halves.length === 2 && fill < 1)) return null
  const all = [...head, ...Array<string>(halves.length === 2 ? fill : 0).fill('0'), ...tail]
  if (all.length !== 8 || all.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null
  return all.map((g) => parseInt(g, 16))
}

/**
 * Loopback, private, link-local (incl. cloud metadata), carrier-grade NAT, reserved and multicast addresses, in every IPv6 form
 * that can carry an IPv4 address (mapped, compatible, NAT64, 6to4). Pages must not make the app reach into the user's network.
 * A malformed address counts as private (fail closed).
 */
export function isPrivateAddress(ip: string): boolean {
  const v = ip.trim().toLowerCase().replace(/^\[|\]$/g, '')
  const m4 = v.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (m4) {
    const n = m4.slice(1).map(Number)
    return n.some((x) => x > 255) || privateV4(n[0]!, n[1]!, n[2]!)
  }
  if (!v.includes(':')) return /^[\d.]+$/.test(v) // a name is not an address (callers check names separately); malformed numbers fail closed
  const g = groupsV6(v)
  if (!g) return true
  const v4 = (hi: number, lo: number): boolean => privateV4(hi >> 8, hi & 255, lo >> 8)
  if (g.slice(0, 6).every((x) => x === 0)) return true // ::, ::1 and the deprecated IPv4-compatible form
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) return v4(g[6]!, g[7]!) // IPv4-mapped
  if (g[0] === 0x64 && g[1] === 0xff9b) return g[2] === 1 || v4(g[6]!, g[7]!) // NAT64 (the local-use 64:ff9b:1::/48 is always private)
  if (g[0] === 0x2002) return v4(g[1]!, g[2]!) // 6to4
  if (g[0] === 0x2001 && g[1] === 0) return true // Teredo
  if (g.slice(0, 4).every((x) => x === 0) && (g[4] === 0xffff || (g[4] === 0 && g[5] === 0x5efe))) return v4(g[6]!, g[7]!) // IPv4-translated and ISATAP
  return (g[0]! & 0xfe00) === 0xfc00 || (g[0]! & 0xffc0) === 0xfe80 || (g[0]! & 0xffc0) === 0xfec0 || (g[0]! & 0xff00) === 0xff00
}

export function isPrivateName(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, '')
  return h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') || h.endsWith('.lan') || !h.includes('.') && !h.includes(':')
}

/** An address extraction may fetch: http(s), no credentials, and no literal private address or local name. */
export function fetchable(url: string): { ok: true; url: URL } | { ok: false; error: string } {
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return { ok: false, error: 'That address is not valid.' }
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { ok: false, error: 'Only web addresses (http or https) can be downloaded.' }
  if (u.username || u.password) return { ok: false, error: 'Addresses with a user name or password are not downloaded.' }
  if (isPrivateName(u.hostname) || isPrivateAddress(u.hostname)) return { ok: false, error: 'That address points to this computer or a local network, so it was not fetched.' }
  return { ok: true, url: u }
}

/** The Referer for a hop: only while it stays on the page's own site. */
export function refererFor(page: string, target: string): string | null {
  try {
    const a = new URL(page)
    const b = new URL(target)
    const site = (h: string): string => h.split('.').slice(-2).join('.')
    return site(a.hostname) === site(b.hostname) ? a.origin + a.pathname : null
  } catch {
    return null
  }
}

// --- Responses ---------------------------------------------------------------------------------------------------------

const MIME_EXT: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'video/x-matroska': '.mkv',
  'video/x-m4v': '.m4v',
  'video/mpeg': '.mpg',
  'video/3gpp': '.3gp',
  'video/mp2t': '.ts',
  'audio/mpeg': '.mp3',
  'audio/mp4': '.m4a',
  'audio/aac': '.aac',
  'audio/ogg': '.ogg',
  'audio/opus': '.opus',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/flac': '.flac',
  'audio/webm': '.weba',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/avif': '.avif',
  'image/heic': '.heic'
}
const KNOWN_EXT = new Set([...Object.values(MIME_EXT), '.jpeg', '.m3u8', '.mpd'])

export const isMediaType = (mime: string): boolean => /^(video|audio|image)\//.test(mime) || mime === 'application/octet-stream' || mime === 'binary/octet-stream' || mime === ''

/** Windows-safe file name part: no separators, controls or reserved names, bounded length. */
export function safeBase(raw: string): string {
  let s = raw.replace(/[\u0000-\u001f<>:"/\\|?*]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '')
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(s.split('.')[0] ?? '')) s = `_${s}`
  return s.slice(0, 100) || 'download'
}

/** A name for the saved file: from the server's Content-Disposition, else the address, else the page title; always with a sensible extension. */
export function fileNameFor(opts: { url: string; title: string; mime: string; disposition?: string; kind: MediaKind }): string {
  let name = ''
  const cd = opts.disposition?.match(/filename\*=(?:UTF-8'')?([^;]+)/i)?.[1] ?? opts.disposition?.match(/filename="?([^";]+)"?/i)?.[1]
  if (cd) {
    try {
      name = decodeURIComponent(cd.trim().replace(/^"|"$/g, ''))
    } catch {
      name = cd
    }
  }
  if (!name) {
    try {
      name = decodeURIComponent(new URL(opts.url).pathname.split('/').filter(Boolean).pop() ?? '')
    } catch {
      name = ''
    }
  }
  const dot = name.lastIndexOf('.')
  let ext = dot > 0 ? name.slice(dot).toLowerCase() : ''
  let base = dot > 0 ? name.slice(0, dot) : name
  if (!KNOWN_EXT.has(ext)) {
    base = name
    ext = ''
  }
  if (!base || /^(index|playlist|master|manifest|video|download|\d+)$/i.test(base)) base = opts.title || base
  const m = opts.mime.split(';')[0]?.trim().toLowerCase() ?? ''
  if (!ext) ext = MIME_EXT[m] ?? (opts.kind === 'audio' ? '.mp3' : opts.kind === 'image' ? '.jpg' : opts.kind === 'gif' ? '.gif' : '.mp4')
  if (ext === '.jpeg') ext = '.jpg'
  return `${safeBase(base)}${ext}`
}

/** The first bytes look like a web page, not media: a sign-in page, an error page or an expired link. */
export function looksLikeHtml(head: Uint8Array): boolean {
  const s = new TextDecoder('latin1').decode(head.subarray(0, 256)).trimStart().toLowerCase()
  return s.startsWith('<!doctype html') || s.startsWith('<html') || s.startsWith('<head') || s.startsWith('<?xml') || s.startsWith('{"error')
}

/** Resume only when the server confirms the same file and the same start. */
export function resumeStartOk(status: number, contentRange: string | null, offset: number): boolean {
  if (status !== 206 || !contentRange) return false
  const m = contentRange.match(/^bytes (\d+)-/i)
  return !!m && Number(m[1]) === offset
}

// --- HLS ---------------------------------------------------------------------------------------------------------------

export interface HlsKey {
  uri: string
  /** 16 bytes as hex, or '' (then the segment's media sequence number is the IV). */
  iv: string
}
export interface HlsSegment {
  url: string
  seq: number
  key: HlsKey | null
  /** URL of the fMP4 initialization section in effect, or ''. */
  map: string
  /** Length in seconds (EXTINF / the manifest); 0 when unknown. */
  duration: number
  /** The part of the resource this segment is (EXT-X-BYTERANGE), inclusive offsets. */
  range?: { start: number; end: number }
  /** Byte range of the initialization section, if it is one. */
  mapRange?: { start: number; end: number }
}
export interface HlsVariant {
  url: string
  bandwidth: number
  height: number
  /** GROUP-ID of the audio renditions this version uses, or ''. */
  audio: string
}
/** A separate audio rendition (EXT-X-MEDIA TYPE=AUDIO with a URI). */
export interface HlsAudio {
  url: string
  group: string
  name: string
  lang: string
  isDefault: boolean
  autoselect: boolean
}
export type HlsParse =
  | { type: 'master'; variants: HlsVariant[]; audios: HlsAudio[] }
  | { type: 'media'; segments: HlsSegment[] }
  | { type: 'refused'; reason: string; code: FailureCode }

const refuse = (reason: string, code: FailureCode): HlsParse => ({ type: 'refused', reason, code })

/** `length[@offset]` as an inclusive range; without an offset it follows `prevEnd`. */
export function byteRange(spec: string, prevEnd: number): { start: number; end: number } | null {
  const m = spec.trim().match(/^(\d{1,15})(?:@(\d{1,15}))?$/)
  if (!m) return null
  const len = Number(m[1])
  const start = m[2] !== undefined ? Number(m[2]) : prevEnd + 1
  return len > 0 ? { start, end: start + len - 1 } : null
}

const attrs = (line: string): Record<string, string> => {
  const out: Record<string, string> = {}
  for (const m of line.slice(line.indexOf(':') + 1).matchAll(/([A-Z0-9-]+)=("[^"]*"|[^,]*)/g)) out[m[1]!] = m[2]!.replace(/^"|"$/g, '')
  return out
}
const resolve = (base: string, ref: string): string => {
  try {
    return new URL(ref, base).href
  } catch {
    return ''
  }
}

/** Reads an HLS playlist. DRM, live streams and unknown encryption are refused with a reason. `rules` (Enhanced mode) only makes the reading more tolerant. */
export function parseHls(rawText: string, base: string, rules?: Pick<CompatRules, 'tolerantParsing' | 'alternateUrlForms'>): HlsParse {
  const text = rules?.tolerantParsing ? tolerantPlaylist(rawText) : rawText
  const ref = (r: string): string => resolve(base, rules?.alternateUrlForms ? alternateRef(r) : r)
  const lines = text.split(/\r?\n/).map((l) => l.trim())
  if (lines[0] !== '#EXTM3U') return refuse('This is not a valid stream playlist.', 'hls-invalid')
  if (lines.some((l) => l.startsWith('#EXT-X-SESSION-KEY') && !/METHOD=NONE/.test(l))) return refuse('This stream is protected (DRM), so it cannot be saved.', 'drm')
  if (lines.some((l) => l.startsWith('#EXT-X-STREAM-INF'))) {
    const variants: HlsVariant[] = []
    const audios: HlsAudio[] = []
    for (const l of lines) {
      if (!l.startsWith('#EXT-X-MEDIA:')) continue
      const a = attrs(l)
      if (a['TYPE'] !== 'AUDIO' || !a['URI']) continue // no URI: the sound is already inside the version's own parts
      const url = ref(a['URI'])
      if (url && audios.length < 50) audios.push({ url, group: a['GROUP-ID'] ?? '', name: (a['NAME'] ?? '').slice(0, 80), lang: (a['LANGUAGE'] ?? '').slice(0, 20), isDefault: a['DEFAULT'] === 'YES', autoselect: a['AUTOSELECT'] === 'YES' })
    }
    for (let i = 0; i < lines.length; i++) {
      if (!lines[i]!.startsWith('#EXT-X-STREAM-INF')) continue
      const a = attrs(lines[i]!)
      const next = lines.slice(i + 1).find((l) => l && !l.startsWith('#'))
      const url = next ? ref(next) : ''
      if (url) variants.push({ url, bandwidth: Number(a['BANDWIDTH']) || 0, height: Number(a['RESOLUTION']?.split('x')[1]) || 0, audio: a['AUDIO'] ?? '' })
    }
    return variants.length ? { type: 'master', variants: variants.slice(0, 50), audios } : refuse('The stream has no playable version.', 'hls-empty')
  }
  if (!lines.includes('#EXT-X-ENDLIST')) return refuse('This looks like a live stream, which cannot be saved as a file.', 'live')
  let seq = 0
  let key: HlsKey | null = null
  let map = ''
  let mapRange: { start: number; end: number } | undefined
  let pending: string | null = null
  let dur = 0
  const ends = new Map<string, number>()
  const segments: HlsSegment[] = []
  for (const l of lines) {
    if (l.startsWith('#EXT-X-MEDIA-SEQUENCE:')) seq = Number(l.split(':')[1]) || 0
    else if (l.startsWith('#EXT-X-KEY')) {
      const a = attrs(l)
      const method = a['METHOD'] ?? 'NONE'
      if (method === 'NONE') key = null
      else if (method === 'AES-128' && (!a['KEYFORMAT'] || a['KEYFORMAT'] === 'identity') && a['URI']) {
        const uri = ref(a['URI'])
        if (!uri) return refuse('The stream key address is not valid.', 'key')
        key = { uri, iv: (a['IV'] ?? '').replace(/^0x/i, '').padStart(a['IV'] ? 32 : 0, '0').toLowerCase() }
      } else return refuse('This stream is protected (DRM), so it cannot be saved.', 'drm')
    } else if (l.startsWith('#EXT-X-MAP')) {
      const a = attrs(l)
      map = a['URI'] ? ref(a['URI']) : ''
      mapRange = undefined
      if (a['BYTERANGE']) {
        mapRange = byteRange(a['BYTERANGE'], -1) ?? undefined
        if (!mapRange) return refuse('The stream has an invalid byte range.', 'hls-invalid')
      }
    } else if (l.startsWith('#EXTINF:')) dur = Math.max(0, Number(l.slice(8).split(',')[0]) || 0)
    else if (l.startsWith('#EXT-X-BYTERANGE:')) pending = l.slice(l.indexOf(':') + 1)
    else if (l && !l.startsWith('#')) {
      const url = ref(l)
      if (!url) return refuse('The stream has an invalid segment address.', 'hls-invalid')
      let range: { start: number; end: number } | undefined
      if (pending !== null) {
        const r = byteRange(pending, ends.get(url) ?? -1)
        if (!r) return refuse('The stream has an invalid byte range.', 'hls-invalid')
        range = r
        ends.set(url, r.end)
        pending = null
      }
      segments.push({ url, seq: seq + segments.length, key, map, duration: dur, ...(range ? { range } : {}), ...(mapRange && map ? { mapRange } : {}) })
      dur = 0
      if (segments.length > MAX_SEGMENTS) return refuse('The stream has too many parts to save.', 'hls-too-many')
    }
  }
  return segments.length ? { type: 'media', segments } : refuse('The stream has no parts.', 'hls-empty')
}

/** The best version: the tallest, then the highest bit rate. */
export const pickVariant = (v: { url: string; bandwidth: number; height: number }[]): string | null =>
  [...v].sort((a, b) => b.height - a.height || b.bandwidth - a.bandwidth)[0]?.url ?? null

/** The best version and, if it uses a separate audio group, the audio rendition to fetch with it (the default one, else auto-select, else the first). */
export function pickStream(variants: HlsVariant[], audios: HlsAudio[]): { url: string; audio: string | null } | null {
  const url = pickVariant(variants)
  if (!url) return null
  const v = variants.find((x) => x.url === url)
  const group = v?.audio ? audios.filter((a) => a.group === v.audio) : []
  const a = group.find((x) => x.isDefault) ?? group.find((x) => x.autoselect) ?? group[0]
  return { url, audio: a?.url ?? null }
}

/**
 * Which parts cover the range [from, to] (seconds): index of the first part, end index (exclusive) and the time the first part starts at.
 * null: part lengths are unknown, so everything is fetched. 'outside': the range starts after the end.
 */
export function selectRange(durations: number[], from: number, to: number | null): { first: number; end: number; start: number } | 'outside' | null {
  if (!durations.length || durations.some((d) => !(d > 0))) return null
  let t = 0
  let first = -1
  let start = 0
  let end = durations.length
  for (let i = 0; i < durations.length; i++) {
    if (first >= 0 && to !== null && t >= to) {
      end = i
      break
    }
    const next = t + durations[i]!
    if (first < 0 && next > from) ((first = i), (start = t))
    t = next
  }
  return first < 0 ? 'outside' : { first, end, start }
}

/** AES-128 IV for a segment: the playlist's, or its sequence number as 16 big-endian bytes. */
export function segmentIv(key: HlsKey, seq: number): Uint8Array {
  const out = new Uint8Array(16)
  if (key.iv) {
    for (let i = 0; i < 16; i++) out[i] = parseInt(key.iv.slice(i * 2, i * 2 + 2), 16) || 0
  } else {
    let n = seq
    for (let i = 15; i >= 8 && n > 0; i--, n = Math.floor(n / 256)) out[i] = n % 256
  }
  return out
}

// --- Extract & Convert ---------------------------------------------------------------------------------------------------

export type ExtractOp = 'videoToMp4' | 'resizeVideo' | 'gifToMp4' | 'videoToGif' | 'extractAudio' | 'videoToWebm' | 'videoToMov' | 'imageConvert'

const VIDEO_TO_MP4 = ['.mov', '.webm', '.mkv', '.avi', '.m4v', '.wmv', '.flv', '.mpg', '.mpeg', '.3gp', '.ts']
const PICTURE_TARGETS: readonly ConvertTarget[] = ['png', 'jpeg', 'webp']

/** Which converter preset an item gets, or the reason it is kept as downloaded. `resize`: a size limit is set. */
export function opFor(kind: MediaKind, file: string, target: ConvertTarget, resize = false, profile: BuildProfileId = resolveBuildProfile()): { op: ExtractOp } | { keep: string } {
  // No GIF encoder in public-safe builds: keep the download rather than fail the job.
  if (target === 'gif' && !gifConvertAvailable(profile)) return { keep: GIF_NOT_IN_BUILD }
  const ext = file.slice(file.lastIndexOf('.')).toLowerCase()
  const picture = PICTURE_TARGETS.includes(target)
  if (kind === 'image') return picture ? { op: 'imageConvert' } : { keep: 'Photos are saved as they are.' }
  if (picture) return { keep: kind === 'gif' ? 'Animated GIFs are saved as they are.' : 'Only photos can be saved as pictures.' }
  if (target === 'audio') return kind === 'video' || kind === 'stream' || kind === 'audio' ? { op: 'extractAudio' } : { keep: 'Has no sound to extract.' }
  if (kind === 'audio') return { keep: 'Sound files are saved as they are.' }
  if (target === 'gif') return kind === 'video' || kind === 'stream' ? { op: 'videoToGif' } : { keep: 'Already a GIF.' }
  if (target === 'webm') return { op: 'videoToWebm' }
  if (target === 'mov') return { op: 'videoToMov' }
  if (kind === 'gif') return { op: 'gifToMp4' }
  return { op: VIDEO_TO_MP4.includes(ext) && !resize ? 'videoToMp4' : 'resizeVideo' }
}

export interface FormatChoice {
  /** Value of the format list: `keep`, a target, or `audio:<format>`. */
  id: string
  label: string
  target: ConvertTarget | null
  audio?: AudioTarget
  /** Media kinds this choice changes; every kind can keep the original. */
  kinds: readonly MediaKind[]
}

const VIDEO_KINDS: readonly MediaKind[] = ['video', 'stream']
export const FORMAT_CHOICES: readonly FormatChoice[] = [
  { id: 'keep', label: 'Keep original (no conversion)', target: null, kinds: ['video', 'stream', 'audio', 'image', 'gif'] },
  { id: 'mp4', label: 'MP4 video (H.264)', target: 'mp4', kinds: [...VIDEO_KINDS, 'gif'] },
  { id: 'webm', label: 'WebM video (VP9)', target: 'webm', kinds: [...VIDEO_KINDS, 'gif'] },
  { id: 'mov', label: 'MOV video (H.264)', target: 'mov', kinds: [...VIDEO_KINDS, 'gif'] },
  { id: 'gif', label: 'Animated GIF (short clips, no sound)', target: 'gif', kinds: VIDEO_KINDS },
  { id: 'audio:mp3', label: 'MP3 (sound only)', target: 'audio', audio: 'mp3', kinds: [...VIDEO_KINDS, 'audio'] },
  { id: 'audio:m4a', label: 'M4A (sound only)', target: 'audio', audio: 'm4a', kinds: [...VIDEO_KINDS, 'audio'] },
  { id: 'audio:wav', label: 'WAV (sound only)', target: 'audio', audio: 'wav', kinds: [...VIDEO_KINDS, 'audio'] },
  { id: 'audio:flac', label: 'FLAC (sound only)', target: 'audio', audio: 'flac', kinds: [...VIDEO_KINDS, 'audio'] },
  { id: 'png', label: 'PNG picture', target: 'png', kinds: ['image'] },
  { id: 'jpeg', label: 'JPEG picture', target: 'jpeg', kinds: ['image'] },
  { id: 'webp', label: 'WebP picture', target: 'webp', kinds: ['image'] }
]

/**
 * The format choices that do something for at least one of these kinds, in list order (always starting with Keep original).
 * GIF is left out where the build can't make it (public-safe); a remembered GIF choice then falls back like any missing one.
 */
export const formatsFor = (kinds: readonly MediaKind[], profile: BuildProfileId = resolveBuildProfile()): FormatChoice[] =>
  FORMAT_CHOICES.filter((f) => (f.id === 'keep' || f.kinds.some((k) => kinds.includes(k))) && (f.target !== 'gif' || gifConvertAvailable(profile)))

/** What the dialog remembers between uses. */
export interface FormatMemory {
  format: string
  quality: OutputQuality
  maxSize: number | null
}

/**
 * Per-profile remembered Browser download / Extract & Convert options (UiPrefs.browserDownload).
 * First use / absent key: Library on, Downloads folder off. Once the user changes them, the saved
 * values stick across dialogs, pages and restarts. Format/quality/maxSize stay even when the current
 * media type does not show those controls.
 */
/** New-profile / never-changed defaults (owner 2026-11-10): Library selected, Downloads off. */
export const DEFAULT_BROWSER_DOWNLOAD: BrowserDownloadPrefs = { keepFile: false, library: true, folderId: null }

/** Clean a saved prefs object; undefined when absent or corrupt so callers apply DEFAULT_BROWSER_DOWNLOAD. */
export function cleanBrowserDownload(raw: unknown): BrowserDownloadPrefs | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const o = raw as Record<string, unknown>
  if (typeof o['keepFile'] !== 'boolean' || typeof o['library'] !== 'boolean') return undefined
  const folderId = typeof o['folderId'] === 'string' ? o['folderId'].slice(0, 80) : null
  const q = o['quality']
  const s = o['maxSize']
  return {
    keepFile: o['keepFile'],
    library: o['library'],
    folderId,
    ...(typeof o['format'] === 'string' && o['format'] ? { format: o['format'].slice(0, 40) } : {}),
    ...(q === 'high' || q === 'standard' || q === 'small' ? { quality: q } : {}),
    ...(s === null || (typeof s === 'number' && Number.isFinite(s) && s >= 16 && s <= 16384) ? { maxSize: s === null ? null : Math.round(s) } : {})
  }
}

/** Absent or corrupt → new defaults; a prior explicit save is kept as-is. */
export function resolvedBrowserDownload(raw: unknown): BrowserDownloadPrefs {
  return cleanBrowserDownload(raw) ?? { ...DEFAULT_BROWSER_DOWNLOAD }
}

export function targetFromDownloadPrefs(p: BrowserDownloadPrefs): OutputTarget {
  return { keepFile: p.keepFile, library: p.library, folderId: p.folderId }
}

/** Options object for mediaPick / silent download (library omitted when not selected). */
export function extractOptionsFromDownloadPrefs(p: BrowserDownloadPrefs): { keepFile: boolean; library: { folderId: string | null } | null } {
  return { keepFile: p.keepFile, library: p.library ? { folderId: p.folderId } : null }
}

/** Merge a destination choice into remembered prefs without wiping format/quality when those controls are hidden. */
export function downloadPrefsFromTarget(t: OutputTarget, prev?: BrowserDownloadPrefs): BrowserDownloadPrefs {
  return {
    keepFile: t.keepFile,
    library: t.library,
    folderId: t.folderId,
    ...(prev?.format !== undefined ? { format: prev.format } : {}),
    ...(prev?.quality !== undefined ? { quality: prev.quality } : {}),
    ...(prev && 'maxSize' in prev ? { maxSize: prev.maxSize ?? null } : {})
  }
}

/**
 * Persist format memory after Start. When the saved format does not apply to this media and the user
 * did not change the format control, keep the saved format (do not replace it with the display fallback).
 */
export function mergeFormatMemory(prev: BrowserDownloadPrefs, mem: FormatMemory, formatTouched: boolean, available: readonly FormatChoice[]): BrowserDownloadPrefs {
  const offered = available.some((f) => f.id === prev.format)
  const format = formatTouched || !prev.format || offered ? mem.format : prev.format
  return { ...prev, format, quality: mem.quality, maxSize: mem.maxSize }
}

/** Reads the remembered choice (stored text or object, so anything can be in it); a format this item does not offer falls back to the first real conversion on offer. */
export function readMemory(raw: unknown, available: readonly FormatChoice[]): FormatMemory {
  let o: Record<string, unknown> = {}
  try {
    const v: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (v && typeof v === 'object') o = v as Record<string, unknown>
  } catch {
    /* unreadable: defaults */
  }
  const format = typeof o['format'] === 'string' && available.some((f) => f.id === o['format']) ? o['format'] : (available.find((f) => f.id !== 'keep') ?? available[0])?.id ?? 'keep'
  const q = o['quality']
  const s = o['maxSize']
  return { format, quality: q === 'high' || q === 'small' ? q : 'standard', maxSize: typeof s === 'number' && s >= 16 && s <= 16384 ? Math.round(s) : null }
}

/** Which parts of the dialog apply to a choice. */
export function choiceUses(f: FormatChoice): { quality: 'video' | 'picture' | 'audio' | null; size: boolean } {
  if (!f.target) return { quality: null, size: false }
  if (f.target === 'audio') return { quality: 'audio', size: false }
  if (f.target === 'gif' || f.target === 'png') return { quality: null, size: f.target === 'png' }
  return { quality: f.target === 'jpeg' || f.target === 'webp' ? 'picture' : 'video', size: true }
}

/** JPEG / WebP quality (1-100) for a quality level. */
export const PICTURE_QUALITY: Record<OutputQuality, number> = { high: 92, standard: 85, small: 70 }

/** What the media kind means once downloaded (a stream becomes a video file). */
export const downloadedKind = (k: MediaKind): MediaKind => (k === 'stream' ? 'video' : k)
