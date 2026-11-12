/**
 * Browser-session Chrome identity (FIX-browser-normal-chrome-identity).
 * Builds a normal desktop Chrome user agent and matching Sec-CH-UA brands from the
 * bundled Chromium version so ordinary sites do not treat the in-app Browser as a bot.
 * Does not spoof other browsers, solve CAPTCHAs, or bypass site protections.
 */

export type BrowserChromeIdentity = {
  /** Reduced Chrome UA (major.0.0.0), no Electron/app tokens. */
  userAgent: string
  /** Comma-separated Accept-Language value for session.setUserAgent. */
  acceptLanguage: string
  /** Sec-CH-UA brand list for request headers / userAgentData.brands. */
  brands: ReadonlyArray<{ brand: string; version: string }>
  /** Sec-CH-UA header value. */
  secChUa: string
  secChUaMobile: '?0'
  secChUaPlatform: '"Windows"' | '"macOS"' | '"Linux"' | '"Unknown"'
  /** Full Chromium version from process.versions.chrome (or fallback). */
  chromeFull: string
  /** Major version string, e.g. "156". */
  chromeMajor: string
}

const WIN_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/VERSION Safari/537.36'
const MAC_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/VERSION Safari/537.36'
const LINUX_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/VERSION Safari/537.36'

/** Chrome UA-reduction form: keep major, zero the rest ("156.0.8078.80" → "156.0.0.0"). */
export function reduceChromeVersion(full: string): string {
  const parts = String(full || '')
    .split('.')
    .map((p) => p.replace(/[^\d]/g, ''))
    .filter(Boolean)
  const major = parts[0] || '0'
  return `${major}.0.0.0`
}

export function chromeMajorOf(full: string): string {
  return reduceChromeVersion(full).split('.')[0] || '0'
}

/** Build Chromium + Not=A?Brand brands for the given major (GREASE brand stable for tests). */
export function chromeClientHintBrands(major: string): Array<{ brand: string; version: string }> {
  return [
    { brand: 'Chromium', version: major },
    { brand: 'Not=A?Brand', version: '24' }
  ]
}

export function formatSecChUa(brands: ReadonlyArray<{ brand: string; version: string }>): string {
  return brands.map((b) => `"${b.brand}";v="${b.version}"`).join(', ')
}

/** OS platform token for Sec-CH-UA-Platform and UA template selection. */
export function platformToken(platform: NodeJS.Platform = process.platform): BrowserChromeIdentity['secChUaPlatform'] {
  if (platform === 'win32') return '"Windows"'
  if (platform === 'darwin') return '"macOS"'
  if (platform === 'linux') return '"Linux"'
  return '"Unknown"'
}

function uaTemplate(platform: NodeJS.Platform): string {
  if (platform === 'win32') return WIN_UA
  if (platform === 'darwin') return MAC_UA
  return LINUX_UA
}

/**
 * Accept-Language from an ordered OS language list (e.g. app.getPreferredSystemLanguages()).
 * "en-US,en;q=0.9" style; falls back to en-US.
 */
export function acceptLanguageFrom(langs: readonly string[]): string {
  const clean = [...new Set(langs.map((l) => String(l || '').trim()).filter(Boolean))]
  if (!clean.length) return 'en-US'
  if (clean.length === 1) return clean[0]!
  return clean
    .map((lang, i) => {
      if (i === 0) return lang
      const q = Math.max(10, 100 - i * 10) / 100
      return `${lang};q=${q === 1 ? '1' : q.toFixed(1)}`
    })
    .join(',')
}

export type BuildBrowserChromeIdentityOpts = {
  /** process.versions.chrome — required for a truthful match; never hard-code an older version. */
  chromeVersion: string
  platform?: NodeJS.Platform
  languages?: readonly string[]
}

/** Pure builder: Chrome UA + client hints from the bundled Chromium version. */
export function buildBrowserChromeIdentity(opts: BuildBrowserChromeIdentityOpts): BrowserChromeIdentity {
  const chromeFull = String(opts.chromeVersion || '').trim() || '0.0.0.0'
  const reduced = reduceChromeVersion(chromeFull)
  const chromeMajor = chromeMajorOf(chromeFull)
  const platform = opts.platform ?? process.platform
  const brands = chromeClientHintBrands(chromeMajor)
  return {
    userAgent: uaTemplate(platform).replace('VERSION', reduced),
    acceptLanguage: acceptLanguageFrom(opts.languages ?? []),
    brands,
    secChUa: formatSecChUa(brands),
    secChUaMobile: '?0',
    secChUaPlatform: platformToken(platform),
    chromeFull,
    chromeMajor
  }
}

/** True when a UA still advertises Electron or a Montage app token. */
export function uaLeaksEmbeddedApp(ua: string): boolean {
  return /\bElectron\/|\bMontage(?:\sMirage)?\//i.test(ua)
}

/**
 * Page script applied to Browser tabs (main world): navigator.webdriver must not read as true,
 * and userAgentData brands must match the session Sec-CH-UA list. No CAPTCHA/fingerprint bypass.
 */
export function browserPageIdentityScript(identity: BrowserChromeIdentity): string {
  const brands = JSON.stringify(identity.brands)
  const platform = JSON.stringify(identity.secChUaPlatform.replace(/"/g, ''))
  const full = JSON.stringify(identity.chromeFull)
  const ua = JSON.stringify(identity.userAgent)
  return `(() => {
  try {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => undefined, configurable: true });
  } catch (_) {}
  try {
    if (navigator.webdriver) Object.defineProperty(navigator, 'webdriver', { get: () => undefined, configurable: true });
  } catch (_) {}
  try {
    const brands = ${brands};
    const platform = ${platform};
    const full = ${full};
    const base = {
      brands,
      mobile: false,
      platform,
      getHighEntropyValues: async (hints) => {
        const out = {
          brands,
          mobile: false,
          platform,
          uaFullVersion: full,
          fullVersionList: brands.map((b) => ({ brand: b.brand, version: full }))
        };
        return out;
      },
      toJSON: () => ({ brands, mobile: false, platform })
    };
    Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => base, configurable: true });
  } catch (_) {}
  try {
    Object.defineProperty(Navigator.prototype, 'userAgent', { get: () => ${ua}, configurable: true });
  } catch (_) {}
})();`
}

/** Minimal session surface used by applyBrowserSessionIdentity (Electron Session satisfies this). */
export type BrowserIdentitySession = {
  setUserAgent: (ua: string, acceptLanguages?: string) => void
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- keep Electron Session out of this pure helper
  webRequest: { onBeforeSendHeaders: (filter: { urls: string[] }, listener: (...args: any[]) => void) => void }
}

/**
 * Apply Chrome UA + Accept-Language and aligned Sec-CH-UA* request headers on a Browser session.
 * Idempotent when the caller tracks which sessions were hardened.
 */
export function applyBrowserSessionIdentity(ses: BrowserIdentitySession, identity: BrowserChromeIdentity): void {
  ses.setUserAgent(identity.userAgent, identity.acceptLanguage)
  ses.webRequest.onBeforeSendHeaders({ urls: ['http://*/*', 'https://*/*'] }, (details, cb) => {
    const headers = { ...details.requestHeaders }
    // Drop any casing variants so Chromium cannot send a conflicting Electron brand list.
    for (const key of Object.keys(headers)) {
      const low = key.toLowerCase()
      if (low === 'sec-ch-ua' || low === 'sec-ch-ua-mobile' || low === 'sec-ch-ua-platform' || low === 'accept-language' || low === 'user-agent') {
        delete headers[key]
      }
    }
    headers['User-Agent'] = identity.userAgent
    headers['Accept-Language'] = identity.acceptLanguage
    headers['sec-ch-ua'] = identity.secChUa
    headers['sec-ch-ua-mobile'] = identity.secChUaMobile
    headers['sec-ch-ua-platform'] = identity.secChUaPlatform
    cb({ requestHeaders: headers })
  })
}
