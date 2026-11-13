/**
 * Local-only network guard for Mirage Web (Phase 0): media and projects never leave the device.
 * Only same-origin requests (the app's own assets) are allowed; everything else is refused.
 */
export function isAllowedUrl(url: string, origin: string): boolean {
  try {
    const u = new URL(url, origin)
    if (u.protocol === 'blob:' || u.protocol === 'data:') return true
    return u.origin === new URL(origin).origin
  } catch {
    return false
  }
}

export interface GuardLog {
  blocked: string[]
}

/** Wraps fetch (and XHR open when provided) on `target`; blocked requests reject and are logged. */
export function installNetGuard(target: { fetch?: typeof fetch; location?: { origin: string }; XMLHttpRequest?: typeof XMLHttpRequest }): GuardLog {
  const log: GuardLog = { blocked: [] }
  const origin = target.location?.origin ?? 'http://localhost'
  const realFetch = target.fetch?.bind(target)
  if (realFetch) {
    target.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      if (!isAllowedUrl(url, origin)) {
        log.blocked.push(url)
        return Promise.reject(new TypeError('Mirage Web blocks network requests to other origins.'))
      }
      return realFetch(input, init)
    }) as typeof fetch
  }
  const X = target.XMLHttpRequest
  if (X) {
    const open = X.prototype.open
    X.prototype.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
      if (!isAllowedUrl(String(url), origin)) {
        log.blocked.push(String(url))
        throw new Error('Mirage Web blocks network requests to other origins.')
      }
      return (open as (...a: unknown[]) => void).call(this, method, url, ...rest)
    } as typeof X.prototype.open
  }
  return log
}
