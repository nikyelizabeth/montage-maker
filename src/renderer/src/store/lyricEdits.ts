import { produce } from 'immer'
import { cleanLyricEvents, type LyricEvent } from '../../../shared/montage/lyrics'
import { opByName } from '../../../shared/oplayer/defs'
import { applyProjectBatch } from '../../../shared/oplayer/plan'
import type { Batch } from '../../../shared/oplayer/types'
import { activePreview } from '../preview/active'
import { opsContext } from './ops'
import * as store from './project'

/**
 * Arrangement lyric timing (R14-lyrics / REACH-04). Panel edits replace the cleaned list in one
 * `store.edit` undo step; fine-grained `lyric.*` oplayer ops stay available for assistant/automation.
 */

export type LyricCall = {
  op:
    | 'lyric.add'
    | 'lyric.set'
    | 'lyric.remove'
    | 'lyric.splitWords'
    | 'lyric.setWords'
    | 'lyric.clearWords'
  args: Record<string, unknown>
}

/** Checks each call against the result of the ones before it, then applies all as one undo step. */
export function lyricRun(label: string, calls: LyricCall[], coalesce?: string): string | null {
  if (!calls.length) return null
  const ctx = opsContext('user')
  let p = store.getState().project
  for (const c of calls) {
    const def = opByName(c.op)
    if (!def?.apply) return 'Unknown operation.'
    const bad = def.check?.(p, c.args as never, ctx) ?? null
    if (bad) return bad
    p = produce(p, (d) => {
      def.apply!(d, c.args as never, ctx)
    })
  }
  const batch: Batch = {
    v: 1,
    label,
    ops: calls.map((c, i) => ({ id: `ly${i}`, op: c.op, args: c.args as Batch['ops'][number]['args'] }))
  }
  store.edit(label, (d) => applyProjectBatch(d, batch, ctx), coalesce ? { coalesce } : {})
  return null
}

export const lyricsOf = (): LyricEvent[] => store.getState().project.arrangement.lyrics ?? []

/** The playhead on the montage clock (seconds). */
export const playheadNow = (): number => activePreview()?.now() ?? 0

/**
 * Replace the whole lyric list (panel / LRC import). Empty or invalid → clears the field.
 * One undo step labelled by the caller (Add lyric, Edit lyric, Import lyrics, …).
 */
export function replaceLyrics(next: readonly LyricEvent[], label: string): void {
  store.edit(label, (d) => {
    const cleaned = cleanLyricEvents(next)
    if (cleaned?.length) d.arrangement.lyrics = cleaned
    else delete d.arrangement.lyrics
  })
}
