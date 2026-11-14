import type { DomainRecord } from '../shared/library'
import { decryptChunked, encryptChunked, IntegrityError, parseHeader, type DomainKey } from './chunked'

/**
 * A project with its own password. The file names only the format and the project's wrapped key
 * (salt, cost and ciphertext of the key); the project itself, including its texts, file list and
 * settings, is one MMENC2 blob under that key. It opens with the password (or its recovery key) on
 * any setup and doesn't depend on the app's own encryption.
 */
export const PROTECTED_FORMAT = 'montage-maker-protected-project'

export interface ProtectedEnvelope {
  format: typeof PROTECTED_FORMAT
  version: 1
  record: DomainRecord
  data: string
}

export class ProjectLockedError extends Error {
  record: DomainRecord
  constructor(record: DomainRecord) {
    super('This project has its own password. Unlock it to open it.')
    this.record = record
  }
}

export function isProtectedEnvelope(v: unknown): v is ProtectedEnvelope {
  const e = v as Partial<ProtectedEnvelope> | null
  return (
    !!e &&
    typeof e === 'object' &&
    e.format === PROTECTED_FORMAT &&
    typeof e.data === 'string' &&
    !!e.record &&
    typeof e.record.id === 'string' &&
    /^[0-9a-f]{32}$/.test(e.record.id) &&
    // The all-zero id is the app's own domain, never a project's.
    !/^0{32}$/.test(e.record.id) &&
    e.record.kind === 'project'
  )
}

export function sealProject(key: DomainKey, record: DomainRecord, value: unknown): ProtectedEnvelope {
  const data = encryptChunked(key, Buffer.from(record.id, 'hex'), Buffer.from(JSON.stringify(value), 'utf8'))
  return { format: PROTECTED_FORMAT, version: 1, record, data: data.toString('base64') }
}

/** The project inside; throws IntegrityError when the blob belongs to another key or was changed. */
export function openEnvelope(key: DomainKey, env: ProtectedEnvelope): unknown {
  const buf = Buffer.from(env.data, 'base64')
  if (!parseHeader(buf).domain.equals(Buffer.from(env.record.id, 'hex'))) throw new IntegrityError('This protected project is damaged.')
  return JSON.parse(decryptChunked(key, buf).toString('utf8'))
}

/** Same encrypted project under a new password or recovery wrap of the same key. */
export function rewrapEnvelope(env: ProtectedEnvelope, record: DomainRecord): ProtectedEnvelope {
  if (record.id !== env.record.id) throw new Error('That password belongs to another project.')
  return { ...env, record }
}
