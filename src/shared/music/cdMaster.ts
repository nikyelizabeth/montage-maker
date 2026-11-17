/**
 * Audio CD mastering model (pure): album sequencing, CD frame math, Red Book checks, the image layout a writer
 * streams, and the CUE sheet / PQ sheet text of that layout.
 *
 * Units: every position and length is in SAMPLES at 44 100 Hz (one sample = one stereo sample pair). A CD frame
 * (sector) is 1/75 s = 588 samples = 2352 bytes of 16-bit stereo PCM. Every index mark (INDEX 00 / INDEX 01) lands
 * on a CD frame boundary because the layout starts each track's audio on a frame boundary (the previous audio is
 * padded with < 588 samples of silence, about 13 ms) and rounds gaps to whole frames.
 *
 * The DDP 2.0 image writer is deferred (planning/roadmap/DEFERRED-FEATURES.md, licence of the specification). The
 * licence-free delivery is BIN (raw little-endian 16-bit stereo, whole sectors) + CUE + PQ sheet + MD5; a DDP writer
 * would reuse this layout unchanged.
 */
import { ISRC_PATTERN } from '../audioRender'

export const CD_SAMPLE_RATE = 44100
export const CD_CHANNELS = 2
export const CD_BITS = 16
export const CD_FRAMES_PER_SECOND = 75
/** Samples per CD frame (44 100 / 75). */
export const CD_FRAME_SAMPLES = 588
/** Bytes per CD frame: 588 samples x 2 channels x 2 bytes. */
export const CD_SECTOR_BYTES = 2352
export const CD_MAX_TRACKS = 99
/** Red Book minimum track length (index 01 to the next track): 4 s. */
export const CD_MIN_TRACK_FRAMES = 4 * CD_FRAMES_PER_SECOND
/** The first track's pregap (index 00 .. index 01) is at least 2 s. */
export const CD_MIN_FIRST_PREGAP_FRAMES = 2 * CD_FRAMES_PER_SECOND
/** 74 minutes: plays on every disc and player. Longer programmes get a warning. */
export const CD_SAFE_PROGRAM_FRAMES = 74 * 60 * CD_FRAMES_PER_SECOND
/** 79:57:74, the longest programme an 80-minute disc holds (lead-out needs the rest). */
export const CD_MAX_PROGRAM_FRAMES = (79 * 60 + 57) * CD_FRAMES_PER_SECOND + 74
/** Longest gap (silence before a track) accepted: 10 s. */
export const CD_MAX_GAP_SECONDS = 10
/** Longest crossfade accepted: 10 s. */
export const CD_MAX_CROSSFADE_SECONDS = 10
/** CD-Text field limit used here (titles, performer, songwriter). */
export const CD_TEXT_MAX = 80

export interface CdTrack {
  title: string
  performer?: string
  songwriter?: string
  /** 12 characters, stored form (see ISRC_PATTERN). */
  isrc?: string
  /** Audio length of the track's source in samples at 44.1 kHz. */
  lengthSamples: number
  /** Silence before this track (index 00 .. index 01), seconds. Track 1: at least 2 s (raised automatically). */
  gapSeconds?: number
  /** Overlap with the previous track, seconds (track 2 onwards). A crossfade replaces the gap. */
  crossfadeSeconds?: number
}

export interface CdAlbum {
  title: string
  performer?: string
  songwriter?: string
  /** UPC (12 digits) or EAN-13 (13 digits); stored as 13 digits in the CUE CATALOG line. */
  upc?: string
  /** Optional audio hidden in track 1's pregap (before index 01), samples at 44.1 kHz. */
  hiddenPregapSamples?: number
  tracks: CdTrack[]
}

export interface CdTrackLayout {
  number: number
  /** Index 00 (start of the gap) when the track has a gap; null when it starts straight at index 01. */
  index00: number | null
  /** Index 01: the track start a player jumps to; equals the first sample of the track's audio. */
  index01: number
  /** First sample after this track's audio (crossfade tails reach past the next track's index 01). */
  audioEnd: number
  /** Samples from index 01 to the next track's first index (or the programme end). */
  playSamples: number
  /** Overlap with the previous track in samples (0 when none). */
  crossfadeSamples: number
}

export interface CdLayout {
  hiddenPregapSamples: number
  tracks: CdTrackLayout[]
  /** Programme length in samples, a whole number of CD frames. */
  totalSamples: number
}

export type CdSegment =
  | { kind: 'silence'; samples: number }
  /** Copy `samples` samples of the source (-1 = hidden pregap audio, else track index) starting at `from`. */
  | { kind: 'audio'; source: number; from: number; samples: number }
  /** Crossfade: the outgoing track `a` (from `aFrom`) fades out while track `b` (from `bFrom`) fades in. */
  | { kind: 'crossfade'; a: number; aFrom: number; b: number; bFrom: number; samples: number; fadeAt: number; fadeLength: number }

export interface CdIssue {
  level: 'error' | 'warning'
  code: string
  message: string
  /** 1-based track number when the issue belongs to one track. */
  track?: number
}

const toSamples = (seconds: number | undefined): number => Math.round(Math.max(0, Number.isFinite(seconds) ? (seconds as number) : 0) * CD_SAMPLE_RATE)
const ceilFrame = (samples: number): number => Math.ceil(samples / CD_FRAME_SAMPLES) * CD_FRAME_SAMPLES
const floorFrame = (samples: number): number => Math.floor(samples / CD_FRAME_SAMPLES) * CD_FRAME_SAMPLES

/** Samples to CD frames (75 per second), rounded down. */
export const samplesToCdFrames = (samples: number): number => Math.floor(samples / CD_FRAME_SAMPLES)

/** CD frames to "mm:ss:ff" (minutes are not wrapped at 60, as in CUE sheets). */
export function formatMsf(frames: number): string {
  const f = Math.max(0, Math.floor(frames))
  const mm = Math.floor(f / (60 * CD_FRAMES_PER_SECOND))
  const ss = Math.floor(f / CD_FRAMES_PER_SECOND) % 60
  const ff = f % CD_FRAMES_PER_SECOND
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}:${String(ff).padStart(2, '0')}`
}

/** "mm:ss:ff" to CD frames; null when malformed (seconds >= 60 or frames >= 75). */
export function parseMsf(text: string): number | null {
  const m = /^(\d{1,3}):(\d{2}):(\d{2})$/.exec(text.trim())
  if (!m) return null
  const [mm, ss, ff] = [Number(m[1]), Number(m[2]), Number(m[3])]
  if (ss >= 60 || ff >= CD_FRAMES_PER_SECOND) return null
  return (mm * 60 + ss) * CD_FRAMES_PER_SECOND + ff
}

/** UPC-A (12 digits) or EAN-13 (13 digits) with a valid check digit, as the 13-digit form; null when invalid. */
export function normalizeUpc(raw: string): string | null {
  const d = raw.replace(/[-\s]/g, '')
  if (!/^\d{12,13}$/.test(d)) return null
  const ean = d.length === 12 ? `0${d}` : d
  let sum = 0
  for (let i = 0; i < 12; i++) sum += Number(ean[i]) * (i % 2 === 0 ? 1 : 3)
  return (10 - (sum % 10)) % 10 === Number(ean[12]) ? ean : null
}

/**
 * Lays out the album as one programme. Track 1: index 00 at 0 (hidden audio there, if any), index 01 after the
 * pregap (>= 2 s, raised to hold the hidden audio). Each later track either starts after a gap (index 00 at the start
 * of the gap) or overlaps the previous one by its crossfade; its audio always starts on a frame boundary.
 */
export function layoutCdAlbum(album: CdAlbum): CdLayout {
  const hidden = Math.max(0, Math.floor(album.hiddenPregapSamples ?? 0))
  const tracks: CdTrackLayout[] = []
  let prevEnd = 0
  album.tracks.forEach((t, i) => {
    const length = Math.max(0, Math.floor(t.lengthSamples))
    let index00: number | null
    let index01: number
    let crossfade = 0
    if (i === 0) {
      const pregap = Math.max(CD_MIN_FIRST_PREGAP_FRAMES * CD_FRAME_SAMPLES, ceilFrame(hidden), ceilFrame(toSamples(t.gapSeconds)))
      index00 = 0
      index01 = pregap
    } else {
      const wantFade = Math.min(toSamples(t.crossfadeSeconds), toSamples(CD_MAX_CROSSFADE_SECONDS))
      const prev = tracks[i - 1]!
      if (wantFade > 0) {
        // Start on the frame boundary at or before (previous end - fade). Bounds: only two tracks ever overlap (start
        // after all audio before the previous track), the overlap is no longer than this track, and the previous
        // track keeps at least one frame of its own.
        const beforePrev = i >= 2 ? Math.max(...tracks.slice(0, i - 1).map((x) => x.audioEnd)) : 0
        index01 = Math.max(floorFrame(prev.audioEnd - wantFade), prev.index01 + CD_FRAME_SAMPLES, ceilFrame(beforePrev), ceilFrame(prev.audioEnd - length))
        index01 = Math.min(index01, ceilFrame(prevEnd))
        crossfade = Math.max(0, prev.audioEnd - index01)
        index00 = null
      } else {
        const gap = ceilFrame(Math.min(toSamples(t.gapSeconds), toSamples(CD_MAX_GAP_SECONDS)))
        const start = ceilFrame(prevEnd)
        index00 = gap > 0 ? start : null
        index01 = start + gap
      }
    }
    tracks.push({ number: i + 1, index00, index01, audioEnd: index01 + length, playSamples: 0, crossfadeSamples: crossfade })
    prevEnd = Math.max(prevEnd, index01 + length)
  })
  const totalSamples = ceilFrame(Math.max(prevEnd, hidden))
  tracks.forEach((t, i) => {
    const next = tracks[i + 1]
    t.playSamples = (next ? (next.index00 ?? next.index01) : totalSamples) - t.index01
  })
  return { hiddenPregapSamples: hidden, tracks, totalSamples }
}

/**
 * The programme as consecutive segments a writer streams in order (silence, plain audio, crossfades). The segment
 * lengths add up to `layout.totalSamples`.
 */
export function cdImageSegments(layout: CdLayout): CdSegment[] {
  const out: CdSegment[] = []
  const push = (s: CdSegment): void => {
    if (s.samples <= 0) return
    const last = out[out.length - 1]
    if (s.kind === 'silence' && last?.kind === 'silence') last.samples += s.samples
    else out.push(s)
  }
  let at = 0
  if (layout.hiddenPregapSamples > 0) {
    push({ kind: 'audio', source: -1, from: 0, samples: layout.hiddenPregapSamples })
    at = layout.hiddenPregapSamples
  }
  layout.tracks.forEach((t, i) => {
    const next = layout.tracks[i + 1]
    push({ kind: 'silence', samples: t.index01 - at })
    // Head of this track already written inside the crossfade with the previous one.
    let from = t.crossfadeSamples
    at = t.index01 + from
    const fadeOut = next && next.crossfadeSamples > 0 ? next.index01 : t.audioEnd
    push({ kind: 'audio', source: i, from, samples: fadeOut - at })
    from += Math.max(0, fadeOut - at)
    at = Math.max(at, fadeOut)
    if (next && next.crossfadeSamples > 0) {
      // Overlap region [next.index01, t.audioEnd): layout guarantees it equals next.crossfadeSamples.
      const len = next.crossfadeSamples
      push({ kind: 'crossfade', a: i, aFrom: from, b: i + 1, bFrom: 0, samples: len, fadeAt: 0, fadeLength: len })
      at += len
    }
  })
  push({ kind: 'silence', samples: layout.totalSamples - at })
  return out
}

/**
 * Equal-gain linear crossfade of interleaved 16-bit stereo blocks: out = a * (1 - g) + b * g with g rising from
 * `fadeAt / fadeLength` across the block; clamped to 16 bits. Exact sample values are kept at g = 0.
 */
export function mixCrossfade(a: Int16Array, b: Int16Array, fadeAt: number, fadeLength: number): Int16Array {
  const n = Math.min(a.length, b.length) >> 1
  const out = new Int16Array(n * 2)
  for (let s = 0; s < n; s++) {
    const g = fadeLength > 0 ? (fadeAt + s) / fadeLength : 1
    for (let c = 0; c < 2; c++) {
      const v = Math.round(a[s * 2 + c]! * (1 - g) + b[s * 2 + c]! * g)
      out[s * 2 + c] = v > 32767 ? 32767 : v < -32768 ? -32768 : v
    }
  }
  return out
}

const CD_TEXT_OK = /^[\x20-\x7e\xa0-\xff]*$/

function textIssue(label: string, v: string | undefined, track?: number): CdIssue | null {
  if (v === undefined || v === '') return null
  if (v.length > CD_TEXT_MAX) return { level: 'error', code: 'cdtext-length', message: `${label} is longer than ${CD_TEXT_MAX} characters.`, track }
  if (!CD_TEXT_OK.test(v)) return { level: 'warning', code: 'cdtext-chars', message: `${label} has characters CD-Text cannot hold; they become "?".`, track }
  return null
}

export interface CdSourceFormat { sampleRate: number; channels: number; bits: number }

/**
 * Red Book checks of the album and its layout: 1..99 tracks, tracks >= 4 s, programme <= 79:57:74 (warning past
 * 74 min), first pregap >= 2 s, ISRC and UPC/EAN form, duplicate ISRCs, CD-Text limits, and (when given) the source
 * format 44.1 kHz / 16-bit / stereo (render the mix at 16-bit with dither first).
 */
export function checkRedBook(album: CdAlbum, sources?: ReadonlyArray<CdSourceFormat | null>): CdIssue[] {
  const issues: CdIssue[] = []
  const n = album.tracks.length
  if (n === 0) issues.push({ level: 'error', code: 'no-tracks', message: 'Add at least one track.' })
  if (n > CD_MAX_TRACKS) issues.push({ level: 'error', code: 'too-many-tracks', message: `An audio CD holds at most ${CD_MAX_TRACKS} tracks.` })
  if (album.upc && !normalizeUpc(album.upc)) issues.push({ level: 'error', code: 'upc', message: 'The UPC/EAN must be 12 or 13 digits with a valid check digit.' })
  for (const [label, v] of [['Album title', album.title], ['Album performer', album.performer], ['Album songwriter', album.songwriter]] as const) {
    const t = textIssue(label, v)
    if (t) issues.push(t)
  }
  const layout = layoutCdAlbum(album)
  const seen = new Map<string, number>()
  album.tracks.forEach((t, i) => {
    const no = i + 1
    const l = layout.tracks[i]!
    if (samplesToCdFrames(l.playSamples) < CD_MIN_TRACK_FRAMES) issues.push({ level: 'error', code: 'track-short', message: `Track ${no} is shorter than 4 seconds.`, track: no })
    if (t.isrc) {
      if (!ISRC_PATTERN.test(t.isrc)) issues.push({ level: 'error', code: 'isrc', message: `Track ${no}: the ISRC must be 12 characters, like GB-ABC-26-00001.`, track: no })
      const prev = seen.get(t.isrc)
      if (prev !== undefined) issues.push({ level: 'warning', code: 'isrc-duplicate', message: `Track ${no} has the same ISRC as track ${prev}.`, track: no })
      else seen.set(t.isrc, no)
    }
    for (const [label, v] of [['Title', t.title], ['Performer', t.performer], ['Songwriter', t.songwriter]] as const) {
      const ti = textIssue(`Track ${no} ${label.toLowerCase()}`, v, no)
      if (ti) issues.push(ti)
    }
    if (i > 0 && (t.crossfadeSeconds ?? 0) > 0 && (t.gapSeconds ?? 0) > 0) issues.push({ level: 'warning', code: 'gap-and-fade', message: `Track ${no} has a crossfade, so its gap is ignored.`, track: no })
    const src = sources?.[i]
    if (src && (src.sampleRate !== CD_SAMPLE_RATE || src.bits !== CD_BITS || src.channels !== CD_CHANNELS)) {
      issues.push({ level: 'error', code: 'format', message: `Track ${no} must be 44.1 kHz, 16-bit stereo. Render it at 16-bit with dither first.`, track: no })
    }
  })
  const total = samplesToCdFrames(layout.totalSamples)
  if (total > CD_MAX_PROGRAM_FRAMES) issues.push({ level: 'error', code: 'too-long', message: `The album is ${formatMsf(total)} long; a CD holds at most 79:57:74.` })
  else if (total > CD_SAFE_PROGRAM_FRAMES) issues.push({ level: 'warning', code: 'long', message: `The album is longer than 74 minutes; it needs an 80-minute disc and some players may not read the end.` })
  return issues
}

const cueText = (v: string): string => `"${v.replace(/"/g, "'").replace(/[\r\n\t]/g, ' ').slice(0, CD_TEXT_MAX)}"`

/**
 * CUE sheet for one image file. `fileType` BINARY = raw little-endian 16-bit stereo (the BIN image), WAVE = the same
 * programme as one WAV file. Index times are relative to the start of the file.
 */
export function cueSheet(album: CdAlbum, layout: CdLayout, fileName: string, fileType: 'BINARY' | 'WAVE'): string {
  const lines: string[] = ['REM COMMENT "Montage Mirage CD master"']
  const upc = album.upc ? normalizeUpc(album.upc) : null
  if (upc) lines.push(`CATALOG ${upc}`)
  if (album.performer) lines.push(`PERFORMER ${cueText(album.performer)}`)
  if (album.songwriter) lines.push(`SONGWRITER ${cueText(album.songwriter)}`)
  lines.push(`TITLE ${cueText(album.title)}`)
  lines.push(`FILE ${cueText(fileName)} ${fileType}`)
  album.tracks.forEach((t, i) => {
    const l = layout.tracks[i]!
    lines.push(`  TRACK ${String(l.number).padStart(2, '0')} AUDIO`)
    lines.push(`    TITLE ${cueText(t.title)}`)
    if (t.performer) lines.push(`    PERFORMER ${cueText(t.performer)}`)
    if (t.songwriter) lines.push(`    SONGWRITER ${cueText(t.songwriter)}`)
    if (t.isrc && ISRC_PATTERN.test(t.isrc)) lines.push(`    ISRC ${t.isrc}`)
    if (l.index00 !== null) lines.push(`    INDEX 00 ${formatMsf(samplesToCdFrames(l.index00))}`)
    lines.push(`    INDEX 01 ${formatMsf(samplesToCdFrames(l.index01))}`)
  })
  return `${lines.join('\r\n')}\r\n`
}

/** Plain-text PQ sheet: one row per index with absolute start, track length, ISRC and title; totals and UPC. */
export function pqSheet(album: CdAlbum, layout: CdLayout): string {
  const upc = album.upc ? normalizeUpc(album.upc) : null
  const rows: string[] = [
    `PQ sheet: ${album.title}`,
    album.performer ? `Performer: ${album.performer}` : '',
    `UPC/EAN: ${upc ?? '-'}`,
    `Tracks: ${layout.tracks.length}   Total: ${formatMsf(samplesToCdFrames(layout.totalSamples))}`,
    '',
    'Track  Index  Start      Length     ISRC          Title'
  ].filter((r, i) => i !== 1 || r !== '')
  album.tracks.forEach((t, i) => {
    const l = layout.tracks[i]!
    const no = String(l.number).padStart(2, '0')
    if (l.index00 !== null) rows.push(`${no}     00     ${formatMsf(samplesToCdFrames(l.index00))}   ${formatMsf(samplesToCdFrames(l.index01 - l.index00))}   ${''.padEnd(12)}  (gap)`)
    rows.push(`${no}     01     ${formatMsf(samplesToCdFrames(l.index01))}   ${formatMsf(samplesToCdFrames(l.playSamples))}   ${(t.isrc ?? '-').padEnd(12)}  ${t.title}`)
  })
  rows.push(`--     AA     ${formatMsf(samplesToCdFrames(layout.totalSamples))}   (lead-out)`)
  return `${rows.join('\r\n')}\r\n`
}

export interface ParsedCueTrack { number: number; index00: number | null; index01: number; isrc?: string; title?: string }
export interface ParsedCue { catalog?: string; title?: string; file?: string; fileType?: string; tracks: ParsedCueTrack[] }

/** Reads back a CUE sheet (the subset `cueSheet` writes); index values in CD frames. Unknown lines are ignored. */
export function parseCueSheet(text: string): ParsedCue {
  const out: ParsedCue = { tracks: [] }
  let cur: ParsedCueTrack | null = null
  const unq = (s: string): string => s.trim().replace(/^"(.*)"$/, '$1')
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    const [cmd, ...rest] = line.split(/\s+/)
    const arg = line.slice((cmd ?? '').length).trim()
    switch (cmd) {
      case 'CATALOG': out.catalog = arg; break
      case 'TITLE': if (cur) cur.title = unq(arg); else out.title = unq(arg); break
      case 'FILE': {
        const m = /^"(.*)"\s+(\w+)$/.exec(arg) ?? /^(\S+)\s+(\w+)$/.exec(arg)
        if (m) { out.file = m[1]; out.fileType = m[2] }
        break
      }
      case 'TRACK': cur = { number: Number(rest[0]), index00: null, index01: -1 }; out.tracks.push(cur); break
      case 'ISRC': if (cur) cur.isrc = arg; break
      case 'INDEX': {
        const f = parseMsf(rest[1] ?? '')
        if (cur && f !== null) { if (Number(rest[0]) === 0) cur.index00 = f; else if (Number(rest[0]) === 1) cur.index01 = f }
        break
      }
    }
  }
  return out
}
