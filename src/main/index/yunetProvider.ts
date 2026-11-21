// Session provider for the pinned YuNet face model (LIVE auto-framing). Pure Node, no Electron imports: it runs in the
// index utilityProcess, never on the frame path. Returns null when the model is not installed or fails verification,
// so the UI can offer "Download face model". Nothing is downloaded here; the model manager does that on user opt-in.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { MODELS, YUNET_ID, type ModelEntry } from '../../shared/models'
import { createYunetTracker, type TensorFactory } from '../../shared/live/yunetTracker'
import type { LiveTracker } from '../../shared/live/framing'
import { verifyModelFile } from '../models/download'
import { createOrtSession, loadOrtRuntime, type LoadOptions, type OrtModule } from './ortRuntime'

export interface YunetProviderOptions {
  /** `<models>` root (resolved with MM_MODELS_DIR). */
  root: string
  entry?: ModelEntry
  /** Test seams. */
  loadRuntime?: (opts: LoadOptions) => Promise<OrtModule>
  makeTensor?: (ort: OrtModule) => TensorFactory
}

/** True only when every pinned file of the model is present and matches size + SHA-256. */
export async function isYunetInstalled(opts: Pick<YunetProviderOptions, 'root' | 'entry'>): Promise<boolean> {
  const entry = opts.entry ?? MODELS.find((e) => e.id === YUNET_ID)
  if (!entry || entry.files.length === 0) return false
  const dir = path.join(opts.root, entry.id)
  for (const f of entry.files) if (!(await verifyModelFile(dir, f))) return false
  return true
}

/** A LiveTracker backed by the verified model, or null (not installed, altered, or the runtime/session failed). */
export async function createYunetProvider(opts: YunetProviderOptions): Promise<LiveTracker | null> {
  const entry = opts.entry ?? MODELS.find((e) => e.id === YUNET_ID)
  if (!entry || !(await isYunetInstalled({ root: opts.root, entry }))) return null
  try {
    const ort = await (opts.loadRuntime ?? loadOrtRuntime)({ root: opts.root })
    const file = entry.files[0]!
    const bytes = await readFile(path.join(opts.root, entry.id, file.name))
    const session = await createOrtSession(ort, bytes)
    const make: TensorFactory =
      opts.makeTensor?.(ort) ??
      ((data, dims) => {
        const T = (ort as unknown as { Tensor?: new (type: string, data: Float32Array, dims: readonly number[]) => unknown }).Tensor
        if (!T) throw new Error('runtime has no Tensor')
        return new T('float32', data, dims)
      })
    return createYunetTracker(session, make)
  } catch {
    return null
  }
}
