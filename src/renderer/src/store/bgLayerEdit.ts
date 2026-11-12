import { castDraft, current } from 'immer'
import { addExtraMedia, type BackgroundRule, type BgFit } from '../../../shared/montage/background'
import { putScope, type EffectScopes } from '../../../shared/montage/effects'
import { fromList, layerList, MAX_LAYER_NAME, patchLayer } from '../../../shared/montage/bgLayers'
import { applyProjectBatch } from '../../../shared/oplayer/plan'
import { opByName } from '../../../shared/oplayer/defs'
import { recipeHash } from '../../../shared/montage/generate'
import { displayTitle } from '../../../shared/titles'
import type { Batch } from '../../../shared/oplayer/types'
import type { MediaItem, Project } from '../../../shared/types'
import { opsContext } from './ops'
import * as store from './project'

/**
 * Edits of a scope's background layers from the Timeline and the Properties card. Every change is one of the F5a
 * operations (`background.*`), checked and applied inside one `store.edit`, so it is one undo step and works in the
 * editor and in a detached window (where `edit` goes to the editor as an intent). Returns an error text or null.
 */
export type LayerCall = { op: 'background.addLayer' | 'background.removeLayer' | 'background.moveLayer' | 'background.setLayer' | 'background.split'; args: Record<string, unknown> }

const batch = (label: string, calls: LayerCall[]): Batch => ({ v: 1, label, ops: calls.map((c, i) => ({ id: `l${i}`, op: c.op, args: c.args as Batch['ops'][number]['args'] })) })

export function bgLayerOp(label: string, call: LayerCall, coalesce?: string): string | null {
  const def = opByName(call.op)
  const ctx = opsContext('user')
  const bad = def?.check?.(store.getState().project, call.args as never, ctx) ?? null
  if (bad) return bad
  store.edit(label, (d) => keepCurrent(d, () => applyProjectBatch(d, batch(label, [call]), ctx)), coalesce ? { coalesce } : {})
  return null
}

/**
 * A background-only change never needs the timeline rebuilt. If the arrangement was in step with the recipe before, it is
 * stamped again afterwards, so the "Library or settings changed · Rebuild…" banner stays away (same rule as F1b panels).
 */
function keepCurrent(d: Parameters<Parameters<typeof store.edit>[1]>[0], run: () => void): void {
  const was = d.arrangement.generatedFrom === recipeHash(current(d) as Project)
  run()
  if (was) d.arrangement.generatedFrom = recipeHash(current(d) as Project)
}

/** Adds a layer from picked files (several make a set that picks one per scene) in the same undo step as the files joining the project. */
export function bgAddMediaLayer(scope: string, files: MediaItem[], opacity?: number): string | null {
  if (!files.length) return null
  const ctx = opsContext('user')
  let error: string | null = null
  store.edit('Add background layer', (d) => keepCurrent(d, () => {
    const p = current(d) as Project
    const added = addExtraMedia(p.layerMedia ?? [], files)
    d.layerMedia = castDraft(added.list)
    const args: Record<string, unknown> = { scope, source: added.ids[0], ...(opacity !== undefined ? { opacity } : {}) }
    const bad = opByName('background.addLayer')?.check?.(current(d) as Project, args as never, ctx)
    if (bad) {
      error = bad
      return
    }
    applyProjectBatch(d, batch('Add background layer', [{ op: 'background.addLayer', args }]), ctx)
    const rule = (scope === 'project' ? (d.render as unknown as { effects?: EffectScopes }) : d.arrangement.scenes.find((s) => s.id === scope))?.effects?.background?.value as BackgroundRule | undefined
    const top = rule?.layers?.length ? rule.layers[rule.layers.length - 1] : rule
    if (top) {
      const name = displayTitle(files[0]).slice(0, MAX_LAYER_NAME).trim()
      if (name) top.name = name
      if (added.ids.length > 1) {
        top.pick = 'random'
        top.options = added.ids.map((sourceId) => ({ kind: 'media' as const, sourceId }))
      }
    }
  }))
  return error
}

/**
 * Sets a background layer (or adds one when the stack is empty / index is past the end) to a media
 * file in one undo step. Optional `fit` (e.g. blur) and display name.
 */
export function bgSetOrAddMedia(
  scope: string,
  index: number,
  files: MediaItem[],
  opts: { fit?: BgFit; name?: string; label?: string } = {}
): string | null {
  if (!files.length) return null
  const ctx = opsContext('user')
  let error: string | null = null
  const label = opts.label ?? 'Set background media'
  store.edit(label, (d) =>
    keepCurrent(d, () => {
      const p = current(d) as Project
      const own = scope === 'project' ? (p.render as unknown as { effects?: EffectScopes }).effects?.background : p.arrangement.scenes.find((s) => s.id === scope)?.effects?.background
      const list = layerList(own)
      const added = addExtraMedia(p.layerMedia ?? [], files)
      d.layerMedia = castDraft(added.list)
      const name = (opts.name ?? displayTitle(files[0])).slice(0, MAX_LAYER_NAME).trim()
      if (!list.length || index >= list.length) {
        const args: Record<string, unknown> = { scope, source: added.ids[0] }
        const bad = opByName('background.addLayer')?.check?.(current(d) as Project, args as never, ctx)
        if (bad) {
          error = bad
          return
        }
        applyProjectBatch(d, batch(label, [{ op: 'background.addLayer', args }]), ctx)
        const rule = (scope === 'project' ? (d.render as unknown as { effects?: EffectScopes }) : d.arrangement.scenes.find((s) => s.id === scope))?.effects?.background?.value as BackgroundRule | undefined
        const top = rule?.layers?.length ? rule.layers[rule.layers.length - 1] : rule
        if (top) {
          if (name) top.name = name
          if (opts.fit) {
            const patched = patchLayer(top, { fit: opts.fit })
            Object.assign(top, patched)
          }
        }
        return
      }
      if (list[index]?.locked) {
        error = 'This layer is locked: unlock it first'
        return
      }
      const next = list.map((l, i) => {
        if (i !== index) return l
        let layer: BackgroundRule = { ...l, pick: 'single', options: [{ kind: 'media', sourceId: added.ids[0] }] }
        if (name) layer = patchLayer(layer, { name })
        if (opts.fit) layer = patchLayer(layer, { fit: opts.fit })
        return layer
      })
      const scoped = scope === 'project' ? (d.render as unknown as { effects?: EffectScopes }) : d.arrangement.scenes.find((s) => s.id === scope)
      if (!scoped) {
        error = 'That scope is not there.'
        return
      }
      putScope(scoped, 'background', fromList(next))
    })
  )
  return error
}

/** Sets a layer to a solid colour, or adds a colour layer when the stack is empty. */
export function bgSetOrAddColour(scope: string, index: number, color: string): string | null {
  const own = scope === 'project' ? store.getState().project.render.effects?.background : store.getState().project.arrangement.scenes.find((s) => s.id === scope)?.effects?.background
  const list = layerList(own)
  if (!list.length || index >= list.length) {
    return bgLayerOp('Add background layer', { op: 'background.addLayer', args: { scope, color } })
  }
  return bgLayerOp('Background colour', { op: 'background.setLayer', args: { scope, index, color } })
}

/** Back to what a fresh project has: the scope sets no background of its own (a scene follows the montage again). */
export function bgReset(scope: string): void {
  store.edit('Reset backgrounds', (d) => {
    if (scope === 'project') putScope(d.render as unknown as { effects?: EffectScopes }, 'background', null)
    else {
      const s = d.arrangement.scenes.find((x) => x.id === scope)
      if (s) putScope(s, 'background', null)
    }
  })
}
