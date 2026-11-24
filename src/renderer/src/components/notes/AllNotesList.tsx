/**
 * NOTES-all-view: the All notes tab of the Notes panel (ProjectNotes-all.png). Filter chips (track / Timeline / Video, Open / Done,
 * types), one row per note with a done tick and Jump. Ticks write through the same store functions as the badge popover and the
 * NOTES lane (one undo step each). Jump: timeline notes seek the Music playhead, track notes open that track's note popover,
 * video clip notes seek the preview playhead. Note text is shown in its row only: never in labels of commands, logs or errors.
 */
import { useMemo, useState } from 'react'
import { Button, Checkbox } from '../../ui'
import { useProjectState } from '../../store/project'
import { readMusic } from '../../../../shared/music/model'
import type { TrackNoteStatus, TrackNoteType } from '../../../../shared/music/projectNotes'
import { TRACK_NOTE_TYPE_LABEL, requestTrackNotes, updateTrackNote } from '../../store/trackNotes'
import { jumpToTimelineNote, updateTimelineNote } from '../../store/timelineNotes'
import { jumpToMarker } from '../../store/markerEdits'
import {
  ALL_NOTES_FILTER,
  allNoteRows,
  doneLockedReason,
  filterAllNotes,
  jumpBlockedReason,
  noteTitle,
  scopeChips,
  typeChips,
  validFilter,
  type AllNoteRow,
  type AllNotesFilter
} from './allNotes'
import './trackNotes.css'

/** Tick done / reopen one row (one undo step). Returns the refusal (never note text) or null. */
export function setAllNoteDone(r: AllNoteRow, done: boolean): string | null {
  if (doneLockedReason(r)) return 'This note has no done status.'
  const status: TrackNoteStatus = done ? 'done' : 'open'
  if (r.source === 'track' && r.trackId) return updateTrackNote(r.trackId, r.id, { status })
  if (r.source === 'timeline') return updateTimelineNote(r.id, { status })
  return 'This note has no done status.'
}

/** Jump to one row's note from the current studio. False when it cannot (see `jumpBlockedReason`). */
export async function jumpToAllNote(r: AllNoteRow, music: boolean): Promise<boolean> {
  if (jumpBlockedReason(r, music)) return false
  if (r.source === 'timeline') return jumpToTimelineNote(r.id)
  if (r.source === 'video') return jumpToMarker(r.id)
  if (r.trackId) {
    requestTrackNotes(r.trackId, 'header')
    return true
  }
  return false
}

export function AllNotesList({ music }: { music: boolean }): React.JSX.Element {
  const { project } = useProjectState()
  const rows = useMemo(() => {
    const read = readMusic(project.music)
    return allNoteRows(read.status === 'ok' ? read.section : null, project.arrangement.markers)
  }, [project.music, project.arrangement.markers])
  const [rawFilter, setFilter] = useState<AllNotesFilter>(ALL_NOTES_FILTER)
  const filter = validFilter(rawFilter, rows)
  const shown = useMemo(() => filterAllNotes(rows, filter), [rows, filter])
  const scopes = scopeChips(rows)
  const types = typeChips(rows)
  const [refusal, setRefusal] = useState<string | null>(null)

  const status = (s: TrackNoteStatus): void => setFilter({ ...filter, status: filter.status === s ? null : s })
  const type = (t: TrackNoteType): void => setFilter({ ...filter, type: filter.type === t ? null : t })

  if (!rows.length) {
    return (
      <p className="notes-empty" data-testid="notes-all-empty">
        No track, timeline or clip notes in this project yet.
      </p>
    )
  }

  return (
    <div className="notes-all" data-testid="notes-all">
      <div className="notes-all-filters" role="group" aria-label="Filter notes">
        <div className="notes-all-chips" data-testid="notes-all-scopes">
          {scopes.map((c) => (
            <Button key={c.id} kind="ghost" className="notes-all-chip" selected={filter.scope === c.id} data-testid={`notes-all-scope-${c.id}`} onClick={() => setFilter({ ...filter, scope: c.id })}>
              {c.label}
            </Button>
          ))}
          <span className="notes-all-sep" aria-hidden="true" />
          <Button kind="ghost" className="notes-all-chip" selected={filter.status === 'open'} data-testid="notes-all-status-open" title="Show only open notes (click again for all)" onClick={() => status('open')}>
            Open
          </Button>
          <Button kind="ghost" className="notes-all-chip" selected={filter.status === 'done'} data-testid="notes-all-status-done" title="Show only done notes (click again for all)" onClick={() => status('done')}>
            Done
          </Button>
        </div>
        {types.length > 0 && (
          <div className="notes-all-chips" data-testid="notes-all-types">
            {types.map((t) => (
              <Button key={t} kind="ghost" className="notes-all-chip" selected={filter.type === t} data-testid={`notes-all-type-${t}`} title={`Show only ${TRACK_NOTE_TYPE_LABEL[t]} notes (click again for all)`} onClick={() => type(t)}>
                {TRACK_NOTE_TYPE_LABEL[t]}
              </Button>
            ))}
          </div>
        )}
      </div>
      {refusal && (
        <p className="notes-all-refusal" role="status" data-testid="notes-all-refusal">
          {refusal}
        </p>
      )}
      <ul className="notes-all-list" aria-label="All notes" data-testid="notes-all-list" data-count={shown.length}>
        {shown.map((r) => {
          const locked = doneLockedReason(r)
          const blocked = jumpBlockedReason(r, music)
          const done = r.status === 'done'
          return (
            <li key={r.key} className={`notes-all-row${done ? ' is-done' : ''}`} data-testid={`notes-all-row-${r.key}`} data-source={r.source} data-status={r.status}>
              <div className="notes-all-main">
                <div className="notes-all-title">
                  <Checkbox
                    label={noteTitle(r.text)}
                    checked={done}
                    locked={!!locked}
                    title={locked ?? (done ? 'Done: untick to reopen (one undo step)' : 'Tick when done (one undo step)')}
                    testId={`notes-all-done-${r.key}`}
                    onChange={(v) => setRefusal(setAllNoteDone(r, v))}
                  />
                  {r.type && <span className={`tn-chip tn-type-${r.type}`}>{TRACK_NOTE_TYPE_LABEL[r.type]}</span>}
                </div>
                <span className="notes-all-meta">
                  {r.where}
                  {r.detail ? ` · ${r.detail}` : ''} · {done ? 'done' : 'open'}
                </span>
              </div>
              <Button
                kind="ghost"
                className="notes-all-jump"
                disabled={!!blocked}
                title={blocked ?? (r.source === 'track' ? 'Show this track’s notes' : 'Move the playhead to this note')}
                data-testid={`notes-all-jump-${r.key}`}
                onClick={() => void jumpToAllNote(r, music)}
              >
                Jump →
              </Button>
            </li>
          )
        })}
        {shown.length === 0 && (
          <li className="notes-empty" data-testid="notes-all-none">
            No notes match these filters.{' '}
            <Button kind="ghost" data-testid="notes-all-clear" onClick={() => setFilter(ALL_NOTES_FILTER)}>
              Show all
            </Button>
          </li>
        )}
      </ul>
    </div>
  )
}
