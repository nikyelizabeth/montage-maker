import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { writeAtomic } from '../atomic'
import { decryptChunked, encryptChunked, type DomainKey } from '../chunked'
import { domainName, inside } from './store'

/**
 * What an import into a protected area is doing, kept encrypted with that area's key so source
 * paths never sit in a readable file. An entry is written before a file is copied and removed once
 * the area's index lists it; entries left after a crash point at unfinished copies.
 */
export interface JournalEntry {
  object: string
  source: string
  folderId: string | null
  /** A copy made for a move or copy between areas: the item it came from is still in the Library, so there's nothing to import again. */
  transfer?: boolean
}

export interface ImportJournal {
  pending: JournalEntry[]
  /** Files whose import was cut short, offered for "Import again" until dismissed. */
  interrupted: { source: string; folderId: string | null }[]
}

export const emptyJournal = (): ImportJournal => ({ pending: [], interrupted: [] })

/**
 * After an interruption: pending copies the index doesn't list are unfinished (their objects are to
 * be removed) and their sources join the "Import again" list. Copies the index does list finished.
 */
export function recoverJournal(j: ImportJournal, listed: Set<string>): { journal: ImportJournal; orphans: string[] } {
  const unfinished = j.pending.filter((e) => !listed.has(e.object))
  const seen = new Set<string>()
  const interrupted = [...j.interrupted, ...unfinished.filter((e) => !e.transfer).map(({ source, folderId }) => ({ source, folderId }))].filter((e) => {
    const k = `${e.folderId}|${e.source.toLowerCase()}`
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
  return { journal: { pending: [], interrupted }, orphans: unfinished.map((e) => e.object) }
}

const file = (root: string, domain: string): string => inside(root, path.join(root, `journal-${domainName(domain)}.bin`))

export async function readJournal(root: string, domain: string, key: DomainKey): Promise<ImportJournal> {
  const f = file(root, domain)
  if (!existsSync(f)) return emptyJournal()
  try {
    const j = JSON.parse(decryptChunked(key, await readFile(f)).toString('utf8')) as Partial<ImportJournal>
    return { pending: Array.isArray(j.pending) ? j.pending : [], interrupted: Array.isArray(j.interrupted) ? j.interrupted : [] }
  } catch {
    return emptyJournal()
  }
}

export async function writeJournal(root: string, domain: string, key: DomainKey, j: ImportJournal): Promise<void> {
  await writeAtomic(file(root, domain), encryptChunked(key, Buffer.from(domain, 'hex'), Buffer.from(JSON.stringify(j), 'utf8')))
}
