/**
 * Extraction compatibility modes and failure wording (D7 hardening). Pure rules, no Electron or Node.
 *
 * "Standard" is the default. "Enhanced Compatibility" only loosens how patiently and tolerantly the app reads what a
 * website sends: more waiting, retries, reading slightly malformed playlists and recognising media by its first bytes.
 * It never touches the safety guards (`HARD_GUARDS`): those are not parameters of any function in the extractor, so a
 * mode cannot reach them (`test/extractCompat.test.ts` checks the rule set and that DRM, live streams and private
 * addresses are refused in both modes). Nothing here shows an address or query string.
 */

export type Compat = 'standard' | 'enhanced'

export interface CompatRules {
  /** How many playlist-in-playlist levels are followed (master to media to media). */
  hlsDepth: number
  /** Extra attempts for a request that failed in a way that may pass (network error, 429, 5xx). */
  retries: number
  /** Give up on a response head that does not arrive within this many ms. */
  headerMs: number
  /** Give up on a download that receives nothing for this many ms. */
  stallMs: number
  /** Accept a response with an unexpected content type when its first bytes are a known media container. */
  sniffTypes: boolean
  /** Read playlists with a byte-order mark, blank leading lines, bare CR line ends, unquoted attributes. */
  tolerantParsing: boolean
  /** Accept segment addresses written with backslashes, quotes or spaces around them. */
  alternateUrlForms: boolean
}

export const COMPAT_RULES: Record<Compat, CompatRules> = {
  standard: { hlsDepth: 3, retries: 0, headerMs: 60_000, stallMs: 60_000, sniffTypes: false, tolerantParsing: false, alternateUrlForms: false },
  enhanced: { hlsDepth: 5, retries: 3, headerMs: 180_000, stallMs: 180_000, sniffTypes: true, tolerantParsing: true, alternateUrlForms: true }
}

export const parseCompat = (v: unknown): Compat => (v === 'enhanced' ? 'enhanced' : 'standard')
export const rulesFor = (m: unknown): CompatRules => COMPAT_RULES[parseCompat(m)]

/** What no mode changes, in plain words (shown next to the setting). */
export const HARD_GUARDS: readonly string[] = [
  'Website certificates are always checked.',
  'Addresses that point to this computer or a local network are never fetched, and neither are addresses with a user name or password.',
  'Copy protection (DRM), live streams and "no download" protections are still refused.',
  'Paywalls, sign-ins and expired or signed links are not worked around: if the website refuses, the download stops.',
  'Cookies stay inside the Browser and are never read, copied or passed on.',
  'Encrypted Library folders keep their protection, and no address or secret is written to logs.'
]

/** What Enhanced Compatibility changes, in plain words (shown next to the setting). */
export const COMPAT_CHANGES: readonly string[] = [
  'Waits up to 3 minutes (instead of 1) for a slow website, and tries a failed request up to 3 more times when the failure may be temporary.',
  'Follows stream playlists nested up to 5 levels deep (instead of 3).',
  'Recognises a video, sound or picture by its first bytes when the website labels it with an unusual type (but never a web page).',
  'Reads stream playlists that are slightly malformed (a byte-order mark, blank lines, unquoted values) and segment addresses written with backslashes or quotes.'
]

// --- Recognising media by its first bytes -----------------------------------------------------------------------------

const ascii = (b: Uint8Array, at: number, s: string): boolean => b.length >= at + s.length && [...s].every((c, i) => b[at + i] === c.charCodeAt(0))

/** The container family the first bytes show, or null (a web page, text and unknown data are null). */
export function sniffMedia(head: Uint8Array): string | null {
  if (ascii(head, 4, 'ftyp')) return 'mp4'
  if (head.length >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return 'matroska'
  if (ascii(head, 0, 'OggS')) return 'ogg'
  if (ascii(head, 0, 'fLaC')) return 'flac'
  if (ascii(head, 0, 'ID3')) return 'mp3'
  if (ascii(head, 0, 'RIFF') && (ascii(head, 8, 'WAVE') || ascii(head, 8, 'AVI ') || ascii(head, 8, 'WEBP'))) return 'riff'
  if (ascii(head, 0, 'GIF8')) return 'gif'
  if (ascii(head, 0, 'FLV')) return 'flv'
  if (head.length >= 4 && head[0] === 0x89 && ascii(head, 1, 'PNG')) return 'png'
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'jpeg'
  if (head.length >= 2 && head[0] === 0xff && ((head[1]! & 0xe0) === 0xe0 || (head[1]! & 0xf6) === 0xf0)) return 'mpeg-audio'
  if (head.length >= 4 && head[0] === 0 && head[1] === 0 && head[2] === 1 && head[3] === 0xba) return 'mpeg-ps'
  if (head.length > 188 && head[0] === 0x47 && head[188] === 0x47) return 'mpeg-ts'
  return null
}

const NEVER_MEDIA = /^(text\/html|application\/xhtml\+xml|application\/json|text\/json|application\/xml|text\/xml)$/

/**
 * Whether a response with this content type may be saved. Standard: a media type (or an unlabeled/binary one).
 * Enhanced: any other type except web pages, data and markup is read on, and the first bytes must then be a known
 * media container (`needsSniff`), so a sign-in or error page is never saved either way.
 */
export function typeDecision(mime: string, rules: CompatRules): 'accept' | 'sniff' | 'refuse' {
  const m = mime.split(';')[0]!.trim().toLowerCase()
  if (/^(video|audio|image)\//.test(m) || m === 'application/octet-stream' || m === 'binary/octet-stream' || m === '') return 'accept'
  if (rules.sniffTypes && !NEVER_MEDIA.test(m)) return 'sniff'
  return 'refuse'
}

// --- Tolerant playlist reading ----------------------------------------------------------------------------------------

/** Playlist text made regular for the strict reader: used only in Enhanced mode. */
export function tolerantPlaylist(text: string): string {
  return text
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l, i, all) => l !== '' || all.slice(0, i).some((x) => x !== ''))
    .join('\n')
    .replace(/^\n+/, '')
}

/** A segment or key reference written in an alternate form (backslashes, quotes, spaces), made regular. */
export function alternateRef(ref: string): string {
  return ref.trim().replace(/^["']|["']$/g, '').replace(/\\/g, '/').replace(/ /g, '%20')
}

// --- Failures --------------------------------------------------------------------------------------------------------

export type FailureCode =
  | 'locked'
  | 'bad-address'
  | 'local-address'
  | 'unreachable'
  | 'timeout'
  | 'http-auth'
  | 'http-gone'
  | 'http-rate'
  | 'http-server'
  | 'http-other'
  | 'html'
  | 'type'
  | 'too-big'
  | 'truncated'
  | 'not-media'
  | 'no-picture'
  | 'drm'
  | 'live'
  | 'dash'
  | 'dash-periods'
  | 'dash-unsupported'
  | 'cut-outside'
  | 'cut-failed'
  | 'hls-invalid'
  | 'hls-nested'
  | 'hls-empty'
  | 'hls-too-many'
  | 'range'
  | 'key'
  | 'decrypt'
  | 'join'
  | 'space'
  | 'library-locked'
  | 'library-add'
  | 'no-address'
  | 'convert'
  | 'unknown'

interface Described {
  /** What happened. */
  text: string
  /** What the person can try. */
  hint: string
  /** Enhanced Compatibility could plausibly help (shown only while Standard is on). */
  enhanced: boolean
}

const TEXT: Record<FailureCode, Described> = {
  locked: { text: 'The Browser is locked.', hint: 'Unlock it; the download carries on.', enhanced: false },
  'bad-address': { text: 'That address is not valid.', hint: 'Reload the page and pick the item again.', enhanced: false },
  'local-address': { text: 'That address points to this computer or a local network, so it was not fetched.', hint: 'This is always refused, whatever the mode.', enhanced: false },
  unreachable: { text: 'The website could not be reached.', hint: 'Check your connection and try again.', enhanced: true },
  timeout: { text: 'The website took too long to answer.', hint: 'Try again later.', enhanced: true },
  'http-auth': { text: 'The website refused the download. It may need you to sign in, or it may not allow saving this media.', hint: 'Sign in in the Browser tab, reload the page and pick the item again. A site that does not allow saving cannot be saved from.', enhanced: false },
  'http-gone': { text: 'The file is not there any more (the link may have expired).', hint: 'Reload the page and pick the item again.', enhanced: false },
  'http-rate': { text: 'The website asked to slow down (too many requests).', hint: 'Try again later.', enhanced: true },
  'http-server': { text: 'The website had a problem and did not send the file.', hint: 'Try again later.', enhanced: true },
  'http-other': { text: 'The website answered with an unexpected status.', hint: 'Reload the page and try again.', enhanced: false },
  html: { text: 'The website sent a web page instead of media.', hint: 'It may need you to sign in, or the link may have expired. Sign in, reload the page and pick the item again.', enhanced: false },
  type: { text: 'The website sent something that is not a known kind of media.', hint: 'The website labelled the file with a type the app does not know. If you are sure it is a video, sound or picture, it can be recognised by its content.', enhanced: true },
  'too-big': { text: 'That is larger than the limit for one download.', hint: 'Pick a smaller version if the page offers one.', enhanced: false },
  truncated: { text: 'The connection ended before the whole file arrived.', hint: 'Resume to carry on, or try again.', enhanced: true },
  'not-media': { text: 'The downloaded file could not be read as media. It may be damaged or protected.', hint: 'Try again; if it keeps failing the file is probably protected.', enhanced: false },
  'no-picture': { text: 'The downloaded file has no picture or sound.', hint: 'Pick a different item on the page.', enhanced: false },
  drm: { text: 'This stream is protected (DRM), so it cannot be saved.', hint: 'Protected streams are never saved, in any mode.', enhanced: false },
  live: { text: 'This looks like a live stream, which cannot be saved as a file.', hint: 'Wait until the broadcast is a finished recording, then load the page again.', enhanced: false },
  dash: { text: 'This DASH stream (.mpd) could not be read.', hint: 'Reload the page and pick the stream again. If it keeps failing the manifest is not a standard on-demand one.', enhanced: false },
  'dash-periods': { text: 'This DASH stream is made of several parts (periods, for example adverts), which are not supported.', hint: 'Look for a direct video file or an HLS (.m3u8) stream on the page.', enhanced: false },
  'dash-unsupported': { text: 'This DASH stream lists its parts in a way that is not supported.', hint: 'Look for a direct video file or an HLS (.m3u8) stream on the page.', enhanced: false },
  'cut-outside': { text: 'The From/To range is outside this video or sound.', hint: 'Choose a range inside its length, or clear From and To.', enhanced: false },
  'cut-failed': { text: 'The chosen range could not be cut out.', hint: 'Try the other cut mode (Precise or Fast), or clear From and To.', enhanced: false },
  'hls-invalid': { text: 'This is not a valid stream playlist.', hint: 'Try again later. If it persists the page may be serving something other than a stream.', enhanced: true },
  'hls-nested': { text: 'The stream playlist is nested too deeply.', hint: 'Enhanced Compatibility follows two more levels.', enhanced: true },
  'hls-empty': { text: 'The stream has no playable version or no parts.', hint: 'Reload the page and pick the stream again.', enhanced: false },
  'hls-too-many': { text: 'The stream has too many parts to save.', hint: 'Pick a lower quality version if the page offers one.', enhanced: false },
  range: { text: 'The website does not support the partial downloads this stream needs.', hint: 'Look for another version of the video on the page.', enhanced: false },
  key: { text: 'The stream key could not be read.', hint: 'The stream may be protected (DRM) or need you to sign in.', enhanced: false },
  decrypt: { text: 'A part of the stream could not be decrypted.', hint: 'The stream may be protected or the link may have expired. Reload and try again.', enhanced: false },
  join: { text: 'The stream could not be joined into a video file.', hint: 'Try again; if it keeps failing the stream uses a format that is not supported.', enhanced: false },
  space: { text: 'There is not enough disk space.', hint: 'Free some space or choose another folder.', enhanced: false },
  'library-locked': { text: 'The Library folder is locked.', hint: 'Unlock it, then resume.', enhanced: false },
  'library-add': { text: 'Saved, but it could not be added to the Library.', hint: 'The file is in the Downloads folder; add it from the Library.', enhanced: false },
  'no-address': { text: 'The address is no longer available.', hint: 'Start the download again from the Browser.', enhanced: false },
  convert: { text: 'The conversion did not finish.', hint: 'See the Convert job in the list.', enhanced: false },
  unknown: { text: 'The download failed unexpectedly.', hint: 'Try again, and reload the page if it keeps failing.', enhanced: false }
}

export const FAILURE_CODES = Object.keys(TEXT) as FailureCode[]

/** Maps an HTTP status to a failure code. */
export function statusCode(status: number): FailureCode {
  if (status === 401 || status === 403) return 'http-auth'
  if (status === 404 || status === 410) return 'http-gone'
  if (status === 429) return 'http-rate'
  if (status >= 500) return 'http-server'
  return 'http-other'
}

/** The full message for a failure: what happened, then what to try. `mode` decides whether Enhanced is suggested. */
export function describeFailure(code: FailureCode, mode: Compat, status?: number): Described & { message: string; enhancedMayHelp: boolean } {
  const d = TEXT[code]
  const text = code === 'http-other' && status ? `${d.text.replace(/\.$/, '')} (${status}).` : d.text
  const enhancedMayHelp = d.enhanced && mode === 'standard'
  return { ...d, text, enhancedMayHelp, message: `${text} ${d.hint}${enhancedMayHelp ? ' You can also try Enhanced Compatibility in the Browser settings (Media extraction).' : ''}` }
}

/** Failures that may pass on another attempt. */
export const retryable = (code: FailureCode): boolean => code === 'unreachable' || code === 'timeout' || code === 'http-rate' || code === 'http-server'

/** Pause before attempt number `attempt` (1-based), in ms. */
export const retryDelay = (attempt: number): number => Math.min(8000, 1000 * 2 ** (attempt - 1))
