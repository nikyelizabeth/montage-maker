import type { MediaItem } from '../types'
import { laneFit } from './edit'
import type { PanelHit } from './previewHit'

/**
 * What dropping media on a preview panel does (spec §22): replace the clip the panel shows at the
 * playhead (keeping its place and length), insert the items before it (pushing later clips of that
 * panel), or fill the panel's black end when it has run out of clips. Pure: the preview works the
 * plan out while the drag moves and the store carries it out on drop.
 */

export type DropOp = 'replace' | 'insert' | 'add'

export interface DropPlan {
  /** Null: this drop does nothing here (`label` says why). */
  op: DropOp | null
  /** The panel under the point (highlighted), if any. */
  hit: PanelHit | null
  scene: string
  /** The panel that owns the clips (a mirrored panel's source). */
  lane: string
  /** The clip replaced or inserted before; null when adding to a black end. */
  clip: string | null
  /** Seconds added to the panel (insert) or filled (add). */
  adds: number
  label: string
}

const sec = (s: number): string => `${(Math.round(s * 10) / 10).toFixed(1)} s`
const loops = (m: MediaItem): boolean => m.kind !== 'image'

/**
 * `hits` are the panels under the point (the playing scene's first, as `hitPanels` gives them);
 * `lengths[i]` is how long item i plays as a new clip in that panel; `insert` is the modifier
 * (Shift). `sequence`: the montage has several scenes, which keep their lengths when a panel grows.
 */
export function planDrop(hits: PanelHit[], items: MediaItem[], lengths: number[], insert: boolean, sequence: boolean): DropPlan {
  const hit = hits[0] ?? null
  const none = (label: string): DropPlan => ({ op: null, hit, scene: hit?.scene.id ?? '', lane: hit?.lane.id ?? '', clip: null, adds: 0, label })
  if (!hit) return none('Drop onto a panel of the picture')
  if (!items.length) return none('Nothing here can go into a panel')
  const n = hit.lane.index + 1
  const panel = `panel ${n}${hit.panel.mirrorOf !== null ? ` (shown mirrored in panel ${hit.panel.index + 1})` : ''}`
  const first = items[0]
  const many = items.length > 1
  const base = { hit, scene: hit.scene.id, lane: hit.lane.id }
  const shown = hit.clips[hit.active] ?? hit.clips[0]

  if (!shown) {
    const fill = laneFit(hit.scene, hit.lane).short
    return {
      ...base,
      op: 'add',
      clip: null,
      adds: fill,
      label: `Add to ${panel}: fills its black end${fill > 0 ? ` (${sec(fill)})` : ''}${many ? `; uses the first of ${items.length} items` : ''}`
    }
  }

  if (insert) {
    const adds = lengths.slice(0, items.length).reduce((t, x) => t + Math.max(0, x), 0)
    const what = many ? `${items.length} items, in order,` : ''
    const after = sequence ? 'later clips of this panel move later; the scene keeps its length, so the panel\'s end is cut off' : 'later clips of this panel move later'
    return { ...base, op: 'insert', clip: shown.ref.clip, adds, label: `Insert ${what}${what ? ' ' : ''}before this clip: adds ${sec(adds)} to ${panel}; ${after}` }
  }

  if (shown.sourceId === first.id) return none('Already in this clip (hold Shift to insert it again)')
  const clip = hit.lane.clips.find((c) => c.id === shown.ref.clip)
  const play = clip ? clip.duration - clip.hold : 0
  const natural = loops(first) ? (first.naturalDuration ?? 0) : 0
  const short = natural > 0 && natural + 1e-3 < play ? `; the new ${first.kind === 'gif' ? 'GIF' : 'video'} is ${sec(play - natural)} shorter than the clip, so it loops to fill it${clip && clip.hold > 0 ? ' (the hold at the end stays)' : ''}` : ''
  const which = shown.role !== 'only' ? ` (${shown.role} side of the transition)` : ''
  return {
    ...base,
    op: 'replace',
    clip: shown.ref.clip,
    adds: 0,
    label: `Replace ${shown.sourceId ? 'clip' : 'black filler'} in ${panel}${which}: keeps its place and length${short}${many ? `; uses the first of ${items.length} items` : ''} · Shift: insert instead`
  }
}
