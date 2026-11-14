import { existsSync } from 'node:fs'
import type { DomainRecord } from '../shared/library'
import type { SessionData } from '../shared/types'
import { wipingSecrets, type SecretInput } from '../shared/secretBytes'
import { writeAtomic } from './atomic'
import type { DomainKey } from './chunked'
import { APP_DOMAIN, keyring } from './keyring'
import { isEncrypted } from './security'
import { domainOwnsAudio, migrateMusicAudio, migrateProfileRawAudio, pendingAudioProjects, queueMusicAudio, queueMusicAudioRead, recordAudioMigrationFailure, savePendingAudioProjects, serializeAudioProtection } from './audioProtectionMigration'
import { isProtectedEnvelope, openEnvelope, ProjectLockedError, rewrapEnvelope, sealProject, type ProtectedEnvelope } from './projectFile'
import { readAppJson, readProjectFile, sealPlainRollingBackups, writeAppJson, writeProjectFile, writeSealedAppJson } from './storage'

/**
 * Projects with their own password: the file, the autosave and its jobs are sealed under the
 * project's key. Unlocking a project never opens a Library folder, and the other way round.
 */

/** Project keys entered this run; they're dropped with the app's lock, on quit, or one by one. */
const entered = new Set<string>()
keyring.onLock((ids) => {
  for (const id of ids) entered.delete(id)
})
export const openProjectIds = (): string[] => [...entered].filter((id) => keyring.isUnlocked(id, 'project'))

/** A project's key, only when the key held under its id is a project's (never a Library area's or the app's). */
const projectKey = (id: string): DomainKey | null => keyring.handleFor(id, 'project')

/** Operations on the open project's password need that project open here, as a project. */
function requireOpen(record: DomainRecord): void {
  if (!entered.has(record.id) || !projectKey(record.id)) throw new ProjectLockedError(record)
}

export interface ReadProject {
  value: unknown
  protection: DomainRecord | null
}

/** Plain, app-encrypted or protected; throws ProjectLockedError while a protected project is locked. */
export async function readProject(file: string): Promise<ReadProject> {
  const raw = await readProjectFile(file)
  if (!isProtectedEnvelope(raw)) {
    if (isEncrypted()) queueMusicAudioRead(async () => {
      const current = await readProjectFile(file)
      return isProtectedEnvelope(current) || !isEncrypted() ? null : current
    }, APP_DOMAIN, (next) => writeProjectFile(file, next, false), `file:${file}`)
    return { value: raw, protection: null }
  }
  const key = projectKey(raw.record.id)
  if (!key) throw new ProjectLockedError(raw.record)
  const value = openEnvelope(key, raw)
  queueProtectedFileAudio(file, raw.record)
  return { value, protection: raw.record }
}

const writeEnvelope = (file: string, env: ProtectedEnvelope): Promise<void> => writeAtomic(file, JSON.stringify(env, null, 2))
function sealUnlockedProject(record: DomainRecord, value: unknown): ProtectedEnvelope {
  const key = projectKey(record.id)
  if (!key) throw new ProjectLockedError(record)
  return sealProject(key, record, value)
}
function queueProtectedFileAudio(file: string, record: DomainRecord): void {
  queueMusicAudioRead(async () => {
    const current = await readProjectFile(file)
    if (!isProtectedEnvelope(current) || current.record.id !== record.id) return null
    const key = projectKey(record.id)
    if (!key) throw new ProjectLockedError(record)
    return openEnvelope(key, current)
  }, record.id, (next) => writeEnvelope(file, sealUnlockedProject(record, next)), `file:${file}`)
}

/** The encrypted pending list survives locked projects and restarts; no locked envelope is rewritten. */
export function queueProfileAudioProtection(files: string[] = []): Promise<void> {
  return serializeAudioProtection(async () => {
    if (!isEncrypted()) return
    const pending = [...new Set([...(await pendingAudioProjects()), ...files])]
    await savePendingAudioProjects(pending)
    await migrateProfileRawAudio().then(() => recordAudioMigrationFailure(APP_DOMAIN, 'raw-recordings', null), (error) => recordAudioMigrationFailure(APP_DOMAIN, 'raw-recordings', error instanceof Error ? error.message : 'Raw recordings still need protection.'))
    for (const file of [...pending]) {
      try {
        const raw = await readProjectFile(file)
        if (isProtectedEnvelope(raw)) {
          const key = projectKey(raw.record.id)
          if (!key) continue
          await migrateMusicAudio(openEnvelope(key, raw), raw.record.id, (next) => writeEnvelope(file, sealUnlockedProject(raw.record, next)), false, true)
        } else {
          await migrateMusicAudio(raw, APP_DOMAIN, (next) => writeProjectFile(file, next, false), false, true)
        }
        pending.splice(pending.indexOf(file), 1)
        await savePendingAudioProjects(pending)
        recordAudioMigrationFailure(APP_DOMAIN, `project:${file}`, null)
      } catch (error) {
        recordAudioMigrationFailure(APP_DOMAIN, `project:${file}`, error instanceof Error ? error.message : 'A project still needs audio protection.')
      }
    }
  })
}

export async function writeProtectedProject(file: string, value: unknown, record: DomainRecord): Promise<void> {
  const key = projectKey(record.id)
  if (!key) throw new ProjectLockedError(record)
  await queueMusicAudio(value, record.id, (next) => writeEnvelope(file, sealUnlockedProject(record, next)), true, `file:${file}`)
}

/** Null when the password is wrong. A byte-array password is zeroed before this settles (success or failure). */
export function unlockProjectFile(file: string, password: SecretInput): Promise<ReadProject | null> {
  return wipingSecrets([password], () => unlockProjectFileWith(file, password))
}

async function unlockProjectFileWith(file: string, password: SecretInput): Promise<ReadProject | null> {
  const raw = await readProjectFile(file)
  if (!isProtectedEnvelope(raw)) return { value: raw, protection: null }
  if (!(await keyring.unlock(raw.record, password))) return null
  const key = projectKey(raw.record.id)
  if (!key) return null
  entered.add(raw.record.id)
  const value = openEnvelope(key, raw)
  queueProtectedFileAudio(file, raw.record)
  return { value, protection: raw.record }
}

/** Opens with the recovery key and sets a new password, which the file (and autosave) take at once. */
export function recoverProjectFile(file: string, recoveryKey: string, next: SecretInput): Promise<ReadProject | null> {
  return wipingSecrets([next], () => recoverProjectFileWith(file, recoveryKey, next))
}

async function recoverProjectFileWith(file: string, recoveryKey: string, next: SecretInput): Promise<ReadProject | null> {
  const raw = await readProjectFile(file)
  if (!isProtectedEnvelope(raw)) return null
  const record = await keyring.recover(raw.record, recoveryKey, next)
  if (!record) return null
  const key = projectKey(record.id)
  if (!key) return null
  entered.add(record.id)
  await writeEnvelope(file, rewrapEnvelope(raw, record))
  await rewrapSession(record)
  return readProject(file)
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
export function protectProject(password: SecretInput, recovery: boolean, file: string | null): Promise<{ record: DomainRecord; recoveryKey?: string }> {
  return wipingSecrets([password], () => protectProjectWith(password, recovery, file))
}

async function protectProjectWith(password: SecretInput, recovery: boolean, file: string | null): Promise<{ record: DomainRecord; recoveryKey?: string }> {
  const raw = file && existsSync(file) ? await readProjectFile(file) : null
  const current = raw === null ? null : isProtectedEnvelope(raw) ? { value: raw, protection: raw.record } : { value: raw, protection: null }
  if (current?.protection) throw new Error('That project file already has its own password.')
  const made = await keyring.create('project', password, { recovery })
  entered.add(made.record.id)
  if (file && current) {
    // earlier plain rolling copies of this project are sealed first, so no readable history is left behind
    await sealPlainRollingBackups(file, (v) => (isProtectedEnvelope(v) ? null : sealUnlockedProject(made.record, v)))
    await writeEnvelope(file, sealUnlockedProject(made.record, current.value))
  }
  return made
}

/** Removes the password after checking it; a saved file is rewritten as a normal project file. */
export function unprotectProject(record: DomainRecord, password: SecretInput, file: string | null): Promise<boolean> {
  return wipingSecrets([password], () => unprotectProjectWith(record, password, file))
}

async function unprotectProjectWith(record: DomainRecord, password: SecretInput, file: string | null): Promise<boolean> {
  requireOpen(record)
  if (!(await keyring.verify(record, password))) return false
  if (await domainOwnsAudio(record.id)) throw new Error('This password still protects encrypted recordings or mixes. Keep the password so their key is not lost. Removing audio protection needs a verified copy workflow that is not available yet.')
  const key = projectKey(record.id)
  if (!key) throw new ProjectLockedError(record)
  if (file && existsSync(file)) {
    const raw = await readProjectFile(file)
    if (isProtectedEnvelope(raw) && raw.record.id === record.id) await writeProjectFile(file, openEnvelope(key, raw), false)
  }
  return true
}

export function changeProjectPassword(record: DomainRecord, current: SecretInput, next: SecretInput, file: string | null): Promise<DomainRecord | null> {
  return wipingSecrets([current, next], () => changeProjectPasswordWith(record, current, next, file))
}

async function changeProjectPasswordWith(record: DomainRecord, current: SecretInput, next: SecretInput, file: string | null): Promise<DomainRecord | null> {
  requireOpen(record)
  const updated = await keyring.changePassword(record, current, next)
  if (!updated) return null
  await rewrapFile(file, updated)
  await rewrapSession(updated)
  return updated
}

export async function newProjectRecoveryKey(record: DomainRecord, file: string | null): Promise<{ record: DomainRecord; recoveryKey: string }> {
  requireOpen(record)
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
  if (!protection) {
    if (isEncrypted()) {
      await queueMusicAudio(rest.project, APP_DOMAIN, (project) => writeAppJson('session', { ...rest, project }, true), true, 'session')
    } else await serializeAudioProtection(() => writeAppJson('session', rest, true))
    return
  }
  const key = projectKey(protection.id)
  if (!key) throw new ProjectLockedError(protection)
  await queueMusicAudio(rest.project, protection.id, (project) => writeSealedAppJson('session', { version: 3, sealed: sealUnlockedProject(protection, { ...rest, project }) }), true, 'session')
}

export type SessionRead = { raw: unknown; protection: DomainRecord | null } | { locked: DomainRecord }

export async function readSession(): Promise<SessionRead | null> {
  const raw = await readAppJson<unknown>('session')
  if (!raw) return null
  if (!isSealedSession(raw)) {
    if (isEncrypted()) queueSessionAudio(APP_DOMAIN, null)
    return { raw, protection: null }
  }
  const key = projectKey(raw.sealed.record.id)
  if (!key) return { locked: raw.sealed.record }
  queueSessionAudio(raw.sealed.record.id, raw.sealed.record)
  return { raw: openEnvelope(key, raw.sealed), protection: raw.sealed.record }
}

function queueSessionAudio(domain: string, record: DomainRecord | null): void {
  let session: Record<string, unknown> | null = null
  queueMusicAudioRead(async () => {
    const current = await readAppJson<unknown>('session')
    if (record) {
      if (!isSealedSession(current) || current.sealed.record.id !== domain) return null
      const key = projectKey(domain)
      if (!key) throw new ProjectLockedError(record)
      session = openEnvelope(key, current.sealed) as Record<string, unknown>
    } else {
      if (!isEncrypted() || isSealedSession(current)) return null
      session = current as Record<string, unknown> | null
    }
    return session && typeof session === 'object' ? session.project : null
  }, domain, async (project) => {
    const updated = { ...session, project }
    if (record) await writeSealedAppJson('session', { version: 3, sealed: sealUnlockedProject(record, updated) })
    else await writeAppJson('session', updated, true)
  }, 'session')
}

/** Null when the password is wrong. */
export function unlockSession(password: SecretInput): Promise<SessionRead | null> {
  return wipingSecrets([password], () => unlockSessionWith(password))
}

async function unlockSessionWith(password: SecretInput): Promise<SessionRead | null> {
  const raw = await readAppJson<unknown>('session')
  if (isSealedSession(raw)) {
    if (!(await keyring.unlock(raw.sealed.record, password)) || !projectKey(raw.sealed.record.id)) return null
    entered.add(raw.sealed.record.id)
  }
  return readSession()
}

export function recoverSession(recoveryKey: string, next: SecretInput): Promise<SessionRead | null> {
  return wipingSecrets([next], () => recoverSessionWith(recoveryKey, next))
}

async function recoverSessionWith(recoveryKey: string, next: SecretInput): Promise<SessionRead | null> {
  const raw = await readAppJson<unknown>('session')
  if (!isSealedSession(raw)) return null
  const record = await keyring.recover(raw.sealed.record, recoveryKey, next)
  if (!record) return null
  const key = projectKey(record.id)
  if (!key) return null
  entered.add(record.id)
  await writeSealedAppJson('session', { version: 3, sealed: rewrapEnvelope(raw.sealed, record) })
  const inner = openEnvelope(key, raw.sealed) as { filePath?: unknown }
  if (typeof inner.filePath === 'string') await rewrapFile(inner.filePath, record).catch(() => {})
  return readSession()
}

/**
 * What the cover store needs about a project file: whether it is password-protected, its record id, and
 * its key (null while locked here). Reads only the envelope header; nothing is decrypted.
 */
export async function projectCoverKey(file: string): Promise<{ protected: boolean; id: string | null; key: Buffer | null }> {
  const raw = await readProjectFile(file).catch(() => null)
  if (!isProtectedEnvelope(raw)) return { protected: false, id: null, key: null }
  return { protected: true, id: raw.record.id, key: entered.has(raw.record.id) ? keyring.keyFor(raw.record.id, 'project') : null } // raw key: the cover store seals with encryptBuffer (cp3 moves it behind the backend)
}
