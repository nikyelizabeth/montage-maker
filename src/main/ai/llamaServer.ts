// llama.cpp `llama-server` manager (AI plan 2.2, task L1a). Pure Node: process spawning, ports and the clock are
// injected, so tests drive it with a fake child. Only main talks to the server; the key goes in the environment,
// never in argv (other local processes can read argv); stdout/stderr are discarded (the server can log prompts).
import { randomBytes } from 'node:crypto'
import { spawn as nodeSpawn } from 'node:child_process'
import net from 'node:net'
import { helperSpawn } from '../helperSpawn'
import path from 'node:path'
import { verifyModelFile } from '../models/download'
import { extractZip, verifyExtracted } from './zipExtract'
import { LLAMA_RUNTIME_IDS, LLAMA_SERVER_EXE, LLM_MODEL_ID, type LlamaVariant, type ModelEntry } from '../../shared/models'

export const LLAMA_CONTEXT = 8192
export const IDLE_EXIT_MS = 120_000
export const START_TIMEOUT_MS = 180_000

export interface LlamaArgsInput {
  modelPath: string
  port: number
  variant: LlamaVariant
  context?: number
}

/**
 * Command-line arguments. Loopback only, no web UI, no logging, one slot, no slot saving and no `--path` (nothing on disk
 * is served), no `--api-key` (the key travels in LLAMA_API_KEY). GPU layers: all of them on Vulkan, none on the CPU build.
 */
export function buildLlamaArgs(i: LlamaArgsInput): string[] {
  if (!Number.isInteger(i.port) || i.port < 1024 || i.port > 65535) throw new Error('Bad port')
  return [
    '--host', '127.0.0.1',
    '--port', String(i.port),
    '-m', i.modelPath,
    '-c', String(i.context ?? LLAMA_CONTEXT),
    '-np', '1',
    '-ngl', i.variant === 'vulkan' ? '99' : '0',
    '--no-webui',
    '--log-disable'
  ]
}

/** Minimal environment for the child: system folders, the key, nothing from the app's environment. */
export function buildLlamaEnv(parent: NodeJS.ProcessEnv, key: string, dir: string): NodeJS.ProcessEnv {
  const sysRoot = parent['SystemRoot'] ?? parent['SYSTEMROOT'] ?? 'C:\\Windows'
  const tmp = parent['TEMP'] ?? parent['TMP'] ?? path.join(sysRoot, 'Temp')
  return {
    SystemRoot: sysRoot,
    windir: sysRoot,
    TEMP: tmp,
    TMP: tmp,
    PATH: `${dir};${path.join(sysRoot, 'System32')}`,
    LLAMA_API_KEY: key
  }
}

/** Parent-exit watchdog: a tiny Node script run with ELECTRON_RUN_AS_NODE. Kills the child when the parent is gone. */
export const WATCHDOG_SOURCE = `
const a = process.env.MM_HELPER_ARGV ? JSON.parse(process.env.MM_HELPER_ARGV) : process.argv.slice(1)
const parent = Number(a[0]), child = Number(a[1]), every = Number(a[2]) || 1500
const alive = (pid) => { try { process.kill(pid, 0); return true } catch (e) { return e && e.code === 'EPERM' } }
setInterval(() => {
  if (!alive(child)) process.exit(0)
  if (!alive(parent)) { try { process.kill(child) } catch {} process.exit(0) }
}, every)
`

export interface ChildLike {
  pid?: number
  kill(): boolean
  once(ev: 'exit', cb: () => void): unknown
  once(ev: 'error', cb: (e: Error) => void): unknown
  unref?(): void
}

export interface SpawnOptions {
  cwd: string
  env: NodeJS.ProcessEnv
}

export interface Prepared {
  exe: string
  dir: string
  modelPath: string
  variant: LlamaVariant
}

export interface LlamaServerDeps {
  /** Verifies and unpacks the runtime and verifies the model; throws a readable Error when something is missing or changed. */
  prepare: () => Promise<Prepared>
  spawn?: (exe: string, args: string[], opts: SpawnOptions) => ChildLike
  /** Starts the parent-exit watchdog for a child pid; returns a handle that is killed on stop. Optional in tests. */
  watchdog?: (childPid: number) => ChildLike | null
  freePort?: () => Promise<number>
  health?: (port: number) => Promise<boolean>
  /** Decoy sessions and the locked state refuse to start. */
  blocked?: () => boolean
  onEvent?: (kind: 'assistant-start' | 'assistant-end') => void
  idleMs?: number
  startTimeoutMs?: number
  pollMs?: number
  env?: NodeJS.ProcessEnv
  now?: () => number
}

export interface LlamaEndpoint {
  baseUrl: string
  /** Bearer key for every request. */
  key: string
}

export class LlamaError extends Error {
  readonly code: 'blocked' | 'prepare' | 'spawn' | 'exited' | 'timeout' | 'stopped'
  constructor(code: LlamaError['code'], message: string) {
    super(message)
    this.code = code
  }
}

export async function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = net.createServer()
    s.once('error', reject)
    s.listen(0, '127.0.0.1', () => {
      const port = (s.address() as net.AddressInfo).port
      s.close(() => resolve(port))
    })
  })
}

async function defaultHealth(port: number): Promise<boolean> {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(2000) })
    return r.status === 200
  } catch {
    return false
  }
}

function defaultSpawn(exe: string, args: string[], opts: SpawnOptions): ChildLike {
  return nodeSpawn(exe, args, { cwd: opts.cwd, env: opts.env, windowsHide: true, stdio: 'ignore', shell: false })
}

/** Starts the watchdog with the app's own executable in plain-Node mode. */
export function defaultWatchdog(childPid: number, parentPid: number = process.pid, everyMs = 1500): ChildLike {
  const sysRoot = process.env['SystemRoot'] ?? 'C:\\Windows'
  const h = helperSpawn('watchdog', WATCHDOG_SOURCE, [String(parentPid), String(childPid), String(everyMs)])
  return nodeSpawn(process.execPath, h.args, {
    env: { ...h.env, SystemRoot: sysRoot },
    windowsHide: true,
    stdio: 'ignore',
    shell: false
  })
}

type State = 'stopped' | 'starting' | 'running'

export class LlamaServer {
  private state: State = 'stopped'
  private child: ChildLike | null = null
  private wd: ChildLike | null = null
  private endpoint_: LlamaEndpoint | null = null
  private starting: Promise<LlamaEndpoint> | null = null
  private idleTimer: ReturnType<typeof setTimeout> | null = null
  private generation = 0
  private readonly d: LlamaServerDeps

  constructor(deps: LlamaServerDeps) {
    this.d = deps
  }

  get running(): boolean {
    return this.state === 'running'
  }

  /**
   * Live endpoint when the built-in server is running; null when stopped/starting.
   * Discovery (LA-1) may read this without starting the process — never starts or touches idle timers.
   */
  get endpoint(): LlamaEndpoint | null {
    return this.state === 'running' ? this.endpoint_ : null
  }

  /** Starts the server if needed (one start at a time) and returns the endpoint. Refreshes the idle timer. */
  start(): Promise<LlamaEndpoint> {
    if (this.d.blocked?.()) return Promise.reject(new LlamaError('blocked', 'The assistant is not available right now.'))
    if (this.state === 'running' && this.endpoint_) {
      this.touch()
      return Promise.resolve(this.endpoint_)
    }
    this.starting ??= this.doStart().finally(() => {
      this.starting = null
    })
    return this.starting
  }

  /** Marks activity: the server exits 120 s after the last call. */
  touch(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer)
    this.idleTimer = setTimeout(() => void this.stop(), this.d.idleMs ?? IDLE_EXIT_MS)
    this.idleTimer.unref?.()
  }

  private async doStart(): Promise<LlamaEndpoint> {
    const gen = ++this.generation
    this.state = 'starting'
    const fail = async (err: LlamaError): Promise<never> => {
      if (gen === this.generation) await this.killNow()
      throw err
    }
    let prep: Prepared
    try {
      prep = await this.d.prepare()
    } catch (e) {
      this.state = 'stopped'
      throw new LlamaError('prepare', (e as Error).message || 'The assistant files could not be verified.')
    }
    if (gen !== this.generation || this.d.blocked?.()) {
      this.state = 'stopped'
      throw new LlamaError('stopped', 'Stopped before it started.')
    }
    const key = randomBytes(24).toString('hex')
    const port = await (this.d.freePort ?? findFreePort)()
    // A lock or stop may have landed while the port was being chosen: never spawn after it.
    if (gen !== this.generation || this.d.blocked?.()) {
      if (gen === this.generation) this.state = 'stopped'
      throw new LlamaError('stopped', 'Stopped before it started.')
    }
    const env = buildLlamaEnv(this.d.env ?? process.env, key, prep.dir)
    let child: ChildLike
    try {
      child = (this.d.spawn ?? defaultSpawn)(prep.exe, buildLlamaArgs({ modelPath: prep.modelPath, port, variant: prep.variant }), { cwd: prep.dir, env })
    } catch (e) {
      this.state = 'stopped'
      throw new LlamaError('spawn', `Could not start the assistant: ${(e as Error).message}`)
    }
    this.child = child
    let exited = false
    child.once('exit', () => {
      exited = true
      if (this.child === child) void this.afterExit()
    })
    child.once('error', () => {
      exited = true
      if (this.child === child) void this.afterExit()
    })
    if (child.pid && this.d.watchdog) this.wd = this.d.watchdog(child.pid)
    this.d.onEvent?.('assistant-start')

    const deadline = (this.d.now ?? Date.now)() + (this.d.startTimeoutMs ?? START_TIMEOUT_MS)
    const poll = this.d.pollMs ?? 250
    for (;;) {
      if (gen !== this.generation) throw new LlamaError('stopped', 'Stopped before it was ready.')
      if (exited) return fail(new LlamaError('exited', 'The assistant stopped while starting.'))
      if (await (this.d.health ?? defaultHealth)(port)) break
      if ((this.d.now ?? Date.now)() > deadline) return fail(new LlamaError('timeout', 'The assistant did not become ready in time.'))
      await new Promise((r) => setTimeout(r, poll))
    }
    if (gen !== this.generation) throw new LlamaError('stopped', 'Stopped before it was ready.')
    this.state = 'running'
    this.endpoint_ = { baseUrl: `http://127.0.0.1:${port}`, key }
    this.touch()
    return this.endpoint_
  }

  private async afterExit(): Promise<void> {
    await this.killNow()
  }

  /** Kills the server and the watchdog without asking (lock, decoy, profile switch, quit, idle, failure). Safe to call at any time. */
  async stop(): Promise<void> {
    this.generation++
    await this.killNow()
  }

  private async killNow(): Promise<void> {
    if (this.idleTimer) clearTimeout(this.idleTimer)
    this.idleTimer = null
    const child = this.child
    const wd = this.wd
    const wasUp = this.state !== 'stopped'
    this.child = null
    this.wd = null
    this.endpoint_ = null
    this.state = 'stopped'
    if (wd) {
      try {
        wd.kill()
      } catch {
        /* already gone */
      }
    }
    if (child) {
      await new Promise<void>((resolve) => {
        const t = setTimeout(resolve, 3000)
        t.unref?.()
        child.once('exit', () => {
          clearTimeout(t)
          resolve()
        })
        try {
          if (!child.kill()) resolve()
        } catch {
          resolve()
        }
      })
    }
    if (wasUp) this.d.onEvent?.('assistant-end')
  }
}

/** Which runtime to use: Vulkan when installed, else CPU. Returns null when neither is installed. */
export const pickVariant = (installed: (id: string) => boolean): LlamaVariant | null =>
  installed(LLAMA_RUNTIME_IDS.vulkan) ? 'vulkan' : installed(LLAMA_RUNTIME_IDS.cpu) ? 'cpu' : null

/**
 * Real `prepare`: re-verifies the pinned zip and the model file (the folder is user-writable), unpacks the zip fresh
 * into `<root>/llama/<id>/` with the manifest's file list, re-hashes the unpacked files, and returns the paths.
 */
export function createPrepare(root: string, entries: readonly ModelEntry[], variant: () => LlamaVariant | null | Promise<LlamaVariant | null>): () => Promise<Prepared> {
  return async () => {
    const v = await variant()
    if (!v) throw new Error('The assistant runtime is not installed.')
    const rt = entries.find((e) => e.id === LLAMA_RUNTIME_IDS[v])
    const model = entries.find((e) => e.id === LLM_MODEL_ID)
    if (!rt || !model || !rt.extract) throw new Error('The assistant is not part of this build.')
    const rtDir = path.join(root, rt.id)
    for (const f of rt.files) if (!(await verifyModelFile(rtDir, f))) throw new Error('The assistant runtime failed its check. Download it again.')
    const modelDir = path.join(root, model.id)
    for (const f of model.files) if (!(await verifyModelFile(modelDir, f))) throw new Error('The assistant model failed its check. Download it again.')
    const dir = path.join(root, 'llama', rt.id)
    const { hashes } = await extractZip(path.join(rtDir, rt.files[0]!.name), dir, rt.extract, [LLAMA_SERVER_EXE])
    if (!(await verifyExtracted(dir, hashes))) throw new Error('The assistant runtime changed after unpacking.')
    return { exe: path.join(dir, LLAMA_SERVER_EXE), dir, modelPath: path.join(modelDir, model.files[0]!.name), variant: v }
  }
}
