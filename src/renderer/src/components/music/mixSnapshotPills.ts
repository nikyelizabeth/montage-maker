/**
 * MIX-v3-snapshots (Top-30 item 8; MixerV3.png header "Verse A / Chorus B"): pure model of the named mix snapshot pills in the
 * Mix page header. The pills are the first saved snapshots of the project (instant recall, one undo step each); the full
 * list with Save / Compare / Update / Rename / Remove stays in the Snapshots menu. Nothing here writes the project.
 */
import type { MusicSection } from '../../../../shared/music/model'
import { readMixSnapshots, snapshotDiff } from '../../../../shared/music/mixerSnapshot'

/** How many saved snapshots get a header pill; the rest are in the Snapshots menu. */
export const PILL_MAX = 4

export interface SnapshotPill {
  id: string
  name: string
  /** The current mix matches this snapshot exactly (nothing would change on recall). */
  current: boolean
  /** How many settings recalling it would change (0 when current). */
  changes: number
}

export interface SnapshotPills {
  pills: SnapshotPill[]
  /** Saved snapshots without a header pill (reachable from the Snapshots menu). */
  more: number
  /** Name of the first snapshot the current mix matches, or null (status line "Verse A"). */
  currentName: string | null
}

export function snapshotPills(s: MusicSection, max = PILL_MAX): SnapshotPills {
  const list = readMixSnapshots(s).list
  let currentName: string | null = null
  const pills = list.slice(0, Math.max(0, max)).map((x) => {
    const changes = snapshotDiff(s, x.id)?.length ?? 0
    const current = changes === 0 && currentName === null
    if (current) currentName = x.name
    return { id: x.id, name: x.name, current, changes }
  })
  return { pills, more: Math.max(0, list.length - pills.length), currentName }
}

/** Tooltip of one pill: what clicking does, and how much it changes. */
export function pillTitle(p: SnapshotPill, readOnly: boolean): string {
  if (readOnly) return `"${p.name}" was saved with another version and cannot be recalled here`
  if (p.current) return `The mix matches "${p.name}"`
  return `Recall mix "${p.name}": ${p.changes} setting${p.changes === 1 ? '' : 's'} change (Ctrl Z undoes it)`
}

/** The pill after the current one (wraps); the first pill when none matches. Used by the "Recall next mix snapshot" command. */
export function nextPillId(pills: readonly SnapshotPill[]): string | null {
  if (pills.length === 0) return null
  const i = pills.findIndex((p) => p.current)
  return pills[(i + 1) % pills.length].id
}
