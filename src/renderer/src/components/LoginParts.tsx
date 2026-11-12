import { useSyncExternalStore } from 'react'
import { BrandMark } from './BrandMark'

/** App version, injected at build time (electron.vite.config.ts); empty when run without the build (tests). */
declare const __MM_VERSION__: string | undefined

/** The faint logo watermark behind the Login / profile chooser (Login.png). Decorative. */
export function LoginWatermark(): React.JSX.Element {
  return (
    <div className="login-watermark" aria-hidden="true">
      <BrandMark size={640} />
    </div>
  )
}

/** The theme the page is showing (set on <html> by the app), for the footer: the skin name, plus the
 * mode when it is not the default dark ("Mirage · Light", "Mirage · High contrast"). */
export function themeLabel(): string {
  const root = document.documentElement.dataset
  const t = root.skin ?? 'mirage'
  const skin = t.charAt(0).toUpperCase() + t.slice(1).replace(/-/g, ' ')
  const modes = [root.theme === 'light' ? 'Light' : '', root.contrast === 'high' ? 'High contrast' : ''].filter(Boolean)
  return modes.length ? `${skin} · ${modes.join(' · ')}` : skin
}

/** Re-render when the app changes the theme attributes on <html> (the label is read from them). */
function subscribeTheme(onChange: () => void): () => void {
  const obs = new MutationObserver(onChange)
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-skin', 'data-theme', 'data-contrast'] })
  return () => obs.disconnect()
}

/** Footer: version · encryption note · theme. */
export function LoginFooter(): React.JSX.Element {
  const version = typeof __MM_VERSION__ === 'string' ? __MM_VERSION__ : ''
  const theme = useSyncExternalStore(subscribeTheme, themeLabel)
  return (
    <div className="login-footer">
      <span>{version ? `Version ${version}` : 'Montage Mirage'}</span>
      <span aria-hidden="true">·</span>
      <span>Profiles are encrypted on this device</span>
      <span aria-hidden="true">·</span>
      <span>Theme: {theme}</span>
    </div>
  )
}
