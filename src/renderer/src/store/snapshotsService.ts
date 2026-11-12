import type { SnapshotInfo } from '../../../shared/snapshotTypes'

type Failure = { error: string }

const fail = (err: Error): Failure => ({ error: err.message })

/** Renderer-side service for project version history (IPC stays out of the view). */
export const snapshotsService = {
  list: (file: string): Promise<SnapshotInfo[] | Failure> => window.api.snapshots.list(file).catch(fail),
  create: (file: string, label: string): Promise<unknown | Failure> => window.api.snapshots.create(file, label).catch(fail),
  restore: (file: string, id: string): Promise<unknown | Failure> => window.api.snapshots.restore(file, id).catch(fail)
}

export function isFailure(r: unknown): r is Failure {
  return typeof r === 'object' && r !== null && !Array.isArray(r) && 'error' in r
}
