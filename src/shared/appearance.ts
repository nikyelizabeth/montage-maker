/**
 * Appearance (UI 1.6.2, UI-1): theme (Follow System, Light, Dark) and accent colour.
 * Pure: no Electron or DOM import, so it is unit-tested. The renderer applies it as `data-theme` / `data-accent` on the
 * document element (`renderer/src/appearance.ts`); the main process uses it for window backgrounds and the title bar.
 * The CSS in `styles.css` holds the same values; `test/appearance.test.ts` fails if the two drift.
 * Accent colours appear only on selected / active / focus / progress parts of the interface. Preview and export never use them.
 */
import { THEME } from './theme'

export const THEME_MODES = ['system', 'light', 'dark'] as const
export type ThemeMode = (typeof THEME_MODES)[number]
export type ResolvedTheme = 'light' | 'dark'

export const ACCENTS = ['purple', 'blue', 'teal', 'green', 'pink', 'orange', 'graphite'] as const
export type AccentName = (typeof ACCENTS)[number]

export const THEME_LABEL: Readonly<Record<ThemeMode, string>> = { system: 'Follow system', light: 'Light', dark: 'Dark' }
export const ACCENT_LABEL: Readonly<Record<AccentName, string>> = {
  purple: 'Purple',
  blue: 'Blue',
  teal: 'Teal',
  green: 'Green',
  pink: 'Pink',
  orange: 'Orange',
  graphite: 'Graphite'
}

/** Surface style of the music workspace (DAW-UI-polish-b cp4). Tokens only: each style re-maps the `--surface-*` levels to palette tokens. */
export const DAW_STYLES = ['mirage', 'studio', 'hardware'] as const
export type DawStyle = (typeof DAW_STYLES)[number]
export const DAW_STYLE_LABEL: Readonly<Record<DawStyle, string>> = { mirage: 'Mirage', studio: 'Studio Dark', hardware: 'Hardware' }
export const isDawStyle = (v: unknown): v is DawStyle => typeof v === 'string' && (DAW_STYLES as readonly string[]).includes(v)

export interface Appearance {
  theme: ThemeMode
  accent: AccentName
  /** Music workspace surface style; absent means Mirage (the default). */
  daw?: Exclude<DawStyle, 'mirage'>
  /** A colour of the user's own (#rrggbb). Used instead of `accent` while set; only kept when it passes `checkCustomAccent`. */
  custom?: string
}

/** What the app uses before a profile is open and whenever settings are not readable (locked, decoy, picker): never a profile's own choice. */
export const DEFAULT_APPEARANCE: Readonly<Appearance> = { theme: 'system', accent: 'purple' }

/** Surface and text colours per theme (`dark` equals `THEME`). */
export interface Surfaces {
  bg: string
  panel: string
  panel2: string
  border: string
  text: string
  muted: string
  danger: string
  warn: string
  ok: string
}

export const SURFACES: Readonly<Record<ResolvedTheme, Surfaces>> = {
  dark: { bg: THEME.bg, panel: THEME.panel, panel2: THEME.panel2, border: THEME.border, text: THEME.text, muted: THEME.muted, danger: THEME.danger, warn: '#e0a030', ok: '#2ed47a' },
  light: { bg: '#f4f5f8', panel: '#ffffff', panel2: '#eceef3', border: '#cfd3dc', text: '#1b1e26', muted: '#586070', danger: '#c62839', warn: '#9a5b00', ok: '#16794a' }
}

/** Media-kind colours (Photo, GIF, Video, Audio) per theme. */
export const KINDS: Readonly<Record<ResolvedTheme, Record<'photo' | 'gif' | 'video' | 'audio', string>>> = {
  dark: { photo: THEME.photo, gif: THEME.gif, video: THEME.video, audio: THEME.audio },
  light: { photo: '#1b78d1', gif: '#c76a0a', video: '#1a8f50', audio: '#a82fc4' }
}

export interface AccentColors {
  /** Fill of selected / active / progress parts. */
  accent: string
  /** Accent used as text or a thin line on the surfaces (links, focus ring). */
  accent2: string
  /** Text drawn on the fill. */
  fg: string
}

export const ACCENT_COLORS: Readonly<Record<ResolvedTheme, Record<AccentName, AccentColors>>> = {
  dark: {
    purple: { accent: THEME.accent, accent2: THEME.accent2, fg: '#000000' },
    blue: { accent: '#3b82f6', accent2: '#7db0ff', fg: '#10131a' },
    teal: { accent: '#14b8a6', accent2: '#5eead4', fg: '#06201d' },
    green: { accent: '#22c55e', accent2: '#6ee79a', fg: '#04200f' },
    pink: { accent: '#ec4899', accent2: '#f59cc7', fg: '#10131a' },
    orange: { accent: '#f97316', accent2: '#fdba74', fg: '#231004' },
    graphite: { accent: '#8a93a6', accent2: '#b8bfcd', fg: '#10131a' }
  },
  light: {
    purple: { accent: '#6a4ae8', accent2: '#5638c9', fg: '#ffffff' },
    blue: { accent: '#2563eb', accent2: '#1d4ed8', fg: '#ffffff' },
    teal: { accent: '#0f766e', accent2: '#0f766e', fg: '#ffffff' },
    green: { accent: '#15803d', accent2: '#166534', fg: '#ffffff' },
    pink: { accent: '#db2777', accent2: '#be185d', fg: '#ffffff' },
    orange: { accent: '#c2410c', accent2: '#9a3412', fg: '#ffffff' },
    graphite: { accent: '#4b5563', accent2: '#374151', fg: '#ffffff' }
  }
}

const HEX = /^#[0-9a-fA-F]{6}$/

export const isAccent = (v: unknown): v is AccentName => typeof v === 'string' && (ACCENTS as readonly string[]).includes(v)
export const isThemeMode = (v: unknown): v is ThemeMode => typeof v === 'string' && (THEME_MODES as readonly string[]).includes(v)

/** WCAG relative luminance of #rrggbb. */
export function luminance(hex: string): number {
  const ch = (i: number): number => {
    const s = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * ch(0) + 0.7152 * ch(1) + 0.0722 * ch(2)
}

/** WCAG contrast ratio (1 to 21) between two #rrggbb colours. */
export function contrast(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

const toHex = (n: number): string => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0')

/** Mix `a` towards `b` by `t` (0 to 1). */
export function mix(a: string, b: string, t: number): string {
  const c = (hex: string, i: number): number => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
  return `#${[0, 1, 2].map((i) => toHex(c(a, i) + (c(b, i) - c(a, i)) * t)).join('')}`
}

/** `rgba()` text for a #rrggbb colour (used where a canvas needs a translucent accent). Unknown input gives the default accent. */
export function withAlpha(hex: string, alpha: number): string {
  const h = HEX.test(hex) ? hex : THEME.accent
  return `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${alpha})`
}

const FG_LIGHT = '#ffffff'
const FG_DARK = '#10131a'

/** The text colour with the better contrast on a fill. */
export const bestForeground = (fill: string): string => (contrast(fill, FG_LIGHT) >= contrast(fill, FG_DARK) ? FG_LIGHT : FG_DARK)

/** Colours of a custom accent for one theme: the fill as chosen, a text-safe variant, and the better text colour on the fill. */
export function customColors(hex: string, theme: ResolvedTheme): AccentColors {
  const s = SURFACES[theme]
  const toward = theme === 'dark' ? '#ffffff' : '#000000'
  let accent2 = hex
  for (let t = 0; t <= 1 && contrast(accent2, s.panel2) < 4.5; t += 0.05) accent2 = mix(hex, toward, t)
  return { accent: hex, accent2, fg: bestForeground(hex) }
}

export interface AccentCheck {
  ok: boolean
  /** Plain-language reason when not ok. */
  reason?: string
}

/**
 * A custom accent is safe when, in BOTH themes, it stands out from the panel behind it (3:1, so a focus ring or selection
 * can be seen) and text on it reads (3:1 for the bold button labels). Anything else is refused, never adjusted silently.
 */
export function checkCustomAccent(hex: unknown): AccentCheck {
  if (typeof hex !== 'string' || !HEX.test(hex)) return { ok: false, reason: 'Use a colour like #3366cc.' }
  for (const theme of ['dark', 'light'] as const) {
    const s = SURFACES[theme]
    if (contrast(hex, s.panel) < 3 || contrast(hex, s.bg) < 3)
      return { ok: false, reason: `Too close to the ${theme} background to see clearly. Pick a ${theme === 'dark' ? 'lighter' : 'darker'} or stronger colour.` }
    const c = customColors(hex, theme)
    if (contrast(c.fg, hex) < 3) return { ok: false, reason: 'Text on this colour would be hard to read. Pick a stronger colour.' }
  }
  return { ok: true }
}

/** Reads a stored appearance; anything unknown falls back to the default (never throws). */
export function cleanAppearance(v: unknown): Appearance {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
  const custom = typeof o['custom'] === 'string' && checkCustomAccent(o['custom'].toLowerCase()).ok ? o['custom'].toLowerCase() : undefined
  return {
    theme: isThemeMode(o['theme']) ? o['theme'] : DEFAULT_APPEARANCE.theme,
    accent: isAccent(o['accent']) ? o['accent'] : DEFAULT_APPEARANCE.accent,
    ...(custom ? { custom } : {}),
    ...(isDawStyle(o['daw']) && o['daw'] !== 'mirage' ? { daw: o['daw'] } : {})
  }
}

/**
 * The appearance a window may use. Locked, decoy or no settings: the neutral default, so a locked profile's choice is
 * never visible before unlock.
 */
export function effectiveAppearance(stored: unknown, readable: boolean): Appearance {
  return readable ? cleanAppearance(stored) : { ...DEFAULT_APPEARANCE }
}

export const resolveTheme = (mode: ThemeMode, systemDark: boolean): ResolvedTheme => (mode === 'system' ? (systemDark ? 'dark' : 'light') : mode)

/** The accent colours in force for an appearance and resolved theme. */
export const accentColors = (a: Appearance, theme: ResolvedTheme): AccentColors => (a.custom ? customColors(a.custom, theme) : ACCENT_COLORS[theme][a.accent])

/** Window background (before first paint) and title-bar overlay colours of the main process. */
export function windowColors(theme: ResolvedTheme): { background: string; overlay: string; symbol: string } {
  const s = SURFACES[theme]
  return { background: s.bg, overlay: s.panel, symbol: s.text }
}
