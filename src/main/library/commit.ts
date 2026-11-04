/**
 * Commit-if-still-valid for background results (IDX plan 11.1.4, reused by the model-based indexing later).
 *
 * A background step (analysis now, embedding later) reads an item, works for a while, and then wants to write its
 * result onto the item. Meanwhile the area may have been locked, the item protected, moved, removed or analysed
 * again. `begin` takes a ticket before the work starts; `commit` runs the write only when
 *   - the area (if any) is still unlocked, and
 *   - nothing has invalidated this item (or everything) since the ticket was taken.
 * Tags and vectors of one item must be written inside the same `commit` call so they land together or not at all.
 * Pure: no Electron or file access.
 */

export interface Ticket {
  readonly id: string
  readonly gen: number
  readonly epoch: number
}

export class CommitGuard {
  private readonly gens = new Map<string, number>()
  private epoch = 0

  /** Take a ticket before starting work on an item. */
  begin(id: string): Ticket {
    return { id, gen: this.gens.get(id) ?? 0, epoch: this.epoch }
  }

  /** The item changed under any running work (protect, move, trash, analyse again). No ids: everything (lock, library switch). */
  invalidate(ids?: Iterable<string>): void {
    if (!ids) {
      this.epoch++
      this.gens.clear()
      return
    }
    for (const id of ids) this.gens.set(id, (this.gens.get(id) ?? 0) + 1)
  }

  valid(t: Ticket): boolean {
    return t.epoch === this.epoch && (this.gens.get(t.id) ?? 0) === t.gen
  }

  /** Runs `apply` only if the ticket is still valid and the area is still unlocked. Returns whether it ran. */
  commit(t: Ticket, stillUnlocked: () => boolean, apply: () => void): boolean {
    if (!this.valid(t) || !stillUnlocked()) return false
    apply()
    return true
  }
}

/** The one guard the Library's background steps share. */
export const indexGuard = new CommitGuard()
