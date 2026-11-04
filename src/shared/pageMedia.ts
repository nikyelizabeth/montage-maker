/**
 * "Media on this page" (D6). Pure rules, no Electron: the scan script that runs in a page's isolated world, the
 * defensive reading of its reply (it comes from a web page, so every field is checked), classification of network
 * responses, merging, grouping, filtering and the hand-off shape D7 receives. `main/browser.ts` connects it to tabs.
 * Detecting never downloads a media file; appearing in the list does not promise it can be downloaded.
 */

export const MAX_SCAN_ITEMS = 200
export const MAX_NET_ITEMS = 100
export const MAX_ITEMS = 300
export const MAX_MEDIA_URL = 2048
/** At most this many thumbnails are kept per scan, each a small JPEG data address. */
export const MAX_THUMBS = 24
export const MAX_THUMB_CHARS = 12_000
/** An image smaller than this on either side is probably an icon, a spacer or a tracking pixel. */
export const SMALL_IMAGE = 100

export type MediaKind = 'video' | 'audio' | 'image' | 'gif' | 'stream'
export type MediaSource = 'page' | 'meta' | 'link' | 'network'
/** likely: a real media address; possible: guessed from a link or a meta tag; unsupported: seen but not fetchable (blob:, protected). */
export type MediaCertainty = 'likely' | 'possible' | 'unsupported'

export interface MediaItem {
  /** Stable for the same address, so a selection survives a rescan. */
  id: string
  kind: MediaKind
  url: string
  title: string
  source: MediaSource
  certainty: MediaCertainty
  note: string
  width: number | null
  height: number | null
  duration: number | null
  size: number | null
  mime: string
  /** A small image data address, or '' (cross-origin images and unplayed video cannot be drawn). */
  thumb: string
  /** Items with the same group are alternate qualities of the same media. */
  group: string
  small: boolean
}

export interface RawScanItem {
  kind: string
  url: string
  title?: string
  source?: string
  width?: number
  height?: number
  duration?: number
  thumb?: string
  poster?: string
  el?: number
}

// --- Scan script -----------------------------------------------------------------------------------------------------

/**
 * Runs in an isolated world in the top frame only; reads the document, changes nothing, sends nothing anywhere.
 * Returns a JSON string `{items:[...]}`. Bounded: at most 400 elements are looked at and 24 thumbnails drawn.
 */
export const SCAN_SCRIPT = `(() => {
  if (window !== window.top || !/^https?:$/.test(location.protocol)) return JSON.stringify({ items: [] });
  const out = [];
  let thumbs = 0;
  const abs = (u) => { try { return u ? new URL(u, document.baseURI).href : ''; } catch (e) { return ''; } };
  const MEDIA_EXT = /\\.(mp4|m4v|webm|mkv|mov|avi|mp3|m4a|aac|ogg|oga|opus|wav|flac|m3u8|mpd|gif)(?:[?#]|$)/i;
  const thumbOf = (el, w, h) => {
    if (thumbs >= ${MAX_THUMBS} || !w || !h) return '';
    try {
      const s = Math.min(1, 96 / Math.max(w, h));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
      c.getContext('2d').drawImage(el, 0, 0, c.width, c.height);
      const d = c.toDataURL('image/jpeg', 0.6);
      if (d.length > ${MAX_THUMB_CHARS}) return '';
      thumbs++;
      return d;
    } catch (e) { return ''; }
  };
  const push = (o) => { if (o.url && out.length < ${MAX_SCAN_ITEMS}) out.push(o); };
  const els = Array.from(document.querySelectorAll('video,audio,img')).slice(0, 400);
  els.forEach((el, i) => {
    const tag = el.tagName.toLowerCase();
    const title = (el.getAttribute('title') || el.getAttribute('alt') || el.getAttribute('aria-label') || '').slice(0, 200);
    if (tag === 'img') {
      const u = abs(el.currentSrc || el.src);
      if (!u || u.startsWith('data:')) return;
      const w = el.naturalWidth || 0, h = el.naturalHeight || 0;
      push({ kind: /\\.gif(?:[?#]|$)/i.test(u) ? 'gif' : 'image', url: u, title, source: 'page', width: w, height: h, thumb: el.complete ? thumbOf(el, w, h) : '', el: i });
      return;
    }
    const w = el.videoWidth || 0, h = el.videoHeight || 0;
    const d = Number.isFinite(el.duration) ? el.duration : 0;
    const th = tag === 'video' && el.readyState >= 2 ? thumbOf(el, w, h) : '';
    const poster = tag === 'video' ? abs(el.poster) : '';
    const srcs = [abs(el.currentSrc || el.src)];
    el.querySelectorAll('source').forEach((s) => srcs.push(abs(s.src)));
    new Set(srcs.filter(Boolean)).forEach((u) => push({ kind: tag, url: u, title, source: 'page', width: w, height: h, duration: d, thumb: th, poster, el: i }));
  });
  document.querySelectorAll('meta[property^="og:video"],meta[property^="og:audio"],meta[name="twitter:player:stream"]').forEach((m) => {
    const u = abs(m.getAttribute('content'));
    if (/^https?:/.test(u) && (MEDIA_EXT.test(u) || /og:(video|audio)(:url|:secure_url)?$/.test(m.getAttribute('property') || ''))) {
      push({ kind: /og:audio/.test(m.getAttribute('property') || '') ? 'audio' : 'video', url: u, title: document.title.slice(0, 200), source: 'meta' });
    }
  });
  Array.from(document.querySelectorAll('a[href]')).slice(0, 600).forEach((a) => {
    const u = abs(a.getAttribute('href'));
    if (/^https?:/.test(u) && MEDIA_EXT.test(u)) {
      const m = (u.match(MEDIA_EXT) || [])[1].toLowerCase();
      push({ kind: /^(mp3|m4a|aac|ogg|oga|opus|wav|flac)$/.test(m) ? 'audio' : m === 'gif' ? 'gif' : /^(m3u8|mpd)$/.test(m) ? 'stream' : 'video', url: u, title: (a.textContent || '').trim().slice(0, 200), source: 'link' });
    }
  });
  return JSON.stringify({ items: out });
})()`

// --- Reading what a page replied -------------------------------------------------------------------------------------

const KINDS = new Set<string>(['video', 'audio', 'image', 'gif', 'stream'])
const clipText = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const num = (v: unknown, max: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Math.round(v * 100) / 100, max) : null)
const THUMB = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/

/** A media address: http(s) without credentials, fragment removed; blob: is allowed but marked unsupported by the caller. */
export function cleanMediaUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw || raw.length > MAX_MEDIA_URL) return null
  try {
    const u = new URL(raw)
    if (u.protocol !== 'http:' && u.protocol !== 'https:' && u.protocol !== 'blob:') return null
    if (u.username || u.password) return null
    u.hash = ''
    return u.toString()
  } catch {
    return null
  }
}

/** A short stable id for an address (FNV-1a), so selections survive a rescan. */
export function mediaId(url: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < url.length; i++) {
    h ^= url.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

/** The file name of an address, decoded, or the host when there is none. */
export function fileNameOf(url: string): string {
  try {
    const u = new URL(url)
    const last = u.pathname.split('/').filter(Boolean).pop() ?? ''
    let name = last
    try {
      name = decodeURIComponent(last)
    } catch {
      name = last
    }
    return (name || u.hostname).slice(0, 200)
  } catch {
    return ''
  }
}

/** Alternate qualities of one media share a group: the file name without a resolution/bitrate token and extension. */
export function groupKey(url: string, el?: number): string {
  if (el !== undefined) return `el:${el}`
  try {
    const u = new URL(url)
    const stem = (u.pathname.split('/').pop() ?? '')
      .replace(/\.[a-z0-9]{2,5}$/i, '')
      .replace(/[-_.\s]?(\d{3,4}p|\d{3,4}x\d{3,4}|\d{2,4}k|hd|sd|low|medium|high)(?=[-_.\s]|$)/gi, '')
      .toLowerCase()
    const dir = u.pathname.split('/').slice(0, -1).join('/')
    return stem ? `f:${u.host}${dir}/${stem}` : `u:${url}`
  } catch {
    return `u:${url}`
  }
}

const isSmall = (kind: MediaKind, w: number | null, h: number | null): boolean => (kind === 'image' || kind === 'gif') && w !== null && h !== null && (w < SMALL_IMAGE || h < SMALL_IMAGE)

/** Reads the scan script's reply defensively. Anything unexpected is dropped. */
export function parseScan(raw: unknown): MediaItem[] {
  let o: unknown
  try {
    o = typeof raw === 'string' ? JSON.parse(raw) : null
  } catch {
    return []
  }
  const list = (o as { items?: unknown } | null)?.items
  if (!Array.isArray(list)) return []
  const items: MediaItem[] = []
  let thumbs = 0
  for (const r of list.slice(0, MAX_SCAN_ITEMS)) {
    if (!r || typeof r !== 'object') continue
    const x = r as Record<string, unknown>
    const kind = typeof x['kind'] === 'string' && KINDS.has(x['kind']) ? (x['kind'] as MediaKind) : null
    const url = cleanMediaUrl(x['url'])
    if (!kind || !url) continue
    const blob = url.startsWith('blob:')
    const source: MediaSource = x['source'] === 'meta' || x['source'] === 'link' ? x['source'] : 'page'
    const w = num(x['width'], 100000)
    const h = num(x['height'], 100000)
    let thumb = typeof x['thumb'] === 'string' && x['thumb'].length <= MAX_THUMB_CHARS && THUMB.test(x['thumb']) ? x['thumb'] : ''
    if (thumb && ++thumbs > MAX_THUMBS) thumb = ''
    const el = typeof x['el'] === 'number' && Number.isInteger(x['el']) ? x['el'] : undefined
    items.push({
      id: mediaId(url),
      kind,
      url,
      title: clipText(x['title'], 200) || fileNameOf(url),
      source,
      certainty: blob ? 'unsupported' : source === 'page' ? 'likely' : 'possible',
      note: blob ? 'A stream the page builds itself (blob). It cannot be fetched by address.' : source === 'meta' ? 'Named in the page description.' : source === 'link' ? 'A link on the page to a media file.' : '',
      width: w,
      height: h,
      duration: num(x['duration'], 10_000_000),
      size: null,
      mime: '',
      thumb,
      group: groupKey(url, el),
      small: isSmall(kind, w, h)
    })
  }
  return items
}

// --- Network observation ---------------------------------------------------------------------------------------------

const EXT_KIND: Record<string, MediaKind> = {
  mp4: 'video', m4v: 'video', webm: 'video', mkv: 'video', mov: 'video', avi: 'video', ogv: 'video',
  mp3: 'audio', m4a: 'audio', aac: 'audio', ogg: 'audio', oga: 'audio', opus: 'audio', wav: 'audio', flac: 'audio',
  m3u8: 'stream', mpd: 'stream', gif: 'gif'
}
const IMAGE_EXT = new Set(['png', 'jpg', 'jpeg', 'webp', 'avif', 'bmp'])

/** What a plain address points to, judged by its file extension only (used for links, where nothing was fetched); null: not media. */
export function kindOfAddress(raw: string): MediaKind | null {
  const url = cleanMediaUrl(raw)
  if (!url || url.startsWith('blob:')) return null
  let ext = ''
  try {
    ext = (new URL(url).pathname.match(/\.([a-z0-9]{2,5})$/i)?.[1] ?? '').toLowerCase()
  } catch {
    return null
  }
  return EXT_KIND[ext] ?? (IMAGE_EXT.has(ext) ? 'image' : null)
}

/** A list entry for one address picked in a right-click menu (it is not in the page's scanned list). Null for non-web addresses. */
export function itemFromAddress(raw: string, kind: MediaKind): MediaItem | null {
  const url = cleanMediaUrl(raw)
  if (!url) return null
  const blob = url.startsWith('blob:')
  return {
    id: mediaId(url),
    kind,
    url,
    title: fileNameOf(url),
    source: 'page',
    certainty: blob ? 'unsupported' : 'likely',
    note: blob ? 'A stream the page builds itself (blob). It cannot be fetched by address.' : '',
    width: null,
    height: null,
    duration: null,
    size: null,
    mime: '',
    thumb: '',
    group: groupKey(url),
    small: false
  }
}

/** Pieces of a stream: listed streams are the media, not each piece. */
const SEGMENT = /\.(ts|m4s|cmfv|cmfa|vtt|srt)(?:[?#]|$)/i

/**
 * Decides whether a response seen by the browser looks like media. `resourceType` is Electron's; `contentType` and
 * `contentLength` come from the response headers. Returns null for everything that is not worth listing.
 */
export function classifyResponse(d: { url: string; resourceType?: string; contentType?: string; contentLength?: number | null; status?: number }): MediaItem | null {
  if (d.status !== undefined && (d.status < 200 || d.status >= 300)) return null
  const url = cleanMediaUrl(d.url)
  if (!url || url.startsWith('blob:') || SEGMENT.test(url)) return null
  const mime = (d.contentType ?? '').split(';')[0]!.trim().toLowerCase()
  let ext = ''
  try {
    ext = (new URL(url).pathname.match(/\.([a-z0-9]{2,5})$/i)?.[1] ?? '').toLowerCase()
  } catch {
    return null
  }
  let kind: MediaKind | null = null
  if (/mpegurl|dash\+xml/.test(mime) || ext === 'm3u8' || ext === 'mpd') kind = 'stream'
  else if (mime.startsWith('video/')) kind = 'video'
  else if (mime.startsWith('audio/')) kind = 'audio'
  else if (mime === 'image/gif') kind = 'gif'
  else if (d.resourceType === 'media') kind = EXT_KIND[ext] ?? 'video'
  else if ((mime === 'application/octet-stream' || mime === 'binary/octet-stream') && EXT_KIND[ext] && EXT_KIND[ext] !== 'gif') kind = EXT_KIND[ext]!
  if (!kind) return null
  // A 1-2 KB "video" is a probe or an empty segment, not something to download.
  const size = d.contentLength && d.contentLength > 0 ? d.contentLength : null
  if (size !== null && size < 2048 && kind !== 'stream') return null
  return {
    id: mediaId(url),
    kind,
    url,
    title: fileNameOf(url),
    source: 'network',
    certainty: 'likely',
    note: kind === 'stream' ? 'A streaming playlist. It lists the pieces of the media, not a single file.' : '',
    width: null,
    height: null,
    duration: null,
    size,
    mime,
    thumb: '',
    group: groupKey(url),
    small: false
  }
}

/** The size a response says it has: Content-Range's total on a partial reply, else Content-Length. */
export function sizeFromHeaders(headers: Record<string, string[] | string | undefined>): number | null {
  const get = (name: string): string => {
    for (const k of Object.keys(headers)) if (k.toLowerCase() === name) return String([headers[k]].flat()[0] ?? '')
    return ''
  }
  const range = get('content-range').match(/\/(\d+)\s*$/)
  const n = range ? Number(range[1]) : Number(get('content-length'))
  return Number.isFinite(n) && n > 0 ? n : null
}

export function contentTypeFromHeaders(headers: Record<string, string[] | string | undefined>): string {
  for (const k of Object.keys(headers)) if (k.toLowerCase() === 'content-type') return String([headers[k]].flat()[0] ?? '')
  return ''
}

/** Adds one network-observed item; the same address is listed once (a later, larger size wins). Capped. */
export function addNetwork(list: readonly MediaItem[], item: MediaItem): MediaItem[] {
  const i = list.findIndex((x) => x.id === item.id)
  if (i >= 0) {
    const old = list[i]!
    const next = [...list]
    next[i] = { ...old, size: item.size ?? old.size, mime: item.mime || old.mime }
    return next
  }
  return [...list, item].slice(-MAX_NET_ITEMS)
}

// --- Merging, filtering ----------------------------------------------------------------------------------------------

/** Page-scan items first, then network-only ones; the same address combines what each knows. */
export function mergeMedia(scan: readonly MediaItem[], net: readonly MediaItem[]): MediaItem[] {
  const byId = new Map<string, MediaItem>()
  for (const s of scan) {
    const old = byId.get(s.id)
    byId.set(s.id, old ? { ...old, thumb: old.thumb || s.thumb, width: old.width ?? s.width, height: old.height ?? s.height, duration: old.duration ?? s.duration } : s)
  }
  for (const n of net) {
    const old = byId.get(n.id)
    if (old) byId.set(n.id, { ...old, size: n.size ?? old.size, mime: n.mime || old.mime, note: old.note })
    else byId.set(n.id, n)
  }
  return [...byId.values()].slice(0, MAX_ITEMS)
}

export type MediaFilter = 'all' | 'video' | 'audio' | 'image'

export interface FilterOptions {
  kind: MediaFilter
  /** Hide images that look like icons or tracking pixels (offered as a switch, never hidden silently). */
  hideSmall: boolean
}

export function filterMedia(items: readonly MediaItem[], f: FilterOptions): MediaItem[] {
  return items.filter((m) => {
    if (f.hideSmall && m.small) return false
    if (f.kind === 'all') return true
    if (f.kind === 'video') return m.kind === 'video' || m.kind === 'stream'
    if (f.kind === 'image') return m.kind === 'image' || m.kind === 'gif'
    return m.kind === f.kind
  })
}

export interface MediaGroup {
  key: string
  /** The best version first (largest picture, else largest size). */
  items: MediaItem[]
}

const rank = (m: MediaItem): number => (m.width ?? 0) * (m.height ?? 0) || m.size || 0

/** Alternate qualities of one media are shown together; order of first appearance is kept. */
export function groupMedia(items: readonly MediaItem[]): MediaGroup[] {
  const map = new Map<string, MediaItem[]>()
  for (const m of items) map.set(m.group, [...(map.get(m.group) ?? []), m])
  return [...map.entries()].map(([key, list]) => ({ key, items: [...list].sort((a, b) => rank(b) - rank(a)) }))
}

/** What the list shows about the size and picture of one item. */
export function describeMedia(m: MediaItem): string {
  const parts: string[] = [m.kind === 'gif' ? 'animated image' : m.kind === 'stream' ? 'stream' : m.kind]
  if (m.width && m.height) parts.push(`${m.width}x${m.height}`)
  if (m.duration) {
    const s = Math.round(m.duration)
    parts.push(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`)
  }
  if (m.size) parts.push(m.size >= 1048576 ? `${(m.size / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(m.size / 1024))} KB`)
  return parts.join(' · ')
}

// --- What the renderer and D7 see ------------------------------------------------------------------------------------

/** The light summary carried by every tab state push; the list itself is fetched when the sidebar is open. */
export interface TabMedia {
  /** Items found so far (a count only: the list is fetched on request). */
  count: number
  /** Changes whenever the list changes, so the open sidebar knows to fetch it again. */
  rev: number
  scanning: boolean
}

export const NO_MEDIA: TabMedia = { count: 0, rev: 0, scanning: false }

/**
 * The hand-off to Extraction (D7): what was picked in the sidebar, resolved in the main process from its own list
 * (the renderer only sends ids). `pageUrl` is the page's address, which D7 sends as the referrer; cookies for the
 * download come from the Browser session in the main process and are never put in this object.
 */
export interface MediaSelection {
  tabId: number
  pageUrl: string
  pageTitle: string
  items: Omit<MediaItem, 'thumb'>[]
  mode: 'download' | 'convert'
  /** What the sidebar asked for (destination, format); unvalidated, `parseOptions` in shared/extract.ts reads it. */
  options?: unknown
}
