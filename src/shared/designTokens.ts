/**
 * Design tokens, single source (UX-component-library-and-tokens cp1).
 * `tokensCss()` generates `src/renderer/src/ui/tokens.css` (`npm run ui:tokens`); `test/designTokens.test.ts` fails when the committed
 * file differs. Palette colours that already exist (`--bg`, `--panel`, `--accent` ...) stay in styles.css / appearance.ts; this file adds
 * the roles that did not exist (brand, track palette, state, spacing, radius, type, elevation, motion, hit target, density).
 * Theme engine (3435h slice A) overrides these variables; do not duplicate them there.
 */

export const BRAND = { pink: '#FF4F9A', violet: '#9B7BFF' } as const

/** Okabe-Ito based, colour-blind-safe. Index is the track/clip colour slot. */
export const TRACK_PALETTE = [
  '#0072B2', // blue
  '#E69F00', // orange
  '#009E73', // bluish green
  '#CC79A7', // reddish purple
  '#56B4E9', // sky blue
  '#D55E00', // vermillion
  '#F0E442', // yellow
  '#9B7BFF', // violet
] as const

export const SURFACE_LEVELS = ['bg', 'panel', 'panel-2', 'raised', 'overlay'] as const

export const SPACE = { 0: 0, 1: 2, 2: 4, 3: 6, 4: 8, 5: 12, 6: 16, 7: 24, 8: 32 } as const
export const RADIUS = { sm: 3, md: 6, lg: 10, pill: 999 } as const
export const BORDER = { thin: 1, thick: 2 } as const
export const FONT_SIZE = { xs: 12, sm: 12, md: 13, lg: 15, xl: 18, xxl: 24 } as const
export const LEADING = { tight: 1.2, normal: 1.4, loose: 1.6 } as const
export const FONT_FAMILY = {
  ui: "Inter, 'Segoe UI', system-ui, sans-serif",
  display: "'Space Grotesk', Inter, 'Segoe UI', system-ui, sans-serif",
  counter: "'Share Tech Mono', Consolas, 'Courier New', monospace",
  script: "'Courier Prime', 'Courier New', monospace",
} as const
export const SHADOW = {
  1: '0 1px 2px rgba(0, 0, 0, 0.3)',
  2: '0 4px 12px rgba(0, 0, 0, 0.35)',
  3: '0 12px 32px rgba(0, 0, 0, 0.45)',
} as const
export const MOTION = {
  fast: 90,
  base: 160,
  slow: 280,
  easeOut: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
} as const
/** Minimum pointer hit target and font size; compact density may shrink padding but never below these. */
export const MIN = { hitTarget: 24, font: 12 } as const
/** Density multiplies control padding and row heights. */
export const DENSITY = { normal: { row: 28, pad: 1 }, compact: { row: 24, pad: 0.75 } } as const

/**
 * How far `--danger` is mixed toward white (dark skins) / black (light) for `--state-error-text`.
 * Same idea as accent-2: keep the danger hue, lighten/darken until body text hits ≥4.5:1 on `--surface-raised`.
 * 0.45 (= 55% danger in `color-mix`) is the smallest fixed mix that clears every skin including Gray.
 */
export const STATE_ERROR_TEXT_TOWARD = 0.45

/**
 * `--state-warning-text` (3715c1b1aa D6): warn body text on panels and `--surface-raised`; fills/icons keep `--state-warning`.
 * Dark skins use `--warn` as is, except Gray (its raised surface is light enough that plain warn is ~3.7:1), which mixes
 * toward white; light skins mix toward black. Smallest mixes that keep ≥4.5:1 on --surface-raised and still read amber.
 */
export const STATE_WARNING_TEXT_TOWARD = { light: 0.25, gray: 0.4 } as const

const lines = (pairs: [string, string | number][]): string[] => pairs.map(([k, v]) => `  --${k}: ${v};`)
const px = (n: number): string => `${n}px`
const dangerPct = Math.round((1 - STATE_ERROR_TEXT_TOWARD) * 100)
const warnLightPct = Math.round((1 - STATE_WARNING_TEXT_TOWARD.light) * 100)
const warnGrayPct = Math.round((1 - STATE_WARNING_TEXT_TOWARD.gray) * 100)

export function tokenVars(): [string, string][] {
  const out: [string, string][] = [
    ['mirage-pink', BRAND.pink],
    ['mirage-violet', BRAND.violet],
  ]
  TRACK_PALETTE.forEach((c, i) => out.push([`track-${i + 1}`, c]))
  out.push(
    ['surface-raised', 'color-mix(in srgb, var(--panel-2) 85%, var(--text))'],
    ['surface-overlay', 'var(--panel)'],
    ['state-hover', 'var(--hover)'],
    ['state-active', 'var(--hover-strong)'],
    ['state-selected', 'var(--accent-soft)'],
    ['state-focus', 'var(--focus)'],
    ['state-error', 'var(--danger)'],
    // Body/error text on panels and --surface-raised; fills/borders keep --state-error.
    ['state-error-text', `color-mix(in srgb, var(--danger) ${dangerPct}%, white)`],
    ['state-warning', 'var(--warn)'],
    ['state-warning-text', 'var(--warn)'],
    ['state-success', 'var(--ok)'],
    ['state-disabled-opacity', '0.4'],
    ['scrim', 'rgba(0, 0, 0, 0.65)'],
  )
  for (const [k, v] of Object.entries(SPACE)) out.push([`space-${k}`, px(v)])
  for (const [k, v] of Object.entries(RADIUS)) out.push([`radius-${k}`, px(v)])
  for (const [k, v] of Object.entries(BORDER)) out.push([`border-${k}`, px(v)])
  for (const [k, v] of Object.entries(FONT_SIZE)) out.push([`font-${k}`, px(v)])
  for (const [k, v] of Object.entries(LEADING)) out.push([`leading-${k}`, String(v)])
  for (const [k, v] of Object.entries(FONT_FAMILY)) out.push([`font-family-${k}`, v])
  out.push(['wordmark-montage-spacing', '5px'], ['wordmark-mirage-spacing', '7px'])
  for (const [k, v] of Object.entries(SHADOW)) out.push([`shadow-${k}`, v])
  out.push(
    ['elevation-0', 'none'],
    ['elevation-1', 'var(--shadow-1)'],
    ['elevation-2', 'var(--shadow-2)'],
    ['elevation-3', 'var(--shadow-3)'],
    ['counter-letter-spacing', '0.04em'],
    ['counter-weight', '400'],
  )
  out.push(
    ['motion-fast', `${MOTION.fast}ms`],
    ['motion-base', `${MOTION.base}ms`],
    ['motion-slow', `${MOTION.slow}ms`],
    ['ease-out', MOTION.easeOut],
    ['ease-in-out', MOTION.easeInOut],
    ['hit-target-min', px(MIN.hitTarget)],
    ['font-min', px(MIN.font)],
    ['row-height', px(DENSITY.normal.row)],
    ['control-pad', '1'],
  )
  return out
}

export function tokensCss(): string {
  const head =
    '/* GENERATED by `npm run ui:tokens` from src/shared/designTokens.ts. Do not edit by hand. */\n'
  const root = `:root {\n${lines(tokenVars()).join('\n')}\n}\n`
  const compact = `:root[data-density='compact'] {\n${lines([
    ['row-height', px(DENSITY.compact.row)],
    ['control-pad', String(DENSITY.compact.pad)],
  ]).join('\n')}\n}\n`
  const errorTextLight =
    `/* Light skins: mix --danger toward black so error body text stays ≥4.5:1 on --surface-raised (STATE_ERROR_TEXT_TOWARD). */\n` +
    `:root[data-theme='light'] {\n  --state-error-text: color-mix(in srgb, var(--danger) ${dangerPct}%, black);\n` +
    `  --state-warning-text: color-mix(in srgb, var(--warn) ${warnLightPct}%, black);\n}\n` +
    `/* Gray: plain --warn is ~3.7:1 on --surface-raised; mix toward white (STATE_WARNING_TEXT_TOWARD). */\n` +
    `:root[data-skin='gray'] {\n  --state-warning-text: color-mix(in srgb, var(--warn) ${warnGrayPct}%, white);\n}\n`
  const reduce =
    '@media (prefers-reduced-motion: reduce) {\n  :root {\n    --motion-fast: 0ms;\n    --motion-base: 0ms;\n    --motion-slow: 0ms;\n  }\n}\n' +
    ":root[data-reduce-motion='true'] {\n  --motion-fast: 0ms;\n  --motion-base: 0ms;\n  --motion-slow: 0ms;\n}\n" +
    '/* Counter glow (Mirage display look) is off whenever motion is reduced; the plain counter pref swaps the font. */\n' +
    ':root {\n  --counter-glow: 0 0 6px color-mix(in srgb, var(--accent) 55%, transparent);\n}\n' +
    '@media (prefers-reduced-motion: reduce) {\n  :root {\n    --counter-glow: none;\n  }\n}\n' +
    ":root[data-reduce-motion='true'] {\n  --counter-glow: none;\n}\n" +
    ":root[data-reduce-motion='false'] {\n  --counter-glow: 0 0 6px color-mix(in srgb, var(--accent) 55%, transparent);\n}\n" +
    ":root[data-counter='plain'] {\n  --font-family-counter: var(--font-family-ui);\n  --counter-glow: none;\n}\n" +
    '/* High-contrast Mirage (pref): black surfaces, strong borders, white text. Values equal HIGH_CONTRAST_SURFACES. */\n' +
    ":root[data-contrast='high'][data-theme='dark'] {\n  --bg: #000000;\n  --panel: #0a0a0f;\n  --panel-2: #14141c;\n  --border: #9aa0b4;\n  --text: #ffffff;\n  --muted: #d0d4e0;\n  --counter-glow: none;\n}\n" +
    '/* High-contrast Light (pref): white surfaces, strong dark borders, black text. Values equal HIGH_CONTRAST_LIGHT_SURFACES. */\n' +
    ":root[data-contrast='high'][data-theme='light'] {\n  --bg: #ffffff;\n  --panel: #ffffff;\n  --panel-2: #eef0f4;\n  --border: #4a505e;\n  --text: #000000;\n  --muted: #2f3440;\n  --counter-glow: none;\n}\n" +
    ":root[data-reduce-motion='false'] {\n  --motion-fast: 90ms;\n  --motion-base: 160ms;\n  --motion-slow: 280ms;\n}\n"
  return `${head}${root}${compact}${errorTextLight}${reduce}`
}
