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

/** The theme the page is showing (set on <html> by the app), for the footer. */
function themeLabel(): string {
  const t = document.documentElement.dataset.skin ?? 'mirage'
  return t.charAt(0).toUpperCase() + t.slice(1).replace(/-/g, ' ')
}

/** Footer: version · encryption note · theme. */
export function LoginFooter(): React.JSX.Element {
  const version = typeof __MM_VERSION__ === 'string' ? __MM_VERSION__ : ''
  return (
    <div className="login-footer">
      <span>{version ? `Version ${version}` : 'Montage Mirage'}</span>
      <span aria-hidden="true">·</span>
      <span>Profiles are encrypted on this device</span>
      <span aria-hidden="true">·</span>
      <span>Theme: {themeLabel()}</span>
    </div>
  )
}
