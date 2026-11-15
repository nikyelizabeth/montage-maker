/**
 * Sound-pack control plane for main (SOUND-PACKS.md §10, REACH-03).
 * Local install / verify / remove + Loop browser feed. Remote stays disabled until an owner-approved base URL exists.
 * Never call from the audio thread.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { LoopEntry } from '../../shared/music/loopBrowser'
import type { SoundPackPin, SoundPackRefusal } from '../../shared/music/soundPacks'
import {
  PackJobManager,
  listInstalledPackLoops,
  listSoundPackStatuses,
  type PackJobResult,
  type PackProgress
} from './packJobs'

export type SoundPackListRow = Awaited<ReturnType<typeof listSoundPackStatuses>>[number]

export type SoundPackListResult =
  | { ok: true; packs: SoundPackListRow[]; rootLabel: string; remoteEnabled: boolean }
  | { ok: false; reason: SoundPackRefusal }

export type SoundPackLoopsResult =
  | { ok: true; loops: LoopEntry[] }
  | { ok: false; reason: SoundPackRefusal }

export interface SoundPackServiceDeps {
  /** Default sound-library root (usually `<userData>/SoundLibrary`). */
  defaultRoot: string
  /** Path to a small JSON file that stores a user-chosen root (absolute). */
  rootConfigPath: string
  /** Compiled-in pins (production may be empty until FIL-PACKS-2). */
  pins: readonly SoundPackPin[]
  blocked: () => 'locked' | 'decoy' | null
  /** Who may install/remove; listLoops is allowed for any unlocked non-decoy profile. */
  canManage: () => boolean
  onProgress?: (p: PackProgress) => void
  /** Pick a folder (main dialog). Return null if cancelled. */
  pickRoot?: () => Promise<string | null>
  /** Pick a local zip for installLocal. */
  pickZip?: () => Promise<string | null>
}

interface RootConfig {
  schemaVersion: 1
  rootPath: string
  updatedAt: string
}

export class SoundPackService {
  private root: string
  private mgr: PackJobManager
  private readonly d: SoundPackServiceDeps

  constructor(deps: SoundPackServiceDeps) {
    this.d = deps
    this.root = deps.defaultRoot
    this.mgr = this.makeMgr()
  }

  private makeMgr(): PackJobManager {
    return new PackJobManager({
      root: this.root,
      pins: this.d.pins,
      source: { kind: 'remote', baseUrl: null },
      flagOn: () => true,
      blocked: this.d.blocked,
      canManage: this.d.canManage,
      onProgress: this.d.onProgress
    })
  }

  /** Load persisted root if present; ensure default directory exists. */
  async init(): Promise<void> {
    try {
      const raw = JSON.parse(await readFile(this.d.rootConfigPath, 'utf8')) as RootConfig
      if (raw?.schemaVersion === 1 && typeof raw.rootPath === 'string' && raw.rootPath.trim()) {
        this.root = path.resolve(raw.rootPath.trim())
        this.mgr = this.makeMgr()
      }
    } catch {
      /* use default */
    }
    await mkdir(this.root, { recursive: true })
  }

  getRoot(): string {
    return this.root
  }

  cancelActive(): void {
    this.mgr.cancel()
  }

  private gateRead(): SoundPackRefusal | null {
    return this.d.blocked()
  }

  async list(): Promise<SoundPackListResult> {
    const blocked = this.gateRead()
    if (blocked) return { ok: false, reason: blocked }
    const packs = await listSoundPackStatuses(this.root, this.d.pins)
    return {
      ok: true,
      packs,
      rootLabel: path.basename(this.root) || 'SoundLibrary',
      remoteEnabled: false
    }
  }

  async listLoops(): Promise<SoundPackLoopsResult> {
    const blocked = this.gateRead()
    if (blocked) return { ok: false, reason: blocked }
    const loops = await listInstalledPackLoops(this.root)
    return { ok: true, loops }
  }

  async setRoot(): Promise<SoundPackListResult> {
    const blocked = this.gateRead()
    if (blocked) return { ok: false, reason: blocked }
    if (!this.d.canManage()) return { ok: false, reason: 'forbidden' }
    if (!this.d.pickRoot) return { ok: false, reason: 'forbidden' }
    const picked = await this.d.pickRoot()
    if (!picked) return this.list()
    const next = path.resolve(picked)
    await mkdir(next, { recursive: true })
    this.root = next
    this.mgr = this.makeMgr()
    const cfg: RootConfig = { schemaVersion: 1, rootPath: next, updatedAt: new Date().toISOString() }
    await mkdir(path.dirname(this.d.rootConfigPath), { recursive: true })
    await writeFile(this.d.rootConfigPath, JSON.stringify(cfg, null, 2), 'utf8')
    return this.list()
  }

  async install(packId: unknown): Promise<PackJobResult> {
    const blocked = this.gateRead()
    if (blocked) return { ok: false, reason: blocked }
    if (!this.d.canManage()) return { ok: false, reason: 'forbidden' }
    if (typeof packId !== 'string' || !packId) return { ok: false, reason: 'unknown-pack' }
    // Empty production catalogue → remote-disabled / unknown-pack; local zip when pins exist.
    if (!this.d.pickZip) return { ok: false, reason: 'remote-disabled' }
    const zip = await this.d.pickZip()
    if (!zip) return { ok: false, reason: 'cancelled' }
    return this.mgr.installLocal(packId, zip)
  }

  async verify(packId: unknown): Promise<PackJobResult> {
    const blocked = this.gateRead()
    if (blocked) return { ok: false, reason: blocked }
    if (!this.d.canManage()) return { ok: false, reason: 'forbidden' }
    if (typeof packId !== 'string') return { ok: false, reason: 'unknown-pack' }
    return this.mgr.verify(packId)
  }

  async remove(packId: unknown, confirmed: unknown): Promise<PackJobResult> {
    const blocked = this.gateRead()
    if (blocked) return { ok: false, reason: blocked }
    if (!this.d.canManage()) return { ok: false, reason: 'forbidden' }
    if (typeof packId !== 'string') return { ok: false, reason: 'unknown-pack' }
    return this.mgr.remove(packId, { confirmed: confirmed === true })
  }

  cancel(): PackJobResult {
    const blocked = this.gateRead()
    if (blocked) return { ok: false, reason: blocked }
    return this.mgr.cancel()
  }
}

/** Production compiled-in catalogue: empty until FIL-PACKS-2 ships real pins. */
export const PRODUCTION_SOUND_PACK_PINS: readonly SoundPackPin[] = []
