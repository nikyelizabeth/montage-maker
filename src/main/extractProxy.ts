/**
 * Address-pinning proxy for extraction (D7 security). Electron cannot pin the address a request connects to, so extraction
 * requests go through this loopback-only proxy: it resolves the name itself, refuses the whole connection if ANY answer is a
 * local/private address, and connects to exactly the addresses it validated (the `lookup` that validates is the lookup the
 * socket uses, so there is no gap for a name to change its answer, DNS rebinding). HTTPS is a plain CONNECT tunnel: TLS stays
 * end to end in Chromium (certificate store, HTTP/2 and fingerprint unchanged). Plain http requests are rebuilt (GET/HEAD only).
 * Pure Node (no Electron) so it can be tested with a stub resolver.
 */
import dns from 'node:dns'
import http from 'node:http'
import net from 'node:net'
import { isPrivateAddress, isPrivateName } from '../shared/extract'

export type Resolver = (host: string) => Promise<string[]>
export interface ProxyOptions {
  resolve?: Resolver
  /** Test mode only: local servers are reachable. */
  allowPrivate?: () => boolean
  /** Called with `host:port` when a connection was refused because the name or address is local. */
  onRefused?: (hostPort: string) => void
  maxSockets?: number
}
export interface PinProxy {
  port: number
  /** Destroys every connection and stops listening. */
  close: () => void
}

const defaultResolve: Resolver = async (host) => (await dns.promises.lookup(host, { all: true, verbatim: true })).map((a) => a.address)
const HOP = new Set(['connection', 'proxy-connection', 'proxy-authorization', 'keep-alive', 'te', 'trailer', 'upgrade', 'transfer-encoding', 'content-length', 'host', 'expect'])
const IDLE_MS = 5 * 60_000

class Refused extends Error {}

/** Ports a page-less download may use: web ports and anything unprivileged (video hosts use 8080, 8443 and similar). */
export const portAllowed = (p: number): boolean => Number.isInteger(p) && (p === 80 || p === 443 || (p >= 1024 && p <= 65535))

/** A `lookup` for net/http that answers only with validated addresses (or fails the whole connection). */
export function pinnedLookup(resolve: Resolver, allow: () => boolean) {
  return (host: string, opts: dns.LookupOptions | ((...a: never[]) => void), cb?: (...a: never[]) => void): void => {
    const o = typeof opts === 'function' ? {} : opts
    const done = (typeof opts === 'function' ? opts : cb) as (e: Error | null, a?: unknown, f?: number) => void
    const bare = host.replace(/^\[|\]$/g, '')
    const answer = net.isIP(bare) ? Promise.resolve([bare]) : resolve(bare)
    answer.then(
      (addrs) => {
        const ok = addrs.filter((a) => net.isIP(a))
        if (!ok.length) return done(new Error('name not found'))
        if (!allow() && ok.some((a) => isPrivateAddress(a))) return done(new Refused('local address'))
        const list = ok.map((address) => ({ address, family: net.isIP(address) }))
        if ((o as { all?: boolean }).all) done(null, list)
        else done(null, list[0]!.address, list[0]!.family)
      },
      (e) => done(e as Error)
    )
  }
}

function splitAuthority(text: string): { host: string; port: number } | null {
  try {
    const u = new URL(`http://${text}`)
    return { host: u.hostname.replace(/^\[|\]$/g, ''), port: u.port ? Number(u.port) : NaN }
  } catch {
    return null
  }
}

export function startPinProxy(opts: ProxyOptions = {}): Promise<PinProxy> {
  const allow = opts.allowPrivate ?? ((): boolean => false)
  const lookup = pinnedLookup(opts.resolve ?? defaultResolve, allow)
  const max = opts.maxSockets ?? 128
  const sockets = new Set<net.Socket>()
  const refuse = (host: string, port: number): void => opts.onRefused?.(`${host}:${port}`)
  /** Literal addresses and local names never reach `lookup` (or must not wait for it): refuse them up front. */
  const forbiddenTarget = (host: string, port: number): boolean => {
    if (!portAllowed(port)) return true
    if (allow()) return false
    return isPrivateName(host) || (net.isIP(host) !== 0 && isPrivateAddress(host))
  }
  const track = (s: net.Socket): void => {
    sockets.add(s)
    s.setTimeout(IDLE_MS, () => s.destroy())
    s.on('close', () => sockets.delete(s))
    s.on('error', () => s.destroy())
  }

  const server = http.createServer({ maxHeaderSize: 32 * 1024 }, (req, res) => {
    const bad = (code: number, extra: Record<string, string> = {}): void => {
      res.writeHead(code, { Connection: 'close', ...extra })
      res.end()
    }
    let u: URL
    try {
      u = new URL(req.url ?? '')
    } catch {
      return bad(400) // origin-form (a page posting to this port) or garbage
    }
    if (u.protocol !== 'http:' || u.username || u.password) return bad(400)
    if (req.method !== 'GET' && req.method !== 'HEAD') return bad(405)
    if (req.headers['upgrade'] || sockets.size > max) return bad(req.headers['upgrade'] ? 400 : 503)
    const host = u.hostname.replace(/^\[|\]$/g, '')
    const port = u.port ? Number(u.port) : 80
    if (forbiddenTarget(host, port)) {
      refuse(host, port)
      return bad(403, { 'X-MM-Refused': '1' })
    }
    const headers: http.OutgoingHttpHeaders = {}
    for (const [k, v] of Object.entries(req.headers)) if (!HOP.has(k.toLowerCase()) && v !== undefined) headers[k] = v
    headers['Host'] = u.host
    const up = http.request({ host, port, path: u.pathname + u.search, method: req.method, headers, agent: false, lookup: lookup as never }, (r) => {
      const out: http.OutgoingHttpHeaders = {}
      for (const [k, v] of Object.entries(r.headers)) if (v !== undefined && !['connection', 'keep-alive', 'proxy-connection', 'transfer-encoding'].includes(k)) out[k] = v
      res.writeHead(r.statusCode ?? 502, out)
      r.pipe(res)
      r.on('error', () => res.destroy())
    })
    up.setTimeout(IDLE_MS, () => up.destroy())
    up.on('socket', track)
    up.on('error', (e) => {
      if (res.headersSent) return res.destroy()
      if (e instanceof Refused || (e as { cause?: unknown }).cause instanceof Refused) {
        refuse(host, port)
        return bad(403, { 'X-MM-Refused': '1' })
      }
      bad(502)
    })
    res.on('close', () => up.destroy())
    up.end()
  })
  server.on('upgrade', (_req, socket) => socket.destroy())
  server.on('connection', track)
  server.on('connect', (req, client: net.Socket, head) => {
    const fail = (line: string): void => {
      client.end(`HTTP/1.1 ${line}\r\nConnection: close\r\n\r\n`)
    }
    const t = splitAuthority(req.url ?? '')
    if (!t || !t.host) return fail('400 Bad Request')
    if (forbiddenTarget(t.host, t.port)) {
      refuse(t.host, t.port)
      return fail('403 Forbidden')
    }
    if (sockets.size > max) return fail('503 Busy')
    const up = net.connect({ host: t.host, port: t.port, lookup: lookup as never, autoSelectFamily: true })
    track(up)
    let tunnelled = false
    up.once('connect', () => {
      tunnelled = true
      client.write('HTTP/1.1 200 Connection Established\r\n\r\n')
      if (head.length) up.write(head)
      up.pipe(client)
      client.pipe(up)
    })
    up.once('error', (e) => {
      const refused = e instanceof Refused || (e as { cause?: unknown }).cause instanceof Refused || (e as { errors?: Error[] }).errors?.some((x) => x instanceof Refused)
      if (refused) refuse(t.host, t.port)
      // After the tunnel is open the bytes are TLS: never write an HTTP error into them.
      if (!tunnelled && client.writable && !client.destroyed) fail(refused ? '403 Forbidden' : '502 Bad Gateway')
      else client.destroy()
    })
    up.on('close', () => client.destroy())
    client.on('close', () => up.destroy())
  })
  server.on('clientError', (_e, s) => s.destroy())

  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      server.on('error', () => {})
      resolve({
        port: (server.address() as net.AddressInfo).port,
        close: () => {
          server.close()
          for (const s of sockets) s.destroy()
          server.closeAllConnections()
        }
      })
    })
  })
}
