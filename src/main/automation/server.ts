/**
 * Local automation transport (FEATURE-automation-api-phase1 cp2): a Windows named pipe (a Unix socket file elsewhere), never a TCP
 * port, so nothing is reachable from the network by construction. Each start draws a random pipe name and two random tokens
 * (read, edit) and writes them to `session.json` in a user-only data folder; a client needs that file. JSON lines, strict limits.
 */
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { appendFile } from 'node:fs/promises'
import net from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fail, MAX_LINE_BYTES, parseRequest, RateLimiter, type AutomationResponse } from '../../shared/automation/protocol'
import { handleRequest, type AuditEntry, type HandlerDeps, type SessionTokens } from './handler'

export interface ServerOptions {
  /** Folder for session.json and audit.log (the profile data folder's `automation` subfolder). Created if missing. */
  dir: string
  /** Everything except tokens/audit, which the server owns. */
  deps: Omit<HandlerDeps, 'tokens' | 'audit'>
  /** Test override for the pipe/socket path. */
  endpoint?: string
  /** Test override: make the session dir/file current-user-only and throw if that cannot be verified. */
  ownerOnly?: (dir: string, file: string | null) => void
  /** Test override for the connection limits (ms). */
  limits?: Partial<ConnectionLimits>
}

export interface ConnectionLimits {
  /** A connection must send a valid-token request within this time. */
  authMs: number
  /** A started line must complete within this time (stops trickle clients). */
  lineMs: number
  /** Idle time between completed requests. */
  idleMs: number
  /** Absolute connection lifetime. */
  lifetimeMs: number
}

export interface RunningServer {
  endpoint: string
  sessionFile: string
  auditFile: string
  tokens: SessionTokens
  /** Wait until every audit line queued so far is on disk. */
  flushAudit: () => Promise<void>
  close: () => Promise<void>
}

const AUDIT_MAX_BYTES = 1024 * 1024
/** Rotated audit files kept: audit.log plus audit.log.1 .. .5. */
const AUDIT_KEEP = 5
const MAX_CONNECTIONS = 4
/** Requests accepted but not yet answered, per connection. */
const MAX_PENDING_LINES = 32
/** Unsent response bytes allowed on one connection before it is dropped (a client that never reads). */
const MAX_WRITE_BACKLOG_BYTES = 256 * 1024
const DEFAULT_LIMITS: ConnectionLimits = { authMs: 5_000, lineMs: 5_000, idleMs: 60_000, lifetimeMs: 10 * 60_000 }

/** Trustees allowed in the session folder's ACL: the current user and SYSTEM (SDDL aliases included). */
export function aclTrusteesOk(sddl: string, userSid: string): boolean {
  const dacl = /D:(?:P|AI|AR)*((?:\([^()]*\))+)/.exec(sddl)?.[1] ?? ''
  const aces = [...dacl.matchAll(/\(([^()]*)\)/g)].map((m) => m[1]!.split(';'))
  if (aces.length === 0) return false
  const allowed = new Set([userSid.toUpperCase(), 'S-1-5-18', 'SY'])
  // Only allow ACEs; any deny/other ACE or any other trustee fails verification.
  return aces.every((f) => f[0] === 'A' && allowed.has((f[5] ?? '').toUpperCase()))
}

/** Absolute path to a Windows system tool, so a PATH entry (or Git's GNU whoami) can never stand in for it. */
export function system32(tool: string): string {
  return join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', tool)
}

function currentUserSid(): string {
  const out = execFileSync(system32('whoami.exe'), ['/user', '/fo', 'csv', '/nh'], { encoding: 'utf8', windowsHide: true })
  const sid = /(S-1-\d+(?:-\d+)+)/.exec(out)?.[1]
  if (!sid) throw new Error('cannot determine the current user SID')
  return sid
}

function icacls(args: string[]): void {
  execFileSync(system32('icacls.exe'), args, { stdio: 'ignore', windowsHide: true })
}

/** Windows: replace the ACL of `path` with current user + SYSTEM only (no inheritance), then read it back. POSIX: chmod. Throws if not verified. */
export function restrictToOwner(path: string, isDir: boolean, platform: string = process.platform): void {
  if (platform !== 'win32') {
    chmodSync(path, isDir ? 0o700 : 0o600)
    return
  }
  const sid = currentUserSid()
  const perm = isDir ? '(OI)(CI)(F)' : '(F)'
  // /reset drops stray explicit ACEs; /T (folders) also re-applies to existing children such as audit.log.
  icacls([path, '/reset'])
  icacls([path, '/inheritance:r', '/grant:r', `*${sid}:${perm}`, '/grant:r', `*S-1-5-18:${perm}`])
  const tmp = mkdtempSync(join(tmpdir(), 'mm-acl-'))
  try {
    const dump = join(tmp, 'acl.txt')
    icacls([path, '/save', dump])
    // icacls /save writes UTF-16LE SDDL.
    const sddl = readFileSync(dump).toString('utf16le').replace(/^﻿/, '')
    if (!aclTrusteesOk(sddl, sid)) throw new Error(`ACL of ${path} is not current-user-only`)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

function defaultOwnerOnly(dir: string, file: string | null): void {
  restrictToOwner(dir, true)
  // Existing children (audit.log, audit.log.1) keep their old ACL otherwise: re-apply to each.
  if (!file) for (const n of readdirSync(dir)) if (/^audit\.log(\.\d)?$/.test(n)) restrictToOwner(join(dir, n), false)
  if (file) restrictToOwner(file, false)
}

/**
 * Audit log: asynchronous appends (never blocks the pipe handler), size rotation keeping `AUDIT_KEEP` files, and coalescing of failures
 * from callers that never authenticated (at most one line per second per outcome, carrying how many were folded in), so a flood cannot
 * push earlier authenticated entries out of the rotated files.
 */
export class AuditLog {
  private queue: string[] = []
  private draining: Promise<void> | null = null
  private readonly folded = new Map<string, { last: number; skipped: number }>()

  private readonly file: string
  private readonly now: () => number

  constructor(file: string, now: () => number) {
    this.file = file
    this.now = now
  }

  write(e: AuditEntry): void {
    if (e.outcome !== 'ok' && !e.granted) {
      const st = this.folded.get(e.outcome) ?? { last: Number.NEGATIVE_INFINITY, skipped: 0 }
      this.folded.set(e.outcome, st)
      const t = this.now()
      if (t - st.last < 1000) {
        st.skipped++
        return
      }
      st.last = t
      const count = st.skipped
      st.skipped = 0
      this.push(count > 0 ? { ...e, count } : e)
      return
    }
    this.push(e)
  }

  private push(e: AuditEntry): void {
    this.queue.push(`${JSON.stringify(e)}\n`)
    this.schedule()
  }

  private schedule(): void {
    this.draining ??= this.drain().finally(() => {
      this.draining = null
      if (this.queue.length > 0) this.schedule()
    })
  }

  private async drain(): Promise<void> {
    try {
      // Yield once so a burst is written as one append.
      await Promise.resolve()
      const data = this.queue.splice(0).join('')
      if (!data) return
      if (existsSync(this.file) && statSync(this.file).size > AUDIT_MAX_BYTES) {
        for (let i = AUDIT_KEEP - 1; i >= 1; i--) if (existsSync(`${this.file}.${i}`)) renameSync(`${this.file}.${i}`, `${this.file}.${i + 1}`)
        renameSync(this.file, `${this.file}.1`)
      }
      await appendFile(this.file, data, { mode: 0o600 })
    } catch {
      // Auditing must never take the app down; a failed write is simply lost.
    }
  }

  /** Write folded-failure totals that were never followed by a logged line, then wait for the queue to empty. */
  async flush(): Promise<void> {
    for (const [outcome, st] of this.folded) {
      if (st.skipped > 0) {
        this.push({ t: new Date(this.now()).toISOString(), op: 'unknown', outcome: outcome as AuditEntry['outcome'], ...(st.skipped > 1 ? { count: st.skipped - 1 } : {}) })
        st.skipped = 0
      }
    }
    while (this.draining) await this.draining
  }
}

export function defaultEndpoint(dir: string, platform: string = process.platform): string {
  const nonce = randomBytes(8).toString('hex')
  return platform === 'win32' ? `\\\\.\\pipe\\mirage-automation-${nonce}` : join(dir, `automation-${nonce}.sock`)
}

export async function startAutomationServer(opts: ServerOptions): Promise<RunningServer> {
  const lim: ConnectionLimits = { ...DEFAULT_LIMITS, ...opts.limits }
  const ownerOnly = opts.ownerOnly ?? defaultOwnerOnly
  const tokens: SessionTokens = { read: randomBytes(32).toString('hex'), edit: randomBytes(32).toString('hex') }
  const endpoint = opts.endpoint ?? defaultEndpoint(opts.dir)
  const sessionFile = join(opts.dir, 'session.json')
  const auditFile = join(opts.dir, 'audit.log')
  const log = new AuditLog(auditFile, () => opts.deps.now())
  const deps: HandlerDeps = { ...opts.deps, tokens, audit: (e) => log.write(e) }
  // Lifecycle events (not tied to a token): start, connect, stop.
  const event = (op: 'start' | 'connect' | 'stop'): void => log.write({ t: new Date(deps.now()).toISOString(), op, outcome: 'ok' })

  // The tokens must never be readable by another account: lock the folder down first and refuse to start if that cannot be verified.
  mkdirSync(opts.dir, { recursive: true, mode: 0o700 })
  ownerOnly(opts.dir, null)
  // Only after the folder is ours: a leftover file from a crash holds dead tokens; 'wx' never reuses a file planted by someone else.
  rmSync(sessionFile, { force: true })
  writeFileSync(sessionFile, JSON.stringify({ version: 1, endpoint, pid: process.pid, tokens, started: new Date(deps.now()).toISOString() }), { mode: 0o600, flag: 'wx' })
  try {
    ownerOnly(opts.dir, sessionFile)
  } catch (e) {
    rmSync(sessionFile, { force: true })
    throw e
  }

  const sockets = new Set<net.Socket>()
  const server = net.createServer((sock) => {
    sockets.add(sock)
    event('connect')
    let pending = 0
    sock.setEncoding('utf8')
    const timers: NodeJS.Timeout[] = []
    const arm = (ms: number): NodeJS.Timeout => {
      const t = setTimeout(() => sock.destroy(), ms)
      t.unref()
      timers.push(t)
      return t
    }
    sock.once('close', () => {
      sockets.delete(sock)
      for (const t of timers) clearTimeout(t)
    })
    arm(lim.lifetimeMs)
    // No valid-token request in time: free the slot. After that the idle timer only restarts on completed requests.
    let authTimer: NodeJS.Timeout | null = arm(lim.authMs)
    let idleTimer: NodeJS.Timeout | null = null
    let lineTimer: NodeJS.Timeout | null = null
    const restartIdle = (): void => {
      if (idleTimer) clearTimeout(idleTimer)
      idleTimer = arm(lim.idleMs)
    }
    const limiter = new RateLimiter()
    let buf = ''
    let chain: Promise<void> = Promise.resolve()
    const send = (r: AutomationResponse): void => {
      if (sock.destroyed) return
      sock.write(`${JSON.stringify(r)}\n`)
      // A client that sends but never reads would otherwise grow this buffer without bound.
      if (sock.writableLength > MAX_WRITE_BACKLOG_BYTES) sock.destroy()
    }
    const onLine = (line: string): void => {
      if (pending >= MAX_PENDING_LINES) {
        deps.audit({ t: new Date(deps.now()).toISOString(), op: 'unknown', outcome: 'rate-limited' })
        sock.destroy()
        return
      }
      pending++
      chain = chain.then(async () => {
        pending--
        if (sock.destroyed) return
        if (!limiter.allow(deps.now())) {
          const parsedId = parseRequest(line)
          const id = parsedId.ok ? parsedId.request.id : parsedId.id
          deps.audit({ t: new Date(deps.now()).toISOString(), op: 'unknown', outcome: 'rate-limited' })
          send(fail(id, 'rate-limited', 'Too many requests'))
          return
        }
        const p = parseRequest(line)
        if (!p.ok) {
          deps.audit({ t: new Date(deps.now()).toISOString(), op: 'unknown', outcome: p.code })
          send(fail(p.id, p.code, p.message))
          return
        }
        try {
          const r = await handleRequest(p.request, deps)
          if (r.ok && authTimer) {
            clearTimeout(authTimer)
            authTimer = null
          }
          send(r)
        } catch {
          send(fail(p.request.id, 'unavailable', 'The request failed'))
        }
      })
    }
    sock.on('data', (chunk: string) => {
      buf += chunk
      let nl = buf.indexOf('\n')
      while (nl >= 0) {
        const line = buf.slice(0, nl).trim()
        buf = buf.slice(nl + 1)
        if (line) {
          restartIdle()
          onLine(line)
        }
        nl = buf.indexOf('\n')
      }
      // Per-line completion deadline: a partial line gets one fixed window from its first byte, never extended by more bytes.
      if (buf.length === 0) {
        if (lineTimer) clearTimeout(lineTimer)
        lineTimer = null
      } else if (!lineTimer) {
        lineTimer = arm(lim.lineMs)
      } else if (nl < 0 && buf.length > 0 && chunk.includes('\n')) {
        // A new partial line started after a completed one: restart its window.
        clearTimeout(lineTimer)
        lineTimer = arm(lim.lineMs)
      }
      // A line that never ends is an oversize request: answer once and hang up.
      if (Buffer.byteLength(buf, 'utf8') > MAX_LINE_BYTES) {
        deps.audit({ t: new Date(deps.now()).toISOString(), op: 'unknown', outcome: 'too-large' })
        send(fail('', 'too-large', 'Request is too large'))
        sock.destroy()
      }
    })
    sock.on('error', () => sock.destroy())
  })
  server.maxConnections = MAX_CONNECTIONS

  return new Promise((resolve, reject) => {
    server.once('error', (e) => {
      rmSync(sessionFile, { force: true })
      reject(e)
    })
    // No host argument and a path: a pipe/socket, never a TCP interface.
    server.listen(endpoint, () => {
      server.removeAllListeners('error')
      event('start')
      resolve({
        endpoint,
        sessionFile,
        auditFile,
        tokens,
        flushAudit: () => log.flush(),
        close: () =>
          new Promise<void>((done) => {
            rmSync(sessionFile, { force: true })
            event('stop')
            server.close(() => void log.flush().then(done))
            for (const s of sockets) s.destroy()
          })
      })
    })
  })
}
