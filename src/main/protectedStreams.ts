import { randomBytes } from 'node:crypto'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { EncryptedReader } from './chunked'

/**
 * Serves decrypted bytes of encrypted Library items to FFmpeg/ffprobe over a loopback HTTP endpoint,
 * so no plaintext copy of a protected item exists on disk (design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.1, 3.4).
 *
 * - Bound to 127.0.0.1 on an ephemeral port, only while at least one stream is open.
 * - One random 192-bit token per input, in the URL path. A wrong or revoked token gets 404.
 * - Locking a domain revokes its streams synchronously: open readers are closed (a key wipe alone does
 *   not stop a reader, it holds a derived file key) and in-flight responses are destroyed.
 * - FFmpeg exits 0 after a cut-off HTTP read, so the lease reports `revoked()` and the job runner
 *   must fail the job and drop its output by itself.
 *
 * Thread: main-process control code only. Sizes and offsets are plaintext bytes.
 */

export interface StreamLease {
  /** `http://127.0.0.1:<port>/<token>[.ext]` for `-i`. */
  url: string
  /** True once the stream was revoked by a lock or by `release()`. */
  revoked: () => boolean
  /** Ends the stream (idempotent). */
  release: () => void
}

interface Stream {
  token: string
  domain: string
  reader: EncryptedReader
  revoked: boolean
  responses: Set<ServerResponse>
}

const SLICE = 1 << 20
const PATH = /^\/([0-9a-f]{48})(\.[a-z0-9]{1,8})?$/

export class ProtectedStreamRegistry {
  private streams = new Map<string, Stream>()
  private server: Server | null = null
  private starting: Promise<number> | null = null
  /** Plaintext bytes written to clients since start (tests and diagnostics). */
  bytesServed = 0

  private openReader: (file: string) => Promise<EncryptedReader>

  constructor(openReader: (file: string) => Promise<EncryptedReader>) {
    this.openReader = openReader
  }

  get active(): number {
    return this.streams.size
  }

  /** The port while the server is listening, else null. */
  get port(): number | null {
    return this.server ? (this.server.address() as AddressInfo | null)?.port ?? null : null
  }

  async issue(file: string, domain: string, ext = ''): Promise<StreamLease> {
    const reader = await this.openReader(file)
    const s: Stream = { token: randomBytes(24).toString('hex'), domain, reader, revoked: false, responses: new Set() }
    this.streams.set(s.token, s)
    let port: number
    try {
      port = await this.listen()
    } catch (err) {
      this.drop(s)
      throw err
    }
    // A lock may have arrived while the server was starting.
    if (s.revoked) throw new Error('This item is in a locked protected folder. Unlock it in the Library first.')
    const suffix = /^\.[a-z0-9]{1,8}$/i.test(ext) ? ext.toLowerCase() : ''
    return { url: `http://127.0.0.1:${port}/${s.token}${suffix}`, revoked: () => s.revoked, release: () => this.drop(s) }
  }

  /** Locking an area: every stream of it stops serving before the key is wiped. */
  revokeDomain(domain: string): void {
    for (const s of [...this.streams.values()]) if (s.domain === domain) this.drop(s)
  }

  revokeAll(): void {
    for (const s of [...this.streams.values()]) this.drop(s)
  }

  private drop(s: Stream): void {
    if (s.revoked && !this.streams.has(s.token)) return
    s.revoked = true
    this.streams.delete(s.token)
    for (const r of s.responses) r.destroy()
    s.responses.clear()
    void s.reader.close()
    if (!this.streams.size) this.stop()
  }

  private stop(): void {
    const srv = this.server
    this.server = null
    this.starting = null
    if (!srv) return
    srv.close()
    srv.closeAllConnections()
  }

  private listen(): Promise<number> {
    if (this.server?.listening) return Promise.resolve((this.server.address() as AddressInfo).port)
    if (this.starting) return this.starting
    const srv = createServer((req, res) => void this.handle(req, res))
    this.server = srv
    const p = new Promise<number>((resolve, reject) => {
      srv.once('error', reject)
      srv.listen(0, '127.0.0.1', () => resolve((srv.address() as AddressInfo).port))
    })
    this.starting = p
    p.catch(() => {
      if (this.server === srv) this.server = null
      if (this.starting === p) this.starting = null
    })
    return p
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const m = PATH.exec((req.url ?? '').split('?')[0])
    const s = m ? this.streams.get(m[1]) : undefined
    // The Host header must name the loopback address we bound (DNS-rebinding guard).
    const host = req.headers.host ?? ''
    if (!s || s.revoked || !/^127\.0\.0\.1(:\d+)?$/.test(host) || (req.method !== 'GET' && req.method !== 'HEAD')) {
      res.writeHead(404).end()
      return
    }
    const size = s.reader.size
    let start = 0
    let end = size - 1
    const range = req.headers.range
    let partial = false
    if (range) {
      const r = /^bytes=(\d*)-(\d*)$/.exec(range)
      if (!r || (r[1] === '' && r[2] === '')) return void res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end()
      if (r[1] === '') {
        start = Math.max(0, size - Number(r[2]))
      } else {
        start = Number(r[1])
        if (r[2] !== '') end = Math.min(end, Number(r[2]))
      }
      if (start >= size || start > end) return void res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end()
      partial = true
    }
    const length = size === 0 ? 0 : end - start + 1
    res.writeHead(partial ? 206 : 200, {
      'Accept-Ranges': 'bytes',
      'Content-Length': length,
      'Content-Type': 'application/octet-stream',
      'Cache-Control': 'no-store',
      ...(partial ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {})
    })
    if (req.method === 'HEAD' || length === 0) return void res.end()
    s.responses.add(res)
    res.once('close', () => s.responses.delete(res))
    try {
      for (let at = start; at <= end && !res.destroyed; at += SLICE) {
        if (s.revoked) throw new Error('revoked')
        const data = await s.reader.read(at, Math.min(end, at + SLICE - 1))
        // Re-check after the await: a lock during the read must not let these bytes out.
        if (s.revoked || res.destroyed) throw new Error('revoked')
        this.bytesServed += data.length
        if (!res.write(data)) {
          // Whichever of drain/close fires first removes the other listener, so a long response does not
          // pile up one close listener per slice (MaxListenersExceededWarning).
          await new Promise<void>((ok) => {
            const done = (): void => {
              res.off('drain', done)
              res.off('close', done)
              ok()
            }
            res.once('drain', done)
            res.once('close', done)
          })
        }
      }
      if (!res.destroyed) res.end()
    } catch {
      // Cut the connection (not a clean end): the reader is closed or the data failed its check.
      res.destroy()
    }
  }
}
