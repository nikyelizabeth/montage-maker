/**
 * Chat/alert broker (BC-chat-alerts). Main process only, dark behind `liveStudio`.
 *
 * - Connects ONLY on an explicit user `connect` for a provider whose OAuth the user started; never at Go Live, never at startup.
 * - Tokens live only in the OS-sealed credential store (id `chat-<provider>`); the renderer sees `connected: boolean` at most.
 * - Raw provider data goes through `sanitizeChatEvent`; the overlay receives `ChatEvent` values only.
 * - Deliberately holds NO reference to the broadcast sink: a provider outage or disconnect cannot stop or stall the stream.
 * - Adapters need no Mirage-held app secret. Providers that do (app registration, shipped client secret, paid tier) are not
 *   registered here; see planning/replan/proposed-tasks/1.7.1-next/90-DEFERRED.md.
 */
import { createChatBuffer, isModerated, sanitizeChatEvent, type ChatEvent, type ModerationState } from '../shared/live/chatEvents'
import type { LiveCredentialStore } from './liveCredentials'

export interface ChatAdapterSession { close(): void }

export interface ChatAdapter {
  /** Lowercase [a-z0-9-], 1..32. */
  id: string
  label: string
  /** Opens the provider stream with the token. Raw events go to `emit`; `closed` reports a drop. Must not throw synchronously for outages. */
  open(token: string, emit: (raw: unknown) => void, closed: (reason: string) => void): Promise<ChatAdapterSession>
  /** Best-effort revoke at the provider; failure never blocks local token removal. */
  revoke?(token: string): Promise<void>
}

export interface LiveChatBroker {
  providers(): { id: string; label: string; connected: boolean }[]
  /** Saves a token the user obtained through their own OAuth sign-in (main-side flow). */
  saveToken(provider: string, token: string): Promise<string | null>
  connect(provider: string): Promise<string | null>
  disconnect(provider: string): Promise<void>
  /** Disconnect + provider revoke + delete the sealed token. */
  revoke(provider: string): Promise<void>
  history(): readonly ChatEvent[]
  setModeration(m: ModerationState): void
  onEvent(fn: (e: ChatEvent) => void): () => void
  /** Drop everything for a profile switch / lock. */
  reset(): Promise<void>
}

const PROVIDER_RE = /^[a-z0-9-]{1,32}$/

export function createLiveChatBroker(opts: {
  adapters: readonly ChatAdapter[]
  credentials: LiveCredentialStore
  enabled: () => boolean
  now?: () => number
}): LiveChatBroker {
  const adapters = new Map(opts.adapters.filter((a) => PROVIDER_RE.test(a.id)).map((a) => [a.id, a]))
  const sessions = new Map<string, ChatAdapterSession>()
  const listeners = new Set<(e: ChatEvent) => void>()
  const buffer = createChatBuffer()
  let moderation: ModerationState = { blockedNames: [], blockedWords: [] }
  const credId = (p: string): string => `chat-${p}`
  const now = opts.now ?? Date.now

  const close = (p: string): void => {
    const s = sessions.get(p)
    sessions.delete(p)
    try { s?.close() } catch { /* a failing adapter never propagates */ }
  }

  const broker: LiveChatBroker = {
    providers: () => [...adapters.values()].map((a) => ({ id: a.id, label: a.label, connected: sessions.has(a.id) })),
    async saveToken(provider, token) {
      if (!opts.enabled()) return 'Live Studio is not available.'
      if (!adapters.has(provider)) return 'Unknown chat provider.'
      return opts.credentials.set(credId(provider), token)
    },
    async connect(provider) {
      if (!opts.enabled()) return 'Live Studio is not available.'
      const a = adapters.get(provider)
      if (!a) return 'Unknown chat provider.'
      if (sessions.has(provider)) return null
      const token = await opts.credentials.get(credId(provider))
      if (!token) return 'Sign in to this account first.'
      try {
        const s = await a.open(
          token,
          (raw) => {
            if (!opts.enabled()) return
            const e = sanitizeChatEvent(raw, provider, now())
            if (!e || isModerated(e, moderation) || !buffer.push(e, now())) return
            for (const fn of listeners) { try { fn(e) } catch { /* listener errors stay local */ } }
          },
          () => { sessions.delete(provider) }
        )
        sessions.set(provider, s)
        return null
      } catch {
        // Outage / refusal: report a fixed message (never the provider's text, which could carry the token).
        return 'Could not reach the chat service. The stream is not affected.'
      }
    },
    async disconnect(provider) { close(provider) },
    async revoke(provider) {
      const a = adapters.get(provider)
      if (!a) return
      const token = await opts.credentials.get(credId(provider))
      close(provider)
      if (token && a.revoke) { try { await a.revoke(token) } catch { /* local removal still happens */ } }
      await opts.credentials.remove(credId(provider))
    },
    history: () => buffer.list(),
    setModeration(m) {
      moderation = {
        blockedNames: m.blockedNames.slice(0, 200).map((s) => String(s).slice(0, 40)),
        blockedWords: m.blockedWords.slice(0, 200).map((s) => String(s).slice(0, 40))
      }
    },
    onEvent(fn) { listeners.add(fn); return () => { listeners.delete(fn) } },
    async reset() {
      for (const p of [...sessions.keys()]) close(p)
      buffer.clear()
    }
  }
  return broker
}
