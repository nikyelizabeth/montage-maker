// window.api subset shim for the web build. The desktop preload exposes ~60 services; the web build
// implements the few the Quick flow needs and answers every other call with a "desktop only" result
// (never a fake success), recording the name so the report can list what the renderer still calls.
export interface ApiShimOptions {
  /** Real implementations (WebPlatform-backed), keyed by service name. */
  impl?: Record<string, (...args: unknown[]) => unknown>
}

export interface ApiShim {
  api: Record<string, unknown>
  /** Names of services the renderer asked for that the web build does not provide. */
  unsupported: Set<string>
}

const DESKTOP_ONLY = (name: string): Error => new Error(`"${name}" is available in the desktop app only.`)

export function createApiShim(opts: ApiShimOptions = {}): ApiShim {
  const unsupported = new Set<string>()
  const impl = opts.impl ?? {}
  const target: Record<string, unknown> = {}
  const api = new Proxy(target, {
    get(_t, prop) {
      if (typeof prop !== 'string') return undefined
      if (prop === 'then') return undefined // never look like a thenable
      if (prop in impl) return impl[prop]
      // Event subscriptions (onXxx) return an unsubscribe no-op so effects can clean up.
      if (/^on[A-Z]/.test(prop)) {
        return () => () => undefined
      }
      return (..._args: unknown[]) => {
        unsupported.add(prop)
        return Promise.reject(DESKTOP_ONLY(prop))
      }
    },
  })
  return { api, unsupported }
}
