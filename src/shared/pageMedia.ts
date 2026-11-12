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
  /** Why there is no thumbnail (set by the main process; absent: derived from the item by `previewNote`). */
  noThumb?: NoThumb
  /**
   * Signature-detected picture type (JPEG, PNG, WebP, …) or video container (MP4, WEBM, …).
   * Never taken from the URL extension alone for pictures; set when bytes were inspected or the container is known.
   */
  format?: string
}

/** Reasons an item has no picture. 'loading': the main process is still fetching one. */
export type NoThumb = 'loading' | 'failed' | 'format' | 'blank' | 'limit'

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
    if (!w || !h) return '';
    try {
      const s = Math.min(1, 96 / Math.max(w, h));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
      const g = c.getContext('2d');
      // JPEG has no transparency: a see-through picture is drawn on white, not on black.
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(el, 0, 0, c.width, c.height);
      // A frame that is one flat colour (a video not painted yet, a protected video, an empty picture) is no preview.
      const px = g.getImageData(0, 0, c.width, c.height).data;
      let flat = true;
      for (let i = 4; i < px.length && flat; i += 4) flat = Math.abs(px[i] - px[0]) + Math.abs(px[i + 1] - px[1]) + Math.abs(px[i + 2] - px[2]) <= 6;
      if (flat) return '';
      const d = c.toDataURL('image/jpeg', 0.6);
      return d.length > ${MAX_THUMB_CHARS} ? '' : d;
    } catch (e) { return ''; }
  };
  const push = (o) => { if (o.url && out.length < ${MAX_SCAN_ITEMS}) out.push(o); };
  // Thumbnails are drawn after the walk, biggest picture first: icons and tracking pixels must not use up the budget.
  const draws = [];
  // Lazy-loading pages keep the real address in a data attribute until the image scrolls into view.
  const lazyOf = (el) => {
    for (const a of ['data-src', 'data-lazy-src', 'data-original', 'data-lazy', 'data-url']) { const v = el.getAttribute(a); if (v && !/^data:/.test(v)) return abs(v); }
    const set = el.getAttribute('data-srcset') || el.getAttribute('data-lazy-srcset') || '';
    const last = set.split(',').map((x) => x.trim().split(/\\s+/)[0]).filter(Boolean).pop();
    return last ? abs(last) : '';
  };
  const els = Array.from(document.querySelectorAll('video,audio,img')).slice(0, 400);
  els.forEach((el, i) => {
    const tag = el.tagName.toLowerCase();
    const title = (el.getAttribute('title') || el.getAttribute('alt') || el.getAttribute('aria-label') || '').slice(0, 200);
    if (tag === 'img') {
      let u = abs(el.currentSrc || el.src);
      const ready = el.complete && el.naturalWidth > 0;
      // An empty address, an inline placeholder or a 1-pixel stand-in: the real picture is the lazy one, if the page names it.
      let placeholder = false;
      if (!u || u.startsWith('data:') || (ready && el.naturalWidth <= 2 && el.naturalHeight <= 2)) { const lz = lazyOf(el); if (lz) { u = lz; placeholder = true; } }
      if (!u || u.startsWith('data:')) return;
      // The size of a stand-in picture says nothing about the real one (it must not be filed as an icon).
      const w = placeholder ? 0 : el.naturalWidth || 0, h = placeholder ? 0 : el.naturalHeight || 0;
      const o = { kind: /\\.gif(?:[?#]|$)/i.test(u) ? 'gif' : 'image', url: u, title, source: 'page', width: w, height: h, thumb: '', el: i };
      push(o);
      if (ready && abs(el.currentSrc || el.src) === u && Math.min(w, h) >= ${SMALL_IMAGE}) draws.push({ o, el, w, h });
      return;
    }
    const w = el.videoWidth || 0, h = el.videoHeight || 0;
    const d = Number.isFinite(el.duration) ? el.duration : 0;
    const poster = tag === 'video' ? abs(el.poster) : '';
    const srcs = [abs(el.currentSrc || el.src)];
    el.querySelectorAll('source').forEach((s) => srcs.push(abs(s.src)));
    const group = [];
    new Set(srcs.filter(Boolean)).forEach((u) => { const o = { kind: tag, url: u, title, source: 'page', width: w, height: h, duration: d, thumb: '', poster, el: i }; group.push(o); push(o); });
    if (tag === 'video' && el.readyState >= 2 && group.length) draws.push({ o: group[0], el, w, h, also: group.slice(1) });
  });
  draws.sort((a, b) => b.w * b.h - a.w * a.h);
  for (const x of draws) {
    if (thumbs >= ${MAX_THUMBS}) break;
    const t = thumbOf(x.el, x.w, x.h);
    if (!t) continue;
    thumbs++;
    x.o.thumb = t;
    (x.also || []).forEach((y) => { y.thumb = t; });
  }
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
  // Alternate sources of one video share a picture: count each distinct picture once.
  const seenThumbs = new Set<string>()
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
    const el = typeof x['el'] === 'number' && Number.isInteger(x['el']) ? x['el'] : undefined
    const slot = el !== undefined ? `el${el}` : url
    if (thumb && !seenThumbs.has(slot)) {
      if (seenThumbs.size >= MAX_THUMBS) thumb = ''
      else seenThumbs.add(slot)
    }
    const format = kind === 'video' || kind === 'stream' || kind === 'audio' ? containerLabel(url) ?? undefined : undefined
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
      small: isSmall(kind, w, h),
      ...(format ? { format } : {})
    })
  }
  return items
}

/** Max bytes fetched for a page-media thumbnail (decoded out of process; content-type is not trusted). */
export const THUMB_MAX_BYTES = 20 * 1024 * 1024
/** Refuse to decode pictures larger than this on either side (when dimensions are known from the file). */
export const THUMB_MAX_SIDE = 16_384
/** Sandboxed decode budget (kill the helper if it hangs). */
export const THUMB_DECODE_MS = 3_000
export const THUMB_SIDE = 96

/** Picture types the sandboxed decoder may preview (signature-detected; never from Content-Type alone). */
export type ImageFormat = 'JPEG' | 'PNG' | 'WebP' | 'AVIF' | 'GIF' | 'BMP' | 'SVG'

const IMAGE_MIME: Record<ImageFormat, string> = {
  JPEG: 'image/jpeg',
  PNG: 'image/png',
  WebP: 'image/webp',
  AVIF: 'image/avif',
  GIF: 'image/gif',
  BMP: 'image/bmp',
  SVG: 'image/svg+xml'
}

/** MIME used when loading signature-detected bytes into the sandboxed decoder (never from the response). */
export function imageMime(format: ImageFormat): string {
  return IMAGE_MIME[format]
}

const ascii = (b: Uint8Array, start: number, n: number): string =>
  String.fromCharCode(...b.subarray(start, start + n))

/** True when the head looks like SVG markup (optional XML declaration / BOM / whitespace, then `<svg`). */
function looksLikeSvg(head: Uint8Array): boolean {
  let i = 0
  if (head.length >= 3 && head[0] === 0xef && head[1] === 0xbb && head[2] === 0xbf) i = 3
  while (i < head.length && (head[i] === 0x20 || head[i] === 0x09 || head[i] === 0x0a || head[i] === 0x0d)) i++
  const slice = head.subarray(i, Math.min(head.length, i + 256))
  const text = ascii(slice, 0, slice.length).toLowerCase()
  if (text.startsWith('<svg')) return true
  if (!text.startsWith('<?xml')) return false
  return /<svg[\s>]/i.test(text) || (head.length > i + 256 && /<svg[\s>]/i.test(ascii(head.subarray(i), 0, Math.min(2048, head.length - i)).toLowerCase()))
}

/** ISO-BMFF brand at offset 8 inside an `ftyp` box (AVIF / HEIF family). */
function ftypBrand(head: Uint8Array): string | null {
  if (head.length < 12) return null
  if (ascii(head, 4, 4) !== 'ftyp') return null
  return ascii(head, 8, 4)
}

/**
 * Picture format by file signature only (Content-Type / URL extension are not trusted).
 * GIF is previewed as its first frame; SVG is rasterised with scripts disabled in the decoder.
 */
export function detectImageFormat(head: Uint8Array): ImageFormat | null {
  if (head.length >= 8 && head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47 && head[4] === 0x0d && head[5] === 0x0a && head[6] === 0x1a && head[7] === 0x0a) return 'PNG'
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'JPEG'
  if (head.length >= 12 && ascii(head, 0, 4) === 'RIFF' && ascii(head, 8, 4) === 'WEBP') return 'WebP'
  if (head.length >= 6 && ascii(head, 0, 3) === 'GIF' && (ascii(head, 3, 3) === '87a' || ascii(head, 3, 3) === '89a')) return 'GIF'
  if (head.length >= 2 && head[0] === 0x42 && head[1] === 0x4d) return 'BMP'
  const brand = ftypBrand(head)
  if (brand && /^(avif|avis|avio)$/i.test(brand)) return 'AVIF'
  // Some AVIF files put `avif` in a compatible brand after the major brand.
  if (brand && head.length >= 32 && ascii(head, 4, 4) === 'ftyp') {
    const compat = ascii(head, 16, Math.min(16, head.length - 16))
    if (/avif|avis/i.test(compat)) return 'AVIF'
  }
  if (looksLikeSvg(head)) return 'SVG'
  return null
}

/** Whether the sandboxed decoder may attempt a thumbnail (signature only). */
export function isDecodable(head: Uint8Array): boolean {
  return detectImageFormat(head) !== null
}

type HeaderSize = { width: number; height: number }

const positiveSize = (w: number, h: number): HeaderSize | null => (w > 0 && h > 0 ? { width: w, height: h } : null)

/** PNG IHDR width/height (big-endian) when the chunk tag is present. */
export function pngHeaderSize(head: Uint8Array): HeaderSize | null {
  if (head.length < 24 || ascii(head, 12, 4) !== 'IHDR') return null
  const w = (head[16]! << 24) | (head[17]! << 16) | (head[18]! << 8) | head[19]!
  const h = (head[20]! << 24) | (head[21]! << 16) | (head[22]! << 8) | head[23]!
  return positiveSize(w, h)
}

/** GIF logical screen descriptor (little-endian). */
export function gifHeaderSize(head: Uint8Array): HeaderSize | null {
  if (head.length < 10) return null
  const w = head[6]! | (head[7]! << 8)
  const h = head[8]! | (head[9]! << 8)
  return positiveSize(w, h)
}

/** BMP DIB width / absolute height (signed height may be top-down). */
export function bmpHeaderSize(head: Uint8Array): HeaderSize | null {
  if (head.length < 26) return null
  const w = head[18]! | (head[19]! << 8) | (head[20]! << 16) | (head[21]! << 24)
  const hRaw = (head[22]! | (head[23]! << 8) | (head[24]! << 16) | (head[25]! << 24)) << 0
  return positiveSize(w, Math.abs(hRaw))
}

/** True for JPEG SOF markers that carry frame dimensions. */
function isJpegSofMarker(marker: number): boolean {
  return (
    (marker >= 0xc0 && marker <= 0xc3) ||
    (marker >= 0xc5 && marker <= 0xc7) ||
    (marker >= 0xc9 && marker <= 0xcb) ||
    (marker >= 0xcd && marker <= 0xcf)
  )
}

/** JPEG SOF frame size from the first Start-Of-Frame segment in the head. */
export function jpegHeaderSize(head: Uint8Array): HeaderSize | null {
  let i = 2
  while (i + 9 < head.length) {
    if (head[i] !== 0xff) break
    const marker = head[i + 1]!
    if (marker === 0xd9 || marker === 0xda) break
    const len = (head[i + 2]! << 8) | head[i + 3]!
    if (len < 2) break
    if (isJpegSofMarker(marker)) {
      const h = (head[i + 5]! << 8) | head[i + 6]!
      const w = (head[i + 7]! << 8) | head[i + 8]!
      return positiveSize(w, h)
    }
    i += 2 + len
  }
  return null
}

/** WebP VP8X (extended) or VP8 (lossy) bitstream dimensions when the chunk tag is known. */
export function webpHeaderSize(head: Uint8Array): HeaderSize | null {
  if (head.length < 30) return null
  const tag = ascii(head, 12, 4)
  if (tag === 'VP8X') {
    const w = 1 + (head[24]! | (head[25]! << 8) | (head[26]! << 16))
    const h = 1 + (head[27]! | (head[28]! << 8) | (head[29]! << 16))
    return positiveSize(w, h)
  }
  if (tag === 'VP8 ') {
    // Lossy bitstream: width/height at bytes 26–29 of the RIFF (little-endian 14-bit).
    const w = (head[26]! | (head[27]! << 8)) & 0x3fff
    const h = (head[28]! | (head[29]! << 8)) & 0x3fff
    return positiveSize(w, h)
  }
  return null
}

/**
 * Best-effort intrinsic size from the file header (null when unknown). Used to refuse > THUMB_MAX_SIDE before decode.
 * SVG has no reliable intrinsic size here (decoder scales it).
 */
export function imageHeaderSize(head: Uint8Array, format: ImageFormat): HeaderSize | null {
  try {
    if (format === 'PNG') return pngHeaderSize(head)
    if (format === 'GIF') return gifHeaderSize(head)
    if (format === 'BMP') return bmpHeaderSize(head)
    if (format === 'JPEG') return jpegHeaderSize(head)
    if (format === 'WebP') return webpHeaderSize(head)
  } catch {
    return null
  }
  return null
}

/**
 * Gate before out-of-process decode: signature + optional header size cap.
 * Returns the format to hand to the sandboxed decoder, or why not to call it.
 */
export function classifyThumbBytes(bytes: Uint8Array): { format: ImageFormat } | { why: 'format' | 'failed' } {
  const format = detectImageFormat(bytes)
  if (!format) return { why: 'format' }
  const header = imageHeaderSize(bytes, format)
  if (header && (header.width > THUMB_MAX_SIDE || header.height > THUMB_MAX_SIDE)) return { why: 'failed' }
  return { format }
}

const VIDEO_CONTAINER: Record<string, string> = {
  mp4: 'MP4', m4v: 'MP4', mov: 'MOV', webm: 'WEBM', mkv: 'MKV', avi: 'AVI', ogv: 'OGV', m3u8: 'HLS', mpd: 'DASH'
}

/** Video/audio container label from the address or MIME (for list labels next to resolution). */
export function containerLabel(url: string, mime = ''): string | null {
  const m = (mime.split(';')[0] || '').trim().toLowerCase()
  if (m === 'video/mp4' || m === 'audio/mp4') return 'MP4'
  if (m === 'video/webm' || m === 'audio/webm') return 'WEBM'
  if (m === 'video/quicktime') return 'MOV'
  if (m === 'application/vnd.apple.mpegurl' || m === 'application/x-mpegurl') return 'HLS'
  if (m === 'application/dash+xml') return 'DASH'
  try {
    const ext = (new URL(url).pathname.match(/\.([a-z0-9]{2,5})$/i)?.[1] ?? '').toLowerCase()
    return VIDEO_CONTAINER[ext] ?? null
  } catch {
    return null
  }
}

/** Fits a picture inside THUMB_SIDE x THUMB_SIDE keeping its proportions (never enlarges). */
export function thumbSize(w: number, h: number): { width: number; height: number } {
  const s = Math.min(1, THUMB_SIDE / Math.max(w, h, 1))
  return { width: Math.max(1, Math.round(w * s)), height: Math.max(1, Math.round(h * s)) }
}

/**
 * Puts a decoded 32-bit picture (premultiplied BGRA/RGBA, as `nativeImage.toBitmap` gives) on white in place, so the JPEG
 * thumbnail of a see-through PNG is not a black box. Returns false when the result is one flat colour (no preview then).
 */
export function flattenOnWhite(px: Uint8Array): boolean {
  for (let i = 0; i + 3 < px.length; i += 4) {
    const a = px[i + 3]!
    px[i] = Math.min(255, px[i]! + 255 - a)
    px[i + 1] = Math.min(255, px[i + 1]! + 255 - a)
    px[i + 2] = Math.min(255, px[i + 2]! + 255 - a)
    px[i + 3] = 255
  }
  for (let i = 4; i + 3 < px.length; i += 4) {
    if (Math.abs(px[i]! - px[0]!) + Math.abs(px[i + 1]! - px[1]!) + Math.abs(px[i + 2]! - px[2]!) > 6) return true
  }
  return false
}

/** Items the main process tries to draw: pictures (not icon-sized) and videos whose page named a poster. */
export const wantsThumb = (m: MediaItem, posters: Record<string, string>): boolean =>
  !m.thumb && !m.small && m.certainty !== 'unsupported' && (m.kind === 'image' || m.kind === 'gif' || (m.kind === 'video' && !!posters[m.id]))

/**
 * Splits a fresh scan for the main process: the items it will fetch a picture for (biggest first, up to the budget) are
 * marked 'loading', the ones over the budget 'limit'. Everything else keeps no code (its reason follows from the item).
 */
export function planThumbs(found: readonly MediaItem[], posters: Record<string, string>): { items: MediaItem[]; wanted: MediaItem[] } {
  const have = new Set(found.filter((m) => m.thumb).map((m) => m.thumb)).size
  const all = found.filter((m) => wantsThumb(m, posters)).sort((a, b) => (b.width ?? 0) * (b.height ?? 0) - (a.width ?? 0) * (a.height ?? 0))
  const room = Math.max(0, MAX_THUMBS - have)
  const go = new Set(all.slice(0, room).map((m) => m.id))
  const over = new Set(all.slice(room).map((m) => m.id))
  const items = found.map((m): MediaItem => (go.has(m.id) ? { ...m, noThumb: 'loading' } : over.has(m.id) ? { ...m, noThumb: 'limit' } : m))
  return { items, wanted: items.filter((m) => go.has(m.id)) }
}

/** The text on a placeholder icon: why this item shows no picture ('' when it has one). Never a blank box without a reason. */
export function previewNote(m: MediaItem): string {
  if (m.thumb) return ''
  switch (m.noThumb) {
    case 'loading':
      return 'Preview loading…'
    case 'failed':
      return 'No preview: the picture could not be loaded'
    case 'format':
      return 'No preview for this format'
    case 'blank':
      return 'No preview: the picture is empty'
    case 'limit':
      return `No preview: only the ${MAX_THUMBS} biggest pictures on a page get one`
  }
  if (m.kind === 'stream') return 'No preview: streamed video'
  if (m.certainty === 'unsupported') return m.kind === 'audio' ? 'No preview: streamed audio' : 'No preview: streamed video'
  if (m.kind === 'audio') return 'No preview: audio has no picture'
  if (m.source === 'network') return 'No preview: found in the page’s network traffic'
  if (m.source === 'link' || m.source === 'meta') return 'No preview: linked file, not shown on the page'
  if (m.small) return 'No preview: icon-sized picture'
  if (m.kind === 'video') return 'No preview: the video has no poster and has not played yet'
  return 'No preview: the picture could not be drawn'
}

/** Poster addresses the page named for its videos, by media id (a poster stands in for a picture the page could not draw). */
export function scanPosters(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {}
  try {
    const list = (typeof raw === 'string' ? (JSON.parse(raw) as { items?: unknown }) : null)?.items
    if (!Array.isArray(list)) return out
    for (const r of list.slice(0, MAX_SCAN_ITEMS)) {
      const x = r as Record<string, unknown> | null
      const url = x ? cleanMediaUrl(x['url']) : null
      const poster = x ? cleanMediaUrl(x['poster']) : null
      if (url && poster && /^https?:/.test(poster)) out[mediaId(url)] = poster
    }
  } catch {
    // unreadable answer: no posters
  }
  return out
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
  const format = kind === 'video' || kind === 'stream' || kind === 'audio' ? containerLabel(url, mime) ?? undefined : undefined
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
    small: false,
    ...(format ? { format } : {})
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

/** Format label shown next to resolution (signature for pictures; container for video). */
export function formatLabelOf(m: MediaItem): string | null {
  if (m.kind === 'video' || m.kind === 'stream' || m.kind === 'audio') {
    return m.format && /^(MP4|WEBM|MOV|MKV|AVI|OGV|HLS|DASH)$/i.test(m.format) ? m.format : containerLabel(m.url, m.mime)
  }
  if (m.format) return m.format
  // Page-drawn animated GIF thumbs never saw bytes; the scan kind is still authoritative.
  if (m.kind === 'gif') return 'GIF'
  return null
}

/** What the list (and download dialog item line) shows about size, picture and type. */
export function describeMedia(m: MediaItem): string {
  const parts: string[] = [m.kind === 'gif' ? 'animated image' : m.kind === 'stream' ? 'stream' : m.kind]
  if (m.width && m.height) parts.push(`${m.width} × ${m.height}`)
  const fmt = formatLabelOf(m)
  if (fmt) parts.push(fmt)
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
  /** Picked in a Private Browsing window: the request uses that window's cookies, never the normal session's. */
  private?: boolean
  /** What the sidebar asked for (destination, format); unvalidated, `parseOptions` in shared/extract.ts reads it. */
  options?: unknown
}
