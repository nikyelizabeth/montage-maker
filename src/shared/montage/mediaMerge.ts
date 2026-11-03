import { isProtectedPath } from '../library'
import type { Project } from '../types'
import type { Arrangement } from './model'

/**
 * Merging duplicate project media entries (`media.mergeDuplicates`).
 *
 * Media-id holder audit (E5): the only places that hold a `Project.media` id are `ClipInstance.sourceId`
 * (every clip of every panel of every scene) and the entry itself in `Project.media` (with its `panels`).
 * Overlays and backgrounds use `Project.layerMedia` ids, the music uses `Project.audio` ids, and the saved
 * effect picks are keyed by rule/scene ids, so none of those can point at a merged entry. View selections
 * are not project data.
 * Only project entries are changed; no file on disk is touched.
 */

export interface MergeGroup {
  keep: string
  remove: string[]
}

export interface MergeResult {
  /** Clips that now point at the kept entry. */
  clips: number
  /** Project entries taken out. */
  removed: number
}

const isProt = (p: string): boolean => isProtectedPath(p)

/** Why this merge is not allowed, or null. */
export function mergeRefusal(p: Pick<Project, 'media'>, g: MergeGroup): string | null {
  const keep = p.media.find((m) => m.id === g.keep)
  if (!keep) return 'The item to keep is not in this project.'
  if (!g.remove.length) return 'Nothing to merge.'
  if (new Set(g.remove).size !== g.remove.length) return 'The same item is listed twice.'
  for (const id of g.remove) {
    if (id === g.keep) return 'The item to keep cannot also be removed.'
    const m = p.media.find((x) => x.id === id)
    if (!m) return 'An item to merge is no longer in this project.'
    if (isProt(m.path) !== isProt(keep.path)) return 'A protected item and a plain one are never merged.'
  }
  return null
}

/** Ids of project media that some clip uses. */
export function usedMediaIds(a: Pick<Arrangement, 'scenes'>): Set<string> {
  const s = new Set<string>()
  for (const sc of a.scenes) for (const pn of sc.panels) for (const c of pn.clips) if (c.sourceId) s.add(c.sourceId)
  return s
}

/** The entry to keep by default: one that clips use, then the earliest in the project. */
export function defaultKeep(p: Pick<Project, 'media' | 'arrangement'>, ids: string[]): string {
  const used = usedMediaIds(p.arrangement)
  const order = new Map(p.media.map((m, i) => [m.id, i]))
  const rank = (id: string): number => order.get(id) ?? Number.MAX_SAFE_INTEGER
  return [...ids].sort((x, y) => Number(used.has(y)) - Number(used.has(x)) || rank(x) - rank(y))[0]
}

/**
 * Points every clip of `remove` at `keep`, unions the panel assignments (an item that is shared, with no panels,
 * stays shared), then drops the extra entries. Call `mergeRefusal` first.
 */
export function mergeMedia(p: Project, g: MergeGroup): MergeResult {
  const gone = new Set(g.remove)
  const keep = p.media.find((m) => m.id === g.keep)!
  let clips = 0
  for (const sc of p.arrangement.scenes)
    for (const pn of sc.panels)
      for (const c of pn.clips)
        if (c.sourceId && gone.has(c.sourceId)) {
          c.sourceId = g.keep
          clips++
        }
  const members = p.media.filter((m) => gone.has(m.id))
  if (!keep.panels.length || members.some((m) => m.panels.length === 0)) keep.panels = []
  else keep.panels = [...new Set([...keep.panels, ...members.flatMap((m) => m.panels)])].sort((x, y) => x - y)
  const before = p.media.length
  p.media = p.media.filter((m) => !gone.has(m.id))
  return { clips, removed: before - p.media.length }
}
