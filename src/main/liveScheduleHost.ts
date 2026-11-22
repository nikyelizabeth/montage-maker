/**
 * Live schedule host (BC-markers-schedule / SF-28). Fake-clock capable.
 * Arms from a persisted schedule doc; each due entry gets at most one `decideScheduleFire` attempt.
 * Never unlocks a locked profile, never invents credentials, never starts network/capture without a fire that
 * carries `userInitiated: true` from schedule consent. Cancel clears the timer for that entry.
 */
import {
  applyScheduleDecision,
  decideScheduleFire,
  type LiveScheduleDoc,
  type LiveScheduleEntry,
  type LiveScheduleFireDecision
} from '../shared/live/schedule'

export type LiveScheduleTimerHandle = { __brand: 'live-schedule-timer' }

export interface LiveScheduleHostDeps {
  now?: () => number
  setTimer?: (fn: () => void, ms: number) => LiveScheduleTimerHandle
  clearTimer?: (h: LiveScheduleTimerHandle) => void
  /** Profile lock probe — true means refuse silent unlock / start. */
  isLocked: () => boolean
  /** Whether a sealed stream key exists for the profile id (never returns the key). */
  hasCredential: (profileId: string) => boolean | Promise<boolean>
  /**
   * Called for an authorized fire. Must start Go Live / program record only with `decision.userInitiated`.
   * Return an error string to mark the entry refused without retrying the same executionId.
   */
  onFire: (entry: LiveScheduleEntry, decision: Extract<LiveScheduleFireDecision, { action: 'fire' }>) => void | Promise<string | null | void>
  /**
   * Pre-fire gate (flag on + acknowledged editor showing LIVE/Stop). Return a notice to DEFER: the entry stays due,
   * is not marked attempted, and fires on a later tickNow() once the gate opens. Return null to allow the fire.
   */
  canFire?: (entry: LiveScheduleEntry) => string | null
  /** Called with the notice when canFire defers a due entry. */
  onDeferred?: (entry: LiveScheduleEntry, notice: string) => void
  /** Persist after status transitions (optional in pure unit tests). */
  onUpdate?: (doc: LiveScheduleDoc) => void | Promise<void>
}

export class LiveScheduleHost {
  private doc: LiveScheduleDoc = {
    formatVersion: 1,
    updatedAt: 0,
    revision: 0,
    entries: []
  }
  private readonly attempted = new Set<string>()
  private readonly timers = new Map<string, LiveScheduleTimerHandle>()
  private readonly now: () => number
  private readonly setTimer: (fn: () => void, ms: number) => LiveScheduleTimerHandle
  private readonly clearTimer: (h: LiveScheduleTimerHandle) => void
  private readonly deps: LiveScheduleHostDeps
  private busy = false

  constructor(deps: LiveScheduleHostDeps) {
    this.deps = deps
    this.now = deps.now ?? Date.now
    this.setTimer =
      deps.setTimer ??
      ((fn, ms) => setTimeout(fn, ms) as unknown as LiveScheduleTimerHandle)
    this.clearTimer =
      deps.clearTimer ??
      ((h) => clearTimeout(h as unknown as ReturnType<typeof setTimeout>))
  }

  snapshot(): LiveScheduleDoc {
    return {
      formatVersion: this.doc.formatVersion,
      updatedAt: this.doc.updatedAt,
      revision: this.doc.revision,
      entries: this.doc.entries.map((e) => ({ ...e }))
    }
  }

  /** Replace in-memory doc (e.g. after load). Rearms waiters; does not clear attempted ids already fired this process. */
  load(doc: LiveScheduleDoc): void {
    this.clearAllTimers()
    this.doc = {
      formatVersion: doc.formatVersion,
      updatedAt: doc.updatedAt,
      revision: doc.revision,
      entries: doc.entries.map((e) => ({ ...e }))
    }
    for (const e of this.doc.entries) {
      if (e.status === 'fired') this.attempted.add(e.executionId)
      this.armEntry(e.id)
    }
  }

  replaceDoc(doc: LiveScheduleDoc): void {
    this.load(doc)
  }

  cancel(id: string): LiveScheduleDoc {
    const entries = this.doc.entries.map((e) => {
      if (e.id !== id) return e
      this.clearTimerFor(e.id)
      if (e.status === 'fired') return e
      return { ...e, cancelled: true, status: 'cancelled' as const }
    })
    this.doc = { ...this.doc, entries, updatedAt: this.now(), revision: this.doc.revision + 1 }
    void this.deps.onUpdate?.(this.snapshot())
    return this.snapshot()
  }

  /** Test/poll hook. */
  async tickNow(): Promise<{ doc: LiveScheduleDoc; decisions: LiveScheduleFireDecision[] }> {
    const decisions: LiveScheduleFireDecision[] = []
    for (const e of [...this.doc.entries]) {
      const d = await this.evaluate(e.id)
      if (d) decisions.push(d)
    }
    return { doc: this.snapshot(), decisions }
  }

  private clearTimerFor(id: string): void {
    const h = this.timers.get(id)
    if (h) {
      this.clearTimer(h)
      this.timers.delete(id)
    }
  }

  private clearAllTimers(): void {
    for (const id of [...this.timers.keys()]) this.clearTimerFor(id)
  }

  private armEntry(id: string): void {
    this.clearTimerFor(id)
    const e = this.doc.entries.find((x) => x.id === id)
    if (!e || e.cancelled || e.status === 'fired' || e.status === 'missed' || e.status === 'refused' || e.status === 'cancelled') {
      return
    }
    const rem = e.atMs - this.now()
    if (rem > 0) {
      this.timers.set(
        id,
        this.setTimer(() => {
          this.timers.delete(id)
          void this.evaluate(id)
        }, rem)
      )
      return
    }
    // Already due: do not fire inside load() (avoids busy races). Callers use tickNow() after load.
  }

  private async evaluate(id: string): Promise<LiveScheduleFireDecision | null> {
    if (this.busy) return null
    this.busy = true
    try {
      const idx = this.doc.entries.findIndex((x) => x.id === id)
      if (idx < 0) return null
      const entry = this.doc.entries[idx]!
      const hasCredential = entry.kind === 'stream' ? await this.deps.hasCredential(entry.profileId) : true
      const decision = decideScheduleFire(entry, this.now(), {
        locked: this.deps.isLocked(),
        hasCredential: !!hasCredential,
        alreadyAttempted: this.attempted.has(entry.executionId)
      })
      if (decision.action === 'wait') {
        this.armEntry(id)
        return decision
      }
      if (decision.action === 'fire') {
        const hold = this.deps.canFire?.(entry) ?? null
        if (hold) {
          this.deps.onDeferred?.(entry, hold)
          return { action: 'wait', remainingMs: 0 }
        }
        this.attempted.add(entry.executionId)
        let err: string | null | void
        try {
          err = await this.deps.onFire(entry, decision)
        } catch (e) {
          err = e instanceof Error ? e.message : 'The scheduled start failed.'
        }
        const next = err
          ? applyScheduleDecision(entry, { action: 'refuse', reason: String(err), executionId: entry.executionId })
          : applyScheduleDecision(entry, decision)
        this.doc = {
          ...this.doc,
          entries: this.doc.entries.map((e, i) => (i === idx ? next : e)),
          updatedAt: this.now(),
          revision: this.doc.revision + 1
        }
        void this.deps.onUpdate?.(this.snapshot())
        return err
          ? { action: 'refuse', reason: String(err), executionId: entry.executionId }
          : decision
      }
      if (decision.action === 'missed' || decision.action === 'refuse') {
        this.attempted.add(entry.executionId)
        const next = applyScheduleDecision(entry, decision)
        this.doc = {
          ...this.doc,
          entries: this.doc.entries.map((e, i) => (i === idx ? next : e)),
          updatedAt: this.now(),
          revision: this.doc.revision + 1
        }
        void this.deps.onUpdate?.(this.snapshot())
      }
      return decision
    } finally {
      this.busy = false
    }
  }
}
