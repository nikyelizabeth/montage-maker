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
const TRACK_GUARD_MS = 1500 // below the service's 2 s request timeout, so a slow frame is an error reply, not a killed worker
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
      const t = createYunetTracker(session, make)
      // Warm-up inside init (not in the first user frame): the first wasm run compiles kernels. A failure here fails init.
      await t.track(new Uint8Array(64 * 64 * 4).fill(128), 64, 64)
      tracker = t
      return { id: req.id, ok: true, box: null }
    }
    if (req.op === 'bye') {
      setTimeout(() => process.exit(0), 20)
      return { id: req.id, ok: true, box: null }
    }
    if (!tracker || busy) return { id: req.id, ok: true, box: null }
    busy = true
    let timer: NodeJS.Timeout | undefined
    try {
      // Always answer: a rgba that lost its typed-array shape in the clone, or an inference that never settles, becomes an error reply.
      const rgba = req.rgba instanceof Uint8Array ? req.rgba : new Uint8Array(req.rgba as ArrayBufferLike)
      const stuck = new Promise<never>((_r, rej) => (timer = setTimeout(() => rej(new Error('track timed out in worker')), TRACK_GUARD_MS)))
      return { id: req.id, ok: true, box: await Promise.race([tracker.track(rgba, req.w, req.h), stuck]) }
    } finally {
      clearTimeout(timer)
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
