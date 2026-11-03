/**
 * Collapsed scenes on the timeline (spec 30). A collapsed scene keeps its place and length on the time
 * axis; its panel rows show one compact header (name, length, clip count) instead of the clips, and
 * the clips inside are not hit by the pointer. Pure helpers; the set of collapsed scene ids is view
 * state kept outside the project and its undo history.
 */
import type { Scene } from './montage/model'

export interface CollapsedSpan {
  id: string
  index: number
  from: number
  to: number
}

/** Collapsed scenes in time order (scenes are already in time order). */
export function collapsedSpans(scenes: readonly Scene[], ids: ReadonlySet<string>): CollapsedSpan[] {
  if (!ids.size) return []
  const out: CollapsedSpan[] = []
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i]
    if (ids.has(s.id) && s.duration > 0) out.push({ id: s.id, index: i, from: s.start, to: s.start + s.duration })
  }
  return out
}

/** The collapsed span holding time `t`, or null (binary search; spans do not overlap). */
export function spanAt(spans: readonly CollapsedSpan[], t: number): CollapsedSpan | null {
  let lo = 0
  let hi = spans.length - 1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const s = spans[mid]
    if (t < s.from) hi = mid - 1
    else if (t >= s.to) lo = mid + 1
    else return s
  }
  return null
}

/** Real clips in a scene (mirrors show another panel's lane and are not counted). */
export function clipCount(scene: Scene): number {
  let n = 0
  for (const p of scene.panels) if (p.mirrorOf === null) n += p.clips.length
  return n
}

/** "Name · 12.5s · 8 clips" */
export function collapsedHeader(name: string, duration: number, clips: number): string {
  const d = duration >= 60 ? `${Math.floor(duration / 60)}:${String(Math.round(duration % 60)).padStart(2, '0').replace(/^60$/, '59')}` : `${Math.round(duration * 10) / 10}s`
  return `${name} · ${d} · ${clips} clip${clips === 1 ? '' : 's'}`
}

/** Short stable key for a project path, so view state never stores the path itself. */
export function pathKey(path: string | null): string {
  if (!path) return ''
  let h = 2166136261
  for (let i = 0; i < path.length; i++) h = Math.imul(h ^ path.charCodeAt(i), 16777619) >>> 0
  return h.toString(36)
}

/** Ids that still name a scene (stale ids from a project that changed are dropped). */
export function liveIds(scenes: readonly Scene[], ids: ReadonlySet<string>): Set<string> {
  const out = new Set<string>()
  for (const s of scenes) if (ids.has(s.id)) out.add(s.id)
  return out
}
