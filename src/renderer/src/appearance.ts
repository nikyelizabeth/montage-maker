import { useEffect } from 'react'
import { deriveBrandGradient } from '../../shared/brandDerive'
import { accentColors, DEFAULT_APPEARANCE, effectiveAppearance, resolveSkin, resolveTheme, skinBase, type Appearance, type ResolvedTheme } from '../../shared/appearance'

/**
 * Applies the appearance to this window's <html> element (UI-1). Every window (editor, pop-outs, monitors) calls
 * `startAppearance`; "Follow system" tracks Windows live through `matchMedia`, no restart.
 * Before settings are readable (locked, decoy, no profile open) the neutral default is used, never a profile's own choice.
 */
let current: Appearance = { ...DEFAULT_APPEARANCE }
let started = false

const mq = (): MediaQueryList | null => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null)

export const resolvedTheme = (): ResolvedTheme => resolveTheme(current.theme, mq()?.matches ?? true)

/** Writes data-theme, data-accent and (for a custom accent) the accent variables. */
export function applyAppearance(a: Appearance, root: HTMLElement = document.documentElement): ResolvedTheme {
  current = a
  const skin = resolveSkin(a.theme, mq()?.matches ?? true)
  const theme = skinBase(skin)
  root.dataset['theme'] = theme
  root.dataset['skin'] = skin
  root.dataset['accent'] = a.custom ? 'custom' : a.accent
  root.dataset['daw'] = a.daw ?? 'mirage'
  // Accessibility: absent reduceMotion follows Windows (the CSS media query); explicit true/false overrides it.
  // Always/Never also write data-motion so the styles.css blanket (and lock shake) see one pipeline with App ui.motion.
  if (a.reduceMotion === undefined) delete root.dataset['reduceMotion']
  else {
    root.dataset['reduceMotion'] = String(a.reduceMotion)
    root.dataset.motion = a.reduceMotion ? 'reduce' : 'full'
  }
  if (a.colorBlindTracks) root.dataset['colorBlind'] = 'true'
  else delete root.dataset['colorBlind']
  if (a.highContrast) root.dataset['contrast'] = 'high'
  else delete root.dataset['contrast']
  if (a.plainCounter) root.dataset['counter'] = 'plain'
  else delete root.dataset['counter']
  root.style.zoom = a.uiScale ? String(a.uiScale / 100) : ''
  for (const v of ['--accent', '--accent-2', '--accent-fg']) root.style.removeProperty(v)
  if (a.custom) {
    const c = accentColors(a, theme)
    root.style.setProperty('--accent', c.accent)
    root.style.setProperty('--accent-2', c.accent2)
    root.style.setProperty('--accent-fg', c.fg)
  }
  // Brand tint: only the in-app mark, wordmark and AI button read these (styles.css); login/lock rules keep the house brand.
  for (const v of ['--brand-tint-a', '--brand-tint-b']) root.style.removeProperty(v)
  delete root.dataset['brand']
  if (a.matchBrandToAccent) {
    const g = deriveBrandGradient(a.custom ? { custom: a.custom } : a.accent, skin, !!a.highContrast)
    if (g.mode !== 'default') {
      root.style.setProperty('--brand-tint-a', g.a)
      root.style.setProperty('--brand-tint-b', g.b)
      root.dataset['brand'] = 'match'
    }
  }
  // Canvases (the timeline) read the tokens when they draw; tell them to draw again.
  window.dispatchEvent(new Event('mm-appearance'))
  return theme
}

/** Starts following Windows for "Follow system". Idempotent. */
export function startAppearance(): void {
  if (started) return
  started = true
  applyAppearance(current)
  mq()?.addEventListener?.('change', () => applyAppearance(current))
}

/**
 * The editor window: applies the open profile's choice (neutral default while settings are unreadable) and tells the main
 * process, which sets the native theme, the title bar and the backgrounds of every window.
 */
export function useAppearance(stored: unknown, readable: boolean): void {
  const a = effectiveAppearance(stored, readable)
  const key = `${a.theme}|${a.accent}|${a.custom ?? ''}|${a.matchBrandToAccent ?? ''}|${a.daw ?? ''}|${a.reduceMotion ?? ''}|${a.uiScale ?? ''}|${a.colorBlindTracks ?? ''}|${a.highContrast ?? ''}|${a.plainCounter ?? ''}`
  useEffect(() => {
    startAppearance()
    applyAppearance(a)
    void window.api.appearance.apply(a).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
}

/** A pop-out or monitor window: follows the editor's appearance (sent by the main process). */
export function followAppearance(): void {
  startAppearance()
  void window.api.appearance
    .get()
    .then((a) => applyAppearance(a))
    .catch(() => {})
  window.api.appearance.onChanged((a) => applyAppearance(a))
}
