// DAW-E6b plugin hosting settings of this profile (app file `pluginhosting`, .enc while the profile is encrypted: storage.ts).
// Mode (shared / grouped / individual), the "Run alone" list and the crash/hang history that isolates plugins
// automatically (shared/plugins/hostGroups.ts). Loaded once per unlocked session; forgotten on lock / profile switch.
import { applyHostingChange, defaultHostingSettings, parseHostingSettings, recordFailure, type FailureKind, type HostingChange, type HostingSettings } from '../shared/plugins/hostGroups'

export interface HostingStoreDeps {
  read: () => Promise<unknown>
  write: (v: HostingSettings) => Promise<void>
  now?: () => number
}

export class HostingStore {
  private cur: HostingSettings | null = null
  private loading: Promise<HostingSettings> | null = null
  private writes: Promise<void> = Promise.resolve()
  private readonly listeners = new Set<(s: HostingSettings) => void>()
  private readonly deps: HostingStoreDeps
  constructor(deps: HostingStoreDeps) { this.deps = deps }

  /** The settings (read once; an unreadable or locked file = defaults, never a crash). */
  get(): Promise<HostingSettings> {
    if (this.cur) return Promise.resolve(this.cur)
    if (!this.loading) {
      this.loading = this.deps.read().then((raw) => parseHostingSettings(raw), () => defaultHostingSettings()).then((s) => {
        this.cur = s
        this.loading = null
        return s
      })
    }
    return this.loading
  }

  /** Synchronous view for the slot relay: the loaded settings, or the defaults until they are loaded. */
  peek(): HostingSettings { return this.cur ?? defaultHostingSettings() }

  async change(c: HostingChange): Promise<HostingSettings> {
    return this.commit(applyHostingChange(await this.get(), c))
  }

  /** A hosted plugin crashed or hung (service event): remembered, so it runs alone from now on. */
  async failed(key: string, kind: FailureKind): Promise<HostingSettings> {
    return this.commit(recordFailure(await this.get(), key, kind, (this.deps.now ?? Date.now)()))
  }

  onChange(fn: (s: HostingSettings) => void): () => void {
    this.listeners.add(fn)
    return () => { this.listeners.delete(fn) }
  }

  /** Lock / logout / profile switch: the next read comes from the (other) profile's file. */
  forget(): void { this.cur = null; this.loading = null }

  private commit(next: HostingSettings): HostingSettings {
    this.cur = next
    // a failed write (locked meanwhile, disk) keeps the in-memory value for this session; the next change writes again
    this.writes = this.writes.then(() => this.deps.write(next)).catch(() => undefined)
    for (const fn of this.listeners) fn(next)
    return next
  }

  /** Tests: wait for queued writes. */
  flushed(): Promise<void> { return this.writes }
}
