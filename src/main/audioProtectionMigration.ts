import { lstat, mkdir, open, readFile, readdir, rm } from 'node:fs/promises'
import path from 'node:path'
import { isProtectedPath } from '../shared/library'
import { isProtectedAudioRef, parseProtectedAudioRef, parseProtectedRecordingRef } from '../shared/protectedAudio'
import { readMusic } from '../shared/music/model'
import { sourcesOf } from '../shared/music/sources'
import { dataDir } from './platform'
import { decryptChunked, encryptChunked, parseHeader } from './chunked'
import { writeAtomic } from './atomic'
import { protectAudioSource, protectedAudioKey, protectedAudioPaths } from './protectedAudioStore'
import type { KeyHandle } from './vault/cryptoBackend'
import { hashEncrypted, hashFile } from './library/copy'
import { APP_DOMAIN } from './keyring'
import { copyProtectedTake, hashProtectedRecording, protectedRecordingPath, recordingCopySwitched, type RecordingOriginal } from './recordingProtectionCopy'
import { parseJournal } from './recordingStore'

export interface AudioOriginal { source: string; ref: string; hash: string; removedAt?: number; removals?: number[] }
interface OriginalManifest { version: 1; originals: AudioOriginal[] }
const manifestFile = (domain: string): string => {
  if (!/^[0-9a-f]{32}$/.test(domain)) throw new Error('Invalid audio protection domain.')
  return path.join(dataDir(), 'protected-audio', domain, 'originals.mmenc')
}
function requireKey(domain: string): KeyHandle {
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
    !x || typeof x.source !== 'string' || !path.isAbsolute(x.source) ||
    (parseProtectedAudioRef(x.ref)?.domain ?? parseProtectedRecordingRef(x.ref)?.domain) !== domain || !/^[0-9a-f]{64}$/.test(x.hash))) throw new Error('Invalid audio originals manifest.')
  return value.originals
}
async function saveOriginals(domain: string, originals: AudioOriginal[]): Promise<void> {
  const file = manifestFile(domain)
  await mkdir(path.dirname(file), { recursive: true })
  await writeAtomic(file, encryptChunked(requireKey(domain), Buffer.from(domain, 'hex'), Buffer.from(JSON.stringify({ version: 1, originals }))))
}
export async function registerAudioOriginal(domain: string, original: RecordingOriginal): Promise<void> {
  const originals = await audioOriginals(domain)
  const previous = originals.find((x) => x.ref === original.ref && x.source === original.source && x.hash === original.hash)
  if (!previous) {
    originals.push(original)
    await saveOriginals(domain, originals)
  } else if (previous.removedAt && await lstat(original.source).then(() => true, (error: NodeJS.ErrnoException) => { if (error.code === 'ENOENT') return false; throw error })) {
    delete previous.removedAt
    await saveOriginals(domain, originals)
  }
}
const outputManifest = (domain: string): string => path.join(path.dirname(manifestFile(domain)), 'outputs.mmenc')
async function protectedAudioOutputs(domain: string): Promise<string[]> {
  let raw: Buffer
  try { raw = await readFile(outputManifest(domain)) } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
  if (parseHeader(raw).domain.toString('hex') !== domain) throw new Error('Wrong encrypted audio outputs domain.')
  const files: unknown = JSON.parse(decryptChunked(requireKey(domain), raw).toString('utf8'))
  if (!Array.isArray(files) || files.some((file) => typeof file !== 'string' || !path.isAbsolute(file))) throw new Error('Invalid encrypted audio outputs manifest.')
  return files
}
/** Keep the wrapped domain key discoverable while externally saved encrypted mixes/recoveries still exist. */
export async function registerProtectedAudioOutput(domain: string, file: string): Promise<void> {
  const files = await protectedAudioOutputs(domain)
  if (!files.includes(file)) files.push(file)
  const manifest = outputManifest(domain)
  await mkdir(path.dirname(manifest), { recursive: true })
  await writeAtomic(manifest, encryptChunked(requireKey(domain), Buffer.from(domain, 'hex'), Buffer.from(JSON.stringify(files))))
}
/** Forget a swept output (the file was deleted by us). Without this domainOwnsAudio would stay true forever. */
export async function unregisterProtectedAudioOutput(domain: string, file: string): Promise<void> {
  const files = await protectedAudioOutputs(domain)
  if (!files.includes(file)) return
  await writeAtomic(outputManifest(domain), encryptChunked(requireKey(domain), Buffer.from(domain, 'hex'), Buffer.from(JSON.stringify(files.filter((f) => f !== file)))))
}
export async function domainOwnsAudio(domain: string): Promise<boolean> {
  requireKey(domain)
  const store = path.dirname(manifestFile(domain))
  if ((await readdir(store).catch((error: NodeJS.ErrnoException) => { if (error.code === 'ENOENT') return []; throw error })).some((file) => /^[0-9a-f]{64}\.mmenc$/.test(file))) return true
  // An exported file may have been moved or copied outside our knowledge. Its old path's
  // absence cannot prove the key is disposable, including a crash before sink creation.
  if ((await protectedAudioOutputs(domain)).length) return true
  const root = path.join(dataDir(), 'recordings')
  for (const id of (await readdir(root).catch((error: NodeJS.ErrnoException) => { if (error.code === 'ENOENT') return []; throw error })).filter((id) => /^[0-9a-f]{32}$/.test(id))) {
    const journal = await readFile(path.join(root, id, 'take.json'), 'utf8').then((text) => parseJournal(text, id), (error: NodeJS.ErrnoException) => { if (error.code === 'ENOENT') return null; throw error })
    if (journal?.protected && journal.domain === domain) return true
    if (await lstat(path.join(root, id, 'protected', domain)).then(() => true, (error: NodeJS.ErrnoException) => { if (error.code === 'ENOENT') return false; throw error })) return true
  }
  return false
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
const failures = new Map<string, Map<string, string>>()
export function recordAudioMigrationFailure(domain: string, job: string, error: string | null): void {
  const entries = failures.get(domain) ?? new Map<string, string>()
  if (error === null) entries.delete(job)
  else entries.set(job, error)
  if (entries.size) failures.set(domain, entries)
  else failures.delete(domain)
}
export const audioMigrationFailure = (domain: string): string | null => [...(failures.get(domain)?.values() ?? [])].join(' ') || null
async function copyRawAudio(domain: string, ids?: string[]): Promise<void> {
  const root = path.join(dataDir(), 'recordings')
  const takes = ids ?? (await readdir(root).catch((error: NodeJS.ErrnoException) => { if (error.code === 'ENOENT') return []; throw error })).filter((id) => /^[0-9a-f]{32}$/.test(id))
  for (const takeId of [...new Set(takes)]) {
    try {
      const journal = parseJournal(await readFile(path.join(root, takeId, 'take.json'), 'utf8'), takeId)
      if (journal?.protected && journal.domain !== domain) { recordAudioMigrationFailure(domain, `raw:${takeId}`, null); continue }
      await copyProtectedTake({ root, takeId, domain, key: () => protectedAudioKey(domain), registerOriginal: (original) => registerAudioOriginal(domain, original) })
      recordAudioMigrationFailure(domain, `raw:${takeId}`, null)
    } catch (error) {
      recordAudioMigrationFailure(domain, `raw:${takeId}`, error instanceof Error ? error.message : 'A raw recording still needs protection; originals kept.')
    }
  }
}
/** Caller owns the serialized writer queue; the recording gate excludes live capture/finalization. */
export async function migrateProfileRawAudio(): Promise<void> {
  await gate(async () => {
    await copyRawAudio(APP_DOMAIN)
    await copyManagedWavs(APP_DOMAIN)
  })
}
async function copyManagedWavs(domain: string): Promise<void> {
  for (const folder of [path.join(dataDir(), 'recordings', 'media'), path.join(dataDir(), 'recovered-takes')]) {
    const files = await readdir(folder).catch((error: NodeJS.ErrnoException) => { if (error.code === 'ENOENT') return []; throw error })
    for (const name of files.filter((file) => /\.wav(?:\.mmenc)?$/i.test(file))) {
      const source = path.join(folder, name)
      const job = `managed:${source}`
      try {
        const entry = await lstat(source)
        if (!entry.isFile() || entry.isSymbolicLink()) throw new Error('A managed audio original is not a regular file; it has been kept.')
        const file = await open(source, 'r')
        const head = Buffer.alloc(Math.min(entry.size, 1024 * 1024))
        try { await file.read(head, 0, head.length, 0) } finally { await file.close() }
        if (head.subarray(0, 6).toString() === 'MMENC2') {
          if (parseHeader(head).domain.toString('hex') === domain) await registerProtectedAudioOutput(domain, source)
          recordAudioMigrationFailure(domain, job, null)
          continue
        }
        if (head.length < 12 || head.subarray(0, 4).toString() !== 'RIFF' || head.subarray(8, 12).toString() !== 'WAVE' || head.readUInt32LE(4) + 8 > entry.size) throw new Error('A managed WAV is damaged; its original has been kept.')
        let channels = 0, sampleRate = 0, block = 0, dataBytes = -1
        for (let at = 12, chunks = 0; at + 8 <= head.length && chunks < 1024; chunks++) {
          const tag = head.subarray(at, at + 4).toString()
          const size = head.readUInt32LE(at + 4)
          if (at + 8 + size > entry.size) throw new Error('A managed WAV was cut off; its original has been kept.')
          if (tag === 'fmt ') {
            if (size < 16 || at + 24 > head.length || ![1, 3].includes(head.readUInt16LE(at + 8))) throw new Error('Unsupported managed WAV; original kept.')
            channels = head.readUInt16LE(at + 10); sampleRate = head.readUInt32LE(at + 12); block = head.readUInt16LE(at + 20)
            if (![16, 24, 32].includes(head.readUInt16LE(at + 22)) || block !== channels * head.readUInt16LE(at + 22) / 8) throw new Error('Invalid managed WAV format; original kept.')
          } else if (tag === 'data') { dataBytes = size; break }
          at += 8 + size + (size % 2)
        }
        if (channels < 1 || channels > 8 || channels === 7 || sampleRate < 8000 || sampleRate > 384000 || block < 1 || dataBytes <= 0 || dataBytes % block) throw new Error('Invalid managed WAV format; original kept.')
        await protectAudioSource(source, domain, { channels, sampleRate, duration: dataBytes / block / sampleRate }, async (ref, hash) => registerAudioOriginal(domain, { source, ref, hash }))
        recordAudioMigrationFailure(domain, job, null)
      } catch (error) { recordAudioMigrationFailure(domain, job, error instanceof Error ? error.message : 'A managed audio original still needs protection.') }
    }
  }
}
/** Read jobs take their snapshot inside the writer queue, so a newer save can never be overwritten by an old read. */
export function queueMusicAudioRead(read: () => Promise<unknown>, domain: string, persist: (next: unknown) => Promise<void>, job = 'sources'): void {
  void serializeAudioProtection(async () => {
    await migrateMusicAudio(await read(), domain, persist, false, true)
    recordAudioMigrationFailure(domain, job, null)
  }).catch((error) => { recordAudioMigrationFailure(domain, job, error instanceof Error ? error.message : 'Audio protection migration did not finish.') })
}

/** Save the encrypted envelope first, then continue the serialized copy job without holding up the editor. */
export function queueMusicAudio<T>(value: T, domain: string, persist: (next: T) => Promise<void>, writeInitial = true, job = 'sources'): Promise<void> {
  let saved = false
  let savedResolve!: () => void
  let savedReject!: (error: unknown) => void
  const savedPromise = new Promise<void>((resolve, reject) => { savedResolve = resolve; savedReject = reject })
  if (!writeInitial) { saved = true; savedResolve() }
  void migrateMusicAudio(value, domain, async (next) => {
    await persist(next)
    if (!saved) { saved = true; savedResolve() }
  }, writeInitial).then(() => { recordAudioMigrationFailure(domain, job, null) }, (error) => {
    recordAudioMigrationFailure(domain, job, error instanceof Error ? error.message : 'Audio protection migration did not finish.')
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
    const allSources = sourcesOf(music.section)
    const plain = allSources.filter((source) => !isProtectedPath(source.ref) && !isProtectedAudioRef(source.ref))
    const knownCopies = allSources.some((source) => isProtectedAudioRef(source.ref)) ? await audioOriginals(domain) : []
    const mediaDir = path.join(dataDir(), 'recordings', 'media').toLowerCase()
    const takeIds = [...new Set(allSources.flatMap((source) => {
      const ref = isProtectedAudioRef(source.ref) ? knownCopies.find((original) => original.ref === source.ref)?.source : source.ref
      if (!ref || !path.isAbsolute(ref) || path.dirname(path.resolve(ref)).toLowerCase() !== mediaDir) return []
      const match = /^([0-9a-f]{32})-t\d{1,2}-\d+\.wav$/.exec(path.basename(ref))
      return match ? [match[1]!] : []
    }))]
    const rawPending: string[] = []
    for (const id of takeIds) {
      const journal = await readFile(path.join(dataDir(), 'recordings', id, 'take.json'), 'utf8').then((text) => parseJournal(text, id), () => null)
      if (!journal?.protected || (journal.domain === domain && journal.trackFiles)) rawPending.push(id)
    }
    if (!plain.length && !rawPending.length) { if (writeUnchanged) await persist(value); return value }
    // Preserve the encrypted autosave even when recording currently prevents migration.
    if (writeUnchanged) await persist(value)
    return gate(async () => {
      requireKey(domain)
      await copyRawAudio(domain, rawPending)
      let next: T = value
      for (const source of plain) {
        if (!path.isAbsolute(source.ref)) throw new Error('Cannot protect an invalid audio source path.')
        await protectAudioSource(source.ref, domain, source, async (ref, hash) => {
          const current = next as T & { music: Record<string, unknown> }
          const sources = sourcesOf(current.music).map((s) => s.ref === source.ref ? { ...s, ref, contentHash: hash, name: 'Protected audio' } : s)
          const updated = { ...current, music: { ...current.music, sources } } as T
          // Register the verified original BEFORE publishing the switched reference. A crash can only leave an extra notice.
          await registerAudioOriginal(domain, { source: source.ref, ref, hash })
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
      try {
        const recording = parseProtectedRecordingRef(original.ref)
        if (recording) {
          if (!await recordingCopySwitched(original.ref, original.hash, () => protectedAudioKey(domain))) throw new Error('Recording references have not switched.')
        } else {
          const checkpoint = JSON.parse(await readFile(protectedAudioPaths(original.ref).file + '.migration.json', 'utf8')) as { state?: unknown; domain?: unknown; sha256?: unknown }
          if (checkpoint.state !== 'switched' || checkpoint.domain !== domain || checkpoint.sha256 !== original.hash) throw new Error('Audio references have not switched.')
        }
        const hash = recording
          ? await hashProtectedRecording(protectedRecordingPath(original.ref).file, () => protectedAudioKey(domain))
          : await hashEncrypted(protectedAudioPaths(original.ref).file, (id) => id.toString('hex') === domain ? protectedAudioKey(domain) : null)
        if (hash !== original.hash) throw new Error('Encrypted copy does not verify.')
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
