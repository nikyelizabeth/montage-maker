// Index worker (AI plan E1): runs in an Electron utilityProcess (no window, no Electron API). Bytes and tensors in,
// vectors out. It never opens media or model paths: the model bytes arrive in the `init` message, hash-checked by
// main and again here. The only files it reads are the pinned onnxruntime-web runtime files (re-verified by
// `loadOrtRuntime`) from the models folder main names in `init`. It exits by itself after 60 s without a request.
// It is not an OS sandbox (SECURITY.md); it only keeps the model code out of main and every window.
import { ClipEngine, WORKER_IDLE_MS, type WorkerReply, type WorkerRequest } from './embedCore'
import { loadOrtRuntime } from './ortRuntime'
import { CLIP_MODEL_ID, MODELS } from '../../shared/models'

interface Port {
  on(event: 'message', cb: (e: { data: unknown }) => void): void
  postMessage(m: unknown): void
}

/** Electron's utilityProcess has `process.parentPort`; the plain-node measurement script uses child_process IPC. */
function parentPort(): Port | null {
  const p = (process as unknown as { parentPort?: Port }).parentPort
  if (p) return p
  if (typeof process.send === 'function') {
    return {
      on: (_e, cb) => process.on('message', (m) => cb({ data: m })),
      postMessage: (m) => void process.send?.(m)
    }
  }
  return null
}

const port = parentPort()
let engine: ClipEngine | null = null
let idle: NodeJS.Timeout | undefined
let queue: Promise<void> = Promise.resolve()
let waiting = 0

const rssMb = (): number => Math.round(process.memoryUsage().rss / 1048576)

function armIdle(): void {
  clearTimeout(idle)
  idle = setTimeout(() => process.exit(0), WORKER_IDLE_MS)
}

async function handle(req: WorkerRequest): Promise<WorkerReply> {
  const t0 = performance.now()
  try {
    if (req.op === 'init') {
      const entry = MODELS.find((e) => e.id === CLIP_MODEL_ID)
      if (!entry) throw new Error('The search model is not part of this build')
      const ort = await loadOrtRuntime({ root: req.root })
      await engine?.dispose()
      engine = await ClipEngine.create(ort, entry, req.files)
      return { id: req.id, ok: true, rssMb: rssMb(), ms: performance.now() - t0 }
    }
    if (req.op === 'bye') {
      setTimeout(() => process.exit(0), 20)
      return { id: req.id, ok: true, rssMb: rssMb(), ms: 0 }
    }
    if (!engine) throw new Error('The search model is not loaded')
    const vector = req.op === 'image' ? await engine.embedImage(req.pixels) : await engine.embedText(req.text)
    return { id: req.id, ok: true, vector, rssMb: rssMb(), ms: performance.now() - t0 }
  } catch (e) {
    return { id: req.id, ok: false, error: (e as Error).message, rssMb: rssMb() }
  }
}

if (port) {
  armIdle()
  port.on('message', (e) => {
    const req = e.data as WorkerRequest
    if (!req || typeof req.id !== 'number' || typeof req.op !== 'string') return
    clearTimeout(idle)
    waiting++
    // One request at a time: the WASM session is single-threaded and the tensors are large.
    queue = queue.then(async () => {
      port.postMessage(await handle(req))
      if (--waiting === 0) armIdle()
    })
  })
}
