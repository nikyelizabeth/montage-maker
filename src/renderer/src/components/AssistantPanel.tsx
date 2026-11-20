import React, { useEffect, useRef, useState } from 'react'
import type { AssistantStatus } from '../../../shared/ai'
import { opByName } from '../../../shared/oplayer/defs'
import type { CloudStatus } from '../../../shared/assistant/cloud'
import { CLOUD_CHANGED_EVENT, canAskOnline } from '../../../shared/assistant/cloudUi'
import { MAX_TARGET_SECONDS, MIN_TARGET_SECONDS, PACES } from '../../../shared/assistant/montagePlan'
import { useAppOverlay } from '../store/appOverlay'
import { approveChange, chooseOption, chatIsAboutOther, currentProject, deleteChat, newChat, openChat, refreshChats, rejectChange, renameChat, sendCloudQuestion, sendExportCheck, sendGuidedForm, sendQuestion, stopAnswer, toggleOp, undoChange, useAssistantChat, type ChatMessage, type GuidedForm } from '../store/assistant'
import { ModelDialog } from './ModelDialog'

interface Props {
  /** Latest status from main (the App keeps it); null while unknown or locked. */
  status: AssistantStatus | null
  /** "Apply small, safe changes automatically" (settings `ai.autoApply`, off by default). */
  autoApply: boolean
  onAutoApply: (on: boolean) => void
  onStatus: () => void
  onClose: () => void
}

const STATUS_TEXT = { applied: 'Applied', rejected: 'Rejected', undone: 'Undone', failed: 'Failed', pending: '', expired: 'Not applied' } as const

/** A change from an earlier session: what it was and how it ended, without buttons. */
function StoredCard({ m }: { m: ChatMessage }): React.JSX.Element | null {
  const c = m.stored
  if (!c) return null
  return (
    <div className="assistant-change" data-testid="assistant-change-stored" data-status={c.status}>
      <div className="assistant-change-head">
        <strong>{c.label}</strong>
        <span className="assistant-change-status">{c.auto && c.status === 'applied' ? 'Applied automatically' : STATUS_TEXT[c.status]}</span>
      </div>
      <ul className="assistant-ops">
        {c.notes.map((n, i) => (
          <li key={i}>{n}</li>
        ))}
      </ul>
    </div>
  )
}

function ChangeCard({ m }: { m: ChatMessage }): React.JSX.Element | null {
  const c = m.change
  if (!c) return <StoredCard m={m} />
  const { proposal: p } = c
  const pending = c.status === 'pending'
  const guided = !!p.guided
  const riskOf = (opName: string, args: Record<string, unknown>): 'safe' | 'review' => opByName(opName)?.risk(args) ?? 'review'
  const calls = new Map(p.batch.ops.map((o) => [o.id, o]))
  return (
    <div className="assistant-change" data-testid="assistant-change" data-status={c.status}>
      <div className="assistant-change-head">
        <strong>{p.batch.label || 'Proposed change'}</strong>
        <span className={`risk-badge ${p.plan.risk}`}>{p.plan.risk === 'safe' ? 'Low risk' : 'Review'}</span>
        {c.status !== 'pending' && <span className="assistant-change-status">{c.auto && c.status === 'applied' ? 'Applied automatically' : STATUS_TEXT[c.status]}</span>}
      </div>
      {c.options && (
        <div className="assistant-options" role="radiogroup" data-testid="assistant-options">
          {c.options.map((o, i) => (
            <label key={i}>
              <input type="radio" name={`opt-${m.id}`} checked={(c.option ?? 0) === i} disabled={!pending} onChange={() => chooseOption(m.id, i)} /> {o.label}
            </label>
          ))}
        </div>
      )}
      {guided && <div className="assistant-note">{p.plan.outcomes.length} steps, applied together as one undo step.</div>}
      {React.createElement(
        guided ? 'details' : 'div',
        guided ? { className: 'assistant-guided-steps', 'data-testid': 'assistant-guided-steps' } : {},
        guided && <summary>Show the steps</summary>,
        <ul className="assistant-ops">
          {p.plan.outcomes.slice(0, guided ? 300 : undefined).map((o) => {
            const call = calls.get(o.id)
            const risk = call ? riskOf(call.op, call.args) : 'review'
            return (
              <li key={o.id}>
                <label>
                  <input type="checkbox" checked={c.selected.includes(o.id)} disabled={!pending || guided} onChange={() => toggleOp(m.id, o.id)} aria-label={`Include: ${o.effect?.note ?? o.op}`} />
                  <span>{o.effect?.note ?? o.op}</span>
                </label>
                <span className={`risk-badge ${risk}`}>{risk === 'safe' ? 'Low' : 'Review'}</span>
              </li>
            )
          })}
          {guided && p.plan.outcomes.length > 300 && <li>…and {p.plan.outcomes.length - 300} more</li>}
        </ul>
      )}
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

const PACE_LABEL = { calm: 'Calm (long scenes)', medium: 'Medium', fast: 'Fast (short cuts)' } as const

/** "Make a montage": length, style and panels, straight to the planner (no model needed). */
function GuidedFormView({ status, busy, onDone }: { status: AssistantStatus | null; busy: boolean; onDone: () => void }): React.JSX.Element {
  const [minutes, setMinutes] = useState('1')
  const [pace, setPace] = useState<GuidedForm['pace']>('medium')
  const [panels, setPanels] = useState('auto')
  const [intro, setIntro] = useState('')
  const [outro, setOutro] = useState('')
  const [only, setOnly] = useState('')
  const [cutToBeat, setCutToBeat] = useState(false)
  const seconds = Math.round(Number(minutes.replace(',', '.')) * 60)
  const ok = Number.isFinite(seconds) && seconds >= MIN_TARGET_SECONDS && seconds <= MAX_TARGET_SECONDS
  return (
    <div className="assistant-guided" data-testid="assistant-guided-form">
      <label className="field">
        <span>Length (minutes)</span>
        <input inputMode="decimal" value={minutes} aria-label="Length in minutes" aria-invalid={!ok} onChange={(e) => setMinutes(e.target.value)} />
      </label>
      {!ok && <p className="warn-text small">Between {MIN_TARGET_SECONDS} seconds (0.2) and {MAX_TARGET_SECONDS / 60} minutes.</p>}
      <label className="field">
        <span>Style</span>
        <select value={pace} aria-label="Pace" onChange={(e) => setPace(e.target.value as GuidedForm['pace'])}>
          {PACES.map((p) => (
            <option key={p} value={p}>
              {PACE_LABEL[p]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Panels</span>
        <select value={panels} aria-label="Panels" onChange={(e) => setPanels(e.target.value)}>
          <option value="auto">Automatic</option>
          {[1, 2, 4, 6, 9].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Only clips matching (optional)</span>
        <input value={only} placeholder="e.g. beach, sunset" maxLength={80} aria-label="Only clips matching" onChange={(e) => setOnly(e.target.value)} />
      </label>
      <label className="field">
        <span>Intro title (optional)</span>
        <input value={intro} maxLength={60} aria-label="Intro title" onChange={(e) => setIntro(e.target.value)} />
      </label>
      <label className="field">
        <span>Outro title (optional)</span>
        <input value={outro} maxLength={60} aria-label="Outro title" onChange={(e) => setOutro(e.target.value)} />
      </label>
      <label className="field check">
        <input type="checkbox" checked={cutToBeat} data-testid="assistant-guided-cut-to-beat" aria-label="Cut to the beat" onChange={(e) => setCutToBeat(e.target.checked)} />
        <span>Cut to the beat</span>
      </label>
      <span className="hint"> Needs a song with a tempo map; scene joins land on those beats.</span>
      <button
        className="primary"
        disabled={!ok || busy}
        data-testid="assistant-guided-go"
        onClick={() => {
          void sendGuidedForm({ seconds, pace, panels: panels === 'auto' ? null : Number(panels), intro, outro, only, cutToBeat }, status)
          onDone()
        }}
      >
        Plan the montage
      </button>
      <span className="hint"> You review the plan as a card before anything is added.</span>
    </div>
  )
}

const when = (t: number): string => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

/** The chat list: search by title, open, rename, delete (with a confirm). */
function ChatList({ onPicked }: { onPicked: () => void }): React.JSX.Element {
  const { chats, activeId, query, busy } = useAssistantChat()
  const [renaming, setRenaming] = useState<{ id: string; text: string } | null>(null)
  const [confirmDel, setConfirmDel] = useState<string | null>(null)
  return (
    <div className="assistant-chatlist" data-testid="assistant-chatlist">
      <input type="search" value={query} placeholder="Search chats by title" aria-label="Search chats" onChange={(e) => void refreshChats(e.target.value)} />
      {chats.length === 0 && <p className="assistant-note">{query ? 'No chat has that title.' : 'No saved chats yet. They appear here after your first message.'}</p>}
      <ul>
        {chats.map((c) => (
          <li key={c.id} className={c.id === activeId ? 'active' : ''} data-testid="assistant-chat-item">
            {renaming?.id === c.id ? (
              <>
                <input
                  type="text"
                  autoFocus
                  value={renaming.text}
                  maxLength={60}
                  aria-label="Chat title"
                  onChange={(e) => setRenaming({ id: c.id, text: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && renaming.text.trim()) {
                      void renameChat(c.id, renaming.text)
                      setRenaming(null)
                    } else if (e.key === 'Escape') setRenaming(null)
                  }}
                />
                <button
                  disabled={!renaming.text.trim()}
                  onClick={() => {
                    void renameChat(c.id, renaming.text)
                    setRenaming(null)
                  }}
                >
                  Save
                </button>
              </>
            ) : confirmDel === c.id ? (
              <>
                <span style={{ flex: 1 }}>Delete “{c.title}”?</span>
                <button
                  className="danger"
                  onClick={() => {
                    setConfirmDel(null)
                    void deleteChat(c.id)
                  }}
                >
                  Delete
                </button>
                <button onClick={() => setConfirmDel(null)}>Keep</button>
              </>
            ) : (
              <>
                <button
                  className="open"
                  disabled={busy}
                  title={c.project ? `About: ${c.project.name}` : undefined}
                  onClick={() => {
                    void openChat(c.id)
                    onPicked()
                  }}
                >
                  {c.title} <span className="hint">· {when(c.updated)}</span>
                </button>
                <button aria-label={`Rename ${c.title}`} title="Rename" onClick={() => setRenaming({ id: c.id, text: c.title })}>
                  ✎
                </button>
                <button aria-label={`Delete ${c.title}`} title="Delete" onClick={() => setConfirmDel(c.id)}>
                  🗑
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Assistant dock: one conversation, many chats. The assistant answers and, when asked for a change, shows a change card to approve. Everything is decided in main. */
export function AssistantPanel({ status, autoApply, onAutoApply, onStatus, onClose }: Props): React.JSX.Element {
  useAppOverlay()
  const { messages, busy, chats, activeId, activeProject } = useAssistantChat()
  const [text, setText] = useState('')
  const [showModel, setShowModel] = useState(false)
  const [showList, setShowList] = useState(false)
  const [showGuided, setShowGuided] = useState(false)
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
    else void sendQuestion(text, status, autoApply)
    setText('')
  }
  // The saved chats are read when the panel opens (and again after each message, by the store).
  useEffect(() => {
    void refreshChats('')
  }, [])
  const title = chats.find((c) => c.id === activeId)?.title ?? 'New chat'
  const other = chatIsAboutOther(activeProject, currentProject())

  return (
    <aside className="assistant-panel" role="complementary" aria-label="AI" data-testid="assistant-panel">
      <div className="tutorial-head">
        <h2>AI</h2>
        <span className="spacer" />
        <button onClick={() => { newChat(); setShowList(false) }} disabled={busy} title="Start a new chat (the current one stays in the list)" data-testid="assistant-new-chat">
          New chat
        </button>
        <button onClick={onClose} aria-label="Close AI">
          ✕
        </button>
      </div>
      <div className="assistant-chatbar">
        <span className="assistant-title" title={activeProject ? `About: ${activeProject.name}` : undefined} data-testid="assistant-chat-title">
          {title}
          {activeProject && <span className="hint"> · {activeProject.name}</span>}
        </span>
        <button aria-expanded={showList} onClick={() => setShowList((v) => !v)} data-testid="assistant-chats-toggle">
          Chats ▾
        </button>
      </div>
      {showList && <ChatList onPicked={() => setShowList(false)} />}
      {other && activeProject && (
        <div className="assistant-banner" role="status" data-testid="assistant-other-project">
          This chat was about “{activeProject.name}”. The open project is different, so AI now sees the open project.
        </div>
      )}
      <div className="assistant-autoapply">
        <label className="inline" title="Small, low-risk changes are applied for you and can be undone. Removing or merging things always waits for your approval.">
          <input type="checkbox" checked={autoApply} onChange={(e) => onAutoApply(e.target.checked)} data-testid="assistant-autoapply" /> Apply small, safe changes automatically
        </label>
      </div>
      {canOnline && (
        <div className="assistant-online" data-testid="assistant-online">
          <label className="inline" title="Send this question to your online provider instead of local AI. You see the exact text first and can cancel.">
            <input type="checkbox" checked={useOnline} disabled={busy} onChange={(e) => setOnline(e.target.checked)} /> Ask online
          </label>
          {useOnline && <span className="hint"> Answers only; a dialog shows exactly what is sent. No media or protected text.</span>}
        </div>
      )}
      {state === 'ready' && status?.allowProtected && (
        <div className="assistant-banner" role="status" data-testid="assistant-protected-banner">
          Protected content is visible to AI this session. Locking ends the conversation.
        </div>
      )}
      <div className="assistant-body" aria-live="polite">
        {state === 'unavailable' && <p className="assistant-note">AI is not available right now. If the app is locked, unlock it first.</p>}
        {state === 'not-installed' && (
          <div className="assistant-note" data-testid="assistant-not-installed">
            <p>AI’s language model is not installed yet. It is a large one-time download and runs only on this PC.</p>
            {status?.canManage ? (
              <button onClick={() => setShowModel(true)}>Download AI model…</button>
            ) : (
              <p>Ask the administrator of this installation to download it.</p>
            )}
          </div>
        )}
        {state === 'ready' && messages.length === 0 && (
          <p className="assistant-note" data-testid="assistant-empty">
            Ask about your project (“How long is scene 2?”) or about how the app works, or describe a change (“make scene 1 longer”). A change shows up as a card you approve before anything happens. Your chats are kept in the list under Chats.
          </p>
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
      {state !== 'unavailable' && (
        <div className="assistant-quick">
          <button aria-expanded={showGuided} disabled={busy} onClick={() => setShowGuided((v) => !v)} data-testid="assistant-make-montage" title="Plan a montage from your Library: choose a length and style, then review it before it is added">
            Make a montage
          </button>
          <button disabled={busy} onClick={() => void sendExportCheck('Is this ready to export?')} data-testid="assistant-export-check" title="Checks missing media, pacing, loudness and overlapping text">
            Ready to export?
          </button>
        </div>
      )}
      {showGuided && state !== 'unavailable' && <GuidedFormView status={status} busy={busy} onDone={() => setShowGuided(false)} />}
      <div className="assistant-input">
        <textarea
          value={text}
          rows={2}
          maxLength={1000}
          placeholder={useOnline ? 'Ask online…' : state !== 'ready' ? 'Not available' : 'Ask a question or describe a change…'}
          disabled={!inputOk}
          aria-label="Question for AI"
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
