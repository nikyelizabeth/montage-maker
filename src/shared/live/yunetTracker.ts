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

export const YUNET_INPUT_SIZE = 320

/** Nearest-neighbour resize to size x size, RGBA -> planar BGR float (what opencv_zoo feeds YuNet). */
export function toYunetInput(rgba: ArrayLike<number>, w: number, h: number, size = YUNET_INPUT_SIZE): Float32Array {
  const out = new Float32Array(3 * size * size)
  if (!(w > 0 && h > 0) || rgba.length < w * h * 4) return out
  const plane = size * size
  for (let y = 0; y < size; y++) {
    const sy = Math.min(h - 1, Math.floor(((y + 0.5) * h) / size))
    for (let x = 0; x < size; x++) {
      const sx = Math.min(w - 1, Math.floor(((x + 0.5) * w) / size))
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
      return pickSubject(decodeYunet(t, YUNET_INPUT_SIZE, YUNET_INPUT_SIZE, minScore), YUNET_INPUT_SIZE, YUNET_INPUT_SIZE)
    }
  }
}
