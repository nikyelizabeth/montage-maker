/**
 * Loop browser catalogue helpers (R14-loop-browser). Pure: tags, search, drag MIME contract, drop→clip plan.
 * Host UI mounts the renderer `loopBrowser` panel; Arrangement already accepts `application/x-mm-assets` drops.
 */

import { nextAudioTrackName, pickImportTrack } from './importTarget'
import {
  applyMusicCommand,
  emptyMusicSection,
  type MusicCommand,
  type MusicSection
} from './model'
import type { MusicSource } from './sources'

/** Must match renderer `ASSET_DRAG` so drops land on Arrangement / sampler targets. */
export const LOOP_BROWSER_ASSET_MIME = 'application/x-mm-assets'

export interface LoopEntry {
  /** Stable id (Library asset id or pack-relative key). */
  id: string
  title: string
  /** Absolute path or `mmlib:` reference — never raw protected bytes. */
  src: string
  tags: string[]
  /** Optional pack id when the loop comes from an installed sound pack. */
  packId?: string
  /** Seconds when known. */
  durationSec?: number
  bpm?: number
  licenceId?: string
}

export interface LoopBrowserQuery {
  words: string
  /** Exact tag match (case-insensitive); null = all tags. */
  tag: string | null
  /** When non-empty, entry must include every selected tag (case-insensitive). */
  tags: string[]
}

export const DEFAULT_LOOP_QUERY: LoopBrowserQuery = { words: '', tag: null, tags: [] }

const norm = (s: string): string => s.trim().toLowerCase()

/** Sorted unique tags across the catalogue. */
export function loopBrowserTags(loops: readonly LoopEntry[]): string[] {
  const set = new Set<string>()
  for (const L of loops) for (const t of L.tags) {
    const n = norm(t)
    if (n) set.add(n)
  }
  return [...set].sort((a, b) => a.localeCompare(b))
}

/** Filter + A–Z title sort. Empty catalogue → []. */
export function queryLoopBrowser(loops: readonly LoopEntry[], q: LoopBrowserQuery = DEFAULT_LOOP_QUERY): LoopEntry[] {
  const words = norm(q.words)
  const tag = q.tag ? norm(q.tag) : null
  const need = q.tags.map(norm).filter(Boolean)
  const out = loops.filter((L) => {
    const tags = L.tags.map(norm)
    if (tag && !tags.includes(tag)) return false
    if (need.length && !need.every((t) => tags.includes(t))) return false
    if (!words) return true
    const hay = `${L.title} ${L.tags.join(' ')} ${L.packId ?? ''}`.toLowerCase()
    return hay.includes(words)
  })
  return out.slice().sort((a, b) => a.title.localeCompare(b.title))
}

/** Group by first tag alphabetically; untagged last (same idea as Library sample categories). */
export function groupLoopsByTag(loops: readonly LoopEntry[]): Array<{ label: string; items: LoopEntry[] }> {
  const map = new Map<string, LoopEntry[]>()
  for (const L of loops) {
    const first = L.tags.map(norm).filter(Boolean).sort((a, b) => a.localeCompare(b))[0] ?? 'Untagged'
    const list = map.get(first) ?? []
    list.push(L)
    map.set(first, list)
  }
  const labels = [...map.keys()].sort((a, b) => (a === 'Untagged' ? 1 : b === 'Untagged' ? -1 : a.localeCompare(b)))
  return labels.map((label) => ({ label, items: map.get(label)! }))
}

/** JSON payload written into `LOOP_BROWSER_ASSET_MIME` / `ASSET_DRAG`. */
export function loopBrowserDragIds(ids: readonly string[]): string[] {
  return [...new Set(ids.filter((id) => typeof id === 'string' && id.length > 0))]
}

export function encodeLoopBrowserDrag(ids: readonly string[]): string {
  return JSON.stringify(loopBrowserDragIds(ids))
}

export function decodeLoopBrowserDrag(raw: unknown): string[] {
  if (typeof raw === 'string') {
    try {
      return decodeLoopBrowserDrag(JSON.parse(raw) as unknown)
    } catch {
      return []
    }
  }
  if (!Array.isArray(raw)) return []
  return loopBrowserDragIds(raw.filter((x): x is string => typeof x === 'string'))
}

/** Resolve dragged ids to audio refs (path / mmlib). Non-audio or missing → skipped. */
export function loopRefsFromIds(
  raw: unknown,
  loops: readonly Pick<LoopEntry, 'id' | 'src'>[]
): string[] {
  const ids = decodeLoopBrowserDrag(raw)
  const byId = new Map(loops.map((L) => [L.id, L]))
  const out: string[] = []
  for (const id of ids) {
    const L = byId.get(id)
    if (!L?.src || out.includes(L.src)) continue
    out.push(L.src)
  }
  return out
}

export interface LoopImportProbe {
  ref: string
  name: string
  duration: number
  lengthSamples: number
  channels: number
  sourceRate: number | null
  start: number
}

export interface LoopDropPlanIds {
  trackId: string
  sourceId: string
  clipId: string
}

/**
 * Build MusicCommand(s) that place probed loop refs on the arrangement (add track when needed).
 * Pure integration seam for the Arrangement drop path; host supplies ids + probe results.
 */
export function planLoopDropCommands(
  section: MusicSection | null,
  items: readonly LoopImportProbe[],
  ids: () => LoopDropPlanIds
): MusicCommand[] {
  const cmds: MusicCommand[] = []
  let cur: MusicSection | null = section
  for (const it of items) {
    let track = pickImportTrack(cur, it.start, it.lengthSamples)
    if (!track) {
      const { trackId } = ids()
      const name = nextAudioTrackName(cur)
      cmds.push({ op: 'addTrack', id: trackId, name })
      // Apply locally so the next pick sees the new track.
      const base = cur ?? emptyMusicSection()
      const added = applyMusicCommand(base, { op: 'addTrack', id: trackId, name })
      cur = added.ok ? added.section : base
      track = { id: trackId, type: 'audio', name, gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }
    }
    const { sourceId, clipId } = ids()
    const source: MusicSource = {
      id: sourceId,
      ref: it.ref,
      name: it.name,
      duration: it.duration,
      channels: it.channels,
      sampleRate: it.sourceRate ?? (cur?.sampleRate ?? 48000)
    }
    const add: MusicCommand = {
      op: 'addClip',
      trackId: track.id,
      source,
      clip: {
        id: clipId,
        media: { kind: 'music', id: source.id },
        length: it.lengthSamples,
        start: it.start
      }
    }
    cmds.push(add)
    const applied = applyMusicCommand(cur ?? emptyMusicSection(), add)
    if (applied.ok) cur = applied.section
  }
  return cmds
}

/** Apply a drop plan to a music section (integration helper for tests + hosts). */
export function applyLoopDropPlan(section: MusicSection, commands: readonly MusicCommand[]): MusicSection {
  let cur = section
  for (const c of commands) {
    const r = applyMusicCommand(cur, c)
    if (!r.ok) throw new Error(r.reason)
    cur = r.section
  }
  return cur
}
