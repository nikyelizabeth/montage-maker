/**
 * POST-delivery: post-production cue sheets for sound design and music (see docs/spec/audio-post-cue-sheets.md).
 *
 * A list of cues (what plays, when, where it came from, its licence and attribution) with a CSV and a plain-text export.
 * This is NOT the CD Red Book cue sheet in `cdMaster.ts` and never imports it. Rights fields hold only what the user entered:
 * a blank stays blank, nothing is guessed or marked "cleared". Every CSV cell goes through the markers formula-injection guard.
 *
 * Pure TS, no I/O. Writing the file is the caller's job; a protected project must use its sealed export path, never a plain write.
 */
import { csvCell } from '../montage/markers'
import { framesToTimecode, type Fps } from './timebase'

export class PostCueError extends Error {}

export const CUE_CAPS = { cues: 5000, text: 200, notes: 1000 } as const
export const CUE_KINDS = ['music', 'sfx', 'dialogue', 'other'] as const
export type CueKind = (typeof CUE_KINDS)[number]
export const CUE_KIND_LABEL: Record<CueKind, string> = { music: 'Music', sfx: 'Sound effect', dialogue: 'Dialogue', other: 'Other' }

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1e7

export interface PostCue {
  id: string
  title: string
  kind: CueKind
  /** Seconds on the project timeline. */
  inSec: number
  /** Seconds; at or after `inSec`. */
  outSec: number
  /** Character or speaker (dialogue) or the source file / library item name. */
  source?: string
  composer?: string
  /** Licence name exactly as the user knows it (blank when unknown). */
  licence?: string
  attribution?: string
  notes?: string
  [unknown: string]: unknown
}
export interface PostCueSheet {
  title?: string
  cues: PostCue[]
  [unknown: string]: unknown
}

const optText = (v: unknown, what: string, max: number): string | undefined => {
  if (v === undefined || v === null || v === '') return undefined
  if (typeof v !== 'string') throw new PostCueError(`${what} must be text`)
  if (v.length > max) throw new PostCueError(`${what} is longer than ${max} characters`)
  return v
}

/** Validates one cue and returns it (unknown keys kept). Throws `PostCueError` with a plain message. */
export function parsePostCue(v: unknown): PostCue {
  if (!isObj(v)) throw new PostCueError('A cue must be an object')
  if (typeof v.id !== 'string' || !ID_RE.test(v.id)) throw new PostCueError('A cue needs an id of letters, numbers, - or _')
  const title = optText(v.title, 'The cue title', CUE_CAPS.text)
  if (!title) throw new PostCueError('A cue needs a title')
  if (!(CUE_KINDS as readonly unknown[]).includes(v.kind)) throw new PostCueError('The cue kind is not valid')
  if (!isTime(v.inSec) || !isTime(v.outSec)) throw new PostCueError('A cue needs in and out times in seconds')
  if (v.outSec < v.inSec) throw new PostCueError('A cue cannot end before it starts')
  const out: PostCue = { ...v, id: v.id, title, kind: v.kind as CueKind, inSec: v.inSec, outSec: v.outSec }
  for (const [k, max] of [['source', CUE_CAPS.text], ['composer', CUE_CAPS.text], ['licence', CUE_CAPS.text], ['attribution', CUE_CAPS.text], ['notes', CUE_CAPS.notes]] as const) {
    const t = optText(v[k], `The cue ${k}`, max)
    if (t === undefined) delete out[k]
    else out[k] = t
  }
  return out
}

/** Validates a whole sheet (cap, unique ids). Throws `PostCueError`. */
export function parsePostCueSheet(v: unknown): PostCueSheet {
  if (!isObj(v)) throw new PostCueError('The cue sheet must be an object')
  if (!Array.isArray(v.cues)) throw new PostCueError('The cue sheet needs a list of cues')
  if (v.cues.length > CUE_CAPS.cues) throw new PostCueError(`A cue sheet holds at most ${CUE_CAPS.cues} cues`)
  const seen = new Set<string>()
  const cues = v.cues.map((c) => {
    const cue = parsePostCue(c)
    if (seen.has(cue.id)) throw new PostCueError('Two cues share an id')
    seen.add(cue.id)
    return cue
  })
  const title = optText(v.title, 'The sheet title', CUE_CAPS.text)
  const { title: _t, ...rest } = v
  void _t
  return { ...rest, ...(title ? { title } : {}), cues }
}

/** Cues in time order (in, then out, then id), without changing the input. */
export const sortedCues = (cues: readonly PostCue[]): PostCue[] => [...cues].sort((a, b) => a.inSec - b.inSec || a.outSec - b.outSec || a.id.localeCompare(b.id))

export interface CueExportOptions { fps?: Fps; dropFrame?: boolean }

const tc = (sec: number, o?: CueExportOptions): string => (o?.fps ? framesToTimecode(Math.max(0, Math.floor((sec * o.fps.num) / o.fps.den + 1e-9)), o.fps, o.dropFrame ?? false) : '')

const HEADER = ['#', 'Title', 'Type', 'In (s)', 'Out (s)', 'Duration (s)', 'In TC', 'Out TC', 'Source', 'Composer', 'Licence', 'Attribution', 'Notes']
const BOM = '﻿'

/** Excel-safe UTF-8 CSV (BOM + CRLF). Every text cell is formula-guarded; empty rights fields stay empty. */
export function postCueSheetCsv(sheet: PostCueSheet, opts?: CueExportOptions): string {
  const rows = [HEADER.join(',')]
  sortedCues(sheet.cues).forEach((c, i) => {
    rows.push([
      String(i + 1), csvCell(c.title), CUE_KIND_LABEL[c.kind], c.inSec.toFixed(3), c.outSec.toFixed(3), (c.outSec - c.inSec).toFixed(3),
      tc(c.inSec, opts), tc(c.outSec, opts), csvCell(c.source ?? ''), csvCell(c.composer ?? ''), csvCell(c.licence ?? ''), csvCell(c.attribution ?? ''), csvCell(c.notes ?? '')
    ].join(','))
  })
  return BOM + rows.join('\r\n') + '\r\n'
}

/** Plain-text list, one cue per line: `1. 0:12.500-0:20.000  Title [Type] (licence)`. */
export function postCueSheetText(sheet: PostCueSheet): string {
  const clock = (s: number): string => `${Math.floor(s / 60)}:${(s % 60).toFixed(3).padStart(6, '0')}`
  const lines = sortedCues(sheet.cues).map((c, i) => `${i + 1}. ${clock(c.inSec)}-${clock(c.outSec)}  ${c.title} [${CUE_KIND_LABEL[c.kind]}]${c.licence ? ` (${c.licence})` : ''}${c.attribution ? ` - ${c.attribution}` : ''}`)
  return (sheet.title ? `${sheet.title}\n` : '') + lines.join('\n') + (lines.length ? '\n' : '')
}

export const cueSheetFileName = (base: string, ext: 'csv' | 'txt'): string => `${base.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim().slice(0, 60) || 'Project'} - cue sheet.${ext}`
