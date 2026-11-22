// Live tracker worker (LIVE auto-framing): a utilityProcess of its own, never the CLIP index worker, so a tracking frame never
// waits behind embedding. It never opens model paths: main hands over hash-checked YuNet bytes in `init`. At most one frame
// is in flight; frames that arrive while one is running are answered `null` (dropped), never queued. Exits after 60 s idle.
import { createYunetTracker, type TensorFactory } from '../../shared/live/yunetTracker'
import type { LiveTracker } from '../../shared/live/framing'
import { createOrtSession, loadOrtRuntime } from './ortRuntime'
import type { TrackReply, TrackRequest } from './trackService'

interface Port {
  on(event: 'message', cb: (e: { data: unknown }) => void): void
  postMessage(m: unknown): void
}

function parentPort(): Port | null {
  const p = (process as unknown as { parentPort?: Port }).parentPort
  if (p) return p
  if (typeof process.send === 'function') {
    return { on: (_e, cb) => process.on('message', (m) => cb({ data: m })), postMessage: (m) => void process.send?.(m) }
  }
  return null
}

const IDLE_MS = 60_000
const port = parentPort()
let tracker: LiveTracker | null = null
let busy = false
let idle: NodeJS.Timeout | undefined

function armIdle(): void {
  clearTimeout(idle)
  idle = setTimeout(() => process.exit(0), IDLE_MS)
}

async function handle(req: TrackRequest): Promise<TrackReply> {
  try {
    if (req.op === 'init') {
      const ort = await loadOrtRuntime({ root: req.root })
      const session = await createOrtSession(ort, req.model)
      const T = (ort as unknown as { Tensor?: new (type: string, data: Float32Array, dims: readonly number[]) => unknown }).Tensor
      if (!T) throw new Error('runtime has no Tensor')
      const make: TensorFactory = (data, dims) => new T('float32', data, dims)
      tracker = createYunetTracker(session, make)
      return { id: req.id, ok: true, box: null }
    }
    if (req.op === 'bye') {
      setTimeout(() => process.exit(0), 20)
      return { id: req.id, ok: true, box: null }
    }
    if (!tracker || busy) return { id: req.id, ok: true, box: null }
    busy = true
    try {
      return { id: req.id, ok: true, box: await tracker.track(req.rgba, req.w, req.h) }
    } finally {
      busy = false
    }
  } catch (e) {
    return { id: req.id, ok: false, error: (e as Error).message }
  }
}

if (port) {
  armIdle()
  port.on('message', (e) => {
    const req = e.data as TrackRequest
    if (!req || typeof req.id !== 'number' || typeof req.op !== 'string') return
    clearTimeout(idle)
    void handle(req).then((r) => {
      port.postMessage(r)
      if (!busy) armIdle()
    })
  })
}
