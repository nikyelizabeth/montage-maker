/**
 * Endpoint policy for custom AI endpoints (AI-endpoints, LA-3). Pure checks, fail closed:
 *  - cloud: https only, public host (no IP literal in a private/link-local/reserved range, no single-label or
 *    internal-looking names, no credentials/query/fragment);
 *  - local: loopback only (127.0.0.0/8, ::1, localhost), http or https.
 * Anything else (LAN addresses, cloud metadata 169.254.169.254, *.local, ...) is refused: that is the SSRF surface.
 * The only network call here is the explicit "Test connection", which refuses to run without `optIn: true`.
 */

export type EndpointKind = 'cloud' | 'loopback'
export type EndpointRefusal = 'invalid' | 'credentials' | 'scheme' | 'private-host' | 'not-loopback'

export type EndpointVerdict = { ok: true; kind: EndpointKind; url: string } | { ok: false; reason: EndpointRefusal }

/** Dotted IPv4 -> 4 octets, or null when `h` is not a plain dotted quad. */
function ipv4(h: string): number[] | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h)
  if (!m) return null
  const o = m.slice(1).map(Number)
  return o.every((n) => n <= 255) ? o : null
}

const isLoopbackV4 = (o: number[]): boolean => o[0] === 127

/** Non-public IPv4: this-network, private, CGNAT, loopback, link-local (metadata), IETF/test nets, multicast, reserved. */
function nonPublicV4(o: number[]): boolean {
  const [a, b] = o as [number, number]
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || b === 0)) ||
    (a === 198 && (b === 18 || b === 19 || b === 51)) ||
    (a === 203 && b === 0)
  )
}

/** `[v6]` as URL.hostname gives it, lower case. IPv4-mapped (::ffff:a.b.c.d / ::ffff:hhhh:hhhh) is judged as its IPv4. */
function v6Class(host: string): 'loopback' | 'nonpublic' | 'public' {
  const h = host.slice(1, -1)
  if (h === '::1') return 'loopback'
  const mapped = /^::ffff:(?:(\d+\.\d+\.\d+\.\d+)|([0-9a-f]{1,4}):([0-9a-f]{1,4}))$/.exec(h)
  if (mapped) {
    const o = mapped[1] ? ipv4(mapped[1]) : [parseInt(mapped[2]!, 16) >> 8, parseInt(mapped[2]!, 16) & 255, parseInt(mapped[3]!, 16) >> 8, parseInt(mapped[3]!, 16) & 255]
    return !o || nonPublicV4(o) ? 'nonpublic' : 'public'
  }
  // Unspecified, link-local fe80::/10, unique-local fc00::/7, multicast ff00::/8, and anything else non-global (2000::/3 is global).
  return /^[23]/.test(h) ? 'public' : 'nonpublic'
}

function parse(raw: unknown): URL | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 300) return null
  try {
    return new URL(raw.trim())
  } catch {
    return null
  }
}

/** Classifies a custom endpoint base URL. Never resolves DNS: a public-looking name is the provider's responsibility, IP literals are judged here. */
export function classifyEndpoint(raw: unknown): EndpointVerdict {
  const u = parse(raw)
  if (!u) return { ok: false, reason: 'invalid' }
  if (u.username || u.password || u.search || u.hash) return { ok: false, reason: 'credentials' }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { ok: false, reason: 'scheme' }
  const host = u.hostname.toLowerCase().replace(/\.$/, '')
  const url = (u.origin + u.pathname).replace(/\/+$/, '')

  let loopback = host === 'localhost'
  let nonPublic = loopback
  if (host === 'localhost') {
    // loopback by name
  } else if (host.startsWith('[')) {
    const c = v6Class(host)
    loopback = c === 'loopback'
    nonPublic = c !== 'public'
  } else {
    const o = ipv4(host)
    if (o) {
      loopback = isLoopbackV4(o)
      nonPublic = nonPublicV4(o)
    } else if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) || /\.(local|localhost|internal|lan|home|corp|intranet|localdomain)$/.test(host) || /^\d+(\.\d+)*$/.test(host)) {
      // Single-label, odd, internal-looking or numeric (0x7f.1, 2130706433 are normalised by URL, the rest rejected) names.
      return { ok: false, reason: 'private-host' }
    }
  }

  if (loopback) return { ok: true, kind: 'loopback', url }
  if (nonPublic) return { ok: false, reason: 'private-host' }
  if (u.protocol !== 'https:') return { ok: false, reason: 'scheme' }
  return { ok: true, kind: 'cloud', url }
}

/** The verdict as a short message for the UI. */
export function endpointRefusalMessage(r: EndpointRefusal): string {
  switch (r) {
    case 'scheme': return 'Online endpoints must use https. Plain http is only allowed for this computer (localhost).'
    case 'private-host': return 'That address is on a private or internal network. Only public https addresses or localhost are allowed.'
    case 'credentials': return 'Remove the user name, password, query and fragment from the address (the key is entered separately).'
    case 'not-loopback': return 'A local endpoint must be on this computer (127.0.0.1, ::1 or localhost).'
    default: return 'That does not look like a valid address.'
  }
}

/** Local-only check (llama-style servers): loopback or refused. */
export function classifyLocalEndpoint(raw: unknown): EndpointVerdict {
  const v = classifyEndpoint(raw)
  if (v.ok && v.kind !== 'loopback') return { ok: false, reason: 'not-loopback' }
  return v
}

export interface TestConnectionOptions {
  /** Explicit user action ("Test connection"). Nothing is sent without it. */
  optIn: boolean
  fetch?: typeof fetch
  timeoutMs?: number
}

export type TestConnectionResult = { ok: true; status: number } | { ok: false; reason: EndpointRefusal | 'no-opt-in' | 'unreachable' }

/** One keyless GET to the (policy-checked) base URL: reachability only. No redirects followed, no body read, no key sent. */
export async function testEndpointConnection(raw: unknown, opts: TestConnectionOptions): Promise<TestConnectionResult> {
  if (opts.optIn !== true) return { ok: false, reason: 'no-opt-in' }
  const v = classifyEndpoint(raw)
  if (!v.ok) return v
  try {
    const res = await (opts.fetch ?? fetch)(v.url, { method: 'GET', redirect: 'error', signal: AbortSignal.timeout(opts.timeoutMs ?? 8000) })
    await res.body?.cancel().catch(() => undefined)
    return { ok: true, status: res.status }
  } catch {
    return { ok: false, reason: 'unreachable' }
  }
}
