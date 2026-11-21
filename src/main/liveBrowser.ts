/**
 * Live sandboxed browser-source session broker (LIVE-browser).
 * Separate from the Browser workspace (`browser.ts`): each Live source gets its own in-memory partition
 * (no `persist:`), no preload, Node off, permissions denied, no file://. Protected profiles refuse.
 * Dry-run (no Electron session API) still enforces policy for CI / null-device tests.
 */
import {
  authorizeLiveBrowserUrl,
  liveBrowserPartition,
  type LiveBrowserAuthResult,
  type LiveBrowserLimits,
  type LiveBrowserRuntimeState
} from '../shared/live/browserPolicy'
import { applyLiveBrowserFault } from '../shared/live/browserAdapter'

/** Minimal session surface we harden (injected so unit tests need no Electron display). */
export type LiveBrowserSession = {
  clearStorageData: () => Promise<unknown>
  setPermissionRequestHandler: (handler: (wc: unknown, permission: string, cb: (allow: boolean) => void) => void) => void
  setPermissionCheckHandler: (handler: () => boolean) => void
  setDisplayMediaRequestHandler?: (handler: (req: unknown, cb: (streams: object) => void) => void) => void
  setDevicePermissionHandler?: (handler: () => boolean) => void
  webRequest?: {
    onBeforeRequest: (
      filter: { urls: string[] },
      listener: (details: { url: string }, cb: (response: { cancel: boolean }) => void) => void
    ) => void
  }
}

export type LiveBrowserSessionFactory = (partition: string) => LiveBrowserSession

export type LiveBrowserEntry = {
  sourceId: string
  url: string
  partition: string
  state: LiveBrowserRuntimeState
  width: number
  height: number
  fps: number
}

export type LiveBrowserBrokerDeps = {
  /** True when the unlocked profile uses encryption / is a protected profile. */
  protectedProfile: () => boolean
  /** Stable key so partitions never collide across profiles in one process. */
  profileKey: () => string
  /** Null / omitted = dry-run (policy + bookkeeping only; CI). */
  sessionFactory?: LiveBrowserSessionFactory | null
}

export type LiveBrowserBroker = {
  authorize: (
    sourceId: string,
    url: string,
    userInitiated: boolean,
    limits?: Partial<LiveBrowserLimits>
  ) => Promise<LiveBrowserAuthResult & { partition?: string }>
  revoke: (sourceId: string, userInitiated: boolean) => Promise<{ ok: true } | { ok: false; error: string }>
  status: (sourceId?: string) => LiveBrowserEntry | LiveBrowserEntry[] | null
  fault: (sourceId: string, reason: 'crash' | 'overload' | 'navigation-blocked') => LiveBrowserEntry | null
  /** Drop every Live browser partition (profile lock / switch). */
  clearAll: () => Promise<void>
}

function harden(ses: LiveBrowserSession): void {
  ses.setPermissionRequestHandler((_wc, _permission, cb) => cb(false))
  ses.setPermissionCheckHandler(() => false)
  ses.setDevicePermissionHandler?.(() => false)
  ses.setDisplayMediaRequestHandler?.((_req, cb) => cb({}))
  ses.webRequest?.onBeforeRequest({ urls: ['<all_urls>'] }, (details, cb) => {
    let ok = false
    try {
      const u = new URL(details.url)
      ok = u.protocol === 'http:' || u.protocol === 'https:'
    } catch {
      ok = false
    }
    cb({ cancel: !ok })
  })
}

export function createLiveBrowserBroker(deps: LiveBrowserBrokerDeps): LiveBrowserBroker {
  const entries = new Map<string, LiveBrowserEntry>()
  const hardened = new WeakSet<object>()

  const sessionFor = (partition: string): LiveBrowserSession | null => {
    if (!deps.sessionFactory) return null
    const ses = deps.sessionFactory(partition)
    if (!hardened.has(ses as object)) {
      harden(ses)
      hardened.add(ses as object)
    }
    return ses
  }

  return {
    async authorize(sourceId, url, userInitiated, limits) {
      const id = typeof sourceId === 'string' ? sourceId.trim() : ''
      if (!id) return { ok: false, error: 'Source not found' }
      const authorizedCount = [...entries.values()].filter((e) => e.state !== 'revoked' && e.sourceId !== id).length
      const r = authorizeLiveBrowserUrl(url, {
        protectedProfile: deps.protectedProfile(),
        userInitiated,
        limits,
        authorizedCount
      })
      if (!r.ok) return r
      const partition = liveBrowserPartition(deps.profileKey(), id)
      const ses = sessionFor(partition)
      // Fresh authorize: wipe any leftover cookies/cache from a previous grant of this partition name.
      if (ses) await ses.clearStorageData().catch(() => {})
      const entry: LiveBrowserEntry = {
        sourceId: id,
        url: r.url,
        partition,
        state: 'authorized',
        width: r.width,
        height: r.height,
        fps: r.fps
      }
      entries.set(id, entry)
      return { ...r, partition }
    },

    async revoke(sourceId, userInitiated) {
      if (userInitiated !== true) return { ok: false, error: 'Revoke a browser source with the Revoke button.' }
      const id = typeof sourceId === 'string' ? sourceId.trim() : ''
      const cur = id ? entries.get(id) : undefined
      if (!cur) {
        // Idempotent: nothing to clear.
        return { ok: true }
      }
      const ses = sessionFor(cur.partition)
      if (ses) await ses.clearStorageData().catch(() => {})
      const next = applyLiveBrowserFault(cur.state, 'revoke')
      entries.set(id, { ...cur, state: next.state, url: '' })
      entries.delete(id)
      return { ok: true }
    },

    status(sourceId) {
      if (sourceId === undefined) return [...entries.values()]
      return entries.get(sourceId) ?? null
    },

    fault(sourceId, reason) {
      const cur = entries.get(sourceId)
      if (!cur) return null
      const next = applyLiveBrowserFault(cur.state, reason)
      const updated = { ...cur, state: next.state }
      entries.set(sourceId, updated)
      return updated
    },

    async clearAll() {
      for (const e of entries.values()) {
        const ses = sessionFor(e.partition)
        if (ses) await ses.clearStorageData().catch(() => {})
      }
      entries.clear()
    }
  }
}
