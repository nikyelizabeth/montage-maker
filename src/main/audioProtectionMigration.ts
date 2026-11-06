import { lstat, mkdir, readFile, readdir, rm } from 'node:fs/promises'
import path from 'node:path'
import { isProtectedPath } from '../shared/library'
import { isProtectedAudioRef, parseProtectedAudioRef } from '../shared/protectedAudio'
import { readMusic } from '../shared/music/model'
import { sourcesOf } from '../shared/music/sources'
import { dataDir } from './platform'
import { decryptChunked, encryptChunked, parseHeader } from './chunked'
import { writeAtomic } from './atomic'
import { protectAudioSource, protectedAudioKey, protectedAudioPaths } from './protectedAudioStore'
import { hashEncrypted, hashFile } from './library/copy'
import { APP_DOMAIN } from './keyring'

export interface AudioOriginal { source: string; ref: string; hash: string; removedAt?: number; removals?: number[] }
interface OriginalManifest { version: 1; originals: AudioOriginal[] }
const manifestFile = (domain: string): string => {
  if (!/^[0-9a-f]{32}$/.test(domain)) throw new Error('Invalid audio protection domain.')
  return path.join(dataDir(), 'protected-audio', domain, 'originals.mmenc')
}
function requireKey(domain: string): Buffer {
  const key = protectedAudioKey(domain)
  if (!key) throw new Error('Unlock this audio protection domain first.')
  return key
}
export async function audioOriginals(domain: string): Promise<AudioOriginal[]> {
  const key = requireKey(domain)
  let raw: Buffer
  try { raw = await readFile(manifestFile(domain)) } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw err
  }
  if (parseHeader(raw).domain.toString('hex') !== domain) throw new Error('Wrong audio originals domain.')
  const value = JSON.parse(decryptChunked(key, raw).toString('utf8')) as OriginalManifest
  if (value.version !== 1 || !Array.isArray(value.originals) || value.originals.some((x) =>
    !x || typeof x.source !== 'string' || !path.isAbsolute(x.source) || parseProtectedAudioRef(x.ref)?.domain !== domain || !/^[0-9a-f]{64}$/.test(x.hash))) throw new Error('Invalid audio originals manifest.')
  return value.originals
}
async function saveOriginals(domain: string, originals: AudioOriginal[]): Promise<void> {
  const file = manifestFile(domain)
  await mkdir(path.dirname(file), { recursive: true })
  await writeAtomic(file, encryptChunked(requireKey(domain), Buffer.from(domain, 'hex'), Buffer.from(JSON.stringify({ version: 1, originals }))))
}

const pendingProjectsFile = (): string => path.join(dataDir(), 'protected-audio', APP_DOMAIN, 'pending-projects.mmenc')
export async function pendingAudioProjects(): Promise<string[]> {
  const key = requireKey(APP_DOMAIN)
  let raw: Buffer
  try { raw = await readFile(pendingProjectsFile()) } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
  if (parseHeader(raw).domain.toString('hex') !== APP_DOMAIN) throw new Error('Wrong pending projects domain.')
  const files: unknown = JSON.parse(decryptChunked(key, raw).toString('utf8'))
  if (!Array.isArray(files) || files.length > 100000 || files.some((file) => typeof file !== 'string' || !path.isAbsolute(file))) throw new Error('Invalid pending audio projects list.')
  return files
}
export async function savePendingAudioProjects(files: string[]): Promise<void> {
  const file = pendingProjectsFile()
  await mkdir(path.dirname(file), { recursive: true })
  await writeAtomic(file, encryptChunked(requireKey(APP_DOMAIN), Buffer.from(APP_DOMAIN, 'hex'), Buffer.from(JSON.stringify([...new Set(files)]))))
}

/** Serializes project writes and reference switches. Main supplies the recording exclusion gate. */
let gate: <T>(run: () => Promise<T>) => Promise<T> = (run) => run()
export const setAudioMigrationGate = (next: typeof gate): void => { gate = next }
let chain: Promise<unknown> = Promise.resolve()
export function serializeAudioProtection<T>(run: () => Promise<T>): Promise<T> {
  const task = chain.then(run, run)
  chain = task.catch(() => {})
  return task
}
const failures = new Map<string, string>()
export const audioMigrationFailure = (domain: string): string | null => failures.get(domain) ?? null
/** Read jobs take their snapshot inside the writer queue, so a newer save can never be overwritten by an old read. */
export function queueMusicAudioRead(read: () => Promise<unknown>, domain: string, persist: (next: unknown) => Promise<void>): void {
  void serializeAudioProtection(async () => {
    await migrateMusicAudio(await read(), domain, persist, false, true)
    failures.delete(domain)
  }).catch((error) => { failures.set(domain, error instanceof Error ? error.message : 'Audio protection migration did not finish.') })
}

/** Save the encrypted envelope first, then continue the serialized copy job without holding up the editor. */
export function queueMusicAudio<T>(value: T, domain: string, persist: (next: T) => Promise<void>, writeInitial = true): Promise<void> {
  let saved = false
  let savedResolve!: () => void
  let savedReject!: (error: unknown) => void
  const savedPromise = new Promise<void>((resolve, reject) => { savedResolve = resolve; savedReject = reject })
  if (!writeInitial) { saved = true; savedResolve() }
  void migrateMusicAudio(value, domain, async (next) => {
    await persist(next)
    if (!saved) { saved = true; savedResolve() }
  }, writeInitial).then(() => { failures.delete(domain) }, (error) => {
    failures.set(domain, error instanceof Error ? error.message : 'Audio protection migration did not finish.')
    if (!saved) savedReject(error)
  })
  return savedPromise
}

/** Each switched reference is persisted before the next file starts; retries verify and replay the copy checkpoint. */
export function migrateMusicAudio<T>(value: T, domain: string, persist: (next: T) => Promise<void>, writeUnchanged = true, alreadySerialized = false): Promise<T> {
  const run = async (): Promise<T> => {
    if (!value || typeof value !== 'object') { if (writeUnchanged) await persist(value); return value }
    const project = value as T & { music?: Record<string, unknown> }
    const music = readMusic(project.music)
    if (music.status !== 'ok') { if (writeUnchanged) await persist(value); return value }
    const plain = sourcesOf(music.section).filter((source) => !isProtectedPath(source.ref) && !isProtectedAudioRef(source.ref))
    if (!plain.length) { if (writeUnchanged) await persist(value); return value }
    // Preserve the encrypted autosave even when recording currently prevents migration.
    if (writeUnchanged) await persist(value)
    return gate(async () => {
      requireKey(domain)
      let next: T = value
      for (const source of plain) {
        if (!path.isAbsolute(source.ref)) throw new Error('Cannot protect an invalid audio source path.')
        await protectAudioSource(source.ref, domain, source, async (ref, hash) => {
          const current = next as T & { music: Record<string, unknown> }
          const sources = sourcesOf(current.music).map((s) => s.ref === source.ref ? { ...s, ref, contentHash: hash, name: 'Protected audio' } : s)
          const updated = { ...current, music: { ...current.music, sources } } as T
          // Register the verified original BEFORE publishing the switched reference. A crash can only leave an extra notice.
          const originals = await audioOriginals(domain)
          const previous = originals.find((x) => x.ref === ref && x.source === source.ref && x.hash === hash)
          if (!previous) {
            originals.push({ source: source.ref, ref, hash })
            await saveOriginals(domain, originals)
          } else if (previous.removedAt && await lstat(source.ref).then(() => true, (err: NodeJS.ErrnoException) => { if (err.code === 'ENOENT') return false; throw err })) {
            delete previous.removedAt
            await saveOriginals(domain, originals)
          }
          await persist(updated)
          next = updated
          // Remove only the old waveform entries of the switched source; never touch its media file.
          const prefix = `peaks1-${source.id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 96)}-`
          const cache = path.join(dataDir(), 'cache', 'waves')
          for (const file of await readdir(cache).catch((err: NodeJS.ErrnoException) => { if (err.code === 'ENOENT') return []; throw err })) {
            if (file.startsWith(prefix) || file.startsWith(`peaks1c-${hash}-`) || (source.contentHash && file.startsWith(`peaks1c-${source.contentHash}-`))) await rm(path.join(cache, file), { force: true })
          }
        })
      }
      return next
    })
  }
  if (alreadySerialized) return run()
  const task = chain.then(run, run)
  chain = task.catch(() => {})
  return task
}

/** Explicit removal re-verifies both copies; changed originals and symlinks are always retained. */
export function removeAudioOriginals(domain: string, confirmed: boolean): Promise<{ removed: string[]; retained: string[] }> {
  if (!confirmed) return Promise.reject(new Error('Confirm removal of unencrypted originals first.'))
  const run = () => gate(async () => {
    requireKey(domain)
    const originals = await audioOriginals(domain)
    const removed: string[] = []
    const retained: string[] = []
    for (const original of originals) {
      if (original.removedAt) continue
      const p = protectedAudioPaths(original.ref)
      try {
        if (await hashEncrypted(p.file, (id) => id.toString('hex') === domain ? protectedAudioKey(domain) : null) !== original.hash) throw new Error('Encrypted copy does not verify.')
        const before = await lstat(original.source).catch((err: NodeJS.ErrnoException) => { if (err.code === 'ENOENT') return null; throw err })
        if (before) {
          if (!before.isFile() || before.isSymbolicLink() || await hashFile(original.source) !== original.hash) throw new Error('Original changed.')
          const after = await lstat(original.source)
          if (after.isSymbolicLink() || before.dev !== after.dev || before.ino !== after.ino || before.size !== after.size || before.mtimeMs !== after.mtimeMs) throw new Error('Original changed.')
          requireKey(domain)
          await rm(original.source)
        }
        original.removedAt = Date.now()
        original.removals = [...(original.removals ?? []), original.removedAt]
        await saveOriginals(domain, originals)
        removed.push(original.source)
      } catch {
        retained.push(original.source)
      }
    }
    return { removed, retained }
  })
  const task = chain.then(run, run)
  chain = task.catch(() => {})
  return task
}
