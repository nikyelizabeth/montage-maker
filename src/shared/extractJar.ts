/**
 * A small in-memory cookie jar for one extraction job. Extraction requests do not use the Browser's cookie store for writing:
 * cookies a download answers with (token-session CDNs set one on the first hop and want it on the segments) live here, for
 * this job only, and are merged after the Browser's own cookies for the same address. Never persisted, never shown.
 */
export interface JarCookie {
  name: string
  value: string
  host: string
  hostOnly: boolean
  path: string
  secure: boolean
  expires: number | null
}

const MAX_COOKIES = 64

export function parseSetCookie(header: string, url: string, now = Date.now()): JarCookie | null {
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return null
  }
  const parts = header.split(';')
  const first = parts.shift() ?? ''
  const eq = first.indexOf('=')
  if (eq < 1) return null
  const c: JarCookie = { name: first.slice(0, eq).trim(), value: first.slice(eq + 1).trim(), host: u.hostname.toLowerCase(), hostOnly: true, path: '/', secure: false, expires: null }
  if (!c.name || c.name.length > 256 || c.value.length > 4096) return null
  const dir = u.pathname.slice(0, u.pathname.lastIndexOf('/')) || '/'
  c.path = dir
  for (const a of parts) {
    const i = a.indexOf('=')
    const k = (i < 0 ? a : a.slice(0, i)).trim().toLowerCase()
    const v = i < 0 ? '' : a.slice(i + 1).trim()
    if (k === 'domain' && v) {
      const d = v.replace(/^\./, '').toLowerCase()
      if (c.host !== d && !c.host.endsWith(`.${d}`)) return null // a host may only set cookies for itself or a parent
      if (!d.includes('.')) return null
      c.host = d
      c.hostOnly = false
    } else if (k === 'path' && v.startsWith('/')) c.path = v
    else if (k === 'secure') c.secure = true
    else if (k === 'max-age' && /^-?\d+$/.test(v)) c.expires = now + Number(v) * 1000
    else if (k === 'expires' && c.expires === null) {
      const t = Date.parse(v)
      if (!Number.isNaN(t)) c.expires = t
    }
  }
  return c
}

export function addToJar(jar: JarCookie[], c: JarCookie, now = Date.now()): JarCookie[] {
  const kept = jar.filter((x) => !(x.name === c.name && x.host === c.host && x.path === c.path) && (x.expires === null || x.expires > now))
  if (c.expires !== null && c.expires <= now) return kept
  return [...kept, c].slice(-MAX_COOKIES)
}

/** Cookies from the jar that apply to the address, longest path first (as browsers order them). */
export function jarFor(jar: JarCookie[], url: string, now = Date.now()): { name: string; value: string }[] {
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return []
  }
  const host = u.hostname.toLowerCase()
  return jar
    .filter((c) => (c.expires === null || c.expires > now) && (c.hostOnly ? host === c.host : host === c.host || host.endsWith(`.${c.host}`)) && (!c.secure || u.protocol === 'https:') && (u.pathname === c.path || u.pathname.startsWith(c.path.endsWith('/') ? c.path : `${c.path}/`)))
    .sort((a, b) => b.path.length - a.path.length)
}

/** The Cookie header: the Browser's cookies for the address, with the job's own cookies replacing same-named ones. */
export function cookieHeader(browser: { name: string; value: string }[], jarCookies: { name: string; value: string }[]): string {
  const own = new Set(jarCookies.map((c) => c.name))
  return [...jarCookies, ...browser.filter((c) => !own.has(c.name))].map((c) => `${c.name}=${c.value}`).join('; ')
}
