import { useSyncExternalStore } from 'react'
import type { AssistantStatus } from '../../../shared/ai'
import { buildProjectDigest } from '../../../shared/assistant/digest'
import { librarySnapshot, onForgetLibrary } from './library'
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

export function stopAnswer(): void {
  void window.api.assistant.cancel().catch(() => {})
}
