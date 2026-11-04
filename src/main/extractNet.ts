/**
 * Transport for extraction requests (D7 security). Requests do not go through the Browser's own session any more:
 *  - "pinned" session (in memory): all traffic goes through the loopback address-pinning proxy (`extractProxy.ts`), which
 *    connects only to addresses it validated itself (no DNS rebinding window).
 *  - "system" session (in memory): used when the system/PAC proxy applies to the address. A proxy resolves the name itself,
 *    so the address cannot be pinned there; only the name pre-check (`checkTarget`) and the per-hop request guard apply.
 * Cookies: the sessions send none of their own. For every request and every redirect hop, the cookies for exactly that hop's
 * address are read from the Browser session in this process, merged with the job's own in-memory jar (cookies the download
 * answered with) and set as the Cookie header; Referer is set the same way. Nothing is exposed to the window or FFmpeg, and
 * nothing is written to the Browser's cookie store. A request is cancelled (never sent bare) if any of this fails.
 */
import { session as electronSession, type Session } from 'electron'
import { refererFor } from '../shared/extract'
import { addToJar, cookieHeader, jarFor, parseSetCookie, type JarCookie } from '../shared/extractJar'
import { startPinProxy, type PinProxy } from './extractProxy'
import { extractionSession } from './browser'

const MARK = 'x-mm-job'
interface Ctx {
  page: string
  jar: JarCookie[]
  /** The job came from a Private Browsing window: cookies are read from that window's session. */
  private: boolean
}
const ctxs = new Map<string, Ctx>()
const byRequest = new Map<number, Ctx>()
const refused = new Map<string, number>()
const REFUSED_MS = 15_000

let guard: (url: string) => Promise<boolean> = async () => false
let allow: () => boolean = () => false
let proxy: Promise<PinProxy> | null = null
let appliedPort = 0
let pinnedSes: Session | null = null
let systemSes: Session | null = null
const hardened = new WeakSet<Session>()

export function initExtractNet(opts: { guard: (url: string) => Promise<boolean>; allowPrivate: () => boolean }): void {
  guard = opts.guard
  allow = opts.allowPrivate
}

const hostPort = (url: string): string => {
  try {
    const u = new URL(url)
    return `${u.hostname.replace(/^\[|\]$/g, '')}:${u.port || (u.protocol === 'https:' ? 443 : 80)}`
  } catch {
    return ''
  }
}
const noteRefused = (hp: string): void => {
  if (!hp) return
  refused.delete(hp)
  refused.set(hp, Date.now())
  if (refused.size > 100) refused.delete(refused.keys().next().value as string)
}
const anyRefused = (): boolean => [...refused.values()].some((t) => Date.now() - t < REFUSED_MS)
/** True if the address (or a redirect hop of the same request) was refused as local a moment ago. */
export function wasRefused(url: string): boolean {
  const t = refused.get(hostPort(url))
  return (!!t && Date.now() - t < REFUSED_MS) || anyRefused()
}

function harden(ses: Session): void {
  if (hardened.has(ses)) return
  hardened.add(ses)
  ses.setPermissionRequestHandler((_wc, _p, cb) => cb(false))
  ses.setPermissionCheckHandler(() => false)
  ses.on('will-download', (e) => e.preventDefault())
  // Every request and redirect hop: web schemes only, and the extraction guard (no local names or addresses).
  ses.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (d, cb) => {
    if (!/^https?:/i.test(d.url)) return cb({ cancel: true })
    void guard(d.url).then((ok) => {
      if (!ok) noteRefused(hostPort(d.url))
      cb({ cancel: !ok })
    })
  })
  ses.webRequest.onBeforeSendHeaders({ urls: ['<all_urls>'] }, (d, cb) => {
    const h: Record<string, string> = {}
    let id = ''
    for (const [k, v] of Object.entries(d.requestHeaders)) {
      const l = k.toLowerCase()
      if (l === MARK) id = String(v)
      else if (l !== 'cookie' && l !== 'referer') h[k] = String(v)
    }
    const ctx = ctxs.get(id)
    const browser = ctx ? extractionSession(ctx.private) : null
    if (!ctx || !browser) return cb({ cancel: true })
    byRequest.set(d.id, ctx)
    if (byRequest.size > 500) byRequest.delete(byRequest.keys().next().value as number)
    browser.cookies.get({ url: d.url }).then(
      (list) => {
        const mine = [...list].sort((a, b) => (b.path?.length ?? 0) - (a.path?.length ?? 0)).map((c) => ({ name: c.name, value: c.value }))
        const cookie = cookieHeader(mine, jarFor(ctx.jar, d.url))
        if (cookie) h['Cookie'] = cookie
        const ref = refererFor(ctx.page, d.url)
        if (ref) h['Referer'] = ref
        cb({ requestHeaders: h })
      },
      () => cb({ cancel: true })
    )
  })
  ses.webRequest.onHeadersReceived({ urls: ['<all_urls>'] }, (d, cb) => {
    const ctx = byRequest.get(d.id)
    byRequest.delete(d.id)
    const sc = d.responseHeaders?.['set-cookie'] ?? d.responseHeaders?.['Set-Cookie']
    if (ctx && sc) for (const line of sc) {
      const c = parseSetCookie(line, d.url)
      if (c) ctx.jar = addToJar(ctx.jar, c)
    }
    cb({})
  })
  ses.webRequest.onErrorOccurred({ urls: ['<all_urls>'] }, (d) => void byRequest.delete(d.id))
}

async function pinnedSession(): Promise<Session> {
  proxy ??= startPinProxy({ allowPrivate: allow, onRefused: noteRefused })
  let p: PinProxy
  try {
    p = await proxy
  } catch (e) {
    proxy = null
    throw e
  }
  if (!pinnedSes) {
    const ses = electronSession.fromPartition('mm-extract-pinned')
    harden(ses)
    pinnedSes = ses
  }
  // Applied again only when the proxy has restarted on a new port; awaited before the first request.
  if (appliedPort !== p.port) {
    await pinnedSes.setProxy({ proxyRules: `127.0.0.1:${p.port}`, proxyBypassRules: '<-loopback>' })
    appliedPort = p.port
  }
  return pinnedSes
}

async function systemSession(): Promise<Session> {
  if (!systemSes) {
    const ses = electronSession.fromPartition('mm-extract-system')
    harden(ses)
    await ses.setProxy({ mode: 'system' })
    systemSes = ses
  }
  return systemSes
}

/** True when the request would go directly (no system or PAC proxy), i.e. the address can be pinned. */
export async function isPinned(url: string): Promise<boolean> {
  const browser = extractionSession()
  if (!browser) return true
  const r = (await browser.resolveProxy(url).catch(() => 'DIRECT')).trim()
  return r === '' || /^DIRECT\b/i.test(r)
}

/**
 * One request. `headers` are request-specific (Range, Accept...). Redirects are followed by the network stack; each hop gets
 * its own cookies and passes the guard (and the pinned proxy when direct).
 */
export async function extractFetch(jobId: string, page: string, url: string, headers: Record<string, string>, signal: AbortSignal, priv = false): Promise<Response> {
  if (!extractionSession(priv)) throw new Error('locked')
  let ctx = ctxs.get(jobId)
  if (!ctx || ctx.page !== page) ctxs.set(jobId, (ctx = { page, jar: ctx?.jar ?? [], private: priv }))
  if (ctxs.size > 200) ctxs.delete(ctxs.keys().next().value as string)
  const ses = (await isPinned(url)) ? await pinnedSession() : await systemSession()
  return ses.fetch(url, { headers: { ...headers, 'X-MM-Job': jobId }, credentials: 'omit', cache: 'no-store', signal })
}

export function forgetJob(jobId: string): void {
  ctxs.delete(jobId)
}

/** Browser lock / app lock: nothing in flight survives, the proxy stops, cookie jars are dropped. */
export function resetExtractNet(): void {
  ctxs.clear()
  byRequest.clear()
  appliedPort = 0
  const p = proxy
  proxy = null
  void p?.then((x) => x.close()).catch(() => {})
  void pinnedSes?.closeAllConnections().catch(() => {})
  void systemSes?.closeAllConnections().catch(() => {})
}
