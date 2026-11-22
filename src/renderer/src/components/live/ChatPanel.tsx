import { useEffect, useState } from 'react'
import { Badge, Button, ErrorNotice, Section, TextField } from '../../ui'
import { liveService } from '../../store/liveService'
import { CHAT_HISTORY, type ChatEvent } from '../../../../shared/live/chatEvents'

/**
 * Chat and alerts overlay panel (BC-chat-alerts, dark behind `liveStudio`). Shows sanitized ChatEvent values from main as
 * plain TEXT (React text nodes, never markup). Chat connects only when the person presses Connect; it never starts at Go Live.
 * While the privacy curtain is up the panel is hidden entirely. Chat has no link to the broadcast: disconnecting it cannot
 * touch the stream. Block lists + Revoke are wired to existing IPC (userInitiated). No chat service is registered yet, so the
 * panel says so and keeps the moderation / revoke affordances ready.
 */
interface Provider { id: string; label: string; connected: boolean }

const isEvent = (v: unknown): v is ChatEvent => {
  const o = v as Partial<ChatEvent> | null
  return !!o && typeof o === 'object' && typeof o.id === 'string' && typeof o.name === 'string' && typeof o.text === 'string' && typeof o.kind === 'string'
}

const splitList = (raw: string): string[] =>
  raw.split(/[\n,]/).map((s) => s.trim()).filter(Boolean).slice(0, 200).map((s) => s.slice(0, 40))

/** Presentational list: every field is rendered as a text node. */
export function ChatEventList({ events }: { events: readonly ChatEvent[] }): React.JSX.Element {
  if (events.length === 0) return <span className="ui-hint" data-testid="live-chat-empty">No chat yet.</span>
  return (
    <ul data-testid="live-chat-list" aria-live="polite" style={{ listStyle: 'none', margin: 0, padding: 0, maxHeight: 180, overflowY: 'auto' }}>
      {events.map((e) => (
        <li key={e.id} data-kind={e.kind}>
          <strong>{e.name}</strong>{e.kind === 'message' ? ': ' : ` (${e.kind}${e.amount > 0 ? ` ${e.amount}` : ''}) `}{e.text}
        </li>
      ))}
    </ul>
  )
}

export function ChatPanel({ curtainActive }: { curtainActive: boolean }): React.JSX.Element | null {
  const [providers, setProviders] = useState<Provider[]>([])
  const [events, setEvents] = useState<ChatEvent[]>([])
  const [error, setError] = useState<string | null>(null)
  const [modNotice, setModNotice] = useState<string | null>(null)
  const [blockedNames, setBlockedNames] = useState('')
  const [blockedWords, setBlockedWords] = useState('')

  useEffect(() => {
    let alive = true
    void liveService.chatProviders().then((r) => {
      const p = (r as { providers?: Provider[] } | null)?.providers
      if (alive && Array.isArray(p)) setProviders(p)
    }).catch(() => undefined)
    void liveService.chatHistory().then((r) => {
      const ev = (r as { events?: unknown[] } | null)?.events
      if (alive && Array.isArray(ev)) setEvents(ev.filter(isEvent).slice(-CHAT_HISTORY))
    }).catch(() => undefined)
    const off = liveService.onChatEvent((e) => { if (isEvent(e)) setEvents((cur) => [...cur, e].slice(-CHAT_HISTORY)) })
    return () => { alive = false; off() }
  }, [])

  if (curtainActive) return null

  const refresh = async (): Promise<void> => {
    const p = ((await liveService.chatProviders()) as { providers?: Provider[] } | null)?.providers
    if (Array.isArray(p)) setProviders(p)
  }
  const toggle = async (p: Provider): Promise<void> => {
    setError(null)
    if (p.connected) await liveService.chatDisconnect(p.id)
    else {
      const r = (await liveService.chatConnect(p.id, true)) as { ok: boolean; error?: string }
      if (!r.ok) setError(r.error ?? 'Could not connect chat.')
    }
    await refresh()
  }
  const revoke = async (p: Provider): Promise<void> => {
    setError(null)
    const r = (await liveService.chatRevoke(p.id, true)) as { ok?: boolean; error?: string }
    if (r && r.ok === false) setError(r.error ?? 'Could not revoke chat.')
    await refresh()
  }
  const applyModeration = async (): Promise<void> => {
    setError(null)
    setModNotice(null)
    const r = (await liveService.chatModerationSet({
      blockedNames: splitList(blockedNames),
      blockedWords: splitList(blockedWords)
    })) as { ok?: boolean; error?: string }
    if (r && r.ok === false) { setError(r.error ?? 'Could not save block lists.'); return }
    setModNotice('Block lists saved for this session.')
  }

  return (
    <Section title="Chat and alerts">
      <div data-testid="live-chat-panel" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2, 8px)' }}>
        {providers.length === 0 ? (
          <span className="ui-hint" data-testid="live-chat-none">No chat services available in this build</span>
        ) : providers.map((p) => (
          <div key={p.id} className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span>{p.label}</span>
            <Badge tone={p.connected ? 'ok' : 'neutral'}>{p.connected ? 'Connected' : 'Not connected'}</Badge>
            <Button data-testid={`live-chat-toggle-${p.id}`} onClick={() => void toggle(p)}>{p.connected ? 'Disconnect' : 'Connect'}</Button>
            <Button data-testid={`live-chat-revoke-${p.id}`} onClick={() => void revoke(p)}>Revoke</Button>
          </div>
        ))}
        <div data-testid="live-chat-moderation" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <TextField
            label="Block names (comma or new line)"
            value={blockedNames}
            onChange={setBlockedNames}
            placeholder="alice, bob"
            spellCheck={false}
            autoComplete="off"
            data-testid="live-chat-block-names"
          />
          <TextField
            label="Block words (comma or new line)"
            value={blockedWords}
            onChange={setBlockedWords}
            placeholder="spam, spoilers"
            spellCheck={false}
            autoComplete="off"
            data-testid="live-chat-block-words"
          />
          <Button data-testid="live-chat-moderation-apply" onClick={() => void applyModeration()}>Apply block lists</Button>
          {providers.length === 0 ? (
            <span className="ui-hint" data-testid="live-chat-revoke-hint">Revoke appears beside Connect when a chat account is listed.</span>
          ) : null}
          {modNotice ? <span className="ui-hint" data-testid="live-chat-moderation-notice">{modNotice}</span> : null}
        </div>
        <ChatEventList events={events} />
        {error ? <ErrorNotice>{error}</ErrorNotice> : null}
      </div>
    </Section>
  )
}
