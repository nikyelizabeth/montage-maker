import { useEffect, useRef, useState } from 'react'
import type { AssistantStatus } from '../../../shared/ai'
import { clearChat, sendQuestion, stopAnswer, useAssistantChat } from '../store/assistant'
import { ModelDialog } from './ModelDialog'

interface Props {
  /** Latest status from main (the App keeps it); null while unknown or locked. */
  status: AssistantStatus | null
  onStatus: () => void
  onClose: () => void
}

const MODES: { id: 'ask' | 'suggest' | 'edit'; label: string; title: string }[] = [
  { id: 'ask', label: 'Ask', title: 'The assistant answers questions. It changes nothing.' },
  { id: 'suggest', label: 'Suggest', title: 'Coming in a later update: the assistant will propose changes for you to approve.' },
  { id: 'edit', label: 'Edit', title: 'Coming in a later update.' }
]

/** Assistant dock (AI plan L3): Ask mode, one conversation, shown beside the editor. Everything is decided in main. */
export function AssistantPanel({ status, onStatus, onClose }: Props): React.JSX.Element {
  const { messages, busy } = useAssistantChat()
  const [text, setText] = useState('')
  const [showModel, setShowModel] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  useEffect(() => endRef.current?.scrollIntoView?.({ block: 'end' }), [messages, busy])

  const state = status?.state ?? 'unavailable'
  const submit = (): void => {
    if (!text.trim() || busy || state !== 'ready') return
    void sendQuestion(text, status)
    setText('')
  }

  return (
    <aside className="assistant-panel" role="complementary" aria-label="Assistant" data-testid="assistant-panel">
      <div className="tutorial-head">
        <h2>Assistant</h2>
        <span className="spacer" />
        {messages.length > 0 && (
          <button onClick={clearChat} title="Forget this conversation">
            New chat
          </button>
        )}
        <button onClick={onClose} aria-label="Close the assistant">
          ✕
        </button>
      </div>
      <div className="assistant-modes" role="group" aria-label="Assistant mode">
        {MODES.map((m) => (
          <button key={m.id} className={m.id === 'ask' ? 'active' : ''} aria-pressed={m.id === 'ask'} disabled={m.id !== 'ask'} title={m.title}>
            {m.label}
          </button>
        ))}
      </div>
      {state === 'ready' && status?.allowProtected && (
        <div className="assistant-banner" role="status" data-testid="assistant-protected-banner">
          Protected content is visible to the assistant this session. Locking ends the conversation.
        </div>
      )}
      <div className="assistant-body" aria-live="polite">
        {state === 'unavailable' && <p className="assistant-note">The assistant is not available right now. If the app is locked, unlock it first.</p>}
        {state === 'not-installed' && (
          <div className="assistant-note" data-testid="assistant-not-installed">
            <p>The assistant’s language model is not installed yet. It is a large one-time download and runs only on this PC.</p>
            {status?.canManage ? (
              <button onClick={() => setShowModel(true)}>Download assistant model…</button>
            ) : (
              <p>Ask the administrator of this installation to download it.</p>
            )}
          </div>
        )}
        {state === 'ready' && messages.length === 0 && (
          <p className="assistant-note">Ask about your project (“How long is scene 2?”) or about how the app works. In Ask mode nothing is changed.</p>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`assistant-msg ${m.role}`}>
            {m.text}
          </div>
        ))}
        {busy && (
          <div className="assistant-msg assistant thinking" data-testid="assistant-thinking">
            Thinking…
          </div>
        )}
        <div ref={endRef} />
      </div>
      <div className="assistant-input">
        <textarea
          value={text}
          rows={2}
          maxLength={1000}
          placeholder={state === 'ready' ? 'Ask a question…' : 'Not available'}
          disabled={state !== 'ready'}
          aria-label="Question for the assistant"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submit()
            }
          }}
        />
        {busy ? (
          <button onClick={stopAnswer}>Stop</button>
        ) : (
          <button className="primary" disabled={state !== 'ready' || !text.trim()} onClick={submit}>
            Send
          </button>
        )}
      </div>
      {showModel && (
        <ModelDialog
          kind="assistant"
          onClose={() => {
            setShowModel(false)
            onStatus()
          }}
        />
      )}
    </aside>
  )
}
