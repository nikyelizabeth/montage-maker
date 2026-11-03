import { useSyncExternalStore } from 'react'
import type { AssistantMode, AssistantStatus } from '../../../shared/ai'
import { buildProjectDigest } from '../../../shared/assistant/digest'
import { cloudErrorText, cloudTooLarge } from '../../../shared/assistant/cloudUi'
import { mayAutoApply, runSuggestLoop, subsetBatch } from '../../../shared/assistant/suggest'
import type { Batch, Plan } from '../../../shared/oplayer/types'
import { librarySnapshot, onForgetLibrary } from './library'
import { applyOps, approveOps, previewOps, refreshOpsPolicy, undoLibraryOps, type OpsResult } from './ops'
import * as store from './project'

/**
 * The assistant conversation (AI plan L3). It lives in memory only and is wiped whenever the Library is forgotten
 * (lock, sign-out, decoy), the same moment main ends its side. Ask mode: the model answers; nothing is changed.
 */

export type ProposalStatus = 'pending' | 'applied' | 'rejected' | 'undone' | 'failed'

/** A proposed change shown under an assistant message: what the person ticked and what became of it. */
export interface ProposalView {
  proposal: Proposal
  status: ProposalStatus
  /** Ids of the operations still ticked. */
  selected: string[]
  /** Applied without a click (Edit mode). */
  auto: boolean
  error?: string
}

export interface ChatMessage {
  id: number
  role: 'user' | 'assistant' | 'error'
  text: string
  change?: ProposalView
}

/** Edit mode asks once per session (plan D11); forgotten with the conversation on lock/sign-out/decoy. */
let editConfirmed = false
export const isEditConfirmed = (): boolean => editConfirmed
export const confirmEdit = (): void => {
  editConfirmed = true
  set({ ...state })
}

interface State {
  messages: ChatMessage[]
  busy: boolean
}

let state: State = { messages: [], busy: false }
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

export function clearChat(): void {
  void window.api.assistant.clear().catch(() => {})
  set({ messages: [], busy: false })
}
onForgetLibrary(() => {
  editConfirmed = false
  set({ messages: [], busy: false })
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

export async function sendQuestion(text: string, status: AssistantStatus | null, mode: AssistantMode = 'ask'): Promise<void> {
  const q = text.trim()
  if (!q || state.busy) return
  set({ messages: [...state.messages, { id: nextId++, role: 'user', text: q }], busy: true })
  let msg: ChatMessage
  try {
    if (mode === 'ask') {
      const r = await window.api.assistant.ask(q, currentDigest(status))
      msg = r.ok ? { id: nextId++, role: 'assistant', text: r.answer } : { id: nextId++, role: 'error', text: r.message }
    } else {
      const r = await suggestChanges(q, status, mode)
      if (!r.ok) msg = { id: nextId++, role: 'error', text: r.message }
      else {
        const p = r.proposal
        const change: ProposalView | undefined = p ? { proposal: p, status: p.autoApplied ? 'applied' : 'pending', selected: p.batch.ops.map((o) => o.id), auto: p.autoApplied } : undefined
        if (change && p?.applied && !p.applied.ok) change.error = p.applied.error
        msg = { id: nextId++, role: 'assistant', text: r.answer, change }
      }
    }
  } catch {
    msg = { id: nextId++, role: 'error', text: 'The assistant is not available.' }
  }
  // A lock that happened meanwhile already emptied the list; the late answer is dropped with it.
  if (!state.busy) return
  set({ messages: [...state.messages, msg], busy: false })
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
    set({ messages: [...state.messages, { id: nextId++, role: 'user', text: q }, { id: nextId++, role: 'error', text: problem }], busy: false })
    return
  }
  set({ messages: [...state.messages, { id: nextId++, role: 'user', text: q }], busy: true })
  let msg: ChatMessage
  try {
    const r = await window.api.cloud.ask(q, digest)
    msg = r.ok ? { id: nextId++, role: 'assistant', text: `${r.answer}\n\n(Answered online.)` } : { id: nextId++, role: 'error', text: cloudErrorText(r) }
  } catch {
    msg = { id: nextId++, role: 'error', text: 'The online assistant is not available.' }
  }
  if (!state.busy) return
  set({ messages: [...state.messages, msg], busy: false })
}

/** A change the assistant proposed that passed the dry run (the UI of L4b shows it; Edit mode may apply it alone). */
export interface Proposal {
  answer: string
  batch: Batch
  plan: Plan
  /** Edit mode and the plan is small, low risk and destructive-free: it was applied without a click. */
  autoApplied: boolean
  applied?: OpsResult
}

export type SuggestOutcome = { ok: true; answer: string; proposal: Proposal | null } | { ok: false; message: string }

/**
 * Suggest / Edit: asks main for a reply with a batch, dry-runs it here, and sends back codes for up to two corrections.
 * Nothing is applied except, in Edit mode, a small safe batch (`mayAutoApply`); the rest waits for `applyProposal`.
 */
export async function suggestChanges(text: string, status: AssistantStatus | null, mode: AssistantMode): Promise<SuggestOutcome> {
  const q = text.trim()
  if (!q || mode === 'ask') return { ok: false, message: 'Type a request first.' }
  await refreshOpsPolicy()
  const api = window.api.assistant
  try {
    const r = await runSuggestLoop({
      first: () => api.suggest(q, currentDigest(status)),
      repair: (f) => api.repair(f),
      plan: (b) => previewOps(b, 'assistant')
    })
    void api.finish().catch(() => {})
    if (!r.ok) return { ok: false, message: r.message }
    if (!r.batch || !r.plan) return { ok: true, answer: r.answer, proposal: null }
    const proposal: Proposal = { answer: r.answer, batch: r.batch, plan: r.plan, autoApplied: false }
    if (mayAutoApply(r.plan, r.batch, mode)) {
      proposal.applied = await applyProposal(proposal)
      proposal.autoApplied = proposal.applied.ok
    }
    return { ok: true, answer: r.answer, proposal }
  } catch {
    return { ok: false, message: 'The assistant is not available.' }
  }
}

/** The person approved this proposal (or Edit mode may apply it alone): main mints a single-use token, the editor redeems it and applies one undo step. */
export async function applyProposal(p: Proposal, confirmed = false): Promise<OpsResult> {
  const token = await approveOps(p.batch, 'assistant', confirmed)
  if (!token) return { ok: false, code: 'not-approved', plan: p.plan, error: 'This change could not be approved.' }
  return applyOps(p.batch, 'assistant', token)
}

const patchChange = (id: number, f: (c: ProposalView) => ProposalView): void =>
  set({ ...state, messages: state.messages.map((m) => (m.id === id && m.change ? { ...m, change: f(m.change) } : m)) })

export function toggleOp(msgId: number, opId: string): void {
  patchChange(msgId, (c) => (c.status !== 'pending' ? c : { ...c, selected: c.selected.includes(opId) ? c.selected.filter((x) => x !== opId) : [...c.selected, opId] }))
}

export function rejectChange(msgId: number): void {
  patchChange(msgId, (c) => (c.status === 'pending' ? { ...c, status: 'rejected' } : c))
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
  if (r.ok) patchChange(msgId, (x) => ({ ...x, status: 'applied', error: undefined, proposal: { ...x.proposal, batch: sub, plan, applied: r } }))
  else fail(r.error)
}

/** Takes back an applied proposal: project batches with the normal undo, Library batches with their inverse journal. */
export async function undoChange(msgId: number): Promise<void> {
  const c = state.messages.find((x) => x.id === msgId)?.change
  if (!c || c.status !== 'applied') return
  let ok = true
  if (c.proposal.plan.target === 'library') ok = await undoLibraryOps()
  else store.undo()
  patchChange(msgId, (x) => (ok ? { ...x, status: 'undone', error: undefined } : { ...x, error: 'This could not be undone.' }))
}

export function stopAnswer(): void {
  void window.api.assistant.cancel().catch(() => {})
}
