import { redactUrl } from './redactUrl'

/**
 * Log redaction (PQ-1). Everything that reaches a diagnostics log, crash notice or support bundle goes through here.
 * Pure and conservative: when in doubt text is hidden. Hides secrets (tokens, keys, stream keys, passwords), web
 * addresses (host + opaque-segment-free path only) and file-system paths (a protected profile drops them entirely;
 * otherwise only the file's extension survives, never a user, folder or file name).
 */
export const REDACTED = '[redacted]'
const PATH_MARK = '[path]'

/** Property names whose value is never logged, whatever it looks like. */
const SECRET_KEY = /(pass(word|phrase)?|pwd|secret|token|api[-_]?key|apikey|stream[-_]?key|auth(orization)?|cookie|credential|session|bearer|private|pin|salt|signature|\bkey\b|mnemonic|recovery)/i
/** Property names that hold free user text or media content: dropped entirely. */
const CONTENT_KEY = /(^|[-_])(text|title|caption|lyrics|prompt|transcript|body|content|note|notes|name|label|description|subtitle|message_text)$/i
/** Identifier-like properties (hidden-profile ids, account/user names): dropped entirely. */
const IDENTITY_KEY = /^(profile|user|username|account|owner|vault)(-?id|-?name)?$/i

const URL_RE = /\b[a-z][a-z0-9+.-]{1,15}:\/\/[^\s"'<>)\]]+/gi
const WIN_PATH_RE = /(?:\b[A-Za-z]:[\\/]|\\\\[^\s\\/]+[\\/])[^\s"'<>|*?:]*(?:[^\s"'<>|*?:.,;)\]]|(?=[\s"'<>|]|$))/g
/** A drive path whose names may contain spaces: runs to the first file extension that ends a word. */
const WIN_PATH_SPACED_RE = /(?:\b[A-Za-z]:[\\/]|\\\\[^\s\\/]+[\\/])[^"'<>|*?\r\n]*?\.[A-Za-z0-9]{1,5}(?![A-Za-z0-9])/g
const POSIX_PATH_RE = /(?<![\w:/.-])\/(?:[\w.@~+-]+\/)+[\w.@~+-]*/g
const BEARER_RE = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{6,}/gi
const KV_SECRET_RE = /\b([A-Za-z0-9_.-]*(?:pass(?:word|phrase)?|pwd|secret|token|api[-_]?key|apikey|stream[-_]?key|auth|cookie|credential|session|signature|key)[A-Za-z0-9_.-]*)\s*([=:])\s*("[^"]*"|'[^']*'|[^\s,;&"']+)/gi
const JWT_RE = /\beyJ[\w-]{8,}\.[\w-]{6,}\.[\w-]{0,}/g
const HEX_RE = /\b[0-9a-fA-F]{24,}\b/g
const LONG_B64_RE = /\b(?=[A-Za-z0-9_+/-]*\d)(?=[A-Za-z0-9_+/-]*[A-Za-z])[A-Za-z0-9_+/-]{32,}={0,2}/g
const EMAIL_RE = /\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g

export interface RedactOptions {
  /** A protected profile: no path text at all, and web addresses are reduced to their host. */
  protectedProfile?: boolean
  maxLength?: number
}

function pathMark(p: string, o: RedactOptions): string {
  if (o.protectedProfile) return PATH_MARK
  const ext = p.match(/\.([A-Za-z0-9]{1,5})$/)
  return ext ? `${PATH_MARK}.${ext[1]}` : PATH_MARK
}

/** Free text (an error message, a stack line, a command line) with secrets, addresses, paths and e-mail removed. */
export function redactText(input: string, o: RedactOptions = {}): string {
  let s = String(input)
  s = s.replace(URL_RE, (u) => {
    if (/^(?:https?|rtmps?|rtsp|srt|ftp|wss?):/i.test(u)) {
      try {
        const host = new URL(u).hostname
        return o.protectedProfile ? `${host.split('.').slice(-2).join('.')}/${'…'}` : redactUrl(u)
      } catch {
        return '[address]'
      }
    }
    return /^file:/i.test(u) ? PATH_MARK : '[address]'
  })
  s = s.replace(BEARER_RE, `$1 ${REDACTED}`)
  s = s.replace(KV_SECRET_RE, (_m, k: string, sep: string) => `${k}${sep}${REDACTED}`)
  s = s.replace(JWT_RE, REDACTED)
  s = s.replace(WIN_PATH_SPACED_RE, (p) => pathMark(p, o))
  s = s.replace(WIN_PATH_RE, (p) => pathMark(p, o))
  s = s.replace(POSIX_PATH_RE, (p) => pathMark(p, o))
  s = s.replace(EMAIL_RE, REDACTED)
  s = s.replace(HEX_RE, REDACTED)
  s = s.replace(LONG_B64_RE, REDACTED)
  s = Array.from(s, (c) => (c < ' ' && c !== '\n' && c !== '\t' ? ' ' : c)).join('')
  const max = o.maxLength ?? 2000
  return s.length > max ? `${s.slice(0, max)}…` : s
}

export type LogValue = string | number | boolean | null | LogValue[] | { [k: string]: LogValue }

/** A structured value made safe: secret-named properties and content-named properties are dropped, strings redacted, depth/size capped. */
export function redactValue(v: unknown, o: RedactOptions = {}, depth = 0): LogValue {
  if (v == null) return null
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v === 'boolean') return v
  if (typeof v === 'string') return redactText(v, { ...o, maxLength: o.maxLength ?? 400 })
  if (typeof v === 'bigint') return Number(v)
  if (v instanceof Error) return redactText(`${v.name}: ${v.message}`, o)
  if (depth >= 4) return '…'
  if (Array.isArray(v)) return v.slice(0, 20).map((x) => redactValue(x, o, depth + 1))
  if (typeof v === 'object') {
    const out: { [k: string]: LogValue } = {}
    for (const [k, val] of Object.entries(v as Record<string, unknown>).slice(0, 40)) {
      const key = k.slice(0, 40)
      if (SECRET_KEY.test(k)) out[key] = REDACTED
      else if (CONTENT_KEY.test(k) || IDENTITY_KEY.test(k)) out[key] = '[omitted]'
      else out[key] = redactValue(val, o, depth + 1)
    }
    return out
  }
  return String(typeof v)
}

/**
 * A stack trace for a log: frames keep their function names and line numbers (the code is ours) but file paths are
 * reduced to the app-relative part ("app.asar/..." or "src/...") or removed in a protected profile.
 */
export function redactStack(stack: string | undefined, o: RedactOptions = {}): string {
  if (!stack) return ''
  const lines = stack.split('\n').slice(0, 30).map((line) => {
    const withApp = line.replace(/[A-Za-z]:[\\/][^()\s]*?((?:app\.asar|resources|src|out|dist)[\\/][^()\s]*)/g, '$1')
    return redactText(withApp.replace(/\\/g, '/'), { ...o, maxLength: 300 })
  })
  return lines.join('\n')
}
