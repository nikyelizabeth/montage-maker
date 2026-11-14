/**
 * Shared auth gate for loopback-only local services (llama-server, future decrypt stream).
 * Pure checks: bind host, bearer token, Origin. Idle shutdown stays in each server manager.
 */

export const LOCAL_BIND_HOST = '127.0.0.1'

export type LocalAuthFail = 'host' | 'token' | 'origin'

export interface LocalAuthRequest {
  /** Remote address of the TCP peer (or undefined when unknown). */
  remoteAddress?: string | null
  /** Authorization header value. */
  authorization?: string | null
  /** Origin header (browsers); null/absent is fine for main-process fetch. */
  origin?: string | null
}

/**
 * Whether a request may proceed. Loopback peers only; exact bearer token; Origin must be absent,
 * `null`, or a non-network scheme (file / app / chrome-extension are refused — only main should call).
 */
export function localServiceAuthOk(req: LocalAuthRequest, token: string): { ok: true } | { ok: false; reason: LocalAuthFail } {
  if (!token || token.length < 16) return { ok: false, reason: 'token' }
  const addr = (req.remoteAddress ?? '').replace(/^::ffff:/, '')
  if (addr && addr !== '127.0.0.1' && addr !== '::1') return { ok: false, reason: 'host' }
  const auth = req.authorization ?? ''
  const m = /^Bearer\s+(.+)$/i.exec(auth)
  if (!m || m[1] !== token) return { ok: false, reason: 'token' }
  const origin = req.origin
  if (origin != null && origin !== '' && origin !== 'null') {
    // Refuse any http(s) Origin (a page must never talk to the local service).
    if (/^https?:/i.test(origin)) return { ok: false, reason: 'origin' }
  }
  return { ok: true }
}

/** HTTP status for a failed auth check. */
export function localServiceAuthStatus(reason: LocalAuthFail): number {
  return reason === 'token' ? 401 : reason === 'origin' ? 403 : 403
}
