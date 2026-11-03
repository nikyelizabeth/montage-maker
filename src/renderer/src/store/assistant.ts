import { useSyncExternalStore } from 'react'
import type { AssistantMode, AssistantStatus } from '../../../shared/ai'
import { buildProjectDigest } from '../../../shared/assistant/digest'
import { mayAutoApply, runSuggestLoop } from '../../../shared/assistant/suggest'
import type { Batch, Plan } from '../../../shared/oplayer/types'
import { librarySnapshot, onForgetLibrary } from './library'
import { applyOps, approveOps, previewOps, refreshOpsPolicy, type OpsResult } from './ops'
import * as store from './project'

/**
 * The assistant conversation (AI plan L3). It lives in memory only and is wiped whenever the Library is forgotten
 * (lock, sign-out, decoy), the same moment main ends its side. Ask mode: the model answers; nothing is changed.
 */

export interface ChatMessage {
  id: number
  role: 'user' | 'assistant' | 'error'
  text: string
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
onForgetLibrary(() => set({ messages: [], busy: false }))

/** The project digest for this question: protected Library items are left out unless main says the profile allows them. */
export function currentDigest(status: AssistantStatus | null): string | undefined {
  const s = store.getState()
  if (!s.ready) return undefined
  const assets = new Map((librarySnapshot()?.assets ?? []).map((a) => [a.id, a]))
  return buildProjectDigest(s.project, {
    allowProtected: status?.allowProtected === true,
    isProtected: (id) => {
      const a = assets.get(id)
      return !!a && (!!a.domain || (a.storage.type === 'object' && a.storage.encrypted))
    }
  })
}

export async function sendQuestion(text: string, status: AssistantStatus | null): Promise<void> {
  const q = text.trim()
  if (!q || state.busy) return
  set({ messages: [...state.messages, { id: nextId++, role: 'user', text: q }], busy: true })
  let msg: ChatMessage
  try {
    const r = await window.api.assistant.ask(q, currentDigest(status))
    msg = r.ok ? { id: nextId++, role: 'assistant', text: r.answer } : { id: nextId++, role: 'error', text: r.message }
  } catch {
    msg = { id: nextId++, role: 'error', text: 'The assistant is not available.' }
  }
  // A lock that happened meanwhile already emptied the list; the late answer is dropped with it.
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
export async function applyProposal(p: Proposal): Promise<OpsResult> {
  const token = await approveOps(p.batch, 'assistant')
  if (!token) return { ok: false, code: 'not-approved', plan: p.plan, error: 'This change could not be approved.' }
  return applyOps(p.batch, 'assistant', token)
}

export function stopAnswer(): void {
  void window.api.assistant.cancel().catch(() => {})
}
