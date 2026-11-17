/**
 * Assistant chat storage (main side). One file per profile data folder (`assistant-chats.bin`), so chats of different
 * profiles never meet. With encryption on, the file is AES-GCM under a purpose-bound subkey of the data key, so it is
 * unreadable while the app is locked and no chat text is ever written in plain form; without encryption it is sealed
 * with the Windows account like other small private files. Guests and decoy sessions keep chats in memory only.
 */

import { randomBytes } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import { writeAtomic } from '../atomic'
import { decryptBuffer, encryptBuffer, isEncryptedBuffer, sealJson, subKey, unsealJson, type BufferKey } from '../crypto'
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
  key: () => BufferKey | null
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
  const decrypt = (buf: Buffer): unknown => {
    const k = subkey()
    try {
      return JSON.parse(decryptBuffer(k, buf).toString('utf8')) as unknown
    } finally {
      k.fill(0)
    }
  }
  const encrypt = (f: unknown): Buffer => {
    const k = subkey()
    try {
      return encryptBuffer(k, Buffer.from(JSON.stringify(f), 'utf8'))
    } finally {
      k.fill(0)
    }
  }
  /** Writes `next` over the file, reads it back with `back` and checks it holds the same chats. Throws (the old file is then still in place or was just replaced by the same data) when it does not. */
  const replaceVerified = async (next: Buffer, back: (b: Buffer) => unknown, expect: unknown): Promise<void> => {
    await writeAtomic(d.file, next)
    const again = await readFile(d.file)
    if (JSON.stringify(back(again)) !== JSON.stringify(expect)) throw new Error('The assistant chats could not be verified after re-sealing.')
  }
  return {
    async read() {
      const buf = await readFile(d.file).catch(() => null)
      if (!buf) return null
      if (isEncryptedBuffer(buf)) {
        const chats = decrypt(buf)
        // Encryption was turned off: the chats are re-sealed for the Windows account (needs the data key, held now),
        // checked, and only then is the encrypted copy replaced. A failure keeps the encrypted file as it was.
        if (!d.encrypted()) await replaceVerified(sealJson(chats), (b) => unsealJson<unknown>(b), chats)
        return chats
      }
      const plain = unsealJson<unknown>(buf)
      // A plain-sealed file read while the app is encrypted holds chats from before encryption was turned on: they are
      // re-sealed with the data key and read back before the plain copy is replaced (never deleted unread). While the
      // app is locked there is no key, so this throws and the file stays untouched.
      if (d.encrypted()) {
        if (plain === null || plain === undefined) return null
        await replaceVerified(encrypt(plain), (b) => decrypt(b), plain)
      }
      return plain
    },
    async write(f) {
      if (d.encrypted()) await writeAtomic(d.file, encrypt(f))
      else await writeAtomic(d.file, sealJson(f))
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
    this.gen++
  }

  /** Bumped by reset(): a write that finishes after a lock must not put its data back in memory (Z1). */
  private gen = 0
  private tail: Promise<unknown> = Promise.resolve()

  /** Changes run one at a time, so two quick appends cannot overwrite each other (Z1). */
  private exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.tail.then(fn, fn)
    this.tail = run.catch(() => undefined)
    return run
  }

  private async load(): Promise<ChatsFile> {
    if (this.cache) return this.cache
    const io = this.d.io()
    const gen = this.gen
    const raw = io ? await io.read() : null
    const loaded = raw ? parseChatsFile(raw, (this.d.now ?? Date.now)()) : emptyChats()
    if (gen === this.gen) this.cache = loaded
    return loaded
  }

  private async commit(next: ChatsFile): Promise<void> {
    const io = this.d.io()
    const gen = this.gen
    if (io) {
      if (next.chats.length === 0) await io.remove()
      else await io.write(next)
    }
    if (gen === this.gen) this.cache = next
  }

  async list(query?: string): Promise<ChatSummary[]> {
    return summaries(await this.load(), typeof query === 'string' ? query : '')
  }

  async get(id: unknown): Promise<Chat | null> {
    if (typeof id !== 'string') return null
    return (await this.load()).chats.find((c) => c.id === id) ?? null
  }

  create(project?: unknown): Promise<string> {
    return this.exclusive(async () => {
      const id = (this.d.newId ?? ((): string => randomBytes(8).toString('hex')))()
      await this.commit(createChat(await this.load(), id, (this.d.now ?? Date.now)(), project))
      return id
    })
  }

  rename(id: unknown, title: unknown): Promise<void> {
    return this.exclusive(async () => {
      if (typeof id === 'string') await this.commit(renameChat(await this.load(), id, title))
    })
  }

  remove(id: unknown): Promise<void> {
    return this.exclusive(async () => {
      if (typeof id === 'string') await this.commit(deleteChat(await this.load(), id))
    })
  }

  /** Stores one question and its answer. Returns the new messages' ids, or null when the chat is gone. */
  append(id: unknown, ex: Exchange): Promise<{ user: number; assistant: number } | null> {
    return this.exclusive(async () => {
      if (typeof id !== 'string') return null
      const cur = await this.load()
      const before = cur.chats.find((c) => c.id === id)
      if (!before) return null
      const next = appendExchange(cur, id, ex, (this.d.now ?? Date.now)())
      await this.commit(next)
      const after = next.chats.find((c) => c.id === id)
      if (!after || after.nextId === before.nextId) return null
      return { user: before.nextId, assistant: before.nextId + 1 }
    })
  }

  setChange(id: unknown, msgId: unknown, status: unknown): Promise<void> {
    return this.exclusive(async () => {
      if (typeof id === 'string' && typeof msgId === 'number') await this.commit(setChangeStatus(await this.load(), id, msgId, status))
    })
  }
}
