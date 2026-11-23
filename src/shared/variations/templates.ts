/**
 * The five named variation recipes (VAR-export-recipes). A template only builds an ordinary overlay (kind,
 * canvas, export goal reference, slot data, exclusions/overrides) through the VAR-core ops; it adds no preset
 * system and no provider. Reframe is manual (`reframeProvider.manualReframe`).
 */
import type { Arrangement } from '../montage/model'
import { createVariation, excludeItem, itemKey, updateOverlay, type VariationKind, type VariationOverlay, type VariationsBlock } from './model'
import { manualReframe } from './reframeProvider'
import { TEMPLATE_SLOT_KEY, type TemplateSlot } from './slots'

export type TemplateId = 'youtube-16x9' | 'tiktok-reels-9x16' | 'lyric-video' | 'teaser-1x1' | 'clean-version'

export interface TemplateDef {
  id: TemplateId
  label: string
  kind: VariationKind
  canvas?: { w: number; h: number }
  /** Existing export goal id referenced (falls back to the master with a notice when it is gone). */
  exportRef: string
}

export const TEMPLATES: readonly TemplateDef[] = [
  { id: 'youtube-16x9', label: 'YouTube 16:9', kind: 'youtube-16x9', canvas: { w: 1920, h: 1080 }, exportRef: 'share' },
  { id: 'tiktok-reels-9x16', label: 'TikTok / Reels 9:16', kind: 'vertical-9x16', canvas: { w: 1080, h: 1920 }, exportRef: 'share' },
  { id: 'lyric-video', label: 'Lyric video', kind: 'lyric-video', exportRef: 'share' },
  { id: 'teaser-1x1', label: '1:1 teaser', kind: 'square-1x1-teaser', canvas: { w: 1080, h: 1080 }, exportRef: 'share' },
  { id: 'clean-version', label: 'Clean version', kind: 'clean-version', exportRef: 'best' }
]

export const templateOf = (id: string): TemplateDef | undefined => TEMPLATES.find((t) => t.id === id)

export interface TemplateInput {
  /** New variation id and name (callers pass ids; nothing random here). */
  id: string
  name?: string
  /** 9:16 / 1:1: manual centre (0..1); default centre. */
  focus?: { x: number; y: number }
  /** 9:16 / 1:1: clips to reframe (default: none, so a variation is never changed without a user choice). */
  reframeClipIds?: string[]
  /** User highlight marks (seconds) and length cap for the short-form templates. */
  highlights?: { start: number; end: number }[]
  maxSeconds?: number
  /** Teaser in/out window (seconds on each panel's lane). */
  window?: { in: number; out: number }
  /** Lyric video: master text id shown as the text slot. */
  textId?: string | null
  /** Clean version: item keys (`clip:`/`text:`/`layer:`) to leave out. */
  exclude?: string[]
}

/** Clips fully outside the window (panel-lane seconds) are excluded; clips that straddle it stay whole. */
function outsideWindow(master: Arrangement, w: { in: number; out: number }): string[] {
  const keys: string[] = []
  for (const s of master.scenes)
    for (const p of s.panels)
      for (const c of p.clips) if (c.start >= w.out || c.start + c.duration <= w.in) keys.push(itemKey('clip', c.id))
  return keys
}

/** Adds the variation for a template; null when the id exists, the cap is reached, or the template is unknown. */
export function applyTemplate(block: VariationsBlock | undefined, master: Arrangement, templateId: string, input: TemplateInput): VariationsBlock | null {
  const t = templateOf(templateId)
  if (!t) return null
  const created = createVariation(block, { id: input.id, name: input.name ?? t.label, kind: t.kind, ...(t.canvas ? { canvas: t.canvas } : {}) })
  if (!created) return null
  return updateOverlay(created, input.id, (o) => {
    const slot: TemplateSlot = {
      template: t.id,
      ...(input.maxSeconds && input.maxSeconds > 0 ? { maxSeconds: input.maxSeconds } : {}),
      ...(input.window && input.window.out > input.window.in && input.window.in >= 0 ? { window: input.window } : {}),
      ...(input.highlights?.length ? { highlights: input.highlights.filter((h) => h.end > h.start && h.start >= 0) } : {}),
      ...(t.id === 'lyric-video' ? { textSlot: { textId: input.textId ?? null, backgroundFromMaster: true as const } } : {})
    }
    let next: VariationOverlay = { ...o, exportRef: t.exportRef, slots: { ...(o.slots ?? {}), [TEMPLATE_SLOT_KEY]: slot } }
    if (t.id === 'tiktok-reels-9x16' || t.id === 'teaser-1x1') {
      const ratio = t.id === 'tiktok-reels-9x16' ? '9:16' : '1:1'
      if (input.reframeClipIds?.length) next = manualReframe(next, master, input.reframeClipIds, ratio, input.focus ?? { x: 0.5, y: 0.5 })
    }
    const out = [...(t.id === 'teaser-1x1' && slot.window ? outsideWindow(master, slot.window) : []), ...(t.id === 'clean-version' ? (input.exclude ?? []) : [])]
    for (const k of out) next = excludeItem(next, k, true)
    return next
  })
}
