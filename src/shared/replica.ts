import { applyPatches, enablePatches, type Patch } from 'immer'
import type { HistoryStepInfo } from './history'
import type { Project } from './types'

enablePatches()

/**
 * The editor's project as other windows see it (D3 plan §1 and §6, blockers 1 and 2). The main window's store
 * is the only authority: it publishes every change as the immer patches it already computed (or a snapshot when
 * there are none, or too many) and views keep a read-only replica. Pure: no Electron, no React, so the protocol
 * is unit-tested against the real store.
 *
 * Deliberately not part of it: the project's password record (`protection`) and the store's `revision` counter.
 */
export interface SharedProject {
  project: Project
  filePath: string | null
  name: string | null
  dirty: boolean
  undoLabel: string | null
  redoLabel: string | null
  /** False until the autosaved session (or a new project) has been loaded. */
  ready: boolean
  /** Session undo stack (newest last); for History panel in pop-outs. */
  historyUndo: HistoryStepInfo[]
  /** Session redo stack (next redo at the end). */
  historyRedo: HistoryStepInfo[]
}

type Meta = Omit<SharedProject, 'project'>

export type ReplicaMessage =
  /** The whole state; replaces the replica whatever it held (open/switch project, history cleared, resync, big edit). */
  | { kind: 'snapshot'; rev: number; state: SharedProject }
  /** One change on top of revision `base`; `meta` holds only the fields that changed. */
  | { kind: 'delta'; rev: number; base: number; patches: Patch[]; meta: Partial<Meta> }

/** Above this a patch list is cheaper to send as a snapshot (a patch's weight is 1 plus any array it carries). */
export const MAX_PATCH_WEIGHT = 20_000

const META: (keyof Meta)[] = ['filePath', 'name', 'dirty', 'undoLabel', 'redoLabel', 'ready', 'historyUndo', 'historyRedo']

function weigh(patches: readonly Patch[]): number {
  let w = 0
  for (const p of patches) w += 1 + (Array.isArray(p.value) ? p.value.length : 0)
  return w
}

/** Editor side: turns each store change into the next message. */
export class Publisher {
  private rev = 0
  private last: SharedProject | null = null
  private readonly maxWeight: number

  constructor(maxWeight = MAX_PATCH_WEIGHT) {
    this.maxWeight = maxWeight
  }

  /**
   * `patches` take the previous project to this one, or are null when they aren't known (a loaded project).
   * Returns null when nothing a view shows has changed (no revision is used up).
   */
  update(next: SharedProject, patches: readonly Patch[] | null): ReplicaMessage | null {
    const last = this.last
    this.last = next
    if (!last) return { kind: 'snapshot', rev: ++this.rev, state: next }
    const changed = last.project !== next.project
    const meta: Partial<Meta> = {}
    for (const k of META) if (last[k] !== next[k]) (meta as Record<string, unknown>)[k] = next[k]
    if (!changed && !Object.keys(meta).length) return null
    if (changed && (!patches || !patches.length || weigh(patches) > this.maxWeight)) return { kind: 'snapshot', rev: ++this.rev, state: next }
    const base = this.rev
    return { kind: 'delta', rev: ++this.rev, base, patches: changed ? [...(patches as Patch[])] : [], meta }
  }

  /** The revision last published. */
  get revision(): number {
    return this.rev
  }

  /** The current state for a window that just opened or asked to resync; no revision is used up. */
  snapshot(): ReplicaMessage | null {
    return this.last ? { kind: 'snapshot', rev: this.rev, state: this.last } : null
  }
}

/** View side: a read-only copy that follows the editor's messages. */
export class Replica {
  state: SharedProject | null = null
  rev = 0

  /**
   * `ok`: applied (or already had it). `resync`: a message was missed or didn't apply; ask the editor for a
   * snapshot and ignore deltas until it arrives.
   */
  apply(m: ReplicaMessage): 'ok' | 'resync' {
    if (m.kind === 'snapshot') {
      // An older snapshot (a slow answer to an earlier request) must not take the replica back in time.
      if (this.state && m.rev < this.rev) return 'ok'
      this.state = m.state
      this.rev = m.rev
      return 'ok'
    }
    if (!this.state) return 'resync'
    if (m.rev <= this.rev) return 'ok'
    if (m.base !== this.rev) return 'resync'
    try {
      const project = m.patches.length ? applyPatches(this.state.project, m.patches) : this.state.project
      this.state = { ...this.state, ...m.meta, project }
      this.rev = m.rev
      return 'ok'
    } catch {
      return 'resync'
    }
  }
}
