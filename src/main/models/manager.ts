// Model manager (AI plan 2.3): status, download, cancel and remove for the entries of the manifest. Pure Node (no
// Electron), so tests drive it with a local server and a temp folder. Capability checks happen here, not in the UI.
import { rm, stat, statfs } from 'node:fs/promises'
import path from 'node:path'
import { downloadModel, verifyModelFile, type DownloadOptions } from './download'
import type { ModelEntry } from '../../shared/models'
import type { ModelInfo, ModelsProgress, ModelsResult, ModelsStatus } from '../../shared/ai'
import type { Capabilities } from '../../shared/entitlements'

export interface ModelManagerDeps {
  /** `<models>` root (already resolved with MM_MODELS_DIR). */
  root: string
  entries: readonly ModelEntry[]
  /** Capabilities of the signed-in profile, read at call time (the profile can change). */
  caps: () => Capabilities
  /** Decoy sessions and the picker get neutral answers. */
  blocked?: () => boolean
  onProgress?: (p: ModelsProgress) => void
  /** Security-log hook: fixed kinds only, no ids or paths. */
  onEvent?: (kind: 'model-download' | 'model-verified' | 'model-removed') => void
  /** Test seams passed on to the downloader. */
  downloadOpts?: Pick<DownloadOptions, 'policy' | 'freeBytes' | 'idleMs' | 'retryDelayMs' | 'maxAttempts'>
  freeBytes?: (dir: string) => Promise<number>
  /** Called before a model folder is deleted. */
  beforeRemove?: () => Promise<void>
}

const totalSize = (e: ModelEntry): number => e.files.reduce((n, f) => n + f.size, 0)
const pinned = (e: ModelEntry): boolean => e.files.every((f) => !!f.sha256 && f.size > 0)

/** LA-2: every downloadable catalogue entry is on-disk local (never a cloud provider row). */
export type CatalogueIdentity = 'local' | 'cloud'
export function catalogueIdentity(_entry: Pick<ModelEntry, 'role' | 'id'>): CatalogueIdentity {
  return 'local'
}

const defaultFree = async (p: string): Promise<number> => {
  const s = await statfs(p)
  return Number(s.bavail) * Number(s.bsize)
}

async function nearestExisting(p: string): Promise<string> {
  let cur = path.resolve(p)
  for (;;) {
    try {
      await stat(cur)
      return cur
    } catch {
      const up = path.dirname(cur)
      if (up === cur) return cur
      cur = up
    }
  }
}

export class ModelManager {
  private active = new Map<string, AbortController>()

  private readonly d: ModelManagerDeps

  constructor(deps: ModelManagerDeps) {
    this.d = deps
  }

  private find(id: unknown): ModelEntry | null {
    return typeof id === 'string' ? (this.d.entries.find((e) => e.id === id) ?? null) : null
  }

  /** Whether every file of the entry is present with the pinned size and hash (full re-verify). */
  async isInstalled(e: ModelEntry): Promise<boolean> {
    if (!pinned(e)) return false
    const dir = path.join(this.d.root, e.id)
    for (const f of e.files) if (!(await verifyModelFile(dir, f))) return false
    return true
  }

  private async quickInstalled(e: ModelEntry): Promise<boolean> {
    // Status polls must stay cheap: check presence and size only; the hash is verified at install and at worker/server start.
    if (!pinned(e)) return false
    const dir = path.join(this.d.root, e.id)
    try {
      for (const f of e.files) if ((await stat(path.join(dir, f.name))).size !== f.size) return false
      return true
    } catch {
      return false
    }
  }

  async status(): Promise<ModelsStatus> {
    if (this.d.blocked?.()) return { available: false, canManage: false, models: [], freeBytes: null }
    const models: ModelInfo[] = []
    for (const e of this.d.entries) {
      const state = this.active.has(e.id) ? 'downloading' : !pinned(e) ? 'unpinned' : (await this.quickInstalled(e)) ? 'installed' : 'missing'
      models.push({
        id: e.id,
        // ModelInfo.role is still the pre-AE union; enhance roles are cast until a follow-up widens ai.ts.
        role: e.role as import('../../shared/ai').ModelInfo['role'],
        state,
        size: totalSize(e),
        licence: e.licence,
        licenceUrl: e.licenceUrl,
        identity: catalogueIdentity(e)
      })
    }
    let freeBytes: number | null = null
    try {
      const probe = await nearestExisting(this.d.root)
      freeBytes = await (this.d.freeBytes ?? defaultFree)(probe)
    } catch {
      /* unknown */
    }
    return { available: true, canManage: this.d.caps().aiModels, models, freeBytes }
  }

  async download(id: unknown): Promise<ModelsResult> {
    if (this.d.blocked?.()) return { ok: false, error: 'Models are not available.' }
    if (!this.d.caps().aiModels) return { ok: false, error: 'Only the owner or an administrator can download models.' }
    const e = this.find(id)
    if (!e) return { ok: false, error: 'Unknown model.' }
    if (!pinned(e)) return { ok: false, error: 'This model is not available in this build yet.' }
    if (this.active.has(e.id)) return { ok: false, error: 'This model is already downloading.' }
    // Already verified on disk — do not re-fetch (keeps the last verified runtime; no unverified swap).
    if (await this.isInstalled(e)) {
      this.d.onEvent?.('model-verified')
      return { ok: true }
    }
    const ac = new AbortController()
    this.active.set(e.id, ac)
    this.d.onEvent?.('model-download')
    try {
      let doneBefore = 0
      const total = totalSize(e)
      for (const f of e.files) {
        await downloadModel(this.d.root, { ...e, files: [f] }, {
          ...this.d.downloadOpts,
          signal: ac.signal,
          onProgress: (done) => this.d.onProgress?.({ id: e.id, done: doneBefore + done, total }),
          onRetry: (attempt, max) => this.d.onProgress?.({ id: e.id, done: 0, total, note: `Download damaged in transit, retrying (attempt ${attempt + 1} of ${max})…` })
        })
        doneBefore += f.size
      }
      this.d.onEvent?.('model-verified')
      return { ok: true }
    } catch (err) {
      const code = (err as { code?: string }).code
      if (code === 'cancelled') return { ok: false, error: 'Download cancelled.', cancelled: true }
      return { ok: false, error: (err as Error).message || 'Download failed.' }
    } finally {
      this.active.delete(e.id)
    }
  }

  cancel(id: unknown): ModelsResult {
    const e = this.find(id)
    const ac = e && this.active.get(e.id)
    if (!ac) return { ok: false, error: 'Nothing is downloading.' }
    ac.abort()
    return { ok: true }
  }

  /** Cancels every running download (lock, decoy, profile switch, quit). */
  cancelAll(): void {
    for (const ac of this.active.values()) ac.abort()
  }

  /** Deletes the model's folder. Needs the capability; refused while it downloads. */
  async remove(id: unknown): Promise<ModelsResult> {
    if (this.d.blocked?.()) return { ok: false, error: 'Models are not available.' }
    if (!this.d.caps().aiModels) return { ok: false, error: 'Only the owner or an administrator can remove models.' }
    const e = this.find(id)
    if (!e) return { ok: false, error: 'Unknown model.' }
    if (this.active.has(e.id)) return { ok: false, error: 'Cancel the download first.' }
    try {
      await this.d.beforeRemove?.() // stop the server and helper that may hold the files open (Z1)
      await rm(path.join(this.d.root, e.id), { recursive: true, force: true })
      this.d.onEvent?.('model-removed')
      return { ok: true }
    } catch (err) {
      return { ok: false, error: `Could not remove it: ${(err as Error).message}` }
    }
  }
}
