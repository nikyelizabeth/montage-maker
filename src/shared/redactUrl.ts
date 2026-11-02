/**
 * Address redaction (D7/D8). Signed tokens do not only live in the query: they sit in paths too (/hls/<token>/seg1.ts,
 * /s/<jwt>/video.mp4, /v/<32 hex>/play.m3u8, CloudFront-style ~hmac= segments). Whatever is stored or shown about an
 * address (Library source, saved jobs, messages, diagnostics) goes through here: host (without credentials) plus a path in
 * which opaque segments are replaced by "…". The full address exists only in main-process memory for the live job.
 * Conservative on purpose: when in doubt a segment is hidden; ordinary readable names (/videos/my-clip.mp4) stay.
 */
const ELLIPSIS = '…'

/** Path segments whose NEXT segment is a secret (/token/abc, /sig/abc, /auth/abc). */
const MARKERS = new Set(['token', 'tokens', 'sig', 'signature', 'signed', 'auth', 'authorization', 'key', 'keys', 'hmac', 'jwt', 'session', 'sess', 'sid', 'secret', 'policy', 'credential', 'credentials', 'access', 'bearer', 'otp', 'nonce', 'hash', 'verify'])
const KV_MARKER = /(^|[~&;,])(hmac|sig|signature|token|policy|key-pair-id|keypairid|credential|x-amz-[a-z-]+|auth|e|exp|expires|acl)=/i
const ALPHANUM = /^[A-Za-z0-9_\-=+%~.]+$/

function entropy(s: string): number {
  const f = new Map<string, number>()
  for (const c of s) f.set(c, (f.get(c) ?? 0) + 1)
  let h = 0
  for (const n of f.values()) h -= (n / s.length) * Math.log2(n / s.length)
  return h
}

/** True when a single path segment (decoded) looks like a token or opaque identifier. */
export function isOpaqueSegment(raw: string): boolean {
  if (!raw || raw === ELLIPSIS) return false
  const ext = raw.match(/\.([A-Za-z0-9]{1,5})$/)
  const seg = ext && raw.length > ext[0].length ? raw.slice(0, -ext[0].length) : raw
  if (KV_MARKER.test(seg) && seg.length >= 8) return true
  if (/^[^=]{1,40}=[^=]{8,}/.test(seg)) return true // any name=value path parameter with a real value
  if (/^eyJ[\w-]{10,}/.test(seg)) return true // JWT
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(seg)) return true // UUID
  if (/^[0-9a-f]{16,}$/i.test(seg)) return true // long hex (md5, sha, session ids)
  if (/^\d{14,}$/.test(seg)) return true
  if (!ALPHANUM.test(seg)) return false
  // Words separated by - or _ stay readable unless one of them is a long mixed run.
  for (const w of seg.split(/[-_.]/)) {
    if (w.length >= 16 && /\d/.test(w) && /[A-Za-z]/.test(w)) return true
    if (w.length >= 24 && entropy(w) >= 3.8) return true
  }
  if (seg.length >= 20 && /\d/.test(seg) && /[a-z]/.test(seg) && /[A-Z]/.test(seg) && entropy(seg) >= 3.6) return true
  if (/={1,2}$/.test(seg) && seg.length >= 16) return true // base64 padding
  return false
}

const decode = (s: string): string => {
  let d = s
  try {
    d = decodeURIComponent(s)
  } catch {
    // keep the raw text
  }
  // Path parameters (";jsessionid=...") are never kept, and control characters never reach a message or the index.
  return Array.from(d.split(';')[0]!, (c) => (c < ' ' || c.charCodeAt(0) === 127 ? ' ' : c)).join('').trim()
}

/** The path with opaque segments, and the segment after a token marker, replaced by "…" (runs collapse); capped in length. */
export function redactPath(pathname: string): string {
  const parts = pathname.split('/').slice(1)
  const out: string[] = []
  let hide = false
  parts.forEach((p, i) => {
    const d = decode(p)
    const last = i === parts.length - 1
    if (d === ELLIPSIS || (p && (hide || isOpaqueSegment(d)))) {
      const ext = last && d !== ELLIPSIS ? d.match(/\.([A-Za-z0-9]{1,5})$/) : null
      out.push(`${ELLIPSIS}${ext ? ext[0] : ''}`)
      hide = false
    } else {
      out.push(d.length > 60 ? `${d.slice(0, 50)}${ELLIPSIS}${d.slice(-8)}` : d)
      hide = !last && MARKERS.has(d.toLowerCase())
    }
  })
  const collapsed = out.filter((s, i) => !(s === ELLIPSIS && out[i - 1] === ELLIPSIS))
  let text = `/${collapsed.join('/')}`.replace(/\/\/+/g, '/')
  if (text.length > 100 && collapsed.length > 2) text = `/${collapsed[0]}/${ELLIPSIS}/${collapsed[collapsed.length - 1]}`
  return text.length > 120 ? `${text.slice(0, 110)}${ELLIPSIS}` : text
}

/** `host/redacted/path` for an address: no scheme, credentials, query or fragment. A readable fallback if it is not an address. */
export function redactUrl(url: string): string {
  try {
    const u = new URL(url)
    const labels = u.hostname.split('.')
    if (labels.length > 2 && isOpaqueSegment(labels[0]!)) labels[0] = ELLIPSIS
    return `${labels.join('.')}${u.port ? `:${u.port}` : ''}${redactPath(u.pathname)}`
  } catch {
    return 'the address'
  }
}

/** A page address safe to store: `https://host/redacted/path`, or null if it is not a web address. */
export function redactedPageAddress(url: string): string | null {
  try {
    const u = new URL(url)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
    return `${u.protocol}//${redactUrl(url)}`.slice(0, 300)
  } catch {
    return null
  }
}
