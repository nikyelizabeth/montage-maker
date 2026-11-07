/** Preview/timeline split presets for the Video studio (UX-shared-timeline-visuals-b cp4). Pure values only. */
export type SplitPresetId = 'viewer-large' | 'balanced' | 'timeline-large' | 'tall-timeline'

export const SPLIT_PRESETS: readonly { id: SplitPresetId; label: string; /** Share of the studio height given to the timeline. */ share: number }[] = [
  { id: 'viewer-large', label: 'Large viewer', share: 0.25 },
  { id: 'balanced', label: 'Balanced', share: 0.4 },
  { id: 'timeline-large', label: 'Large timeline', share: 0.55 },
  { id: 'tall-timeline', label: 'Tall timeline', share: 0.7 }
]

/** Timeline height in px for a preset, clamped to [min, max] and never leaving the preview less than `previewMin`. */
export function presetBottomHeight(id: SplitPresetId, totalHeight: number, min: number, max: number, previewMin = 160): number {
  const share = SPLIT_PRESETS.find((p) => p.id === id)?.share ?? 0.4
  const wanted = Math.round(totalHeight * share)
  const cap = Math.max(min, Math.min(max, totalHeight - previewMin))
  return Math.max(min, Math.min(cap, wanted))
}

/** The preset a height matches (within 6 px), or null for a hand-dragged size. */
export function matchPreset(height: number, totalHeight: number, min: number, max: number): SplitPresetId | null {
  for (const p of SPLIT_PRESETS) if (Math.abs(presetBottomHeight(p.id, totalHeight, min, max) - height) <= 6) return p.id
  return null
}
