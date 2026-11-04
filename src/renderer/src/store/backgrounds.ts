import { useSyncExternalStore } from 'react'
import { castDraft, current } from 'immer'
import { addExtraMedia, cardFallbackColor, type BackgroundRule } from '../../../shared/montage/background'
import { putScope, type EffectScopes, type Scoped } from '../../../shared/montage/effects'
import type { MediaItem, Project } from '../../../shared/types'
import * as store from './project'

/** Where a background rule lives: the whole montage, or one scene. */
export type BgTarget = { level: 'project' } | { level: 'scene'; scene: string }

/**
 * One undoable change of a background setting. `media` are picked files that join the project's
 * extra media (`layerMedia`) in the same step; `rule` then receives their ids to build the new
 * setting. Inserted scenes also get the fallback colour older builds show (plan §1.2).
 */
export function setBackground(
  target: BgTarget,
  label: string,
  value: Scoped<BackgroundRule> | null | ((ids: string[]) => Scoped<BackgroundRule> | null),
  opts: { coalesce?: string; media?: MediaItem[] } = {}
): void {
  store.edit(
    label,
    (d) => {
      let ids: string[] = []
      if (opts.media?.length) {
        const p = current(d) as Project
        const added = addExtraMedia(p.layerMedia ?? [], opts.media)
        d.layerMedia = castDraft(added.list)
        ids = added.ids
      }
      const v = typeof value === 'function' ? value(ids) : value
      if (target.level === 'project') {
        putScope(d.render as { effects?: EffectScopes }, 'background', v ?? { mode: 'off' })
        return
      }
      const s = d.arrangement.scenes.find((x) => x.id === target.scene)
      if (!s) return
      putScope(s, 'background', v)
      if (s.card) s.card.color = cardFallbackColor(v, d.render.background, s.card.color)
    },
    opts.coalesce ? { coalesce: opts.coalesce } : {}
  )
}

const focusSubs = new Set<(t: BgTarget) => void>()
/** A request made while no Effects panel was shown (its section closed): delivered when one mounts. */
let pendingFocus: BgTarget | null = null

/** Asks the Effects panel to show the background card of `t` (from the timeline's Backgrounds band). */
export function focusBackground(t: BgTarget): void {
  if (!focusSubs.size) pendingFocus = t
  focusSubs.forEach((fn) => fn(t))
}

export function onFocusBackground(fn: (t: BgTarget) => void): () => void {
  focusSubs.add(fn)
  if (pendingFocus) {
    const t = pendingFocus
    pendingFocus = null
    fn(t)
  }
  return () => focusSubs.delete(fn)
}

/** The background layer the Timeline and the Properties card both show as selected (0 is the bottom one). */
let layerSel = 0
const layerSubs = new Set<() => void>()
/** Whether the person is working on a background layer (picked in the Timeline or Properties): its area shows on the Preview (G5). */
let areaActive = false
export function selectBgLayer(k: number): void {
  const n = Math.max(0, Math.floor(k))
  if (n === layerSel && areaActive) return
  layerSel = n
  areaActive = true
  layerSubs.forEach((f) => f())
}
/** Hides the area handles (Esc, or another thing was picked). */
export function endBgAreaEdit(): void {
  if (!areaActive) return
  areaActive = false
  layerSubs.forEach((f) => f())
}
const subscribeLayer = (f: () => void): (() => void) => {
  layerSubs.add(f)
  return () => void layerSubs.delete(f)
}
export function useBgLayerSel(): number {
  return useSyncExternalStore(subscribeLayer, () => layerSel)
}
export function useBgAreaActive(): boolean {
  return useSyncExternalStore(subscribeLayer, () => areaActive)
}

/** Probes files picked for backgrounds (pictures, GIFs, videos). Returns readable items and files that failed. */
export async function pickBackgroundFiles(multi: boolean): Promise<{ items: MediaItem[]; failed: string[] }> {
  const paths = await window.api.pickFiles('media')
  if (!paths.length) return { items: [], failed: [] }
  return window.api.preview.overlayFiles(multi ? paths : paths.slice(0, 1))
}
