/**
 * Stream-key store for Live broadcasting (BC-stream-core). Main process only. Keys are sealed with the OS seam
 * (`platform.sealText`, Electron safeStorage / DPAPI) and kept in one small file; nothing here ever reaches a project,
 * a log line, argv or the renderer: the renderer can only ask "is a key saved for this profile" (`has`) and replace/remove it.
 * Refuses to store while the OS cannot seal (never falls back to plain text). Separate from keyring protection domains and
 * from the browser password store on purpose.
 */
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { sealerProblem, sealText, unsealText } from './platform'
import { validateStreamKey } from '../shared/live/broadcastProfile'

export const LIVE_CREDENTIALS_FILE = 'live-credentials.bin'
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/
const MAX_ENTRIES = 32

export interface LiveCredentialStore {
  has(id: string): Promise<boolean>
  /** Stores (replaces) the key. Returns an error message or null. */
  set(id: string, key: string): Promise<string | null>
  /** The key for Go Live only (main). Null when none is saved or it cannot be opened. */
  get(id: string): Promise<string | null>
  remove(id: string): Promise<void>
}

export function createLiveCredentialStore(dir: () => string): LiveCredentialStore {
  const file = (): string => join(dir(), LIVE_CREDENTIALS_FILE)
  let chain: Promise<unknown> = Promise.resolve()
  function serial<T>(fn: () => Promise<T>): Promise<T> {
    const r = chain.then(fn, fn)
    chain = r.catch(() => undefined)
    return r
  }
  const read = async (): Promise<Record<string, string>> => {
    let buf: Buffer
    try { buf = await fs.readFile(file()) } catch { return {} }
    try {
      const o = JSON.parse(unsealText(buf)) as unknown
      if (!o || typeof o !== 'object' || Array.isArray(o)) return {}
      const out: Record<string, string> = {}
      for (const [k, v] of Object.entries(o as Record<string, unknown>)) if (ID_RE.test(k) && typeof v === 'string') out[k] = v
      return out
    } catch { return {} }
  }
  const write = async (m: Record<string, string>): Promise<void> => {
    const tmp = `${file()}.tmp`
    await fs.mkdir(dir(), { recursive: true })
    await fs.writeFile(tmp, sealText(JSON.stringify(m)))
    await fs.rename(tmp, file())
  }
  return {
    has: (id) => serial(async () => ID_RE.test(id) && typeof (await read())[id] === 'string'),
    get: (id) => serial(async () => (ID_RE.test(id) ? ((await read())[id] ?? null) : null)),
    set: (id, key) => serial(async () => {
      if (!ID_RE.test(id)) return 'Invalid stream profile.'
      const bad = validateStreamKey(key)
      if (bad) return bad
      const problem = sealerProblem()
      if (problem) return problem
      const m = await read()
      if (!(id in m) && Object.keys(m).length >= MAX_ENTRIES) return 'Too many saved stream keys.'
      m[id] = key
      try { await write(m) } catch { return 'The stream key could not be saved.' }
      return null
    }),
    remove: (id) => serial(async () => {
      if (!ID_RE.test(id)) return
      const m = await read()
      if (!(id in m)) return
      delete m[id]
      if (Object.keys(m).length === 0) { await fs.rm(file(), { force: true }); return }
      await write(m)
    })
  }
}
