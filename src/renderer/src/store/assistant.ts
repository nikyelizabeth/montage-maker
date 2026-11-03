import { useSyncExternalStore } from 'react'
import type { AssistantStatus } from '../../../shared/ai'
import { projectKey, type ChangeRec, type ChangeStatus, type ChatProject, type ChatSummary } from '../../../shared/assistant/chats'
import { buildProjectDigest } from '../../../shared/assistant/digest'
import { cloudErrorText, cloudTooLarge } from '../../../shared/assistant/cloudUi'
import { mayAutoApply, runSuggestLoop, subsetBatch } from '../../../shared/assistant/suggest'
import type { Batch, Plan } from '../../../shared/oplayer/types'
import { librarySnapshot, onForgetLibrary } from './library'
import { applyOps, approveOps, previewOps, refreshOpsPolicy, undoLibraryOps, type OpsResult } from './ops'
import * as store from './project'

/**
 * The assistant conversation: ONE assistant, many chats. The model decides per reply whether to answer or to propose
 * changes; a proposal is always an inline change card (Approve / Reject / Undo). The open chat lives here; every
 * finished exchange is also stored by main (the profile's data folder, encrypted when encryption is on). Everything here
 * is dropped whenever the Library is forgotten (lock, sign-out, decoy), the same moment main ends its side.
 */

export type ProposalStatus = 'pending' | 'applied' | 'rejected' | 'undone' | 'failed'

/** A proposed change shown under an assistant message: what the person ticked and what became of it. */
export interface ProposalView {
  proposal: Proposal
  status: ProposalStatus
  /** Ids of the operations still ticked. */
  selected: string[]
  /** Applied without a click ("Apply small, safe changes automatically"). */
  auto: boolean
  error?: string
}

export interface ChatMessage {
  id: number
  role: 'user' | 'assistant' | 'error'
  text: string
  /** A change proposed in this session: can still be ticked, approved and undone. */
  change?: ProposalView
  /** A change from an earlier session (display only; it can no longer be applied). */
  stored?: ChangeRec
  /** The id main gave this message in the stored chat. */
  sid?: number
}

interface State {
  messages: ChatMessage[]
  busy: boolean
  chats: ChatSummary[]
  activeId: string | null
  /** The project the open chat was about (null for a new chat). */
  activeProject: ChatProject | null
  /** Title search text of the chat list. */
  query: string
}

const fresh = (): State => ({ messages: [], busy: false, chats: [], activeId: null, activeProject: null, query: '' })
let state: State = fresh()
let nextId = 1
const subs = new Set<() => void>()
const set = (s: State): void => {
  state = s
  subs.forEach((f) => f())
}

export const useAssistantChat = (): State =>
  useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => state
  )

onForgetLibrary(() => set(fresh()))

/** The project the assistant is looking at now, as a chat label. */
export function currentProject(): ChatProject | null {
  const s = store.getState()
  if (!s.ready) return null
  const file = s.filePath
  const name = s.name || (file ? file.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, '') : 'Untitled project')
  return { key: projectKey(file), name: name.slice(0, 80) }
}

/** True when the open chat was about another project than the one open now. */
export function chatIsAboutOther(chatProject: ChatProject | null, now: ChatProject | null): boolean {
  if (!chatProject || !now) return false
  return chatProject.key !== now.key || (!chatProject.key && chatProject.name !== now.name)
}

// ---- the chat list ----

export async function refreshChats(query = state.query): Promise<void> {
  const chats = await window.api.chats.list(query).catch(() => [] as ChatSummary[])
  set({ ...state, chats, query })
}

/** Starts an empty chat; it is stored when the first message is sent. */
export function newChat(): void {
  void window.api.assistant.clear().catch(() => {})
  set({ ...state, messages: [], busy: false, activeId: null, activeProject: null })
}
/** Kept for the lock paths and older callers. */
export const clearChat = newChat

export async function openChat(id: string): Promise<void> {
  if (state.busy || id === state.activeId) return
  const c = await window.api.chats.open(id).catch(() => null)
  if (!c) return
  void window.api.assistant.clear().catch(() => {})
  const messages: ChatMessage[] = c.messages.map((m) => ({ id: nextId++, role: m.role, text: m.text, sid: m.id, ...(m.change ? { stored: m.change } : {}) }))
  set({ ...state, messages, busy: false, activeId: c.id, activeProject: c.project })
}

export async function renameChat(id: string, title: string): Promise<void> {
  await window.api.chats.rename(id, title).catch(() => {})
  await refreshChats()
}

export async function deleteChat(id: string): Promise<void> {
  await window.api.chats.remove(id).catch(() => {})
  if (id === state.activeId) newChat()
  await refreshChats()
}

/** Stores a finished exchange in the open chat (creating the chat first when this is its first message). */
async function persist(user: string, msg: ChatMessage, change?: ChangeRec): Promise<void> {
  try {
    const project = currentProject() ?? undefined
    let id = state.activeId
    if (!id) {
      id = await window.api.chats.create(project)
      if (!id) return
      set({ ...state, activeId: id, activeProject: project ?? null })
    }
    const ids = await window.api.chats.append(id, { user, assistant: msg.text, ...(change ? { change } : {}), ...(project ? { project } : {}) })
    if (ids) set({ ...state, messages: state.messages.map((m) => (m.id === msg.id ? { ...m, sid: ids.assistant } : m)) })
    await refreshChats()
  } catch {
    /* the chat could not be stored; the conversation on screen is unaffected */
  }
}

const changeRec = (p: ProposalView): ChangeRec => ({
  label: p.proposal.batch.label || 'Proposed change',
  notes: p.proposal.plan.outcomes.map((o) => o.effect?.note ?? o.op).slice(0, 20),
  status: p.status,
  ...(p.auto ? { auto: true } : {})
})

/** The project digest for this question: protected Library items are left out unless main says the profile allows them. */
export function currentDigest(status: AssistantStatus | null): string | undefined {
  const s = store.getState()
  if (!s.ready) return undefined
  const assets = new Map((librarySnapshot()?.assets ?? []).map((a) => [a.id, a]))
  return buildProjectDigest(s.project, {
    allowProtected: status?.allowProtected === true,
    libraryItem: (id) => {
      const a = assets.get(id)
      return a ? { protected: !!a.domain || (a.storage.type === 'object' && a.storage.encrypted) } : null
    }
  })
}

/** One message to the assistant. It answers, or answers and proposes changes (shown as a change card). */
export async function sendQuestion(text: string, status: AssistantStatus | null, autoApply = false): Promise<void> {
  const q = text.trim()
  if (!q || state.busy) return
  const mine = state.activeId
  set({ ...state, messages: [...state.messages, { id: nextId++, role: 'user', text: q }], busy: true })
  let msg: ChatMessage
  try {
    const r = await suggestChanges(q, status, autoApply, mine)
    if (!r.ok) msg = { id: nextId++, role: 'error', text: r.message }
    else {
      const p = r.proposal
      const change: ProposalView | undefined = p ? { proposal: p, status: p.autoApplied ? 'applied' : 'pending', selected: p.batch.ops.map((o) => o.id), auto: p.autoApplied } : undefined
      if (change && p?.applied && !p.applied.ok) change.error = p.applied.error
      msg = { id: nextId++, role: 'assistant', text: r.answer, change }
    }
  } catch {
    msg = { id: nextId++, role: 'error', text: 'The assistant is not available.' }
  }
  // A lock that happened meanwhile already emptied the list; the late answer is dropped with it.
  if (!state.busy) return
  set({ ...state, messages: [...state.messages, msg], busy: false })
  if (msg.role === 'assistant') await persist(q, msg, msg.change ? changeRec(msg.change) : undefined)
}

/**
 * One question to the optional online assistant (L7b). Text only: the digest is always built WITHOUT protected items,
 * and main shows the exact outgoing text in a native dialog (Cancel is the default) before anything leaves the PC.
 */
export async function sendCloudQuestion(text: string): Promise<void> {
  const q = text.trim()
  if (!q || state.busy) return
  const digest = currentDigest(null)
  const problem = cloudTooLarge(q, digest)
  if (problem) {
    set({ ...state, messages: [...state.messages, { id: nextId++, role: 'user', text: q }, { id: nextId++, role: 'error', text: problem }], busy: false })
    return
  }
  set({ ...state, messages: [...state.messages, { id: nextId++, role: 'user', text: q }], busy: true })
  let msg: ChatMessage
  try {
    const r = await window.api.cloud.ask(q, digest)
    msg = r.ok ? { id: nextId++, role: 'assistant', text: `${r.answer}\n\n(Answered online.)` } : { id: nextId++, role: 'error', text: cloudErrorText(r) }
  } catch {
    msg = { id: nextId++, role: 'error', text: 'The online assistant is not available.' }
  }
  if (!state.busy) return
  set({ ...state, messages: [...state.messages, msg], busy: false })
  if (msg.role === 'assistant') await persist(q, msg)
}

/** A change the assistant proposed that passed the dry run (shown as a change card; a safe one may be applied alone if the person allowed it). */
export interface Proposal {
  answer: string
  batch: Batch
  plan: Plan
  /** The plan is small, low risk and destructive-free and "apply automatically" is on: it was applied without a click. */
  autoApplied: boolean
  applied?: OpsResult
}

export type SuggestOutcome = { ok: true; answer: string; proposal: Proposal | null } | { ok: false; message: string }

/**
 * Asks main for a reply with an optional batch, dry-runs it here, and sends back codes for up to two corrections.
 * Nothing is applied except, when the person switched on automatic applying, a small safe batch (`mayAutoApply`);
 * the rest waits for `approveChange`.
 */
export async function suggestChanges(text: string, status: AssistantStatus | null, autoApply: boolean, chatId: string | null = state.activeId): Promise<SuggestOutcome> {
  const q = text.trim()
  if (!q) return { ok: false, message: 'Type a request first.' }
  await refreshOpsPolicy()
  const api = window.api.assistant
  try {
    const r = await runSuggestLoop({
      first: () => api.suggest(chatId, q, currentDigest(status)),
      repair: (f) => api.repair(f),
      plan: (b) => previewOps(b, 'assistant')
    })
    void api.finish().catch(() => {})
    if (!r.ok) return { ok: false, message: r.message }
    if (!r.batch || !r.plan) return { ok: true, answer: r.answer, proposal: null }
    const proposal: Proposal = { answer: r.answer, batch: r.batch, plan: r.plan, autoApplied: false }
    if (mayAutoApply(r.plan, r.batch, autoApply)) {
      proposal.applied = await applyProposal(proposal)
      proposal.autoApplied = proposal.applied.ok
    }
    return { ok: true, answer: r.answer, proposal }
  } catch {
    return { ok: false, message: 'The assistant is not available.' }
  }
}

/** The person approved this proposal (or the safe-auto rule may apply it alone): main mints a single-use token, the editor redeems it and applies one undo step. */
export async function applyProposal(p: Proposal, confirmed = false): Promise<OpsResult> {
  const token = await approveOps(p.batch, 'assistant', confirmed)
  if (!token) return { ok: false, code: 'not-approved', plan: p.plan, error: 'This change could not be approved.' }
  return applyOps(p.batch, 'assistant', token)
}

const patchChange = (id: number, f: (c: ProposalView) => ProposalView): void =>
  set({ ...state, messages: state.messages.map((m) => (m.id === id && m.change ? { ...m, change: f(m.change) } : m)) })

/** Tells main how the change ended (the stored card shows it after a restart). */
function saveStatus(msgId: number, status: ChangeStatus): void {
  const m = state.messages.find((x) => x.id === msgId)
  if (m?.sid !== undefined && state.activeId) void window.api.chats.setChange(state.activeId, m.sid, status).catch(() => {})
}

export function toggleOp(msgId: number, opId: string): void {
  patchChange(msgId, (c) => (c.status !== 'pending' ? c : { ...c, selected: c.selected.includes(opId) ? c.selected.filter((x) => x !== opId) : [...c.selected, opId] }))
}

export function rejectChange(msgId: number): void {
  patchChange(msgId, (c) => (c.status === 'pending' ? { ...c, status: 'rejected' } : c))
  saveStatus(msgId, 'rejected')
}

/** Applies the ticked operations: the subset is dry-run again here (an unticked op may have been needed by a later one), then approved by main and applied as one undo step. */
export async function approveChange(msgId: number): Promise<void> {
  const m = state.messages.find((x) => x.id === msgId)
  const c = m?.change
  if (!c || c.status !== 'pending') return
  const fail = (error: string): void => patchChange(msgId, (x) => ({ ...x, error }))
  const sub = subsetBatch(c.proposal.batch, new Set(c.selected))
  if (!sub) return fail('Tick at least one change, or reject all.')
  await refreshOpsPolicy()
  const plan = previewOps(sub, 'assistant')
  if (!plan.ok) return fail('These changes do not work without the ones you unticked, or the project changed meanwhile.')
  const r = await applyProposal({ ...c.proposal, batch: sub, plan }, true) // the person clicked Apply on exactly these operations
  if (r.ok) {
    patchChange(msgId, (x) => ({ ...x, status: 'applied', error: undefined, proposal: { ...x.proposal, batch: sub, plan, applied: r } }))
    saveStatus(msgId, 'applied')
  } else fail(r.error)
}

/** Takes back an applied proposal: project batches with the normal undo, Library batches with their inverse journal. */
export async function undoChange(msgId: number): Promise<void> {
  const c = state.messages.find((x) => x.id === msgId)?.change
  if (!c || c.status !== 'applied') return
  let ok = true
  if (c.proposal.plan.target === 'library') ok = await undoLibraryOps()
  else store.undo()
  patchChange(msgId, (x) => (ok ? { ...x, status: 'undone', error: undefined } : { ...x, error: 'This could not be undone.' }))
  if (ok) saveStatus(msgId, 'undone')
}

export function stopAnswer(): void {
  void window.api.assistant.cancel().catch(() => {})
}
