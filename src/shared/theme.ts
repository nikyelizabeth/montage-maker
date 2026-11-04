/**
 * Colour constants shared by the main process (window backgrounds, title-bar overlay, native pages) and the renderer.
 * The renderer's CSS custom properties in `styles.css` `:root` are the visual source; `test/theme.test.ts` fails if the two drift.
 */
export const THEME = {
  bg: '#0f1115',
  panel: '#171a21',
  panel2: '#1e222b',
  border: '#2a2f3a',
  text: '#e6e8ee',
  muted: '#8a91a3',
  accent: '#7c5cff',
  accent2: '#a48bff',
  photo: '#3fa7ff',
  gif: '#ff9f43',
  video: '#2ed47a',
  audio: '#e056fd',
  danger: '#ff5c6c'
} as const

export type ThemeKey = keyof typeof THEME

/** CSS custom-property name (without `--`) for each constant. */
export const THEME_CSS_VAR: Readonly<Record<ThemeKey, string>> = {
  bg: 'bg',
  panel: 'panel',
  panel2: 'panel-2',
  border: 'border',
  text: 'text',
  muted: 'muted',
  accent: 'accent',
  accent2: 'accent-2',
  photo: 'photo',
  gif: 'gif',
  video: 'video',
  audio: 'audio',
  danger: 'danger'
}

/** Window background (shown before the first paint; must match the title-bar overlay colour, see plan section 12). */
export const WINDOW_BACKGROUND = THEME.bg
