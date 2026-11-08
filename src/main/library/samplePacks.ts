/**
 * Sample pack manifest reader (DAW-D13c2). `parsePackManifest` is pure (text in, result out). `readPackManifest` and
 * `createPackIndexer` use node:fs only and no Electron, so they are testable; main supplies the dialog and the sender.
 * Only the manifest is ever read; packs are never extracted or read in full. See planning/reports/DAW-D13c2-design.md.
 */
import { lstat, open, realpath } from 'node:fs/promises'
import path from 'node:path'
import { PACK_REFUSAL_TEXT, type PackRefusal } from '../../shared/music/packText'

export const PACK_CAPS = {
  manifestBytes: 262_144,
  files: 20_000,
  pathChars: 260,
  nameChars: 120,
  licenceChars: 2000
} as const

export interface PackIndex {
  name: string
  fileCount: number
  totalBytes: number
  /** null = the manifest states none; the UI shows "Licence not stated". Never guessed. */
  licence: string | null
}

export type PackIndexResult = { ok: true; index: PackIndex } | { ok: false; reason: PackRefusal }

export { PACK_REFUSAL_TEXT, type PackRefusal }

const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/

function safeText(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim()
  if (t.length < 1 || t.length > max || CONTROL.test(t.replace(/[\n\r\t]/g, ' '))) return null
  return t
}

function safePath(p: unknown): boolean {
  if (typeof p !== 'string' || p.length < 1 || p.length > PACK_CAPS.pathChars) return false
  if (CONTROL.test(p) || p.includes(':') || p.startsWith('/') || p.startsWith('\\')) return false
  for (const seg of p.split(/[\\/]/)) {
    if (seg === '' || seg === '.' || seg === '..' || /[. ]$/.test(seg) || RESERVED.test(seg)) return false
  }
  return true
}

/** Parses manifest text. Refuses (never partially accepts) malformed or over-cap input. `byteLength` is the file size if known. */
export function parsePackManifest(text: string, byteLength?: number): PackIndexResult {
  const bad = (reason: PackRefusal): PackIndexResult => ({ ok: false, reason })
  if ((byteLength ?? text.length) > PACK_CAPS.manifestBytes) return bad('too-large')
  let raw: unknown
  try {
    raw = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text)
  } catch {
    return bad('not-json')
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return bad('not-manifest')
  const o = raw as Record<string, unknown>
  const name = safeText(o.name, PACK_CAPS.nameChars)
  if (name === null) return bad('bad-name')
  let licence: string | null = null
  if (o.licence !== undefined && o.licence !== null && !(typeof o.licence === 'string' && o.licence.trim() === '')) {
    licence = safeText(o.licence, PACK_CAPS.licenceChars)
    if (licence === null) return bad('bad-licence')
  }
  if (!Array.isArray(o.files)) return bad('not-manifest')
  if (o.files.length > PACK_CAPS.files) return bad('too-many-files')
  const seen = new Set<string>()
  let total = 0
  for (const f of o.files as unknown[]) {
    if (typeof f !== 'object' || f === null || Array.isArray(f)) return bad('bad-file')
    const e = f as Record<string, unknown>
    if (!Number.isSafeInteger(e.size) || (e.size as number) < 0) return bad('bad-file')
    if (!safePath(e.path)) return bad('bad-path')
    const key = (e.path as string).replace(/\\/g, '/').toLowerCase()
    if (seen.has(key)) return bad('duplicate-path')
    seen.add(key)
    total += e.size as number
    if (total > Number.MAX_SAFE_INTEGER) return bad('too-big-total')
  }
  return { ok: true, index: { name, fileCount: o.files.length, totalBytes: total, licence } }
}

const within = (child: string, dir: string): boolean => {
  const c = child.toLowerCase()
  const d = dir.toLowerCase()
  return c === d || c.startsWith(d.endsWith(path.sep) ? d : d + path.sep)
}

/** Reads `<folder>/pack.json` only: regular file (no link), at most cap bytes, folder outside `excluded` directories. */
export async function readPackManifest(folder: string, excluded: string[], signal: AbortSignal): Promise<PackIndexResult | { ok: false; reason: 'cancelled' }> {
  const fail = (reason: PackRefusal): PackIndexResult => ({ ok: false, reason })
  try {
    const real = await realpath(folder)
    for (const d of excluded) {
      let rd = d
      try { rd = await realpath(d) } catch { /* a missing excluded folder cannot contain the pack */ }
      if (within(real, rd)) return fail('excluded')
    }
    const file = path.join(real, 'pack.json')
    const st = await lstat(file)
    if (!st.isFile()) return fail('unreadable')
    if (st.size > PACK_CAPS.manifestBytes) return fail('too-large')
    if (signal.aborted) return { ok: false, reason: 'cancelled' }
    const fh = await open(file, 'r')
    let buf: Buffer
    let n: number
    try {
      buf = Buffer.alloc(PACK_CAPS.manifestBytes + 1)
      n = (await fh.read(buf, 0, buf.length, 0)).bytesRead
    } finally {
      await fh.close()
    }
    if (signal.aborted) return { ok: false, reason: 'cancelled' }
    if (n > PACK_CAPS.manifestBytes) return fail('too-large')
    return parsePackManifest(buf.subarray(0, n).toString('utf8'), n)
  } catch {
    return fail('unreadable')
  }
}

export interface PackDone {
  jobId: number
  state: 'done' | 'cancelled' | 'failed'
  index?: PackIndex
  reason?: PackRefusal
}

export interface PackIndexerDeps {
  /** Folder dialog owned by the sender's window; null = the user cancelled. */
  pick: (senderId: number) => Promise<string | null>
  excluded: () => string[]
  /** Deliver the outcome to that sender only (main skips destroyed senders). */
  send: (senderId: number, done: PackDone) => void
}

/** One pack-index job per window. The result is only sent, never stored or logged. */
export function createPackIndexer(deps: PackIndexerDeps): {
  start: (senderId: number) => Promise<{ jobId: number } | { canceled: true } | { busy: true }>
  cancel: (senderId: number, jobId: number) => boolean
  dropSender: (senderId: number) => void
  abortAll: () => void
} {
  let next = 1
  const jobs = new Map<number, { jobId: number; abort: AbortController }>()
  const pending = new Set<number>()
  const dropSender = (id: number): void => { jobs.get(id)?.abort.abort() }
  return {
    async start(senderId) {
      if (jobs.has(senderId) || pending.has(senderId)) return { busy: true }
      pending.add(senderId)
      let folder: string | null
      try {
        folder = await deps.pick(senderId)
      } finally {
        pending.delete(senderId)
      }
      if (folder === null) return { canceled: true }
      const job = { jobId: next++, abort: new AbortController() }
      jobs.set(senderId, job)
      void (async () => {
        let done: PackDone
        try {
          const r = await readPackManifest(folder, deps.excluded(), job.abort.signal)
          done = job.abort.signal.aborted || (!r.ok && r.reason === 'cancelled')
            ? { jobId: job.jobId, state: 'cancelled' }
            : r.ok ? { jobId: job.jobId, state: 'done', index: r.index } : { jobId: job.jobId, state: 'failed', reason: r.reason as PackRefusal }
        } catch {
          done = { jobId: job.jobId, state: 'failed', reason: 'unreadable' }
        }
        if (jobs.get(senderId) === job) jobs.delete(senderId)
        deps.send(senderId, done)
      })()
      return { jobId: job.jobId }
    },
    cancel(senderId, jobId) {
      const j = jobs.get(senderId)
      if (!j || j.jobId !== jobId) return false
      j.abort.abort()
      return true
    },
    dropSender,
    abortAll() { for (const j of jobs.values()) j.abort.abort() }
  }
}
