/** Project snapshot shapes shared by the main process, preload and renderer. */
export type SnapshotKind = 'save' | 'hourly' | 'before-operation' | 'manual' | 'before-restore'

export interface SnapshotInfo {
  /** opaque file name inside the project's snapshot folder; no project name */
  id: string
  kind: SnapshotKind
  /** user's label for manual snapshots (empty otherwise) */
  label: string
  time: number
  bytes: number
  sealed: boolean
}
