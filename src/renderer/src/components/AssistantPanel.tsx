import { useEffect, useRef, useState } from 'react'
import type { AssistantMode, AssistantStatus } from '../../../shared/ai'
import { opByName } from '../../../shared/oplayer/defs'
import type { CloudStatus } from '../../../shared/assistant/cloud'
import { CLOUD_CHANGED_EVENT, canAskOnline } from '../../../shared/assistant/cloudUi'
import { approveChange, clearChat, confirmEdit, isEditConfirmed, rejectChange, sendCloudQuestion, sendQuestion, stopAnswer, toggleOp, undoChange, useAssistantChat, type ChatMessage } from '../store/assistant'
import { ModelDialog } from './ModelDialog'

interface Props {
  /** Latest status from main (the App keeps it); null while unknown or locked. */
  status: AssistantStatus | null
  /** The profile's chosen mode (settings `ai.mode`); the App saves a change at once, because main reads it for each request. */
  mode: AssistantMode
  onMode: (m: AssistantMode) => void
  onStatus: () => void
  onClose: () => void
}

const MODES: { id: AssistantMode; label: string; title: string }[] = [
  { id: 'ask', label: 'Ask', title: 'The assistant answers questions. It changes nothing.' },
  { id: 'suggest', label: 'Suggest', title: 'The assistant proposes changes. Nothing happens until you approve.' },
  { id: 'edit', label: 'Edit', title: 'Like Suggest, but small low-risk changes are applied for you (you can undo them).' }
]

const STATUS_TEXT = { applied: 'Applied', rejected: 'Rejected', undone: 'Undone', failed: 'Failed', pending: '' } as const

function ChangeCard({ m }: { m: ChatMessage }): React.JSX.Element | null {
  const c = m.change
  if (!c) return null
  const { proposal: p } = c
  const pending = c.status === 'pending'
  const riskOf = (opName: string, args: Record<string, unknown>): 'safe' | 'review' => opByName(opName)?.risk(args) ?? 'review'
  const calls = new Map(p.batch.ops.map((o) => [o.id, o]))
  return (
    <div className="assistant-change" data-testid="assistant-change" data-status={c.status}>
      <div className="assistant-change-head">
        <strong>{p.batch.label || 'Proposed change'}</strong>
        <span className={`risk-badge ${p.plan.risk}`}>{p.plan.risk === 'safe' ? 'Low risk' : 'Review'}</span>
        {c.status !== 'pending' && <span className="assistant-change-status">{c.auto && c.status === 'applied' ? 'Applied automatically' : STATUS_TEXT[c.status]}</span>}
      </div>
      <ul className="assistant-ops">
        {p.plan.outcomes.map((o) => {
          const call = calls.get(o.id)
          const risk = call ? riskOf(call.op, call.args) : 'review'
          return (
            <li key={o.id}>
              <label>
                <input type="checkbox" checked={c.selected.includes(o.id)} disabled={!pending} onChange={() => toggleOp(m.id, o.id)} aria-label={`Include: ${o.effect?.note ?? o.op}`} />
                <span>{o.effect?.note ?? o.op}</span>
              </label>
              <span className={`risk-badge ${risk}`}>{risk === 'safe' ? 'Low' : 'Review'}</span>
            </li>
          )
        })}
      </ul>
      {p.plan.target === 'project' && p.plan.durationBefore !== p.plan.durationAfter && (
        <div className="assistant-note">
          Montage length: {p.plan.durationBefore.toFixed(1)} s → {p.plan.durationAfter.toFixed(1)} s
        </div>
      )}
      {c.error && (
        <div className="assistant-change-error" role="alert">
          {c.error}
        </div>
      )}
      <div className="assistant-change-actions">
        {pending && (
          <>
            <button className="primary" disabled={c.selected.length === 0} onClick={() => void approveChange(m.id)}>
              Apply {c.selected.length === p.batch.ops.length ? 'all' : `${c.selected.length}`}
            </button>
            <button onClick={() => rejectChange(m.id)}>Reject</button>
          </>
        )}
        {c.status === 'applied' && (
          <button onClick={() => void undoChange(m.id)} title="Undo this change (it must still be the latest one)">
            Undo
          </button>
        )}
      </div>
    </div>
  )
}

/** Assistant dock (AI plan L3, L4b): Ask answers; Suggest and Edit show proposed changes to approve. Everything is decided in main. */
export function AssistantPanel({ status, mode: savedMode, onMode, onStatus, onClose }: Props): React.JSX.Element {
  const { messages, busy } = useAssistantChat()
  // A saved Edit choice is not honoured until it was confirmed in this session (D11): until then the panel acts as Suggest.
  const mode: AssistantMode = savedMode === 'edit' && !isEditConfirmed() ? 'suggest' : savedMode
  const [text, setText] = useState('')
  const [showModel, setShowModel] = useState(false)
  const [askEdit, setAskEdit] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  // Online assistant (L7b): offered only when it is switched on in Preferences and a key is saved.
  const [cloud, setCloud] = useState<CloudStatus | null>(null)
  const [online, setOnline] = useState(false)
  useEffect(() => {
    const load = (): void => {
      window.api.cloud.status().then(setCloud).catch(() => setCloud(null))
    }
    load()
    window.addEventListener(CLOUD_CHANGED_EVENT, load)
    window.addEventListener('focus', load)
    return () => {
      window.removeEventListener(CLOUD_CHANGED_EVENT, load)
      window.removeEventListener('focus', load)
    }
  }, [])
  const canOnline = canAskOnline(cloud)
  const useOnline = online && canOnline
  useEffect(() => {
    // Statement body on purpose: an expression body would hand scrollIntoView's return value to React as the cleanup.
    endRef.current?.scrollIntoView?.({ block: 'end' })
  }, [messages, busy])

  const state = status?.state ?? 'unavailable'
  const inputOk = useOnline || state === 'ready'
  const submit = (): void => {
    if (!text.trim() || busy || !inputOk) return
    if (useOnline) void sendCloudQuestion(text)
    else void sendQuestion(text, status, mode)
    setText('')
  }
  const pick = (id: AssistantMode): void => {
    if (id === 'edit' && !isEditConfirmed()) {
      setAskEdit(true)
      return
    }
    setAskEdit(false)
    onMode(id)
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
          <button key={m.id} className={m.id === mode ? 'active' : ''} aria-pressed={m.id === mode} disabled={busy} title={m.title} onClick={() => pick(m.id)}>
            {m.label}
          </button>
        ))}
      </div>
      {canOnline && (
        <div className="assistant-online" data-testid="assistant-online">
          <label className="inline" title="Send this question to your online provider instead of the local assistant. You see the exact text first and can cancel.">
            <input type="checkbox" checked={useOnline} disabled={busy} onChange={(e) => setOnline(e.target.checked)} /> Ask online
          </label>
          {useOnline && <span className="hint"> Answers only; a dialog shows exactly what is sent. No media or protected text.</span>}
        </div>
      )}
      {askEdit && (
        <div className="assistant-banner" role="alertdialog" aria-label="Switch on Edit mode" data-testid="assistant-edit-confirm">
          <p>In Edit mode the assistant applies small, low-risk changes by itself. Anything bigger still waits for your approval, and every change can be undone.</p>
          <button
            className="primary"
            onClick={() => {
              confirmEdit()
              setAskEdit(false)
              onMode('edit')
            }}
          >
            Switch on Edit
          </button>{' '}
          <button onClick={() => setAskEdit(false)}>Cancel</button>
        </div>
      )}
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
          <p className="assistant-note">Ask about your project (“How long is scene 2?”) or about how the app works. {mode === 'ask' ? 'In Ask mode nothing is changed.' : 'Describe a change (“make scene 1 longer”); you review it before it is applied.'}</p>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`assistant-msg ${m.role}`}>
            {m.text}
            <ChangeCard m={m} />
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
          placeholder={useOnline ? 'Ask online…' : state !== 'ready' ? 'Not available' : mode === 'ask' ? 'Ask a question…' : 'Ask for a change…'}
          disabled={!inputOk}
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
          useOnline ? <button disabled>Waiting…</button> : <button onClick={stopAnswer}>Stop</button>
        ) : (
          <button className="primary" disabled={!inputOk || !text.trim()} onClick={submit}>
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
