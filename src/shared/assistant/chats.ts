/**
 * Assistant chats (one assistant, many chats), pure. A chat is a titled list of plain-text turns plus a display-only
 * summary of each proposed change. This module only holds the data rules (shapes, caps, sanitising, ordering,
 * context trimming); `main/ai/chatStore.ts` adds the encrypted file. Nothing here keeps a project path, a batch or
 * a digest: a stored chat holds only what was typed and what the assistant answered.
 */

import { cleanUntrusted } from './digest'

export const MAX_CHATS = 100
/** Per chat: older turns beyond this are dropped from storage (the newest are kept and shown). */
export const MAX_CHAT_MESSAGES = 200
export const MAX_TEXT = 3000
export const MAX_TITLE = 60
/** What may go to the model from a chat's earlier turns: the newest turns that fit, older ones are left out. */
export const MAX_CONTEXT_MESSAGES = 12
export const MAX_CONTEXT_CHARS = 6000

export type ChangeStatus = 'pending' | 'applied' | 'rejected' | 'undone' | 'failed' | 'expired'
const STATUSES: readonly string[] = ['pending', 'applied', 'rejected', 'undone', 'failed', 'expired']

/** Display-only record of a proposed change (the live batch exists only in the window while the chat is open). */
export interface ChangeRec {
  label: string
  notes: string[]
  status: ChangeStatus
  auto?: boolean
}

export interface ChatMsg {
  id: number
  role: 'user' | 'assistant'
  text: string
  at: number
  /** Written while protected content was visible to the assistant: withheld when that is no longer the case. */
  prot?: boolean
  change?: ChangeRec
}

export interface ChatProject {
  /** Opaque match key (hash of the project file path); empty for an unsaved project. */
  key: string
  name: string
}

export interface Chat {
  id: string
  title: string
  /** True while the title is still the automatic one (the first message). */
  titleAuto: boolean
  created: number
  updated: number
  project?: ChatProject
  nextId: number
  messages: ChatMsg[]
}

export interface ChatsFile {
  v: 1
  chats: Chat[]
}

export interface ChatSummary {
  id: string
  title: string
  updated: number
  project?: ChatProject
  count: number
}

export const emptyChats = (): ChatsFile => ({ v: 1, chats: [] })

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g
const plain = (s: unknown, max: number): string => (typeof s === 'string' ? s.replace(CONTROL, '').trim().slice(0, max) : '')

/** A title from the first message: its first line, shortened at a word. */
export function suggestTitle(text: string): string {
  const line = plain(text, 400).split(/\r?\n/)[0].replace(/\s+/g, ' ').trim()
  if (!line) return 'New chat'
  if (line.length <= MAX_TITLE) return line
  const cut = line.slice(0, MAX_TITLE - 1)
  const at = cut.lastIndexOf(' ')
  return `${(at > 20 ? cut.slice(0, at) : cut).trim()}…`
}

const cleanChange = (v: unknown): ChangeRec | undefined => {
  if (!v || typeof v !== 'object') return undefined
  const r = v as Record<string, unknown>
  const status = typeof r.status === 'string' && STATUSES.includes(r.status) ? (r.status as ChangeStatus) : 'expired'
  const notes = Array.isArray(r.notes) ? r.notes.slice(0, 20).map((n) => plain(n, 200)).filter(Boolean) : []
  return { label: plain(r.label, 120) || 'Proposed change', notes, status, ...(r.auto === true ? { auto: true } : {}) }
}

const cleanProject = (v: unknown): ChatProject | undefined => {
  if (!v || typeof v !== 'object') return undefined
  const r = v as Record<string, unknown>
  const name = plain(r.name, 80)
  const key = typeof r.key === 'string' && /^[0-9a-f]{0,16}$/.test(r.key) ? r.key : ''
  return name || key ? { key, name } : undefined
}

function cleanChat(v: unknown, now: number): Chat | null {
  if (!v || typeof v !== 'object') return null
  const r = v as Record<string, unknown>
  if (typeof r.id !== 'string' || !/^[0-9a-f]{8,32}$/.test(r.id)) return null
  const messages: ChatMsg[] = []
  if (Array.isArray(r.messages)) {
    for (const m of r.messages.slice(-MAX_CHAT_MESSAGES)) {
      if (!m || typeof m !== 'object') continue
      const x = m as Record<string, unknown>
      const text = plain(x.text, MAX_TEXT)
      if ((x.role !== 'user' && x.role !== 'assistant') || !text || typeof x.id !== 'number' || !Number.isInteger(x.id)) continue
      const change = x.role === 'assistant' ? cleanChange(x.change) : undefined
      messages.push({ id: x.id, role: x.role, text, at: typeof x.at === 'number' && Number.isFinite(x.at) ? x.at : now, ...(x.prot === true ? { prot: true } : {}), ...(change ? { change } : {}) })
    }
  }
  const created = typeof r.created === 'number' && Number.isFinite(r.created) ? r.created : now
  const project = cleanProject(r.project)
  const maxId = messages.reduce((n, m) => Math.max(n, m.id), 0)
  return {
    id: r.id,
    title: plain(r.title, MAX_TITLE) || 'New chat',
    titleAuto: r.titleAuto !== false,
    created,
    updated: typeof r.updated === 'number' && Number.isFinite(r.updated) ? r.updated : created,
    ...(project ? { project } : {}),
    nextId: Math.max(maxId + 1, typeof r.nextId === 'number' && Number.isInteger(r.nextId) ? r.nextId : 1),
    messages
  }
}

/** Reads a stored file defensively: anything of the wrong shape is dropped, never trusted. Pending changes can no longer be applied. */
export function parseChatsFile(v: unknown, now = Date.now()): ChatsFile {
  if (!v || typeof v !== 'object' || (v as { v?: unknown }).v !== 1 || !Array.isArray((v as { chats?: unknown }).chats)) return emptyChats()
  const seen = new Set<string>()
  const chats: Chat[] = []
  for (const c of (v as { chats: unknown[] }).chats.slice(0, MAX_CHATS)) {
    const chat = cleanChat(c, now)
    if (!chat || seen.has(chat.id)) continue
    seen.add(chat.id)
    for (const m of chat.messages) if (m.change?.status === 'pending') m.change = { ...m.change, status: 'expired' }
    chats.push(chat)
  }
  return { v: 1, chats }
}

// ---- operations (return a new file; `id` for create comes from the caller so tests are deterministic) --------------

export function createChat(f: ChatsFile, id: string, now: number, project?: unknown): ChatsFile {
  const p = cleanProject(project)
  const chat: Chat = { id, title: 'New chat', titleAuto: true, created: now, updated: now, ...(p ? { project: p } : {}), nextId: 1, messages: [] }
  // Over the cap, the least recently used chats go first.
  const chats = [chat, ...f.chats].sort((a, b) => b.updated - a.updated).slice(0, MAX_CHATS)
  return { v: 1, chats }
}

const mapChat = (f: ChatsFile, id: string, fn: (c: Chat) => Chat): ChatsFile => (f.chats.some((c) => c.id === id) ? { v: 1, chats: f.chats.map((c) => (c.id === id ? fn(c) : c)) } : f)

export const renameChat = (f: ChatsFile, id: string, title: unknown): ChatsFile => {
  const t = plain(title, MAX_TITLE)
  return t ? mapChat(f, id, (c) => ({ ...c, title: t, titleAuto: false })) : f
}

export const deleteChat = (f: ChatsFile, id: string): ChatsFile => ({ v: 1, chats: f.chats.filter((c) => c.id !== id) })

export interface Exchange {
  user: string
  assistant: string
  change?: unknown
  prot?: boolean
  project?: unknown
}

/** What the window sends to store one exchange (main adds the protected flag itself). */
export interface ChatExchange {
  user: string
  assistant: string
  change?: ChangeRec
  project?: ChatProject
}

/** A chat as opened in the window. */
export interface OpenChat {
  id: string
  title: string
  project: ChatProject | null
  messages: ChatMsg[]
}

/** Adds one question and its answer (a chat keeps at most MAX_CHAT_MESSAGES turns: the oldest are dropped). */
export function appendExchange(f: ChatsFile, id: string, ex: Exchange, now: number): ChatsFile {
  const user = plain(ex.user, MAX_TEXT)
  const assistant = plain(ex.assistant, MAX_TEXT)
  if (!user || !assistant) return f
  const change = cleanChange(ex.change)
  const project = cleanProject(ex.project)
  return mapChat(f, id, (c) => {
    const u: ChatMsg = { id: c.nextId, role: 'user', text: user, at: now, ...(ex.prot ? { prot: true } : {}) }
    const a: ChatMsg = { id: c.nextId + 1, role: 'assistant', text: assistant, at: now, ...(ex.prot ? { prot: true } : {}), ...(change ? { change } : {}) }
    const first = c.messages.length === 0
    return {
      ...c,
      title: first && c.titleAuto ? suggestTitle(user) : c.title,
      updated: now,
      project: project ?? c.project,
      nextId: c.nextId + 2,
      messages: [...c.messages, u, a].slice(-MAX_CHAT_MESSAGES)
    }
  })
}

export const setChangeStatus = (f: ChatsFile, id: string, msgId: number, status: unknown): ChatsFile =>
  typeof status !== 'string' || !STATUSES.includes(status)
    ? f
    : mapChat(f, id, (c) => ({ ...c, messages: c.messages.map((m) => (m.id === msgId && m.change ? { ...m, change: { ...m.change, status: status as ChangeStatus } } : m)) }))

/** Most recent first; an optional search matches the title (case-insensitive). */
export function summaries(f: ChatsFile, query = ''): ChatSummary[] {
  const q = query.trim().toLowerCase()
  return f.chats
    .filter((c) => !q || c.title.toLowerCase().includes(q))
    .sort((a, b) => b.updated - a.updated)
    .map((c) => ({ id: c.id, title: c.title, updated: c.updated, ...(c.project ? { project: c.project } : {}), count: c.messages.length }))
}

/** The messages to show: turns written under protected visibility are withheld unless that is on now. */
export function visibleMessages(c: Chat, allowProtected: boolean): ChatMsg[] {
  return c.messages.map((m) => (m.prot && !allowProtected ? { ...m, text: '(Hidden: this was written while protected content was visible to the assistant.)', change: undefined } : m))
}

/**
 * Earlier turns for the model: the newest that fit, starting with a question. Older turns stay in the chat for display
 * but are not sent. Withheld turns are not sent either.
 */
export function contextFor(c: Chat, allowProtected: boolean): { role: 'user' | 'assistant'; content: string }[] {
  const usable = c.messages.filter((m) => !m.prot || allowProtected)
  const out: { role: 'user' | 'assistant'; content: string }[] = []
  let chars = 0
  for (let i = usable.length - 1; i >= 0 && out.length < MAX_CONTEXT_MESSAGES; i--) {
    const m = usable[i]
    // A change card's text is the app's own before -> after lines; the model gets only the number-free label, so it never copies those lines as its own reply.
    const content = m.role === 'assistant' ? JSON.stringify({ answer: m.change ? m.change.label : m.text }) : cleanUntrusted(m.text, 1000)
    if (chars + content.length > MAX_CONTEXT_CHARS) break
    chars += content.length
    out.unshift({ role: m.role, content })
  }
  while (out.length && out[0].role !== 'user') out.shift()
  return out
}

/** A short opaque key for "which project was this chat about" (not reversible to a path). */
export function projectKey(path: string | null): string {
  if (!path) return ''
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let i = 0; i < path.length; i++) {
    const c = path.toLowerCase().charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0
    h2 = Math.imul(h2 + c, 0x85ebca6b) >>> 0
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')
}
