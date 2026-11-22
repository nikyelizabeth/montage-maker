import { Publisher, type ReplicaMessage, type SharedProject } from '../../../shared/replica'
import { getHistory, subscribeDelta, type ProjectState } from './project'

/** What views get of the store: never the project's password record or the store's revision counter. */
export function toShared(s: ProjectState): SharedProject {
  const h = getHistory()
  return {
    project: s.canonical,
    filePath: s.filePath,
    name: s.name,
    dirty: s.dirty,
    undoLabel: s.undoLabel,
    redoLabel: s.redoLabel,
    ready: s.ready,
    historyUndo: h.undo,
    historyRedo: h.redo
  }
}

export interface EditorReplication {
  /** How many view windows are open; messages are only sent while there is at least one. */
  setViews(n: number): void
  /** The current state, for a view that just opened or asked to resync (null before anything was loaded). */
  snapshot(): ReplicaMessage | null
  /** The revision last published (what a view's intent must have been computed on). */
  rev(): number
  stop(): void
}

/**
 * Editor side of D3.3: follows the store and sends each change to `send` while views exist. The publisher keeps
 * counting while nobody listens, so a view that opens later gets a snapshot at the current revision and then the
 * deltas that follow it; one that sees a gap asks again.
 */
export function startReplication(send: (m: ReplicaMessage) => void): EditorReplication {
  const publisher = new Publisher()
  let views = 0
  const off = subscribeDelta((state, patches) => {
    const m = publisher.update(toShared(state), patches)
    if (m && views > 0) send(m)
  })
  return {
    setViews: (n) => {
      views = n
    },
    snapshot: () => publisher.snapshot(),
    rev: () => publisher.revision,
    stop: off
  }
}
