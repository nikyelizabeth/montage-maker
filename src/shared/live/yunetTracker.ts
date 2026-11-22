// YuNet LiveTracker adapter: RGBA frame -> NCHW float BGR (0..255) tensor -> injected inference session ->
// decodeYunet/pickSubject. Pure: the ONNX session is injected (the model manager verifies + loads the pinned
// file; agents never download it). Real-camera accuracy is hardware unverified.
import type { LiveTracker, SubjectBox } from './framing'
import { decodeYunet, pickSubject, YUNET_STRIDES, type YunetTensors } from './yunet'

export interface YunetSession {
  inputNames: readonly string[]
  outputNames: readonly string[]
  run(feeds: Record<string, unknown>): Promise<Record<string, { data: ArrayLike<number> }>>
}

/** Builds the model input tensor value; the host supplies the runtime-specific Tensor class. */
export type TensorFactory = (data: Float32Array, dims: readonly number[]) => unknown

/** The pinned model has a fixed 640x640 input (ORT rejects 320: "Expected: 640"). */
export const YUNET_INPUT_SIZE = 640

/** Where the frame sits inside the square model input: aspect kept (a stretched 16:9 face is squashed and detects badly). */
export function letterbox(w: number, h: number, size = YUNET_INPUT_SIZE): { scale: number; offX: number; offY: number } {
  const scale = Math.min(size / w, size / h)
  return { scale, offX: (size - w * scale) / 2, offY: (size - h * scale) / 2 }
}

/** Nearest-neighbour resize into a size x size letterboxed square (zero padding), RGBA -> planar BGR float (opencv_zoo input). */
export function toYunetInput(rgba: ArrayLike<number>, w: number, h: number, size = YUNET_INPUT_SIZE): Float32Array {
  const out = new Float32Array(3 * size * size)
  if (!(w > 0 && h > 0) || rgba.length < w * h * 4) return out
  const plane = size * size
  const { scale, offX, offY } = letterbox(w, h, size)
  for (let y = 0; y < size; y++) {
    const fy = (y + 0.5 - offY) / scale
    if (fy < 0 || fy >= h) continue // padding row
    const sy = Math.floor(fy)
    for (let x = 0; x < size; x++) {
      const fx = (x + 0.5 - offX) / scale
      if (fx < 0 || fx >= w) continue
      const sx = Math.floor(fx)
      const i = (sy * w + sx) * 4
      const o = y * size + x
      out[o] = rgba[i + 2]!
      out[plane + o] = rgba[i + 1]!
      out[2 * plane + o] = rgba[i]!
    }
  }
  return out
}

function collect(outputs: Record<string, { data: ArrayLike<number> }>, kind: string): Float32Array[] | null {
  const list: Float32Array[] = []
  for (const s of YUNET_STRIDES) {
    const t = outputs[`${kind}_${s}`]
    if (!t) return null
    list.push(Float32Array.from(t.data as ArrayLike<number>))
  }
  return list
}

export function createYunetTracker(session: YunetSession, makeTensor: TensorFactory, minScore = 0.6): LiveTracker {
  return {
    async track(rgba, w, h): Promise<SubjectBox | null> {
      const name = session.inputNames[0]
      if (!name) return null
      const input = makeTensor(toYunetInput(rgba, w, h), [1, 3, YUNET_INPUT_SIZE, YUNET_INPUT_SIZE])
      const outputs = await session.run({ [name]: input })
      const cls = collect(outputs, 'cls')
      const obj = collect(outputs, 'obj')
      const bbox = collect(outputs, 'bbox')
      if (!cls || !obj || !bbox) return null
      const t: YunetTensors = { cls, obj, bbox }
      const s = pickSubject(decodeYunet(t, YUNET_INPUT_SIZE, YUNET_INPUT_SIZE, minScore), YUNET_INPUT_SIZE, YUNET_INPUT_SIZE)
      if (!s) return null
      // Back from letterboxed model space to fractions of the original frame.
      const { scale, offX, offY } = letterbox(w, h)
      const clamp = (v: number): number => Math.min(1, Math.max(0, v))
      return { cx: clamp((s.cx * YUNET_INPUT_SIZE - offX) / (w * scale)), cy: clamp((s.cy * YUNET_INPUT_SIZE - offY) / (h * scale)) }
    }
  }
}
