/** How an overlay / background layer mixes with the picture under it ('add' sums the light, clips at white). */
export type BlendMode =
  | 'normal'
  | 'screen'
  | 'multiply'
  | 'add'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'softLight'
  | 'hardLight'
  | 'difference'
  | 'exclusion'
  | 'colorDodge'
  | 'colorBurn'

/**
 * Shared blend registry (LAY-blend): one id set for project fields, canvas preview (`COMPOSITE`),
 * and FFmpeg export (`FF_BLEND`). Classical modes with a Canvas `globalCompositeOperation` and an
 * FFmpeg `blend=all_mode=` name — no second compositor, no GPU path.
 *
 * Unknown / omitted blend → treat as `normal` (see `isBlendMode` / `layerBlend` / `blendOf`).
 * New mode strings are additive optional fields; older builds drop unknown blends on normalize.
 */

/** Stable order for pickers, oplayer `oneOf`, and tests. */
export const BLEND_MODES: readonly BlendMode[] = [
  'normal',
  'screen',
  'multiply',
  'add',
  'overlay',
  'darken',
  'lighten',
  'softLight',
  'hardLight',
  'difference',
  'exclusion',
  'colorDodge',
  'colorBurn'
]

/** Canvas composite operations matching export (`lighter` = add weighted by alpha). */
export const COMPOSITE = {
  normal: 'source-over',
  screen: 'screen',
  multiply: 'multiply',
  add: 'lighter',
  overlay: 'overlay',
  darken: 'darken',
  lighten: 'lighten',
  softLight: 'soft-light',
  hardLight: 'hard-light',
  difference: 'difference',
  exclusion: 'exclusion',
  colorDodge: 'color-dodge',
  colorBurn: 'color-burn'
} as const satisfies Record<BlendMode, string>

/** FFmpeg `blend=all_mode=` names (add → addition). Overlay and background graphs share this map. */
export const FF_BLEND: Record<BlendMode, string> = {
  normal: 'normal',
  screen: 'screen',
  multiply: 'multiply',
  overlay: 'overlay',
  add: 'addition',
  darken: 'darken',
  lighten: 'lighten',
  softLight: 'softlight',
  hardLight: 'hardlight',
  difference: 'difference',
  exclusion: 'exclusion',
  colorDodge: 'dodge',
  colorBurn: 'burn'
}

/** Short labels for existing Inspector / Layers selects (no brand names). */
export const BLEND_LABELS: Record<BlendMode, string> = {
  normal: 'Normal',
  screen: 'Screen (lighten)',
  multiply: 'Multiply (darken)',
  add: 'Add (glow)',
  overlay: 'Overlay (contrast)',
  darken: 'Darken',
  lighten: 'Lighten',
  softLight: 'Soft light',
  hardLight: 'Hard light',
  difference: 'Difference',
  exclusion: 'Exclusion',
  colorDodge: 'Colour dodge',
  colorBurn: 'Colour burn'
}

export function isBlendMode(v: unknown): v is BlendMode {
  return typeof v === 'string' && (BLEND_MODES as readonly string[]).includes(v)
}
