/**
 * Sanitized chat/alert events for the Live overlay (BC-chat-alerts, SF-20). Dark behind `liveStudio`. No I/O, no Electron.
 *
 * Everything a platform sends is untrusted. `sanitizeChatEvent` turns raw provider data into plain-text-only events with
 * hard size limits; the overlay can only ever receive `ChatEvent` values (never HTML, URLs it may load, tokens or paths).
 * Links are shown as inert text (host only), never as clickable or loadable resources.
 */
export const CHAT_MAX_TEXT = 300
export const CHAT_MAX_NAME = 40
export const CHAT_MAX_RAW_BYTES = 8 * 1024
export const CHAT_HISTORY = 100
export const CHAT_MAX_EVENTS_PER_SEC = 20

export type ChatEventKind = 'message' | 'follow' | 'sub' | 'donation' | 'raid'
const KINDS: readonly ChatEventKind[] = ['message', 'follow', 'sub', 'donation', 'raid']

export interface ChatEvent {
  /** Provider-scoped opaque id, restricted to [A-Za-z0-9_.:-]. */
  id: string
  kind: ChatEventKind
  /** Provider id, e.g. "custom". */
  provider: string
  name: string
  /** Plain text only. Never markup. */
  text: string
  /** Whole number for donation/raid/sub months, else 0. */
  amount: number
  at: number
}

const ID_RE = /^[A-Za-z0-9_.:-]{1,64}$/
// C0/C1 controls, zero-width/bidi/format characters, line/paragraph separators, BOM. Built from a string so the source stays ASCII.
const HIDDEN = new RegExp(
  '[\\u0000-\\u0008\\u000b-\\u001f\\u007f-\\u009f\\u200b-\\u200f\\u2028-\\u202e\\u2060-\\u206f\\ufeff]',
  'g'
)
const TAGS = /<[^>]*>?/g
const URL_RE = /\b(?:https?|ftp|file|javascript|data|vbscript|blob|rtmps?):[^\s]*|\bwww\.[^\s]*/gi
const ENTITY = /&(?:#x?[0-9a-f]+|[a-z]+);/gi

function host(u: string): string {
  try {
    const h = new URL(/^[a-z][a-z0-9+.-]*:/i.test(u) ? u : `http://${u}`).hostname
    return /^[A-Za-z0-9.-]{1,60}$/.test(h) ? h : ''
  } catch { return '' }
}

/** Plain text, bounded. Markup and entities removed, URLs replaced by "[link: host]" (inert text), hidden characters dropped. */
export function sanitizeChatText(raw: unknown, max = CHAT_MAX_TEXT): string {
  if (typeof raw !== 'string') return ''
  let s = raw.slice(0, max * 4).normalize('NFKC')
  s = s.replace(HIDDEN, '').replace(TAGS, ' ').replace(ENTITY, ' ')
  s = s.replace(URL_RE, (m) => { const h = host(m); return h ? `[link: ${h}]` : '[link]' })
  s = s.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim()
  return s.length > max ? `${s.slice(0, max - 3)}...` : s
}

/** A valid `ChatEvent`, or null when the input is not an acceptable object. Never throws. */
export function sanitizeChatEvent(raw: unknown, provider: string, now = Date.now()): ChatEvent | null {
  try {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
    if (JSON.stringify(raw).length > CHAT_MAX_RAW_BYTES) return null
    const o = raw as Record<string, unknown>
    if (typeof o.id !== 'string' || !ID_RE.test(o.id)) return null
    const kind = KINDS.find((k) => k === o.kind)
    if (!kind) return null
    if (!ID_RE.test(provider)) return null
    const name = sanitizeChatText(o.name, CHAT_MAX_NAME)
    const text = sanitizeChatText(o.text)
    if (!name || (kind === 'message' && !text)) return null
    const a = typeof o.amount === 'number' && Number.isFinite(o.amount) ? Math.floor(o.amount) : 0
    return { id: o.id, kind, provider, name, text, amount: Math.min(Math.max(a, 0), 1_000_000_000), at: now }
  } catch { return null }
}

export interface ModerationState {
  blockedNames: readonly string[]
  blockedWords: readonly string[]
}

export function isModerated(e: ChatEvent, m: ModerationState): boolean {
  const n = e.name.toLowerCase()
  if (m.blockedNames.some((b) => b.toLowerCase() === n)) return true
  const t = e.text.toLowerCase()
  return m.blockedWords.some((w) => w.length > 0 && t.includes(w.toLowerCase()))
}

/** Bounded history with a per-second rate limit and id de-duplication (spam / replay protection). */
export interface ChatBuffer {
  push(e: ChatEvent, nowMs?: number): boolean
  list(): readonly ChatEvent[]
  clear(): void
  /** Events dropped by rate limit or duplicate since the last clear. */
  dropped(): number
}

export function createChatBuffer(limit = CHAT_HISTORY, perSec = CHAT_MAX_EVENTS_PER_SEC): ChatBuffer {
  let items: ChatEvent[] = []
  let drops = 0
  let windowStart = 0
  let inWindow = 0
  const seen = new Set<string>()
  return {
    push(e, nowMs = Date.now()) {
      if (nowMs - windowStart >= 1000) { windowStart = nowMs; inWindow = 0 }
      const key = `${e.provider}:${e.id}`
      if (inWindow >= perSec || seen.has(key)) { drops++; return false }
      inWindow++
      seen.add(key)
      items.push(e)
      if (items.length > limit) {
        const old = items.shift()
        if (old) seen.delete(`${old.provider}:${old.id}`)
      }
      return true
    },
    list: () => items,
    clear() { items = []; seen.clear(); drops = 0; inWindow = 0 },
    dropped: () => drops
  }
}
