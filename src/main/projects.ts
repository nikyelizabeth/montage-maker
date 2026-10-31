import { existsSync } from 'node:fs'
import type { DomainRecord } from '../shared/library'
import type { SessionData } from '../shared/types'
import { writeAtomic } from './atomic'
import { keyring } from './keyring'
import { isProtectedEnvelope, openEnvelope, ProjectLockedError, rewrapEnvelope, sealProject, type ProtectedEnvelope } from './projectFile'
import { readAppJson, readProjectFile, writeAppJson, writeProjectFile, writeSealedAppJson } from './storage'

/**
 * Projects with their own password: the file, the autosave and its jobs are sealed under the
 * project's key. Unlocking a project never opens a Library folder, and the other way round.
 */

/** Project keys entered this run; they're dropped with the app's lock, on quit, or one by one. */
const entered = new Set<string>()
keyring.onLock((ids) => {
  for (const id of ids) entered.delete(id)
})
export const openProjectIds = (): string[] => [...entered].filter((id) => keyring.isUnlocked(id))

export interface ReadProject {
  value: unknown
  protection: DomainRecord | null
}

/** Plain, app-encrypted or protected; throws ProjectLockedError while a protected project is locked. */
export async function readProject(file: string): Promise<ReadProject> {
  const raw = await readProjectFile(file)
  if (!isProtectedEnvelope(raw)) return { value: raw, protection: null }
  const key = keyring.keyFor(raw.record.id)
  if (!key) throw new ProjectLockedError(raw.record)
  return { value: openEnvelope(key, raw), protection: raw.record }
}

const writeEnvelope = (file: string, env: ProtectedEnvelope): Promise<void> => writeAtomic(file, JSON.stringify(env, null, 2))

export async function writeProtectedProject(file: string, value: unknown, record: DomainRecord): Promise<void> {
  const key = keyring.keyFor(record.id)
  if (!key) throw new ProjectLockedError(record)
  await writeEnvelope(file, sealProject(key, record, value))
}

/** Null when the password is wrong. */
export async function unlockProjectFile(file: string, password: string): Promise<ReadProject | null> {
  const raw = await readProjectFile(file)
  if (!isProtectedEnvelope(raw)) return { value: raw, protection: null }
  if (!(await keyring.unlock(raw.record, password))) return null
  entered.add(raw.record.id)
  return { value: openEnvelope(keyring.keyFor(raw.record.id)!, raw), protection: raw.record }
}

/** Opens with the recovery key and sets a new password, which the file (and autosave) take at once. */
export async function recoverProjectFile(file: string, recoveryKey: string, next: string): Promise<ReadProject | null> {
  const raw = await readProjectFile(file)
  if (!isProtectedEnvelope(raw)) return null
  const record = await keyring.recover(raw.record, recoveryKey, next)
  if (!record) return null
  entered.add(record.id)
  await writeEnvelope(file, rewrapEnvelope(raw, record))
  await rewrapSession(record)
  return { value: openEnvelope(keyring.keyFor(record.id)!, raw), protection: record }
}

/** Gives a protected project file (and the autosave) a new wrap of the same key; contents untouched. */
async function rewrapFile(file: string | null, record: DomainRecord): Promise<void> {
  if (!file || !existsSync(file)) return
  const raw = await readProjectFile(file).catch(() => null)
  if (isProtectedEnvelope(raw) && raw.record.id === record.id) await writeEnvelope(file, rewrapEnvelope(raw, record))
}

async function rewrapSession(record: DomainRecord): Promise<void> {
  const raw = await readAppJson<unknown>('session').catch(() => null)
  if (isSealedSession(raw) && raw.sealed.record.id === record.id) await writeSealedAppJson('session', { version: 3, sealed: rewrapEnvelope(raw.sealed, record) })
}

/**
 * Gives the open project its own password. A saved file is rewritten encrypted right away with
 * what it already held (unsaved changes stay unsaved); the caller then autosaves sealed.
 */
export async function protectProject(password: string, recovery: boolean, file: string | null): Promise<{ record: DomainRecord; recoveryKey?: string }> {
  const current = file && existsSync(file) ? await readProject(file) : null
  if (current?.protection) throw new Error('That project file already has its own password.')
  const made = await keyring.create('project', password, { recovery })
  entered.add(made.record.id)
  if (file && current) await writeProtectedProject(file, current.value, made.record)
  return made
}

/** Removes the password after checking it; a saved file is rewritten as a normal project file. */
export async function unprotectProject(record: DomainRecord, password: string, file: string | null): Promise<boolean> {
  if (!(await keyring.verify(record, password))) return false
  const key = keyring.keyFor(record.id)
  if (!key) throw new ProjectLockedError(record)
  if (file && existsSync(file)) {
    const raw = await readProjectFile(file)
    if (isProtectedEnvelope(raw) && raw.record.id === record.id) await writeProjectFile(file, openEnvelope(key, raw), false)
  }
  return true
}

export async function changeProjectPassword(record: DomainRecord, current: string, next: string, file: string | null): Promise<DomainRecord | null> {
  const updated = await keyring.changePassword(record, current, next)
  if (!updated) return null
  await rewrapFile(file, updated)
  await rewrapSession(updated)
  return updated
}

export async function newProjectRecoveryKey(record: DomainRecord, file: string | null): Promise<{ record: DomainRecord; recoveryKey: string }> {
  const made = await keyring.setRecovery(record)
  await rewrapFile(file, made.record)
  await rewrapSession(made.record)
  return made
}

// ---------- autosave ----------

interface SealedSession {
  version: 3
  sealed: ProtectedEnvelope
}

const isSealedSession = (v: unknown): v is SealedSession => !!v && typeof v === 'object' && isProtectedEnvelope((v as SealedSession).sealed)

/** A protected project's autosave is sealed with its key, and is never written in the clear. */
export async function writeSession(data: SessionData): Promise<void> {
  const { protection, ...rest } = data
  if (!protection) return writeAppJson('session', rest, true)
  const key = keyring.keyFor(protection.id)
  if (!key) throw new ProjectLockedError(protection)
  await writeSealedAppJson('session', { version: 3, sealed: sealProject(key, protection, rest) })
}

export type SessionRead = { raw: unknown; protection: DomainRecord | null } | { locked: DomainRecord }

export async function readSession(): Promise<SessionRead | null> {
  const raw = await readAppJson<unknown>('session')
  if (!raw) return null
  if (!isSealedSession(raw)) return { raw, protection: null }
  const key = keyring.keyFor(raw.sealed.record.id)
  if (!key) return { locked: raw.sealed.record }
  return { raw: openEnvelope(key, raw.sealed), protection: raw.sealed.record }
}

/** Null when the password is wrong. */
export async function unlockSession(password: string): Promise<SessionRead | null> {
  const raw = await readAppJson<unknown>('session')
  if (isSealedSession(raw)) {
    if (!(await keyring.unlock(raw.sealed.record, password))) return null
    entered.add(raw.sealed.record.id)
  }
  return readSession()
}

export async function recoverSession(recoveryKey: string, next: string): Promise<SessionRead | null> {
  const raw = await readAppJson<unknown>('session')
  if (!isSealedSession(raw)) return null
  const record = await keyring.recover(raw.sealed.record, recoveryKey, next)
  if (!record) return null
  entered.add(record.id)
  await writeSealedAppJson('session', { version: 3, sealed: rewrapEnvelope(raw.sealed, record) })
  const inner = openEnvelope(keyring.keyFor(record.id)!, raw.sealed) as { filePath?: unknown }
  if (typeof inner.filePath === 'string') await rewrapFile(inner.filePath, record).catch(() => {})
  return { raw: inner, protection: record }
}
