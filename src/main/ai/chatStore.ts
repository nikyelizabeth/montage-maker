/**
 * Assistant chat storage (main side). One file per profile data folder (`assistant-chats.bin`), so chats of different
 * profiles never meet. With encryption on, the file is AES-GCM under a purpose-bound subkey of the data key, so it is
 * unreadable while the app is locked and no chat text is ever written in plain form; without encryption it is sealed
 * with the Windows account like other small private files. Guests and decoy sessions keep chats in memory only.
 */

import { randomBytes } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import { writeAtomic } from '../atomic'
import { decryptBuffer, encryptBuffer, isEncryptedBuffer, sealJson, subKey, unsealJson } from '../crypto'
import {
  appendExchange,
  createChat,
  deleteChat,
  emptyChats,
  parseChatsFile,
  renameChat,
  setChangeStatus,
  summaries,
  type Chat,
  type ChatsFile,
  type ChatSummary,
  type Exchange
} from '../../shared/assistant/chats'

export interface ChatIo {
  /** The saved file's contents, or null when there is none. Throws when it cannot be read now (locked). */
  read(): Promise<unknown | null>
  write(f: ChatsFile): Promise<void>
  /** Removes the file (deleting the last chat). */
  remove(): Promise<void>
}

export interface FileIoDeps {
  file: string
  /** The data key while unlocked; null while locked. */
  key: () => Buffer | null
  encrypted: () => boolean
}

const PURPOSE = 'assistant-chats'

/** Disk persistence for a normal (non-guest) profile. */
export function fileIo(d: FileIoDeps): ChatIo {
  const subkey = (): Buffer => {
    const k = d.key()
    if (!k) throw new Error('The assistant chats are locked.')
    return subKey(k, PURPOSE)
  }
  return {
    async read() {
      const buf = await readFile(d.file).catch(() => null)
      if (!buf) return null
      if (isEncryptedBuffer(buf)) {
        const k = subkey()
        try {
          return JSON.parse(decryptBuffer(k, buf).toString('utf8')) as unknown
        } finally {
          k.fill(0)
        }
      }
      // A plain-sealed file read while the app is encrypted is an old or foreign file: not used.
      if (d.encrypted()) return null
      return unsealJson<unknown>(buf)
    },
    async write(f) {
      if (d.encrypted()) {
        const k = subkey()
        try {
          await writeAtomic(d.file, encryptBuffer(k, Buffer.from(JSON.stringify(f), 'utf8')))
        } finally {
          k.fill(0)
        }
      } else await writeAtomic(d.file, sealJson(f))
    },
    remove: () => rm(d.file, { force: true })
  }
}

export interface ChatStoreDeps {
  /** null = memory only (guest, decoy). */
  io: () => ChatIo | null
  now?: () => number
  newId?: () => string
}

export class ChatStore {
  private cache: ChatsFile | null = null
  private readonly d: ChatStoreDeps

  constructor(d: ChatStoreDeps) {
    this.d = d
  }

  /** Forgets what is held in memory (lock, decoy, profile switch). Disk is untouched. */
  reset(): void {
    this.cache = null
  }

  private async load(): Promise<ChatsFile> {
    if (this.cache) return this.cache
    const io = this.d.io()
    const raw = io ? await io.read() : null
    this.cache = raw ? parseChatsFile(raw, (this.d.now ?? Date.now)()) : emptyChats()
    return this.cache
  }

  private async commit(next: ChatsFile): Promise<void> {
    const io = this.d.io()
    if (io) {
      if (next.chats.length === 0) await io.remove()
      else await io.write(next)
    }
    this.cache = next
  }

  async list(query?: string): Promise<ChatSummary[]> {
    return summaries(await this.load(), typeof query === 'string' ? query : '')
  }

  async get(id: unknown): Promise<Chat | null> {
    if (typeof id !== 'string') return null
    return (await this.load()).chats.find((c) => c.id === id) ?? null
  }

  async create(project?: unknown): Promise<string> {
    const id = (this.d.newId ?? ((): string => randomBytes(8).toString('hex')))()
    await this.commit(createChat(await this.load(), id, (this.d.now ?? Date.now)(), project))
    return id
  }

  async rename(id: unknown, title: unknown): Promise<void> {
    if (typeof id === 'string') await this.commit(renameChat(await this.load(), id, title))
  }

  async remove(id: unknown): Promise<void> {
    if (typeof id === 'string') await this.commit(deleteChat(await this.load(), id))
  }

  /** Stores one question and its answer. Returns the new messages' ids, or null when the chat is gone. */
  async append(id: unknown, ex: Exchange): Promise<{ user: number; assistant: number } | null> {
    if (typeof id !== 'string') return null
    const before = await this.get(id)
    if (!before) return null
    await this.commit(appendExchange(await this.load(), id, ex, (this.d.now ?? Date.now)()))
    const after = await this.get(id)
    if (!after || after.nextId === before.nextId) return null
    return { user: before.nextId, assistant: before.nextId + 1 }
  }

  async setChange(id: unknown, msgId: unknown, status: unknown): Promise<void> {
    if (typeof id === 'string' && typeof msgId === 'number') await this.commit(setChangeStatus(await this.load(), id, msgId, status))
  }
}
