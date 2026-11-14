/**
 * Arrangement edit modes (Shuffle / Slip / Spot / Grid): session view state that
 * changes how clip drag, trim, drop and delete commit. Control plane only — never
 * on the audio thread. Patent-safe industry-standard modes; no Elastic/Warp and no
 * magnetic cross-track timeline.
 */

import type { SnapGrid } from './snap'
import type { MusicClip, MusicCommand, MusicSection, MusicTrack } from './model'

/** Named edit mode. Default Grid matches today's snap-aware move/trim. */
export type EditMode = 'shuffle' | 'slip' | 'spot' | 'grid'

export const EDIT_MODES: readonly EditMode[] = ['grid', 'slip', 'shuffle', 'spot'] as const

export const EDIT_MODE_KEY = 'mm.music.editMode'

export const EDIT_MODE_LABELS: Record<EditMode, string> = {
  grid: 'Grid',
  slip: 'Slip',
  shuffle: 'Shuffle',
  spot: 'Spot'
}

/** Short toolbar / help blurb (no third-party product names). */
export const EDIT_MODE_HINTS: Record<EditMode, string> = {
  grid: 'Move and trim snap to the Snap setting; delete leaves a gap.',
  slip: 'Drag the clip body to slide source audio under a fixed timeline box.',
  shuffle: 'Move or delete closes the gap on the same track (later clips shift).',
  spot: 'Place the clip start at a time you enter (dialog or Spot field).'
}

export function parseEditMode(v: unknown): EditMode {
  return v === 'shuffle' || v === 'slip' || v === 'spot' || v === 'grid' ? v : 'grid'
}

/** Effective snap for a drag/drop under the mode. Spot ignores the toolbar snap. */
export function snapGridForEditMode(mode: EditMode, toolbar: SnapGrid): SnapGrid {
  if (mode === 'spot') return 'off'
  if (mode === 'grid' && toolbar === 'off') return 'beat'
  return toolbar
}

export type EditModeGesture = 'dragBody' | 'trim' | 'drop' | 'delete'

/**
 * Behaviour matrix row: what a gesture does in each mode.
 * Values are stable ids for tests and the report table.
 */
export type EditModeAction =
  | 'move-snapped'
  | 'move-free'
  | 'move-ripple'
  | 'slip-source'
  | 'spot-time'
  | 'trim-snapped'
  | 'trim-free'
  | 'drop-snapped'
  | 'drop-free'
  | 'drop-ripple'
  | 'drop-spot'
  | 'delete-gap'
  | 'delete-ripple'

export function editModeAction(mode: EditMode, gesture: EditModeGesture): EditModeAction {
  if (gesture === 'dragBody') {
    if (mode === 'slip') return 'slip-source'
    if (mode === 'spot') return 'spot-time'
    if (mode === 'shuffle') return 'move-ripple'
    return 'move-snapped'
  }
  if (gesture === 'trim') {
    if (mode === 'spot' || mode === 'slip') return 'trim-free'
    return 'trim-snapped'
  }
  if (gesture === 'drop') {
    if (mode === 'spot') return 'drop-spot'
    if (mode === 'shuffle') return 'drop-ripple'
    if (mode === 'slip') return 'drop-free'
    return 'drop-snapped'
  }
  // delete
  return mode === 'shuffle' ? 'delete-ripple' : 'delete-gap'
}

/** Body drag in Slip mode: timeline start/length fixed; sourceStart follows delta (samples). */
export function slipSourceByDelta(clip: { sourceStart: number }, deltaSamples: number, sourceSamples?: number): number {
  const next = Math.max(0, Math.round(clip.sourceStart + deltaSamples))
  if (sourceSamples !== undefined && Number.isFinite(sourceSamples)) {
    return Math.min(next, Math.max(0, Math.floor(sourceSamples)))
  }
  return next
}

function trackOfClip(section: MusicSection, clipId: string): { track: MusicTrack; clip: MusicClip; index: number } | null {
  for (const track of section.tracks) {
    const clips = track.clips ?? []
    const index = clips.findIndex((c) => c.id === clipId)
    if (index >= 0) return { track, clip: clips[index]!, index }
  }
  return null
}

/**
 * Same-track ripple: every clip that starts at or after `fromSample` (excluding
 * `excludeIds`) shifts by `deltaSamples`. Explicit moveClip batch — not magnetic.
 */
export function planRippleMoves(
  section: MusicSection,
  trackId: string,
  fromSample: number,
  deltaSamples: number,
  excludeIds: ReadonlySet<string> = new Set()
): Extract<MusicCommand, { op: 'moveClip' }>[] {
  if (deltaSamples === 0) return []
  const track = section.tracks.find((t) => t.id === trackId)
  if (!track?.clips?.length) return []
  const out: Extract<MusicCommand, { op: 'moveClip' }>[] = []
  for (const c of track.clips) {
    if (excludeIds.has(c.id)) continue
    if (c.start < fromSample) continue
    out.push({ op: 'moveClip', id: c.id, start: Math.max(0, c.start + deltaSamples) })
  }
  return out
}

/** Shuffle delete: remove clips then close the gap on each affected track (one undo batch). */
export function planShuffleRemove(section: MusicSection, clipIds: readonly string[]): MusicCommand {
  const unique = [...new Set(clipIds.filter(Boolean))]
  if (!unique.length) return { op: 'removeClip', id: clipIds[0] ?? '' }

  // Per track: remove selected clips earliest-first, cascading ripple from each gap.
  type Rem = { id: string; start: number; length: number; trackId: string }
  const rem: Rem[] = []
  for (const id of unique) {
    const loc = trackOfClip(section, id)
    if (!loc) continue
    rem.push({ id, start: loc.clip.start, length: loc.clip.length, trackId: loc.track.id })
  }
  if (!rem.length) return { op: 'removeClip', id: unique[0]! }

  const commands: MusicCommand[] = rem.map((r) => ({ op: 'removeClip' as const, id: r.id }))
  const byTrack = new Map<string, Rem[]>()
  for (const r of rem) {
    const list = byTrack.get(r.trackId) ?? []
    list.push(r)
    byTrack.set(r.trackId, list)
  }

  const excluded = new Set(unique)
  for (const [trackId, list] of byTrack) {
    list.sort((a, b) => a.start - b.start)
    const track = section.tracks.find((t) => t.id === trackId)
    if (!track?.clips) continue
    for (const c of track.clips) {
      if (excluded.has(c.id)) continue
      let delta = 0
      for (const r of list) {
        if (c.start >= r.start + r.length) delta -= r.length
      }
      if (delta !== 0) commands.push({ op: 'moveClip', id: c.id, start: Math.max(0, c.start + delta) })
    }
  }

  if (commands.length === 1) return commands[0]!
  return { op: 'batch', label: 'Shuffle delete', commands }
}

/**
 * Shuffle move on the same track: place the clip at `newStart`, close the hole
 * at the old range and open space at the new range (same-track only).
 * Cross-track moves stay a plain moveClip (no ripple).
 */
export function planShuffleMove(
  section: MusicSection,
  clipId: string,
  newStart: number,
  trackId?: string
): MusicCommand {
  const loc = trackOfClip(section, clipId)
  if (!loc) return { op: 'moveClip', id: clipId, start: newStart, ...(trackId ? { trackId } : {}) }
  if (trackId && trackId !== loc.track.id) {
    return { op: 'moveClip', id: clipId, start: newStart, trackId }
  }
  const oldStart = loc.clip.start
  const len = loc.clip.length
  const dest = Math.max(0, Math.round(newStart))
  if (dest === oldStart) return { op: 'moveClip', id: clipId, start: dest }

  // Final starts from the original timeline: remove from old slot, insert at dest.
  const finals = new Map<string, number>()
  finals.set(clipId, dest)
  for (const c of loc.track.clips ?? []) {
    if (c.id === clipId) continue
    let start = c.start
    if (c.start >= oldStart + len) start -= len
    if (start >= dest) start += len
    if (start !== c.start) finals.set(c.id, Math.max(0, start))
  }
  const cleaned: MusicCommand[] = [...finals.entries()].map(([id, start]) => ({ op: 'moveClip' as const, id, start }))
  if (cleaned.length === 1) return cleaned[0]!
  return { op: 'batch', label: 'Shuffle move', commands: cleaned }
}

/** Spot: clip start becomes `spotSample` (clamped ≥ 0). */
export function planSpotMove(clipId: string, spotSample: number, trackId?: string): MusicCommand {
  return {
    op: 'moveClip',
    id: clipId,
    start: Math.max(0, Math.round(spotSample)),
    ...(trackId ? { trackId } : {})
  }
}

/** Parse a Spot time field: bars.beats, seconds, or plain sample count. */
export function parseSpotTime(text: string, sr: number, samplesPerBeat?: number): number | null {
  const t = text.trim().toLowerCase()
  if (!t) return null
  if (/^\d+$/.test(t)) return Math.max(0, parseInt(t, 10))
  const sec = t.match(/^(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?$/)
  if (sec) return Math.max(0, Math.round(parseFloat(sec[1]!) * sr))
  const mmss = t.match(/^(\d+):(\d{1,2}(?:\.\d+)?)$/)
  if (mmss) {
    const m = parseInt(mmss[1]!, 10)
    const s = parseFloat(mmss[2]!)
    if (s >= 60) return null
    return Math.max(0, Math.round((m * 60 + s) * sr))
  }
  const barBeat = t.match(/^(\d+)\.(\d+)$/)
  if (barBeat && samplesPerBeat && samplesPerBeat > 0) {
    const bar = parseInt(barBeat[1]!, 10)
    const beat = parseInt(barBeat[2]!, 10)
    if (bar < 1 || beat < 1) return null
    // Approximate: bar 1 beat 1 = 0; each bar has 4 beats unless caller passes map-aware conversion.
    const beatsFromStart = (bar - 1) * 4 + (beat - 1)
    return Math.max(0, Math.round(beatsFromStart * samplesPerBeat))
  }
  return null
}

// ---- session store (view state; not part of the project file) ----

let current: EditMode | null = null
const listeners = new Set<() => void>()

export function getEditMode(): EditMode {
  if (current === null) {
    try {
      current = parseEditMode(typeof localStorage !== 'undefined' ? localStorage.getItem(EDIT_MODE_KEY) : null)
    } catch {
      current = 'grid'
    }
  }
  return current
}

export function setEditMode(m: EditMode): void {
  const next = parseEditMode(m)
  if (next === current) return
  current = next
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(EDIT_MODE_KEY, next)
  } catch {
    /* view state only */
  }
  listeners.forEach((l) => l())
}

export function subscribeEditMode(l: () => void): () => void {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** Test helper: reset store without touching production callers. */
export function resetEditModeForTests(mode: EditMode = 'grid'): void {
  current = mode
  listeners.clear()
}
