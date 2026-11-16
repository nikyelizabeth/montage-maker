import type { AssetView } from '../../../shared/library'
import type { MediaScope } from '../../../shared/montage/panelScope'
import { subclipTrim } from '../../../shared/montage/subclip'
import type { MediaItem, Project } from '../../../shared/types'
import { addToScene, addTrimmedClip, dropOnPanel } from './clipEdits'
import type { DragPayload, SubclipDragPayload } from './dragPayload'
import { assetToMedia } from './library'
import { addFilesToPanel } from './panelMedia'

/**
 * Carrying out a drop of media on a panel in the scope the user chose (G6), shared by the Preview and the Timeline.
 * Each scope is one undo step and changes only what it says: the clip (swap), this scene's clips (new clips, the
 * media pool untouched), or the whole panel's media pool (clips already placed stay).
 */

export interface DragItems {
  items: MediaItem[]
  /** Library items new to the project. */
  added: MediaItem[]
  assets: AssetView[]
  skipped: number
  why: string | null
}

/**
 * The items a drag carries, as project items: Library items become new project items (or the project's existing
 * item for them). Locked, missing and sound-only items are left out and counted.
 */
export function resolveDragItems(pl: DragPayload, p: Pick<Project, 'media'>, assets: AssetView[], mediaProblem?: (m: MediaItem) => string | null): DragItems {
  const items: MediaItem[] = []
  const added: MediaItem[] = []
  const used: AssetView[] = []
  let skipped = 0
  let why: string | null = null
  if (pl.kind === 'media') {
    const media = new Map(p.media.map((m) => [m.id, m]))
    for (const id of pl.ids) {
      const m = media.get(id)
      const problem = m ? (mediaProblem?.(m) ?? (m.missing ? 'Missing' : null)) : 'Removed'
      if (!m || problem) {
        skipped++
        why ??= problem
      } else items.push(m)
    }
    return { items, added, assets: used, skipped, why: why && `Can't be used here: ${why.toLowerCase()}` }
  }
  const byId = new Map(assets.map((a) => [a.id, a]))
  for (const id of pl.ids) {
    const a = byId.get(id)
    const known = a?.src ? p.media.find((m) => m.assetId === a.id && m.path === a.src) : undefined
    const m = known ?? (a ? assetToMedia(a) : null)
    if (!a || !m || (known && mediaProblem?.(known))) {
      skipped++
      continue
    }
    items.push(m)
    used.push(a)
    if (!known) added.push(m)
  }
  return { items, added, assets: used, skipped, why: skipped ? 'Nothing there can be added (locked, or not a picture, video or sound).' : null }
}

export interface DropTargetInfo {
  scene: string
  /** The scene panel that owns the clips. */
  lane: string
  /** Recipe panel number (0-based). */
  laneIndex: number
  /** The clip the panel shows at the drop (replaced, or the one new clips go before); null when it shows none (black). */
  clip: string | null
  /** The clip already holds the first item: "Replace this clip" does nothing. */
  same?: boolean
}

/** Does the drop in `scope`. Returns how many clips or items it changed (0: nothing happened). */
export function applyDropScope(scope: MediaScope, t: DropTargetInfo, use: Pick<DragItems, 'items' | 'added'>, lengths: number[]): number {
  const { items, added } = use
  if (!items.length) return 0
  const plan = (op: 'replace' | 'insert' | 'add') => ({ op, hit: null, scene: t.scene, lane: t.lane, clip: op === 'add' ? null : t.clip, adds: 0, label: '' })
  if (scope === 'panel') {
    const have = new Set((added as MediaItem[]).map((m) => m.id))
    const ids = items.filter((m) => !have.has(m.id)).map((m) => m.id)
    addFilesToPanel({ panel: t.laneIndex, ids, added, mode: 'prefer', rebuild: false })
    return ids.length + added.length
  }
  if (scope === 'scene') {
    const n = t.clip ? items.length : 1
    const those = items.slice(0, n)
    return addToScene(t.scene, t.lane, t.clip, those, lengths.slice(0, n), added.filter((m) => those.includes(m))).length
  }
  if (t.same) return 0
  const first = items.slice(0, 1)
  return dropOnPanel(plan(t.clip ? 'replace' : 'add'), first, lengths.slice(0, 1), added.filter((m) => first.includes(m))).length
}

/**
 * Resolve a dragged subclip against the project: same refuse rules as media drag (missing /
 * protected-blocked / removed), then map in/out to insert handles via subclipTrim.
 */
export function resolveSubclipDrop(
  sc: SubclipDragPayload,
  p: Pick<Project, 'media'>,
  mediaProblem?: (m: MediaItem) => string | null
): { ok: true; item: MediaItem; trimIn: number; seconds: number } | { ok: false; why: string } {
  const m = p.media.find((x) => x.id === sc.mediaId)
  const problem = m ? (mediaProblem?.(m) ?? (m.missing ? 'Missing' : null)) : 'Removed'
  if (!m || problem) return { ok: false, why: `Can't be used here: ${(problem ?? 'Removed').toLowerCase()}` }
  const trim = subclipTrim({ in: sc.in, out: sc.out }, m.naturalDuration)
  if (!trim) return { ok: false, why: "That subclip range can't be placed" }
  return { ok: true, item: m, trimIn: trim.trimIn, seconds: trim.seconds }
}

/**
 * Insert one trimmed clip from a resolved subclip drop (addTrimmedClip / insertClips with trimIn).
 * Returns 1 on success, 0 when the insert refused.
 */
export function applySubclipDrop(where: { scene: string; panel: string; before: string | null }, resolved: { item: MediaItem; trimIn: number; seconds: number }): number {
  return addTrimmedClip(where, resolved.item, resolved.trimIn, resolved.seconds) ? 1 : 0
}
