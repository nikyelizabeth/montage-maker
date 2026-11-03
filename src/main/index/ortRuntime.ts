// Loader for the run-time onnxruntime-web (WASM) build (AI plan RT1, replaces N1). Pure Node, no Electron imports:
// it runs inside the index utilityProcess (no window, the worker never fetches anything) and in tests.
// The files come from the model manager (`ort-web-1.22.0`, pinned size + SHA-256). They are re-verified before every
// load because the models folder is user-writable; a missing, unpinned or altered file refuses the load.
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { verifyModelFile } from '../models/download'
import { MODELS, ORT_RUNTIME_ENTRY_FILE, ORT_RUNTIME_ID, type ModelEntry } from '../../shared/models'

export type OrtErrorCode = 'unpinned' | 'missing' | 'hash' | 'import' | 'session'

export class OrtRuntimeError extends Error {
  readonly code: OrtErrorCode
  constructor(code: OrtErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

/** The subset of the onnxruntime-web API this app uses. */
export interface OrtModule {
  env: { wasm: { numThreads?: number; wasmBinary?: Uint8Array; wasmPaths?: string | Record<string, string>; proxy?: boolean; simd?: boolean } }
  InferenceSession: {
    create(model: Uint8Array, options?: Record<string, unknown>): Promise<OrtSession>
  }
}
export interface OrtSession {
  inputNames: readonly string[]
  outputNames: readonly string[]
  run(feeds: Record<string, unknown>): Promise<Record<string, { data: ArrayLike<number> }>>
  release?(): Promise<void>
}

export const MAX_ORT_THREADS = 4

/** WASM threads: half the logical CPUs (the app keeps working), at least 1, at most `cap`. */
export function ortThreads(cpuCount: number = os.cpus().length, cap: number = MAX_ORT_THREADS): number {
  const n = Number.isFinite(cpuCount) ? Math.floor(cpuCount / 2) : 1
  return Math.max(1, Math.min(cap, n))
}

export interface LoadOptions {
  /** `<models>` root (resolved with MM_MODELS_DIR). */
  root: string
  /** Defaults to the shipped manifest entry; tests pass their own. */
  entry?: ModelEntry
  /** Test seam: replaces the dynamic `import()`. */
  importer?: (fileUrl: string) => Promise<unknown>
  threads?: number
}

/** Verifies every runtime file (size + hash), then imports the entry file and configures the WASM paths and threads. */
export async function loadOrtRuntime(opts: LoadOptions): Promise<OrtModule> {
  const entry = opts.entry ?? MODELS.find((e) => e.id === ORT_RUNTIME_ID)
  if (!entry || entry.role !== 'embed-runtime') throw new OrtRuntimeError('missing', 'The search runtime is not part of this build')
  if (entry.files.some((f) => !f.sha256 || !(f.size > 0))) throw new OrtRuntimeError('unpinned', 'The search runtime has no pinned hash and cannot be loaded')
  const dir = path.join(opts.root, entry.id)
  for (const f of entry.files) {
    if (!(await verifyModelFile(dir, f))) {
      throw new OrtRuntimeError('hash', `The search runtime file ${f.name} is missing or does not match its pinned hash`)
    }
  }
  const main = entry.files.find((f) => f.name === ORT_RUNTIME_ENTRY_FILE)
  if (!main) throw new OrtRuntimeError('missing', 'The search runtime entry file is not listed')
  let mod: unknown
  try {
    mod = await (opts.importer ?? ((u: string) => import(/* @vite-ignore */ u)))(pathToFileURL(path.join(dir, main.name)).href)
  } catch (e) {
    throw new OrtRuntimeError('import', `The search runtime could not be loaded: ${(e as Error).message}`)
  }
  const m = mod as Partial<OrtModule> & { default?: Partial<OrtModule> }
  const ort = (m.InferenceSession ? m : m.default) as OrtModule | undefined
  if (!ort?.InferenceSession || !ort.env?.wasm) throw new OrtRuntimeError('import', 'The search runtime has an unexpected shape')
  ort.env.wasm.wasmPaths = {
    mjs: pathToFileURL(path.join(dir, 'ort-wasm-simd-threaded.mjs')).href,
    wasm: pathToFileURL(path.join(dir, 'ort-wasm-simd-threaded.wasm')).href
  }
  // Node's fetch() cannot read file: URLs, so the WASM bytes are handed over directly. They are read after the hash
  // check and verified again in memory, so the bytes that run are exactly the pinned ones.
  const wasm = entry.files.find((f) => f.name.endsWith('.wasm'))
  if (wasm) {
    const bytes = await readFile(path.join(dir, wasm.name)).catch(() => null)
    if (!bytes || createHash('sha256').update(bytes).digest('hex') !== wasm.sha256) throw new OrtRuntimeError('hash', `The search runtime file ${wasm.name} changed while loading`)
    ort.env.wasm.wasmBinary = bytes
  }
  // Measured in RT1: with more than one thread onnxruntime-web 1.22 fetch()es its glue file (cross-origin check on a
  // file: URL), which Node cannot do, so the default is 1. Pass `ortThreads()` once a route for that is found.
  ort.env.wasm.numThreads = opts.threads ?? 1
  ort.env.wasm.proxy = false
  return ort
}

/** Creates a CPU/WASM session from model bytes held in memory (the worker never opens paths). */
export async function createOrtSession(ort: OrtModule, model: Uint8Array): Promise<OrtSession> {
  try {
    return await ort.InferenceSession.create(model, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' })
  } catch (e) {
    throw new OrtRuntimeError('session', `The search model could not be opened: ${(e as Error).message}`)
  }
}
