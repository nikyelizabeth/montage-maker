/**
 * Supervisor for the native audio service (ADR docs/spec/2026-11-04-daw-engine-adr.md §4). Electron-free so tests can drive it.
 * - Starts lazily (`ensureStarted`), never at video-only startup; a missing or failing service never affects video features.
 * - Transport: a named pipe (Windows) / unix socket with a random per-launch name; the service connects to it.
 * - Handshake with a protocol version check, request/response with ids and timeouts, coalesced event push,
 *   health ping, restart with backoff (max N in M ms, then "unavailable"), clean shutdown (no orphan process).
 * - The service gets an explicit environment allow-list and constant arguments: no keys, tokens or secrets.
 * The renderer never sees any of this; `index.ts` relays only validated, guarded requests (status field only for now).
 */
import { spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import {
  FRAME_BINARY,
  FRAME_JSON,
  FrameReader,
  encodeFrame,
  MIN_PROTOCOL_VERSION,
  PROTOCOL_VERSION,
  encodeJson,
  parseJsonPayload,
  requiredVersion,
  sweepRequestMs,
  validateIncoming,
  type AudioEvent,
  type AudioReply,
  type AudioRequest
} from '../shared/audioProtocol'

export type EngineStatus = 'idle' | 'starting' | 'ready' | 'restarting' | 'unavailable' | 'stopped'

export interface AudioServiceOptions {
  /** Executable of the service. Comes from the app resources or a test fixture, never from user input. */
  command: string
  /** Constant arguments placed before `--pipe <name>`. */
  args?: string[]
  /** Environment variable names copied from the parent (explicit allow-list). */
  envAllow?: string[]
  /** Extra constant variables (tests only). */
  envExtra?: Record<string, string>
  /**
   * true = the SERVICE creates the pipe (with an explicit current-user-only DACL) and main connects to it: the real native
   * service. false/absent = main creates the pipe and the service connects (the Node test stub only; Node cannot set a DACL).
   */
  serviceCreatesPipe?: boolean
  startTimeoutMs?: number
  requestTimeoutMs?: number
  /**
   * Deadline for `listDevices`. WASAPI enumeration constructs every endpoint on the service's request thread: measured 1.6-2.3 s
   * idle on the dev PC (two endpoints ~0.5 s each), so the 3 s default deadline had no margin under load (FIX-QA-1.6.9c). A real
   * hang is still caught by the ping watchdog (pingTimeoutMs), which restarts the service; this only bounds a slow reply.
   */
  enumerationTimeoutMs?: number
  pingIntervalMs?: number
  pingTimeoutMs?: number
  backoffBaseMs?: number
  maxRestarts?: number
  restartWindowMs?: number
  eventCoalesceMs?: number
  onStatus?: (status: EngineStatus, info: { restarted: boolean }) => void
  onEvent?: (e: AudioEvent) => void
  /** Called just before each process spawn (test-only spawn counter; unset in normal builds). */
  onSpawn?: () => void
}

const DEFAULT_ENV_ALLOW = ['SystemRoot', 'PATH', 'TEMP', 'TMP']

type Pending = { resolve: (r: AudioReply) => void; timer: NodeJS.Timeout }

export class AudioService {
  private o: Required<Omit<AudioServiceOptions, 'onStatus' | 'onEvent' | 'envExtra' | 'onSpawn'>> & Pick<AudioServiceOptions, 'onStatus' | 'onEvent' | 'envExtra' | 'onSpawn'>
  private state: EngineStatus = 'idle'
  private child: ChildProcess | null = null
  private server: net.Server | null = null
  private sock: net.Socket | null = null
  private nextId = 1
  private pending = new Map<number, Pending>()
  private restarts: number[] = []
  private restartedOnce = false
  private pingTimer: NodeJS.Timeout | null = null
  private restartTimer: NodeJS.Timeout | null = null
  private startWaiters: ((ok: boolean) => void)[] = []
  private coalesced = new Map<string, AudioEvent>()
  private coalesceTimer: NodeJS.Timeout | null = null
  /** Generation counter: callbacks from an earlier launch are ignored. */
  private gen = 0
  private version = 1
  /** listDevices requests in flight (pings are deferred meanwhile). */
  private enumerating = 0

  constructor(options: AudioServiceOptions) {
    this.o = {
      args: [],
      serviceCreatesPipe: false,
      envAllow: DEFAULT_ENV_ALLOW,
      startTimeoutMs: 5000,
      requestTimeoutMs: 3000,
      enumerationTimeoutMs: 15000,
      pingIntervalMs: 2000,
      pingTimeoutMs: 1500,
      backoffBaseMs: 200,
      maxRestarts: 3,
      restartWindowMs: 30000,
      eventCoalesceMs: 33,
      ...options
    }
  }

  get status(): EngineStatus {
    return this.state
  }

  /** Process id of the running service (for tests and diagnostics). */
  get pid(): number | undefined {
    return this.child?.pid
  }

  private readyListeners: ((restarted: boolean) => void)[] = []
  private eventListeners: ((e: AudioEvent) => void)[] = []

  /** Called each time the service becomes ready (first start and after every restart), before `ensureStarted` waiters resolve. */
  addReadyListener(fn: (restarted: boolean) => void): () => void {
    this.readyListeners.push(fn)
    return () => { this.readyListeners = this.readyListeners.filter(listener => listener !== fn) }
  }

  /** Called for each coalesced event, in addition to the `onEvent` option. */
  addEventListener(fn: (e: AudioEvent) => void): void {
    this.eventListeners.push(fn)
  }

  /** Starts the service if it is not running. Resolves true when it is ready, false when unavailable or stopped. */
  ensureStarted(): Promise<boolean> {
    if (this.state === 'ready') return Promise.resolve(true)
    if (this.state === 'unavailable' || this.state === 'stopped') return Promise.resolve(false)
    const p = new Promise<boolean>((res) => this.startWaiters.push(res))
    if (this.state === 'idle') this.launch()
    return p
  }

  /** Sends a request; resolves with the reply, or an error reply on timeout/disconnect. Never rejects. */
  request(req: DistributiveOmit<AudioRequest, 'id'>): Promise<AudioReply> {
    const sock = this.sock
    if (!sock || this.state !== 'ready') return Promise.resolve({ type: 'reply', id: 0, ok: false, error: 'engine not ready' })
    const need = requiredVersion(req.type, req as unknown as Record<string, unknown>) // DAW-E3b: field-level protocol 14
    if (need > this.version) return Promise.resolve({ type: 'reply', id: 0, ok: false, error: `needs protocol ${need}` })
    // Requests that legitimately hold the service's single request thread for seconds: device enumeration, and the room
    // sweep (it plays and records for sweep + tail before replying). Pings pause meanwhile so they are not taken for a hang.
    const slowMs = req.type === 'listDevices' ? this.o.enumerationTimeoutMs : req.type === 'measureSweep' && req.offset === undefined ? sweepRequestMs(req) : 0
    if (slowMs === 0) return this.send(sock, req)
    this.enumerating++
    return this.send(sock, req, Math.max(slowMs, this.o.requestTimeoutMs)).finally(() => {
      this.enumerating--
    })
  }

  /**
   * Sends one binary PCM frame (a clip chunk from `encodeClipChunk`, protocol v3). Frames are processed in order with the JSON
   * requests, so a later request's reply proves the chunk was stored. False when not ready or the session speaks protocol < 3.
   * The service answers each chunk with a `clipAck` event (credit for the stream's CreditWindow).
   */
  sendBinary(payload: Uint8Array): boolean {
    const sock = this.sock
    if (!sock || this.state !== 'ready' || this.version < 3) return false
    try {
      sock.write(encodeFrame(FRAME_BINARY, payload))
      return true
    } catch {
      return false
    }
  }

  /** Protocol version agreed in the last handshake (1 until ready). */
  get protocolVersion(): number {
    return this.version
  }

  /** Clean shutdown: asks the service to exit, then kills it if it does not. Safe at any state, including while starting. */
  async stop(): Promise<void> {
    if (this.state === 'stopped') return
    const child = this.child
    const wasReady = this.state === 'ready' && this.sock
    if (wasReady) await this.send(this.sock!, { type: 'shutdown' }, 800)
    this.setState('stopped')
    this.teardown(true)
    if (child) await this.waitExit(child, 1000)
    this.settleWaiters(false)
  }

  // ---- internals ----

  private pipeName(): string {
    const id = randomBytes(12).toString('hex')
    return process.platform === 'win32' ? `\\\\.\\pipe\\mm-audio-${id}` : path.join(os.tmpdir(), `mm-audio-${id}.sock`)
  }

  private env(): NodeJS.ProcessEnv {
    const env: NodeJS.ProcessEnv = {}
    for (const k of this.o.envAllow) if (process.env[k] !== undefined) env[k] = process.env[k]
    return { ...env, ...this.o.envExtra }
  }

  private setState(s: EngineStatus, restarted = false): void {
    if (this.state === s) return
    this.state = s
    this.o.onStatus?.(s, { restarted })
  }

  private launch(): void {
    const gen = ++this.gen
    this.setState(this.restartedOnce ? 'restarting' : 'starting')
    const name = this.pipeName()
    let connected = false
    const startTimer = setTimeout(() => {
      if (gen === this.gen && !connected) this.fail(gen)
    }, this.o.startTimeoutMs)
    if (this.o.serviceCreatesPipe) return this.launchAsClient(gen, name, startTimer)
    const server = net.createServer({ allowHalfOpen: false })
    this.server = server
    server.on('error', () => {
      if (gen === this.gen) this.fail(gen)
    })
    server.on('connection', (sock) => {
      if (gen !== this.gen || connected) return sock.destroy()
      connected = true
      server.close()
      this.sock = sock
      this.attach(gen, sock, startTimer)
    })
    server.listen(name, () => {
      if (gen !== this.gen) return
      let child: ChildProcess
      try {
        this.o.onSpawn?.()
        child = spawn(this.o.command, [...this.o.args, '--pipe', name], { env: this.env(), stdio: 'ignore', windowsHide: true, shell: false })
      } catch {
        return this.fail(gen)
      }
      this.child = child
      child.on('error', () => {
        if (gen === this.gen) this.fail(gen)
      })
      child.on('exit', () => {
        if (gen === this.gen) this.fail(gen)
      })
    })
  }

  /**
   * Real service: it creates the pipe (current-user-only DACL, no remote clients, one instance) and exits if nobody connects
   * within its own deadline. We spawn it, then connect, retrying while the pipe does not exist yet.
   */
  private launchAsClient(gen: number, name: string, startTimer: NodeJS.Timeout): void {
    let child: ChildProcess
    try {
      this.o.onSpawn?.()
      child = spawn(this.o.command, [...this.o.args, '--pipe', name], { env: this.env(), stdio: 'ignore', windowsHide: true, shell: false })
    } catch {
      return this.fail(gen)
    }
    this.child = child
    child.on('error', () => {
      if (gen === this.gen) this.fail(gen)
    })
    child.on('exit', () => {
      if (gen === this.gen) this.fail(gen)
    })
    const tryConnect = (): void => {
      if (gen !== this.gen) return
      const sock = net.connect(name)
      sock.once('connect', () => {
        if (gen !== this.gen) return sock.destroy()
        this.sock = sock
        this.attach(gen, sock, startTimer)
      })
      sock.once('error', () => {
        sock.destroy()
        if (gen === this.gen) setTimeout(tryConnect, 25)
      })
    }
    tryConnect()
  }

  private attach(gen: number, sock: net.Socket, startTimer: NodeJS.Timeout): void {
    const reader = new FrameReader()
    sock.on('data', (chunk: Buffer) => {
      if (gen !== this.gen) return
      for (const f of reader.push(chunk)) if (f.type === FRAME_JSON) this.onJson(f.payload)
      if (reader.error) this.fail(gen)
    })
    sock.on('close', () => {
      if (gen === this.gen) this.fail(gen)
    })
    sock.on('error', () => {})
    void this.send(sock, { type: 'hello', version: PROTOCOL_VERSION }, this.o.startTimeoutMs).then((r) => {
      clearTimeout(startTimer)
      if (gen !== this.gen) return
      if (!r.ok) return this.fail(gen)
      const v = r.result['version']
      // Older service builds answer 1; a newer one never answers above what we offered. Anything else: wrong build, retrying cannot help.
      if (typeof v !== 'number' || !Number.isInteger(v) || v < MIN_PROTOCOL_VERSION || v > PROTOCOL_VERSION) return this.fail(gen, true)
      this.version = v
      this.setState('ready', this.restartedOnce)
      for (const fn of this.readyListeners) {
        try {
          fn(this.restartedOnce)
        } catch {
          /* a listener must never break the supervisor */
        }
      }
      this.settleWaiters(true)
      this.schedulePing(gen)
    })
  }

  private onJson(payload: Uint8Array): void {
    const parsed = parseJsonPayload(payload)
    if (!parsed.ok) return
    const m = validateIncoming(parsed.value)
    if (!m.ok) return
    if (m.value.type === 'reply') {
      const p = this.pending.get(m.value.id)
      if (!p) return
      clearTimeout(p.timer)
      this.pending.delete(m.value.id)
      p.resolve(m.value)
    } else {
      // clipAck is the credit return of a clip stream (B7c note): every ack must arrive, so it is never coalesced.
      // DAW-E3a2: every pluginSlot state change (crashed, then restarted) must arrive too.
      // DAW-E6-3: every pdcChanged must arrive (a duringRecording notice must not be replaced by a later re-plan).
      // R12b: every streamNeed is a distinct block ask of a streamed sampler sample; a dropped one would only time out.
      if (m.value.name === 'clipAck' || m.value.name === 'pluginSlot' || m.value.name === 'pdcChanged' || m.value.name === 'streamNeed') {
        this.o.onEvent?.(m.value)
        for (const fn of this.eventListeners) fn(m.value)
        return
      }
      // Latest value per event name wins; flushed at a fixed cadence.
      this.coalesced.set(m.value.name, m.value)
      this.coalesceTimer ??= setTimeout(() => {
        this.coalesceTimer = null
        const events = [...this.coalesced.values()]
        this.coalesced.clear()
        for (const e of events) {
          this.o.onEvent?.(e)
          for (const fn of this.eventListeners) fn(e)
        }
      }, this.o.eventCoalesceMs)
    }
  }

  private send(sock: net.Socket, req: DistributiveOmit<AudioRequest, 'id'>, timeoutMs = this.o.requestTimeoutMs): Promise<AudioReply> {
    const id = this.nextId++
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        resolve({ type: 'reply', id, ok: false, error: 'timeout' })
      }, timeoutMs)
      this.pending.set(id, { resolve, timer })
      try {
        sock.write(encodeJson({ ...req, id } as AudioRequest))
      } catch {
        clearTimeout(timer)
        this.pending.delete(id)
        resolve({ type: 'reply', id, ok: false, error: 'write failed' })
      }
    })
  }

  private schedulePing(gen: number): void {
    this.pingTimer = setTimeout(async () => {
      const sock = this.sock
      if (gen !== this.gen || !sock) return
      // The service has one request thread: a ping would queue behind a slow enumeration and be mistaken for a hang.
      // A truly hung service is caught by the enumeration deadline, then by the next ping.
      if (this.enumerating > 0) return this.schedulePing(gen)
      const r = await this.send(sock, { type: 'ping' }, this.o.pingTimeoutMs)
      if (gen !== this.gen) return
      if (!r.ok) return this.fail(gen)
      this.schedulePing(gen)
    }, this.o.pingIntervalMs)
  }

  /** The service died, hung, spoke badly or never connected: kill it and restart with backoff, or give up. */
  private fail(gen: number, noRetry = false): void {
    if (gen !== this.gen || this.state === 'stopped') return
    this.teardown(true)
    const now = Date.now()
    this.restarts = this.restarts.filter((t) => now - t < this.o.restartWindowMs)
    if (noRetry || this.restarts.length >= this.o.maxRestarts) {
      this.setState('unavailable')
      this.settleWaiters(false)
      return
    }
    const delay = this.o.backoffBaseMs * 2 ** this.restarts.length
    this.restarts.push(now)
    this.restartedOnce = true
    this.setState('restarting')
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null
      if (this.state === 'restarting') this.launch()
    }, delay)
  }

  private teardown(kill: boolean): void {
    this.gen++
    for (const t of [this.pingTimer, this.restartTimer, this.coalesceTimer]) if (t) clearTimeout(t)
    this.pingTimer = this.restartTimer = this.coalesceTimer = null
    this.coalesced.clear()
    for (const [, p] of this.pending) {
      clearTimeout(p.timer)
      p.resolve({ type: 'reply', id: 0, ok: false, error: 'engine stopped' })
    }
    this.pending.clear()
    this.sock?.destroy()
    this.sock = null
    this.server?.close()
    this.server = null
    if (kill && this.child) this.child.kill()
    if (!kill) return
    this.child = null
  }

  private waitExit(child: ChildProcess, ms: number): Promise<void> {
    return new Promise((res) => {
      if (child.exitCode !== null || child.signalCode !== null) return res()
      const t = setTimeout(() => {
        child.kill('SIGKILL')
        res()
      }, ms)
      child.once('exit', () => {
        clearTimeout(t)
        res()
      })
    })
  }

  private settleWaiters(ok: boolean): void {
    const w = this.startWaiters
    this.startWaiters = []
    for (const fn of w) fn(ok)
  }
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never

let shared: AudioService | null = null
/** The app's one service, created on first use (a music workspace, behind the `musicStudio` flag). Never called at video-only startup. */
export function getAudioService(make: () => AudioServiceOptions): AudioService {
  return (shared ??= new AudioService(make()))
}
/** Status for later UI tasks; 'idle' when the service was never started. */
export const audioServiceStatus = (): EngineStatus => shared?.status ?? 'idle'
/** Quit, lock and logout: stops the service if one exists (no-op otherwise) and forgets it so the next unlock starts fresh. */
export async function stopAudioService(): Promise<void> {
  const s = shared
  shared = null
  await s?.stop().catch(() => {})
}

/** Dev build output of `npm run build:native`. */
export const devServiceBinaryPath = (repoRoot: string): string =>
  path.join(repoRoot, 'native', 'audio-service', 'build', 'Release', process.platform === 'win32' ? 'mm-audio-service.exe' : 'mm-audio-service')

/**
 * Options for the real native service, or null when the binary is absent (the app then runs without audio; video is unaffected).
 * The stub fixture is never returned from here: it exists only in tests that say so.
 */
export function nativeServiceOptions(candidates: string[], exists: (p: string) => boolean): AudioServiceOptions | null {
  const command = candidates.find(exists)
  return command ? { command, args: ['--headless'], serviceCreatesPipe: true } : null
}

/** Path of the service binary inside the packaged app (electron-builder `extraResources`, see docs/DAW-AUDIO-SERVICE.md). */
export function serviceBinaryPath(resourcesPath: string): string {
  return path.join(resourcesPath, 'audio-service', process.platform === 'win32' ? 'mm-audio-service.exe' : 'mm-audio-service')
}
