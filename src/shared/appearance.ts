/**
 * Appearance (UI 1.6.2, UI-1): theme (Follow System, Light, Dark) and accent colour.
 * Pure: no Electron or DOM import, so it is unit-tested. The renderer applies it as `data-theme` / `data-accent` on the
 * document element (`renderer/src/appearance.ts`); the main process uses it for window backgrounds and the title bar.
 * The CSS in `styles.css` holds the same values; `test/appearance.test.ts` fails if the two drift.
 * Accent colours appear only on selected / active / focus / progress parts of the interface. Preview and export never use them.
 */
import { THEME } from './theme'

/** Themes (3435h slice A). `system` follows Windows: Mirage when dark, Light when light. Mirage is the default. */
export const THEME_MODES = ['system', 'mirage', 'studio', 'hardware', 'light', 'gray', 'pink'] as const
export type ThemeMode = (typeof THEME_MODES)[number]
/** A concrete theme (never `system`). */
export type ThemeSkin = Exclude<ThemeMode, 'system'>
/** The light/dark base of a theme: it picks the accent table, the native theme and `color-scheme`. */
export type ResolvedTheme = 'light' | 'dark'
/** Either a concrete theme or its base (window colours accept both). */
export type WindowTheme = ThemeSkin | ResolvedTheme

/** `mirage` is the Mirage pink (#FF4F9A) default for anyone who never chose an accent; every saved accent is kept. */
export const ACCENTS = ['mirage', 'purple', 'blue', 'teal', 'green', 'pink', 'orange', 'graphite'] as const
export type AccentName = (typeof ACCENTS)[number]

export const THEME_LABEL: Readonly<Record<ThemeMode, string>> = {
  system: 'Follow system',
  mirage: 'Mirage',
  studio: 'Studio Dark',
  hardware: 'Hardware',
  light: 'Light',
  gray: 'Gray',
  pink: 'Pink'
}
export const ACCENT_LABEL: Readonly<Record<AccentName, string>> = {
  mirage: 'Mirage pink',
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
  /** True = in-app brand mark, MIRAGE wordmark and AI button use accent-derived colours (`deriveBrandGradient`). Login, exports and app icons always keep the house brand. Absent = house brand; Appearance turns it on when a custom accent is saved. */
  matchBrandToAccent?: boolean
  /** Settings > Accessibility: true = no animations, false = animate even if Windows asks for less; absent = follow Windows. */
  reduceMotion?: boolean
  /** Settings > Accessibility: UI scale in percent (80-200); absent = 100. */
  uiScale?: number
  /** Settings > Accessibility: offer the colour-blind-safe track colours. Absent = standard palette. */
  colorBlindTracks?: boolean
  /** Settings > Accessibility: high-contrast surfaces and borders (every skin, including Light). Absent = normal contrast. */
  highContrast?: boolean
  /** Settings > Accessibility: the time counters use the plain UI font instead of the display (Share Tech Mono) font. */
  plainCounter?: boolean
}

/** Surface overrides of the high-contrast variant (dark base). `styles.css` holds the same values; every pair is checked in the test. */
export const HIGH_CONTRAST_SURFACES: Readonly<Pick<Surfaces, 'bg' | 'panel' | 'panel2' | 'border' | 'text' | 'muted'>> = {
  bg: '#000000',
  panel: '#0a0a0f',
  panel2: '#14141c',
  border: '#9aa0b4',
  text: '#ffffff',
  muted: '#d0d4e0'
}
/**
 * Surface overrides of the high-contrast variant on the Light skin (FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now):
 * white surfaces, near-black text, dark muted text and strong dark borders. ui/tokens.css holds the same values.
 */
export const HIGH_CONTRAST_LIGHT_SURFACES: Readonly<Pick<Surfaces, 'bg' | 'panel' | 'panel2' | 'border' | 'text' | 'muted'>> = {
  bg: '#ffffff',
  panel: '#ffffff',
  panel2: '#eef0f4',
  border: '#4a505e',
  text: '#000000',
  muted: '#2f3440'
}

export const UI_SCALE_MIN = 80
export const UI_SCALE_MAX = 200
export const UI_SCALE_STEPS = [80, 90, 100, 110, 125, 150, 175, 200] as const

/** A usable UI scale: a whole percent clamped to 80-200, or undefined for 100. */
export function cleanUiScale(v: unknown): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v)) return undefined
  const n = Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN, Math.round(v)))
  return n === 100 ? undefined : n
}

/** What the app uses before a profile is open and whenever settings are not readable (locked, decoy, picker): never a profile's own choice. */
export const DEFAULT_APPEARANCE: Readonly<Appearance> = { theme: 'mirage', accent: 'mirage' }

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
  light: { bg: '#f4f5f8', panel: '#ffffff', panel2: '#eceef3', border: '#cfd3dc', text: '#1b1e26', muted: '#535b6a', danger: '#c62839', warn: '#9a5b00', ok: '#16794a' }
}

/** Surfaces of every concrete theme. Mirage equals the dark base; Light equals the light base. `styles.css` holds the same values. */
export const SKIN_SURFACES: Readonly<Record<ThemeSkin, Surfaces>> = {
  mirage: SURFACES.dark,
  light: SURFACES.light,
  studio: { bg: '#101216', panel: '#16181d', panel2: '#1b1e24', border: '#2b2f38', text: '#e6e8ee', muted: '#999faf', danger: THEME.danger, warn: '#e0a030', ok: '#2ed47a' },
  hardware: { bg: '#0b0c0e', panel: '#14161a', panel2: '#1c1f24', border: '#343841', text: '#eceef2', muted: '#9aa1b0', danger: THEME.danger, warn: '#e0a030', ok: '#2ed47a' },
  gray: { bg: '#2b2d31', panel: '#36393f', panel2: '#40444a', border: '#585d66', text: '#f0f1f3', muted: '#c5c9d0', danger: '#ffa3ac', warn: '#f0b94a', ok: '#52dc8f' },
  pink: { bg: '#1d1018', panel: '#281723', panel2: '#341d2e', border: '#563249', text: '#fbeaf3', muted: '#cfa5bd', danger: '#ff7a8a', warn: '#f0b94a', ok: '#4ade90' }
}

/** Settings > Appearance preview of a theme: the concrete skins it shows (`system` shows Mirage and Light side by side). */
export const themePreviewSkins = (mode: ThemeMode): readonly ThemeSkin[] => (mode === 'system' ? ['mirage', 'light'] : [mode])

/** Light or dark base of a concrete theme. */
export const skinBase = (skin: ThemeSkin): ResolvedTheme => (skin === 'light' ? 'light' : 'dark')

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
    mirage: { accent: '#ff4f9a', accent2: '#ff8fc0', fg: '#10131a' },
    purple: { accent: THEME.accent, accent2: THEME.accent2, fg: '#000000' },
    blue: { accent: '#3b82f6', accent2: '#7db0ff', fg: '#10131a' },
    teal: { accent: '#14b8a6', accent2: '#5eead4', fg: '#06201d' },
    green: { accent: '#22c55e', accent2: '#6ee79a', fg: '#04200f' },
    pink: { accent: '#ec4899', accent2: '#f59cc7', fg: '#10131a' },
    orange: { accent: '#f97316', accent2: '#fdba74', fg: '#231004' },
    graphite: { accent: '#8a93a6', accent2: '#b8bfcd', fg: '#10131a' }
  },
  light: {
    mirage: { accent: '#db2777', accent2: '#be185d', fg: '#ffffff' },
    purple: { accent: '#6a4ae8', accent2: '#5638c9', fg: '#ffffff' },
    blue: { accent: '#2563eb', accent2: '#1d4ed8', fg: '#ffffff' },
    teal: { accent: '#0f766e', accent2: '#0f766e', fg: '#ffffff' },
    green: { accent: '#15803d', accent2: '#166534', fg: '#ffffff' },
    pink: { accent: '#db2777', accent2: '#be185d', fg: '#ffffff' },
    orange: { accent: '#c2410c', accent2: '#9a3412', fg: '#ffffff' },
    graphite: { accent: '#4b5563', accent2: '#374151', fg: '#ffffff' }
  }
}

/**
 * Brand pink / violet as text or an outline on the surfaces (`--brand-text-pink` / `--brand-text-violet`, music LCD and play key).
 * Dark themes use the brand colours themselves; Light uses darker ink so the counters read (QA-all-themes-sweep-now).
 */
export const BRAND_TEXT: Readonly<Record<ResolvedTheme, { pink: string; violet: string }>> = {
  dark: { pink: '#ff4f9a', violet: '#9b7bff' },
  light: { pink: '#be185d', violet: '#5638c9' }
}
/** Home "Video" project chip fill (`--hub-video-chip`; the chip's text is the page colour `--bg`). Dark = track slot 5. */
export const HUB_VIDEO_CHIP: Readonly<Record<ResolvedTheme, string>> = { dark: '#56b4e9', light: '#1f6aa5' }
/** Gray's page is lighter than the other dark themes: slightly lighter brand ink there (`:root[data-skin='gray']`). */
export const BRAND_TEXT_GRAY = { pink: '#ff66a8', violet: '#ab90ff' } as const
/**
 * Badges on a picture (media-tile index, length, "shared" chip, hover buttons; preview panel numbers): a black scrim at
 * `scrimAlpha` (the shared `--scrim`, ui/tokens.css) with light ink (`--on-scrim`), the same in every theme
 * (FIX-UIREVIEW-QA-all-themes-sweep-now).
 */
export const ON_SCRIM = { ink: '#ffffff', scrimAlpha: 0.65 } as const
/** Opacity of an idle ("off") level-meter segment (`--meter-off`). Light raised so idle segments stay >= 1.5:1 on the transport. */
export const METER_OFF_OPACITY: Readonly<Record<ResolvedTheme, number>> = { dark: 0.22, light: 0.5 }
export const brandText = (skin: ThemeSkin): { pink: string; violet: string } => (skin === 'gray' ? BRAND_TEXT_GRAY : BRAND_TEXT[skinBase(skin)])

/**
 * Per-theme accent replacements (QA-all-themes-sweep-now): the Gray theme's panels are lighter than the other dark themes,
 * so the dark Purple, Blue and Pink fills fell under 3:1 there. `styles.css` holds the same values
 * (`:root[data-skin='gray'][data-accent=...]`); `test/themeContrast.test.ts` checks both.
 */
export const SKIN_ACCENT_OVERRIDES: Readonly<Partial<Record<ThemeSkin, Partial<Record<AccentName, AccentColors>>>>> = {
  gray: {
    purple: { accent: '#9479ff', accent2: '#b8a5ff', fg: '#000000' },
    blue: { accent: '#4f8ff7', accent2: '#80b2ff', fg: '#10131a' },
    pink: { accent: '#ee57a1', accent2: '#f59cc7', fg: '#10131a' }
  }
}

/** The accent colours a named accent shows on a concrete theme. */
export const skinAccentColors = (skin: ThemeSkin, accent: AccentName): AccentColors => SKIN_ACCENT_OVERRIDES[skin]?.[accent] ?? ACCENT_COLORS[skinBase(skin)][accent]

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

/** Text-safe custom accent colours against one concrete skin's panel-2 (Gray is lighter than other dark skins). */
export function customColorsForSkin(hex: string, skin: ThemeSkin): AccentColors {
  const s = SKIN_SURFACES[skin]
  const toward = skinBase(skin) === 'dark' ? '#ffffff' : '#000000'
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
 * A custom accent is safe when, on EVERY concrete skin, it stands out from the panel behind it (3:1, so a focus ring or
 * selection can be seen), its text-safe variant reads on panel-2 (4.5:1), and text on the fill reads (3:1). Anything else
 * is refused for new picks (never adjusted silently). Already-saved colours that fail stay in settings (see cleanAppearance)
 * and show the plain-language warning in Appearance settings.
 */
export function checkCustomAccent(hex: unknown): AccentCheck {
  if (typeof hex !== 'string' || !HEX.test(hex)) return { ok: false, reason: 'Use a colour like #3366cc.' }
  for (const skin of THEME_MODES.filter((m): m is ThemeSkin => m !== 'system')) {
    const s = SKIN_SURFACES[skin]
    if (contrast(hex, s.panel) < 3 || contrast(hex, s.bg) < 3)
      return {
        ok: false,
        reason: `Too close to the ${THEME_LABEL[skin]} background to see clearly. Pick a ${skinBase(skin) === 'dark' ? 'lighter' : 'darker'} or stronger colour.`
      }
    const c = customColorsForSkin(hex, skin)
    if (contrast(c.accent2, s.panel2) < 4.5)
      return { ok: false, reason: `Text in this colour would be hard to read on ${THEME_LABEL[skin]}. Pick a stronger colour.` }
    if (contrast(c.fg, hex) < 3) return { ok: false, reason: 'Text on this colour would be hard to read. Pick a stronger colour.' }
  }
  return { ok: true }
}

/** Reads a stored appearance; anything unknown falls back to the default (never throws). */
export function cleanAppearance(v: unknown): Appearance {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
  // Keep a previously saved #rrggbb even when the stricter per-skin check now fails (warning shown in settings).
  const customRaw = typeof o['custom'] === 'string' ? o['custom'].toLowerCase() : undefined
  const custom = customRaw && HEX.test(customRaw) ? customRaw : undefined
  const uiScale = cleanUiScale(o['uiScale'])
  return {
    // 'dark' is the pre-3435h name of what is now Mirage; unknown values fall back to Mirage.
    theme: o['theme'] === 'dark' ? 'mirage' : isThemeMode(o['theme']) ? o['theme'] : DEFAULT_APPEARANCE.theme,
    accent: isAccent(o['accent']) ? o['accent'] : DEFAULT_APPEARANCE.accent,
    ...(custom ? { custom } : {}),
    ...(o['matchBrandToAccent'] === true ? { matchBrandToAccent: true } : {}),
    ...(isDawStyle(o['daw']) && o['daw'] !== 'mirage' ? { daw: o['daw'] } : {}),
    ...(typeof o['reduceMotion'] === 'boolean' ? { reduceMotion: o['reduceMotion'] } : {}),
    ...(uiScale ? { uiScale } : {}),
    ...(o['colorBlindTracks'] === true ? { colorBlindTracks: true } : {}),
    ...(o['highContrast'] === true ? { highContrast: true } : {}),
    ...(o['plainCounter'] === true ? { plainCounter: true } : {})
  }
}

/**
 * The appearance a window may use. Locked, decoy or no settings: the neutral default, so a locked profile's choice is
 * never visible before unlock.
 */
export function effectiveAppearance(stored: unknown, readable: boolean): Appearance {
  return readable ? cleanAppearance(stored) : { ...DEFAULT_APPEARANCE }
}

/** The concrete theme: `system` is Mirage when Windows is dark, Light when it is light. */
export const resolveSkin = (mode: ThemeMode, systemDark: boolean): ThemeSkin => (mode === 'system' ? (systemDark ? 'mirage' : 'light') : mode)

/** Value for Electron's `nativeTheme.themeSource`: `system` follows Windows, every dark theme is `dark`. */
export const nativeThemeSource = (mode: ThemeMode): 'system' | 'light' | 'dark' => (mode === 'system' ? 'system' : skinBase(mode))

/** The light/dark base of the theme in force. */
export const resolveTheme = (mode: ThemeMode, systemDark: boolean): ResolvedTheme => skinBase(resolveSkin(mode, systemDark))

/** The accent colours in force for an appearance and resolved theme. */
export const accentColors = (a: Appearance, theme: ResolvedTheme): AccentColors => (a.custom ? customColors(a.custom, theme) : ACCENT_COLORS[theme][a.accent])

/** Window background (before first paint) and title-bar overlay colours of the main process. */
export function windowColors(theme: WindowTheme): { background: string; overlay: string; symbol: string } {
  const s = theme === 'dark' ? SURFACES.dark : SKIN_SURFACES[theme]
  return { background: s.bg, overlay: s.panel, symbol: s.text }
}
