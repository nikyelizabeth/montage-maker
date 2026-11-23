/**
 * Hook interfaces for later smart reframe / highlight selection (VAR-export-recipes). Only MANUAL reframe is
 * built; no real provider exists, so the UI offers manual reframe only (`reframeModes`). A provider registers
 * through `registerReframeProvider` (never by a template); tests may register a dummy.
 *
 * Units and ranges: focus x/y are 0..1 of the picture AFTER the clip's own `crop` (same as `ClipInstance.aspectFocus`);
 * times are seconds on the montage clock; scores are 0..1.
 */
import { itemKey, overrideItem, type VariationOverlay } from './model'
import type { Arrangement } from '../montage/model'

export type ReframeRatio = '9:16' | '1:1'
export interface Focus { x: number; y: number }

export interface ReframeRequest {
  clipId: string
  ratio: ReframeRatio
}

export interface ReframeProvider {
  id: string
  label: string
  /** Suggested focus for a clip, or null (leave unchanged). Must be deterministic and offline. */
  suggest(req: ReframeRequest): Promise<Focus | null>
}

export interface Highlight { start: number; end: number; score: number }

export interface HighlightSelector {
  id: string
  label: string
  /** Candidate moments inside [0, duration]; the user always confirms (marks are never applied silently). */
  select(duration: number): Promise<Highlight[]>
}

const providers = new Map<string, ReframeProvider>()
export const registerReframeProvider = (p: ReframeProvider): (() => void) => {
  providers.set(p.id, p)
  return () => void providers.delete(p.id)
}
export const reframeProviders = (): ReframeProvider[] => [...providers.values()].sort((a, b) => a.id.localeCompare(b.id))

/** Modes the UI may show: manual always; each registered provider adds one. Never a placeholder. */
export const reframeModes = (): { id: string; label: string }[] => [{ id: 'manual', label: 'Manual' }, ...reframeProviders().map((p) => ({ id: p.id, label: p.label }))]

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.5)

/**
 * Manual reframe: sets the per-shot focus for a ratio on the given clips as variation overrides (the master is
 * untouched). Clips that do not exist are skipped; returns the overlay unchanged when nothing applies.
 */
export function manualReframe(o: VariationOverlay, master: Arrangement, clipIds: readonly string[], ratio: ReframeRatio, focus: Focus): VariationOverlay {
  let next = o
  const f = { x: clamp01(focus.x), y: clamp01(focus.y) }
  const ids = new Set(clipIds)
  for (const s of master.scenes)
    for (const p of s.panels)
      for (const c of p.clips) {
        if (!ids.has(c.id)) continue
        const key = itemKey('clip', c.id)
        const base = (next.overrides[key]?.value ?? (c as unknown as Record<string, unknown>)) as Record<string, unknown>
        const prev = (base.aspectFocus ?? {}) as Record<string, Focus>
        const r = overrideItem(next, master, key, { ...base, aspectFocus: { ...prev, [ratio]: f } })
        if (r) next = r
      }
  return next
}
