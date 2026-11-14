import path from 'node:path'
import { mkdir, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { parseProtectedAudioRef } from '../shared/protectedAudio'
import { dataDir } from './platform'
import { APP_DOMAIN, keyring } from './keyring'
import { EncryptedReader, decryptChunked, encryptChunked, parseHeader } from './chunked'
import type { KeyHandle } from './vault/cryptoBackend'
import { writeAtomic } from './atomic'
import { copyAndSwitchAudio } from './audioProtectionCopy'
import { readableFromEncrypted } from './audioProtected'
import type { DecodeInput } from './audioDecode'

export interface AudioMetadata { duration: number; channels: number; sampleRate: number }
/** Profiles use only the app vault; every other supported audio domain must be a project key. */
export const protectedAudioKey = (domain: string): KeyHandle | null =>
  domain === APP_DOMAIN ? keyring.handleFor(domain, 'area') : keyring.handleFor(domain, 'project')

export function protectedAudioPaths(ref: string): { file: string; metadata: string; peaks: string; domain: string } {
  const parsed = parseProtectedAudioRef(ref)
  if (!parsed) throw new Error('Invalid protected audio reference.')
  const dir = path.join(dataDir(), 'protected-audio', parsed.domain)
  return { file: path.join(dir, parsed.id + '.mmenc'), metadata: path.join(dir, parsed.id + '.meta.mmenc'), peaks: path.join(dir, 'waves'), domain: parsed.domain }
}

function requireKey(domain: string): KeyHandle {
  const key = protectedAudioKey(domain)
  if (!key) throw new Error('Unlock this audio protection domain first.')
  return key
}

const readers = new Set<EncryptedReader>()
export async function closeProtectedAudioReaders(): Promise<void> {
  await Promise.all([...readers].map((reader) => reader.close().catch(() => {})))
}
keyring.onLock((domains) => {
  for (const reader of readers) if (domains.includes(reader.domain)) void reader.close().catch(() => {})
})

export async function protectedAudioInput(ref: string, signal?: AbortSignal): Promise<DecodeInput> {
  const p = protectedAudioPaths(ref)
  requireKey(p.domain)
  const reader = await EncryptedReader.open(p.file, (id) => id.toString('hex') === p.domain ? protectedAudioKey(p.domain) : null)
  readers.add(reader)
  const close = reader.close.bind(reader)
  let closed = false
  reader.close = async () => {
    if (closed) return
    closed = true
    readers.delete(reader)
    await close()
  }
  return { stream: readableFromEncrypted(reader, signal) }
}

export async function protectedAudioMetadata(ref: string): Promise<AudioMetadata> {
  const p = protectedAudioPaths(ref)
  const raw = await readFile(p.metadata)
  if (parseHeader(raw).domain.toString('hex') !== p.domain) throw new Error('The audio metadata belongs to another protection domain.')
  const metadata = JSON.parse(decryptChunked(requireKey(p.domain), raw).toString('utf8')) as AudioMetadata
  if (!Number.isFinite(metadata.duration) || metadata.duration <= 0 || metadata.duration > 86400 ||
      !Number.isInteger(metadata.channels) || metadata.channels < 1 || metadata.channels > 8 || metadata.channels === 7 ||
      !Number.isInteger(metadata.sampleRate) || metadata.sampleRate < 8000 || metadata.sampleRate > 384000) throw new Error('Invalid protected audio metadata.')
  return metadata
}

/** Deterministic destination makes retries converge; callers serialize migration against edits and recording. */
export async function protectAudioSource(source: string, domain: string, metadata: AudioMetadata, switchReferences: (ref: string, hash: string) => Promise<void>): Promise<void> {
  requireKey(domain)
  const id = createHash('sha256').update(path.resolve(source).toLowerCase()).digest('hex')
  const ref = `mmaudio:${domain}:${id}`
  const p = protectedAudioPaths(ref)
  await mkdir(path.dirname(p.file), { recursive: true })
  await copyAndSwitchAudio({ source, destination: p.file, domain, replaySwitched: true, key: () => protectedAudioKey(domain), switchReferences: async (hash) => {
    await writeAtomic(p.metadata, encryptChunked(requireKey(domain), Buffer.from(domain, 'hex'), Buffer.from(JSON.stringify(metadata))))
    await switchReferences(ref, hash)
  } })
}
