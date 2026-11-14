import { lstat, mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { writeAtomic } from './atomic'
import type { DomainKey } from './chunked'
import { encryptVerified, hashEncrypted, hashFile } from './library/copy'

interface CopyOptions {
  source: string
  destination: string
  domain: string
  key: () => DomainKey | null
  /** Must durably update references and tolerate being called again after a crash. */
  switchReferences: (sha256: string) => Promise<void>
  /** A different saved project may share an existing verified encrypted copy. */
  replaySwitched?: boolean
  /** Fault injection after a durable checkpoint (tests only). */
  afterState?: (state: 'pending' | 'encrypted' | 'verified' | 'switched') => void
  signal?: AbortSignal
}

interface Progress {
  state: 'pending' | 'encrypted' | 'verified' | 'switched'
  domain: string
  sha256?: string
}

/** Copy one derived audio file. The verified copy and its progress record stay beside one another. */
export async function copyAndSwitchAudio(options: CopyOptions): Promise<void> {
  const { source, destination, domain, key, signal, switchReferences } = options
  if (!/^[0-9a-f]{32}$/.test(domain)) throw new Error('Invalid audio protection domain.')
  if (path.resolve(source).toLowerCase() === path.resolve(destination).toLowerCase()) throw new Error('The encrypted copy needs a separate destination.')
  const progressFile = destination + '.migration.json'
  const keyFor = (id: Buffer): DomainKey | null => id.toString('hex') === domain ? key() : null
  const save = async (progress: Progress): Promise<void> => {
    await writeAtomic(progressFile, JSON.stringify(progress))
    options.afterState?.(progress.state)
  }
  const destinationExists = async (): Promise<boolean> => lstat(destination).then(() => true, (err: NodeJS.ErrnoException) => {
    if (err.code === 'ENOENT') return false
    throw err
  })
  const domainKey = key()
  if (!domainKey) throw new Error('Unlock the audio protection domain to continue.')
  signal?.throwIfAborted()
  let progress: Progress
  try {
    progress = JSON.parse(await readFile(progressFile, 'utf8')) as Progress
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err
    if (await destinationExists()) throw new Error('The encrypted audio destination already exists.')
    await mkdir(path.dirname(destination), { recursive: true })
    progress = { state: 'pending', domain }
    await save(progress)
  }
  if (progress.domain !== domain) throw new Error('The audio migration belongs to another protection domain.')
  if (progress.state === 'switched') {
    if (options.replaySwitched) {
      if (!progress.sha256 || await hashEncrypted(destination, keyFor, signal) !== progress.sha256) throw new Error('The encrypted audio copy no longer verifies.')
      try {
        if (await hashFile(source, signal) !== progress.sha256) throw new Error('The original audio changed after migration.')
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err
      }
      await switchReferences(progress.sha256)
    }
    return
  }
  let sha256: string
  if (progress.state === 'pending') {
    // The existing verified copy primitive streams and hashes both the input and decrypted output.
    // Its part file is encrypted and is renamed only after successful verification.
    if (await destinationExists()) {
      sha256 = await hashFile(source, signal)
    } else {
      const copy = await encryptVerified(source, destination, domainKey, domain, keyFor, { signal })
      sha256 = copy.sha256
    }
    await save({ state: 'encrypted', domain, sha256 })
  } else if ((progress.state === 'encrypted' || progress.state === 'verified') && typeof progress.sha256 === 'string' && /^[0-9a-f]{64}$/.test(progress.sha256)) {
    sha256 = progress.sha256
  } else {
    throw new Error('Invalid audio migration progress.')
  }
  signal?.throwIfAborted()
  if ((await hashFile(source, signal)) !== sha256 || (await hashEncrypted(destination, keyFor, signal)) !== sha256) {
    throw new Error('The audio changed before its references could be switched.')
  }
  if (progress.state !== 'verified') await save({ state: 'verified', domain, sha256 })
  signal?.throwIfAborted()
  await switchReferences(sha256)
  await save({ state: 'switched', domain, sha256 })
}
