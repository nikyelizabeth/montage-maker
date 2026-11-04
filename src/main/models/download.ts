// Hardened streaming downloader for model files (AI plan 2.3). Pure Node (no Electron imports) so tests and the
// pin check script can drive it directly.
import http from 'node:http'
import https from 'node:https'
import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir, readdir, rm, stat, statfs, writeFile, open } from 'node:fs/promises'
import path from 'node:path'
import { renameRetrying } from '../atomic'
import { MAX_MODEL_FILE_BYTES, MAX_REDIRECTS, isAllowedModelUrl, isPinnableUrl, isSafeFileName, type ModelEntry, type ModelFile, type ModelRole } from '../../shared/models'

export type ModelErrorCode =
  | 'unpinned' | 'bad-name' | 'bad-url' | 'host' | 'redirects' | 'http' | 'disk' | 'size' | 'hash'
  | 'cancelled' | 'network' | 'pin'

export class ModelDownloadError extends Error {
  readonly code: ModelErrorCode
  constructor(code: ModelErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

export interface DownloadOptions {
  /** Folder that holds this model's files (`<models>/<id>`). */
  dir: string
  file: ModelFile
  signal?: AbortSignal
  onProgress?: (done: number, total: number) => void
  /** Developer pin run (MM_MODEL_PIN=1): an empty hash/size is allowed and the result is returned as a pin record. */
  pinMode?: boolean
  /** Role of the entry the file belongs to; selects the host rules (the runtime role uses cdn.jsdelivr.net only). */
  role?: ModelRole
  /** Test seam: replaces the production host/scheme rules. */
  policy?: (url: URL, hop: number) => boolean
  /** Test seam: free bytes on the target volume. */
  freeBytes?: (dir: string) => Promise<number>
  /** Idle timeout per socket read, ms. */
  idleMs?: number
  /** Attempts per file (default 3). Only damaged/cut-off transfers are retried; policy, HTTP and disk errors fail at once. */
  maxAttempts?: number
  /** Pause between attempts, ms (default 2000; tests pass 0). */
  retryDelayMs?: number
  /** Called before a retry: "download damaged in transit, retrying". */
  onRetry?: (attempt: number, max: number, err: ModelDownloadError) => void
}

export const MAX_DOWNLOAD_ATTEMPTS = 3
const RETRYABLE = new Set<string>(['network', 'hash', 'size', 'pin'])

export interface PinRecord {
  id: string
  file: string
  url: string
  size: number
  sha256: string
  etag: string
}

/** `<models>/` root: MM_MODELS_DIR overrides (tests, manual runs under %TEMP%); otherwise the given default. */
export const modelsRoot = (defaultRoot: string, env: NodeJS.ProcessEnv = process.env): string => env['MM_MODELS_DIR'] || defaultRoot
export const isPinRun = (env: NodeJS.ProcessEnv = process.env): boolean => env['MM_MODEL_PIN'] === '1'

const defaultFree = async (dir: string): Promise<number> => {
  const s = await statfs(dir)
  return Number(s.bavail) * Number(s.bsize)
}

/** Deletes leftover `.part` files in a model folder (done at the start of every download). */
export async function cleanPartFiles(dir: string): Promise<void> {
  let names: string[] = []
  try {
    names = await readdir(dir)
  } catch {
    return
  }
  await Promise.all(names.filter((n) => n.endsWith('.part')).map((n) => rm(path.join(dir, n), { force: true })))
}

/** SHA-256 of a file on disk, streamed. */
export async function hashFile(file: string): Promise<string> {
  const h = createHash('sha256')
  const fh = await open(file, 'r')
  try {
    const buf = Buffer.allocUnsafe(1 << 20)
    for (;;) {
      const { bytesRead } = await fh.read(buf, 0, buf.length, null)
      if (!bytesRead) break
      h.update(buf.subarray(0, bytesRead))
    }
  } finally {
    await fh.close()
  }
  return h.digest('hex')
}

/** Re-verifies an installed file (size + hash). Called at worker/server start because the folder is user-writable. */
export async function verifyModelFile(dir: string, file: ModelFile): Promise<boolean> {
  if (!isSafeFileName(file.name) || !file.sha256) return false
  const p = path.join(dir, file.name)
  try {
    if ((await stat(p)).size !== file.size) return false
    return (await hashFile(p)) === file.sha256
  } catch {
    return false
  }
}

const strictPolicy = (role?: ModelRole) => (u: URL, hop: number): boolean => isAllowedModelUrl(u, hop, role)

/** Opens the request, following redirects manually so every hop is checked. Resolves with the final 200 response. */
function open_(
  start: URL,
  policy: (u: URL, hop: number) => boolean,
  signal: AbortSignal | undefined,
  idleMs: number
): Promise<{ res: http.IncomingMessage; req: http.ClientRequest; linkedEtag: string }> {
  return new Promise((resolve, reject) => {
    let linkedEtag = '' // Hugging Face sends the LFS file's SHA-256 on the first (redirect) response, not on the CDN's.
    let req: http.ClientRequest | undefined
    const fail = (e: ModelDownloadError): void => {
      req?.destroy()
      reject(e)
    }
    const go = (url: URL, hop: number): void => {
      if (hop > MAX_REDIRECTS) return fail(new ModelDownloadError('redirects', 'Too many redirects'))
      if (!policy(url, hop)) return fail(new ModelDownloadError('host', `Download host not allowed: ${url.hostname}`))
      const lib = url.protocol === 'https:' ? https : http
      req = lib.get(url, { headers: { 'user-agent': 'MontageMaker-model-manager', accept: '*/*', 'accept-encoding': 'identity' }, signal }, (res) => {
        const status = res.statusCode ?? 0
        if (hop === 0 && url.hostname === 'huggingface.co') linkedEtag = String(res.headers['x-linked-etag'] ?? '')
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume()
          let next: URL
          try {
            next = new URL(res.headers.location, url)
          } catch {
            return fail(new ModelDownloadError('bad-url', 'Bad redirect target'))
          }
          return go(next, hop + 1)
        }
        if (status !== 200) {
          res.resume()
          return fail(new ModelDownloadError('http', `Server answered ${status}`))
        }
        resolve({ res, req: req!, linkedEtag })
      })
      req.setTimeout(idleMs, () => fail(new ModelDownloadError('network', 'Connection timed out')))
      req.on('error', (e) => {
        if (signal?.aborted) reject(new ModelDownloadError('cancelled', 'Cancelled'))
        else reject(e instanceof ModelDownloadError ? e : new ModelDownloadError('network', `Network error: ${(e as Error).message}`))
      })
    }
    go(start, 0)
  })
}

/**
 * Downloads one model file to `<dir>/<name>`: streams to `<name>.part`, hashes while streaming, checks size and
 * hash, then renames. Any failure or cancel deletes the `.part`. In pin mode returns a PinRecord, otherwise null.
 */
export async function downloadModelFile(entryId: string, opts: DownloadOptions): Promise<PinRecord | null> {
  const max = Math.max(1, opts.maxAttempts ?? MAX_DOWNLOAD_ATTEMPTS)
  for (let attempt = 1; ; attempt++) {
    try {
      return await downloadOnce(entryId, opts)
    } catch (err) {
      if (!(err instanceof ModelDownloadError) || !RETRYABLE.has(err.code) || opts.signal?.aborted) throw err
      const code = err.code
      if (attempt >= max) {
        throw new ModelDownloadError(
          code,
          `${(err as Error).message}. The download was damaged in transit ${max} times. Check for a VPN, proxy or antivirus that scans HTTPS traffic, then try again.`
        )
      }
      opts.onRetry?.(attempt, max, err as ModelDownloadError)
      if (opts.retryDelayMs !== 0) await new Promise((r) => setTimeout(r, opts.retryDelayMs ?? 2000))
      if (opts.signal?.aborted) throw new ModelDownloadError('cancelled', 'Cancelled')
    }
  }
}

/** One attempt (fresh `.part` each time: `cleanPartFiles` runs at the start). */
async function downloadOnce(entryId: string, opts: DownloadOptions): Promise<PinRecord | null> {
  const { dir, file, signal } = opts
  const pin = opts.pinMode === true
  if (!isSafeFileName(file.name)) throw new ModelDownloadError('bad-name', 'Unsafe file name')
  if (!pin && (!file.sha256 || !(file.size > 0))) throw new ModelDownloadError('unpinned', 'This model file has no pinned hash and cannot be installed')
  let url: URL
  try {
    url = new URL(file.url)
  } catch {
    throw new ModelDownloadError('bad-url', 'Bad URL')
  }
  if (pin && !opts.policy && !isPinnableUrl(file.url, opts.role)) throw new ModelDownloadError('pin', 'Only commit-pinned Hugging Face or GitHub release URLs can be pinned')
  if (signal?.aborted) throw new ModelDownloadError('cancelled', 'Cancelled')

  await mkdir(dir, { recursive: true })
  await cleanPartFiles(dir)
  const expected = file.size > 0 ? file.size : 0
  const cap = expected || MAX_MODEL_FILE_BYTES
  if (expected) {
    const free = await (opts.freeBytes ?? defaultFree)(dir)
    if (free < expected * 1.2) throw new ModelDownloadError('disk', `Not enough free disk space (need ${Math.ceil((expected * 1.2) / 1e6)} MB)`)
  }

  const final = path.join(dir, file.name)
  const part = `${final}.part`
  const { res, req, linkedEtag } = await open_(url, opts.policy ?? strictPolicy(opts.role), signal, opts.idleMs ?? 30000)
  const declared = Number(res.headers['content-length'] ?? 0)
  try {
    if (declared && declared > cap) throw new ModelDownloadError('size', 'File is larger than expected')
    if (declared && expected && declared !== expected) throw new ModelDownloadError('size', 'File size differs from the manifest')
    const hash = createHash('sha256')
    let got = 0
    const out = createWriteStream(part, { flags: 'wx' })
    const done = new Promise<void>((resolve, reject) => {
      out.on('error', reject)
      out.on('finish', resolve)
      res.on('error', (e) => reject(signal?.aborted ? new ModelDownloadError('cancelled', 'Cancelled') : new ModelDownloadError('network', `Network error: ${e.message}`)))
      res.on('aborted', () => reject(signal?.aborted ? new ModelDownloadError('cancelled', 'Cancelled') : new ModelDownloadError('network', 'Connection closed early')))
      signal?.addEventListener('abort', () => (req.destroy(), res.destroy()), { once: true })
      res.on('data', (chunk: Buffer) => {
        got += chunk.length
        if (got > cap) {
          reject(new ModelDownloadError('size', 'File is larger than expected'))
          req.destroy()
          out.destroy()
          return
        }
        hash.update(chunk)
        if (!out.write(chunk)) {
          res.pause()
          out.once('drain', () => res.resume())
        }
        opts.onProgress?.(got, expected || declared)
      })
      res.on('end', () => out.end())
    })
    await done
    if (signal?.aborted) throw new ModelDownloadError('cancelled', 'Cancelled')
    if (expected && got !== expected) throw new ModelDownloadError('size', 'Downloaded size differs from the manifest')
    if (!got) throw new ModelDownloadError('size', 'Empty download')
    const sha = hash.digest('hex')
    let record: PinRecord | null = null
    if (pin) {
      const etag = (linkedEtag || String(res.headers['x-linked-etag'] ?? '')).replace(/^W\//, '').replace(/"/g, '')
      // Plan 2.3 rule (b): for Hugging Face the computed hash must equal the file's own SHA-256 (x-linked-etag).
      // (GitHub release assets carry no such header on the download; their API digest is checked by the person copying the pin.)
      if (url.hostname === 'huggingface.co') {
        if (!/^[0-9a-f]{64}$/.test(etag)) throw new ModelDownloadError('pin', 'No x-linked-etag from Hugging Face; cannot cross-check the hash')
        if (etag !== sha) throw new ModelDownloadError('pin', 'Computed SHA-256 differs from the x-linked-etag')
      }
      if (file.sha256 && file.sha256 !== sha) throw new ModelDownloadError('hash', 'Downloaded hash differs from the manifest')
      record = { id: entryId, file: file.name, url: file.url, size: got, sha256: sha, etag }
    } else if (sha !== file.sha256) throw new ModelDownloadError('hash', 'Downloaded file does not match its pinned hash')
    await renameRetrying(part, final)
    return record
  } catch (err) {
    req.destroy()
    await new Promise((r) => setTimeout(r, 0))
    await rm(part, { force: true }).catch(() => {})
    throw err
  }
}

/** Installs every file of an entry (sequentially). */
export async function downloadModel(
  root: string,
  entry: ModelEntry,
  opts: Omit<DownloadOptions, 'dir' | 'file'> = {}
): Promise<PinRecord[]> {
  const dir = path.join(root, entry.id)
  const pins: PinRecord[] = []
  for (const file of entry.files) {
    const p = await downloadModelFile(entry.id, { ...opts, role: entry.role, dir, file })
    if (p) pins.push(p)
  }
  return pins
}

/** Writes a pin record for the task to copy into `models.ts` (dev pin runs only). */
export async function writePin(pinsDir: string, id: string, recs: PinRecord[]): Promise<string> {
  await mkdir(pinsDir, { recursive: true })
  if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(id)) throw new ModelDownloadError('bad-name', 'Bad model id')
  const out = path.join(pinsDir, `${id}.json`)
  await writeFile(out, JSON.stringify(recs, null, 2))
  return out
}
