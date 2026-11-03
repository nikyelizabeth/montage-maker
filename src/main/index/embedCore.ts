// CLIP embedding engine (AI plan E1). Pure Node, no Electron and no file access: it gets the model bytes from the main
// process, re-checks their SHA-256 against the pinned manifest in memory, and turns tensors / strings into unit vectors.
// It runs inside the index utilityProcess (`worker.ts`) and in tests with a fake runtime.
import { createHash } from 'node:crypto'
import type { OrtModule, OrtSession } from './ortRuntime'
import { createOrtSession } from './ortRuntime'
import { ClipTokenizer, CLIP_CONTEXT, CLIP_EOS } from './clipTokenizer'
import type { ModelEntry } from '../../shared/models'
import { CLIP_SIZE } from './clipTensor'

export const CLIP_DIM = 512
export const CLIP_FILES = { vision: 'vision_model_quantized.onnx', text: 'text_model_quantized.onnx', vocab: 'vocab.json', merges: 'merges.txt' } as const
export type ClipFileKey = keyof typeof CLIP_FILES
export type ClipBytes = Record<ClipFileKey, Uint8Array>

export class EmbedError extends Error {
  readonly code: 'hash' | 'shape' | 'run'
  constructor(code: 'hash' | 'shape' | 'run', message: string) {
    super(message)
    this.code = code
  }
}

/** Throws unless every file is present with exactly the pinned size and SHA-256 of the manifest entry. */
export function verifyClipBytes(entry: ModelEntry, bytes: ClipBytes): void {
  for (const key of Object.keys(CLIP_FILES) as ClipFileKey[]) {
    const f = entry.files.find((x) => x.name === CLIP_FILES[key])
    const b = bytes[key]
    if (!f || !f.sha256 || !(f.size > 0)) throw new EmbedError('hash', `The search model file ${CLIP_FILES[key]} is not pinned`)
    if (!b || b.length !== f.size || createHash('sha256').update(b).digest('hex') !== f.sha256) {
      throw new EmbedError('hash', `The search model file ${CLIP_FILES[key]} does not match its pinned hash`)
    }
  }
}

export function l2normalise(v: Float32Array): Float32Array {
  let s = 0
  for (let i = 0; i < v.length; i++) s += v[i] * v[i]
  const n = Math.sqrt(s) || 1
  const out = new Float32Array(v.length)
  for (let i = 0; i < v.length; i++) out[i] = v[i] / n
  return out
}

const pick = (names: readonly string[], re: RegExp): string => names.find((n) => re.test(n)) ?? names[0]

export class ClipEngine {
  private readonly ort: OrtModule
  private readonly vision: OrtSession
  private readonly text: OrtSession
  private readonly tok: ClipTokenizer

  private constructor(ort: OrtModule, vision: OrtSession, text: OrtSession, tok: ClipTokenizer) {
    this.ort = ort
    this.vision = vision
    this.text = text
    this.tok = tok
  }

  static async create(ort: OrtModule, entry: ModelEntry, bytes: ClipBytes): Promise<ClipEngine> {
    verifyClipBytes(entry, bytes)
    const dec = new TextDecoder()
    const tok = ClipTokenizer.fromFiles(dec.decode(bytes.vocab), dec.decode(bytes.merges))
    const vision = await createOrtSession(ort, bytes.vision)
    const text = await createOrtSession(ort, bytes.text)
    return new ClipEngine(ort, vision, text, tok)
  }

  /** One image: a normalised 3x224x224 tensor. Returns a unit vector of CLIP_DIM floats. */
  async embedImage(pixels: Float32Array): Promise<Float32Array> {
    if (pixels.length !== 3 * CLIP_SIZE * CLIP_SIZE) throw new EmbedError('shape', 'Unexpected image tensor size')
    const tensor = new (this.ort as unknown as { Tensor: new (t: string, d: Float32Array, s: number[]) => unknown }).Tensor('float32', pixels, [1, 3, CLIP_SIZE, CLIP_SIZE])
    return this.run(this.vision, { [this.vision.inputNames[0]]: tensor }, /image_embeds/)
  }

  /** One text prompt (a query or a vocabulary word). Returns a unit vector. */
  async embedText(text: string): Promise<Float32Array> {
    const T = (this.ort as unknown as { Tensor: new (t: string, d: BigInt64Array, s: number[]) => unknown }).Tensor
    const ids = this.tok.encode(text, CLIP_CONTEXT)
    const input = new BigInt64Array(CLIP_CONTEXT).fill(BigInt(CLIP_EOS))
    const mask = new BigInt64Array(CLIP_CONTEXT)
    ids.forEach((id, i) => {
      input[i] = BigInt(id)
      mask[i] = 1n
    })
    const feeds: Record<string, unknown> = {}
    for (const n of this.text.inputNames) feeds[n] = new T('int64', /mask/.test(n) ? mask : input, [1, CLIP_CONTEXT])
    return this.run(this.text, feeds, /text_embeds/)
  }

  private async run(s: OrtSession, feeds: Record<string, unknown>, out: RegExp): Promise<Float32Array> {
    let res: Awaited<ReturnType<OrtSession['run']>>
    try {
      res = await s.run(feeds)
    } catch (e) {
      throw new EmbedError('run', `The search model failed: ${(e as Error).message}`)
    }
    const data = res[pick(s.outputNames, out)]?.data
    if (!data || data.length !== CLIP_DIM) throw new EmbedError('shape', 'The search model returned an unexpected vector size')
    return l2normalise(Float32Array.from(data as ArrayLike<number>))
  }

  async dispose(): Promise<void> {
    await Promise.allSettled([this.vision.release?.(), this.text.release?.()])
  }
}

/** Messages between the main process and the index worker. Plain data only; no paths. */
export type WorkerRequest =
  | { id: number; op: 'init'; root: string; files: ClipBytes }
  | { id: number; op: 'image'; pixels: Float32Array }
  | { id: number; op: 'text'; text: string }
  | { id: number; op: 'bye' }
export type WorkerReply =
  | { id: number; ok: true; vector?: Float32Array; rssMb: number; ms: number }
  | { id: number; ok: false; error: string; rssMb: number }

/** Worker idle limit: the process exits by itself after this long without a request (plan E1). */
export const WORKER_IDLE_MS = 60_000
