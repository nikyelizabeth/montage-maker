import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { mkdir, open, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { EncryptedReader, encryptFile, reencryptFile, type DomainKey } from '../chunked'

/** SHA-256 of a file, read in a stream (bounded memory). */
export async function hashFile(file: string, signal?: AbortSignal, onBytes?: (n: number) => void): Promise<string> {
  const h = createHash('sha256')
  await pipeline(createReadStream(file, { highWaterMark: 1 << 20 }), async function* (src: AsyncIterable<Buffer>) {
    for await (const chunk of src) {
      if (signal?.aborted) throw new Error('Cancelled.')
      h.update(chunk)
      onBytes?.(chunk.length)
    }
  })
  return h.digest('hex')
}

export type OriginalRemoval = 'off' | 'trash' | 'delete'

/**
 * "Import and remove the original": removes `file` only when it is still exactly what was verified
 * into the Library (same size and SHA-256 re-read now). Anything else (changed, unreadable, trash
 * refused) keeps the original and returns false. A normal delete, not a secure wipe.
 */
export async function removeVerifiedOriginal(
  file: string,
  verified: { sha256: string; size: number },
  mode: 'trash' | 'delete',
  trash: (f: string) => Promise<void>
): Promise<boolean> {
  try {
    if ((await stat(file)).size !== verified.size) return false
    if ((await hashFile(file)) !== verified.sha256) return false
    if (mode === 'trash') await trash(file)
    else await rm(file, { force: false })
    return true
  } catch {
    return false
  }
}

/**
 * Encrypts `src` into `dst` for a protected area, one chunk at a time: the plaintext is hashed as it
 * is read, the encrypted file is written as `dst.part`, then read back through decryption and
 * compared with that hash before it's renamed. The source is only read.
 */
export async function encryptVerified(
  src: string,
  dst: string,
  domainKey: DomainKey,
  domain: string,
  keyFor: (d: Buffer) => DomainKey | null,
  opts: { signal?: AbortSignal; onBytes?: (n: number) => void } = {}
): Promise<{ sha256: string; size: number }> {
  const before = await stat(src)
  const tmp = `${dst}.part`
  await mkdir(path.dirname(dst), { recursive: true })
  const h = createHash('sha256')
  let done = 0
  try {
    const size = await encryptFile(domainKey, Buffer.from(domain, 'hex'), src, tmp, {
      signal: opts.signal,
      onPlain: (chunk) => h.update(chunk),
      onProgress: (n) => {
        opts.onBytes?.(n - done)
        done = n
      }
    })
    const sha256 = h.digest('hex')
    const after = await stat(src)
    if (after.size !== before.size || after.mtimeMs !== before.mtimeMs || size !== before.size) throw new Error('The file changed while it was being copied.')
    if ((await hashEncrypted(tmp, keyFor, opts.signal)) !== sha256) throw new Error('The encrypted copy did not match the original (disk error?).')
    await rename(tmp, dst)
    return { sha256, size }
  } catch (err) {
    await rm(tmp, { force: true }).catch(() => {})
    await rm(`${tmp}.part`, { force: true }).catch(() => {})
    throw err
  }
}

/**
 * Moves an encrypted file to another area's key (or makes a second encrypted copy): decrypted and
 * sealed again a chunk at a time, never written in plain text, then read back and compared by SHA-256.
 */
export async function reencryptVerified(
  src: string,
  dst: string,
  domainKey: DomainKey,
  domain: string,
  keyFor: (d: Buffer) => DomainKey | null,
  opts: { signal?: AbortSignal; onBytes?: (n: number) => void } = {}
): Promise<{ sha256: string; size: number }> {
  const tmp = `${dst}.part`
  await mkdir(path.dirname(dst), { recursive: true })
  const h = createHash('sha256')
  let done = 0
  try {
    const size = await reencryptFile(src, keyFor, domainKey, Buffer.from(domain, 'hex'), tmp, {
      signal: opts.signal,
      onPlain: (chunk) => h.update(chunk),
      onProgress: (n) => {
        opts.onBytes?.(n - done)
        done = n
      }
    })
    const sha256 = h.digest('hex')
    if ((await hashEncrypted(tmp, keyFor, opts.signal)) !== sha256) throw new Error('The encrypted copy did not match the original (disk error?).')
    await rename(tmp, dst)
    return { sha256, size }
  } catch (err) {
    await rm(tmp, { force: true }).catch(() => {})
    await rm(`${tmp}.part`, { force: true }).catch(() => {})
    throw err
  }
}

/**
 * Writes an encrypted file's plaintext to `dst` (an unencrypted copy the user asked for), a chunk at
 * a time: `dst.part` first, flushed, read back and compared by SHA-256, then renamed.
 */
export async function decryptVerified(
  src: string,
  dst: string,
  keyFor: (d: Buffer) => DomainKey | null,
  opts: { signal?: AbortSignal; onBytes?: (n: number) => void } = {}
): Promise<{ sha256: string; size: number }> {
  const tmp = `${dst}.part`
  await mkdir(path.dirname(dst), { recursive: true })
  const r = await EncryptedReader.open(src, keyFor)
  const h = createHash('sha256')
  try {
    const out = await open(tmp, 'w')
    try {
      const step = 1 << 20
      for (let at = 0; at < r.size; at += step) {
        if (opts.signal?.aborted) throw new Error('Cancelled.')
        const data = await r.read(at, Math.min(r.size, at + step) - 1)
        h.update(data)
        await out.write(data, 0, data.length, at)
        opts.onBytes?.(data.length)
        data.fill(0)
      }
      await out.sync()
    } finally {
      await out.close()
    }
    const sha256 = h.digest('hex')
    if ((await hashFile(tmp, opts.signal)) !== sha256) throw new Error('The copy did not match the original (disk error?).')
    await rename(tmp, dst)
    return { sha256, size: r.size }
  } catch (err) {
    await rm(tmp, { force: true }).catch(() => {})
    throw err
  } finally {
    await r.close()
  }
}

/** SHA-256 of an encrypted file's plaintext, decrypted a chunk range at a time (never all in memory). */
export async function hashEncrypted(file: string, keyFor: (d: Buffer) => DomainKey | null, signal?: AbortSignal): Promise<string> {
  const r = await EncryptedReader.open(file, keyFor)
  const h = createHash('sha256')
  try {
    const step = 1 << 20
    for (let at = 0; at < r.size; at += step) {
      if (signal?.aborted) throw new Error('Cancelled.')
      const data = await r.read(at, Math.min(r.size, at + step) - 1)
      h.update(data)
      data.fill(0)
    }
    return h.digest('hex')
  } finally {
    await r.close()
  }
}

/**
 * Copies `src` to `dst` without loading it into memory: written to `dst.part`, flushed, read back and
 * compared by SHA-256 with what was read from the source, then renamed. A failure or cancel removes
 * the partial copy; the source is only ever read.
 */
export async function copyVerified(src: string, dst: string, opts: { signal?: AbortSignal; onBytes?: (n: number) => void } = {}): Promise<{ sha256: string; size: number }> {
  const before = await stat(src)
  const tmp = `${dst}.part`
  await mkdir(path.dirname(dst), { recursive: true })
  const h = createHash('sha256')
  let size = 0
  try {
    const tap = new Transform({
      transform(chunk: Buffer, _enc, cb) {
        if (opts.signal?.aborted) return cb(new Error('Cancelled.'))
        h.update(chunk)
        size += chunk.length
        opts.onBytes?.(chunk.length)
        cb(null, chunk)
      }
    })
    await pipeline(createReadStream(src, { highWaterMark: 1 << 20 }), tap, createWriteStream(tmp))
    const fh = await open(tmp, 'r+')
    await fh.sync()
    await fh.close()
    const sha256 = h.digest('hex')
    const after = await stat(src)
    if (after.size !== before.size || after.mtimeMs !== before.mtimeMs || size !== before.size) throw new Error('The file changed while it was being copied.')
    if ((await hashFile(tmp, opts.signal)) !== sha256) throw new Error('The copy did not match the original (disk error?).')
    await rename(tmp, dst)
    return { sha256, size }
  } catch (err) {
    await rm(tmp, { force: true }).catch(() => {})
    throw err
  }
}
