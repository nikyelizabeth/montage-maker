// YuNet 2023mar output decoder (opencv_zoo yunet.py / OpenCV FaceDetectorYN): strides 8/16/32, heads
// cls/obj/bbox (kps ignored: framing needs only the face box). Pure; no ONNX runtime here.
// Real-camera accuracy is hardware unverified; the decoder is tested on synthetic tensors only.
import type { SubjectBox } from './framing'

export const YUNET_STRIDES = [8, 16, 32] as const

export interface YunetTensors {
  /** Per stride (8,16,32): cls [rows*cols], obj [rows*cols], bbox [rows*cols*4]. */
  cls: Float32Array[]
  obj: Float32Array[]
  bbox: Float32Array[]
}

export interface FaceBox {
  /** Pixels in the model input frame. */
  x: number
  y: number
  w: number
  h: number
  score: number
}

const clip01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)

/** Decode all candidate faces above `minScore` (no NMS; callers pick one). Input size must be a multiple of 32. */
export function decodeYunet(t: YunetTensors, inputW: number, inputH: number, minScore = 0.6): FaceBox[] {
  const out: FaceBox[] = []
  if (!(inputW > 0 && inputH > 0) || inputW % 32 || inputH % 32) return out
  YUNET_STRIDES.forEach((stride, i) => {
    const cols = inputW / stride
    const rows = inputH / stride
    const cls = t.cls[i]
    const obj = t.obj[i]
    const bb = t.bbox[i]
    if (!cls || !obj || !bb || cls.length < rows * cols || obj.length < rows * cols || bb.length < rows * cols * 4) return
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c
        const score = Math.sqrt(clip01(cls[idx]) * clip01(obj[idx]))
        if (!(score >= minScore)) continue
        const cx = (c + bb[idx * 4]) * stride
        const cy = (r + bb[idx * 4 + 1]) * stride
        const w = Math.exp(bb[idx * 4 + 2]) * stride
        const h = Math.exp(bb[idx * 4 + 3]) * stride
        if (![cx, cy, w, h].every(Number.isFinite)) continue
        out.push({ x: cx - w / 2, y: cy - h / 2, w, h, score })
      }
    }
  })
  return out
}

/** Best face -> subject (centre of the face as fractions of the frame); null when none. Highest score, larger box on ties. */
export function pickSubject(faces: FaceBox[], inputW: number, inputH: number): SubjectBox | null {
  let best: FaceBox | null = null
  for (const f of faces) {
    if (!best || f.score > best.score + 1e-6 || (Math.abs(f.score - best.score) <= 1e-6 && f.w * f.h > best.w * best.h)) best = f
  }
  if (!best) return null
  const cx = (best.x + best.w / 2) / inputW
  const cy = (best.y + best.h / 2) / inputH
  return { cx: Math.min(1, Math.max(0, cx)), cy: Math.min(1, Math.max(0, cy)) }
}
