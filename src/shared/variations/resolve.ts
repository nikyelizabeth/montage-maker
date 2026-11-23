/**
 * The ONE resolver for preview and export: `resolveVariation(master, overlay) -> effective project`.
 * Pure and ephemeral: the result is never written back as the canonical project; export pins it into the job
 * at enqueue (`pinResolved`). The effective arrangement is marked `edited`, so `needsRegenerate` is false
 * and no regenerate path rebuilds away a clip subset.
 */
import type { Arrangement, Scene } from '../montage/model'
import type { Project } from '../types'
import { stableStringify } from '../conflicts/model'
import { collectItems, itemKey, type VariationOverlay } from './model'

export interface ResolveOptions {
  /** Ids of audio mixes that exist. When given, a `mixRef` not listed fails closed. */
  mixIds?: readonly string[]
  /** Export goal ids that exist. When given, an `exportRef` not listed fails closed. */
  exportIds?: readonly string[]
}

export type ResolveResult =
  | { ok: true; project: Project; canvas?: { w: number; h: number }; mixRef?: string; exportRef?: string }
  | { ok: false; error: string }

export function resolveVariation(master: Project, overlay: VariationOverlay, opts: ResolveOptions = {}): ResolveResult {
  if (overlay.mixRef && opts.mixIds && !opts.mixIds.includes(overlay.mixRef)) return { ok: false, error: `Audio mix "${overlay.mixRef}" no longer exists.` }
  if (overlay.exportRef && opts.exportIds && !opts.exportIds.includes(overlay.exportRef)) return { ok: false, error: `Export preset "${overlay.exportRef}" no longer exists.` }
  const a = master.arrangement
  const excluded = new Set(overlay.excluded)
  const placed = new Set<string>()
  const pick = <T extends { id: string }>(kind: 'clip' | 'text' | 'layer', item: T): T | null => {
    const key = itemKey(kind, item.id)
    if (excluded.has(key)) return null
    placed.add(key)
    const ov = overlay.overrides[key]
    return ov ? (ov.value as unknown as T) : item
  }
  const scenes: Scene[] = a.scenes.map((s) => ({
    ...s,
    panels: s.panels.map((p) => ({ ...p, clips: p.clips.flatMap((c) => pick('clip', c) ?? []) }))
  }))
  const arrangement: Arrangement = { ...a, scenes, edited: true }
  if (a.texts) arrangement.texts = a.texts.flatMap((t) => pick('text', t) ?? [])
  if (a.layers) arrangement.layers = a.layers.flatMap((l) => pick('layer', l) ?? [])
  // An override whose master item was removed stays (it is explicit) when its place still exists; the conflict says so.
  const masterItems = collectItems(a)
  for (const key of Object.keys(overlay.overrides).sort()) {
    if (placed.has(key) || excluded.has(key) || masterItems.has(key)) continue
    const ov = overlay.overrides[key]
    if (key.startsWith('clip:') && ov.loc) {
      const scene = scenes.find((s) => s.id === ov.loc!.sceneId)
      const panel = scene?.panels.find((p) => p.id === ov.loc!.panelId)
      if (panel) panel.clips = [...panel.clips, ov.value as unknown as (typeof panel.clips)[number]]
    } else if (key.startsWith('text:')) arrangement.texts = [...(arrangement.texts ?? []), ov.value as unknown as NonNullable<Arrangement['texts']>[number]]
    else if (key.startsWith('layer:')) arrangement.layers = [...(arrangement.layers ?? []), ov.value as unknown as NonNullable<Arrangement['layers']>[number]]
  }
  const { variations: _v, ...rest } = master as Project & { variations?: unknown }
  void _v
  return {
    ok: true,
    project: { ...rest, arrangement } as Project,
    ...(overlay.canvas ? { canvas: overlay.canvas } : {}),
    ...(overlay.mixRef ? { mixRef: overlay.mixRef } : {}),
    ...(overlay.exportRef ? { exportRef: overlay.exportRef } : {})
  }
}

/** Export pin: the exact resolved project as JSON text, byte-identical for identical input (stored in the job at enqueue). */
export function pinResolved(master: Project, overlay: VariationOverlay, opts?: ResolveOptions): { ok: true; json: string } | { ok: false; error: string } {
  const r = resolveVariation(master, overlay, opts)
  return r.ok ? { ok: true, json: stableStringify(r.project) } : r
}

/** A resolved (effective) project must never be rebuilt by regenerate: true when it is safe to treat as canonical-immune. */
export const isEffectiveSafeFromRegenerate = (p: Project): boolean => p.arrangement.edited === true
