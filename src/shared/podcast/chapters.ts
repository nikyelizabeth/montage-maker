// CA-podcast: chapter lines ("0:00 Intro") to timeline markers. Chapters are ordinary markers (exported as MP4/MKV chapters).
import { MARKER_NAME_MAX, MAX_MARKERS, MARKER_EPS, cleanMarkerText, sortedMarkers, youtubeChapterText, type Marker, type YoutubeChapterCheck } from '../montage/markers'

export interface ChapterLine {
  t: number
  name: string
}

export interface ParsedChapters {
  chapters: ChapterLine[]
  /** Lines that could not be read (1-based line numbers). */
  bad: number[]
}

const CLOCK = /^\s*(?:(\d{1,2}):)?(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\s+(.+?)\s*$/

/** Reads `m:ss Title` / `h:mm:ss Title` lines. Blank lines are skipped; unreadable ones are reported, never guessed. */
export function parseChapterLines(text: string): ParsedChapters {
  const chapters: ChapterLine[] = []
  const bad: number[] = []
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return
    const m = CLOCK.exec(line)
    if (!m) return void bad.push(i + 1)
    const [, h, mm, ss, frac, title] = m
    if (Number(ss) > 59) return void bad.push(i + 1)
    const t = Number(h ?? 0) * 3600 + Number(mm) * 60 + Number(ss) + (frac ? Number(`0.${frac}`) : 0)
    const name = cleanMarkerText(title, MARKER_NAME_MAX)
    if (!name) return void bad.push(i + 1)
    chapters.push({ t: Math.round(t * 1000) / 1000, name })
  })
  return { chapters: chapters.sort((a, b) => a.t - b.t), bad }
}

export interface ChapterCall {
  op: 'marker.add' | 'marker.set' | 'marker.remove'
  args: Record<string, unknown>
}

export interface ChapterPlan {
  calls: ChapterCall[]
  add: number
  rename: number
  /** Chapters whose time matched an existing marker with the same name. */
  same: number
  /** Texts the dialog shows before applying. */
  check: YoutubeChapterCheck
  error: string | null
}

/**
 * Preview of applying `wanted` to the project's markers. A chapter at the time of an existing marker (within 1 ms) renames it
 * (colour, note and range are kept); otherwise it adds a marker. Existing markers not in the list are left alone, never removed.
 */
export function planChapters(existing: readonly Marker[] | undefined, wanted: readonly ChapterLine[]): ChapterPlan {
  const have = sortedMarkers(existing)
  const calls: ChapterCall[] = []
  const after: Marker[] = have.map((m) => ({ ...m }))
  let add = 0
  let rename = 0
  let same = 0
  for (const w of wanted) {
    const hit = after.find((m) => Math.abs(m.t - w.t) < MARKER_EPS)
    if (hit) {
      if (hit.name === w.name) same++
      else {
        calls.push({ op: 'marker.set', args: { id: hit.id, name: w.name } })
        hit.name = w.name
        rename++
      }
    } else {
      calls.push({ op: 'marker.add', args: { t: w.t, name: w.name } })
      after.push({ id: `new${add}`, t: w.t, name: w.name, color: '' })
      add++
    }
  }
  const error = after.length > MAX_MARKERS ? `A project can have at most ${MAX_MARKERS} markers.` : null
  return { calls: error ? [] : calls, add, rename, same, check: youtubeChapterText(after), error }
}
