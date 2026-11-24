import { useEffect, useRef, useState } from 'react'
import type { MusicTrack } from '../../../../shared/music/model'
import { TRACK_NOTE_STATUSES, TRACK_NOTE_TYPES, type TrackNoteStatus, type TrackNoteType } from '../../../../shared/music/projectNotes'
import { Button } from '../../ui/Button'
import { Select, TextArea } from '../../ui/Fields'
import { useMenuDismiss } from '../../ui/useMenuDismiss'
import { usePopoverPlace } from '../usePopoverPlace'
import {
  addTrackNote,
  consumeTrackNotesRequest,
  newTrackNoteId,
  removeTrackNote,
  TRACK_NOTE_STATUS_LABEL,
  TRACK_NOTE_TYPE_LABEL,
  trackNoteRows,
  trackOpenNotes,
  updateTrackNote,
  useTrackNotesView,
  type TrackNoteRow,
  type TrackNotesSurface
} from '../../store/trackNotes'
import './trackNotes.css'

const TYPE_OPTIONS = TRACK_NOTE_TYPES.map((t) => ({ value: t, label: TRACK_NOTE_TYPE_LABEL[t] }))
const STATUS_OPTIONS = TRACK_NOTE_STATUSES.map((s) => ({ value: s, label: TRACK_NOTE_STATUS_LABEL[s] }))
const LEGACY_TIP = 'The earlier strip note (also in the mixer strip menu) has no type or status. Add a note to pick them.'

/** "2 open notes on Vox lead" (spec: count first, colour is secondary). */
export const trackNotesLabel = (n: number, name: string): string => `${n} open note${n === 1 ? '' : 's'} on ${name}`

/**
 * NOTES-track-v2: the open-note badge of a music track and the note popover it opens (ProjectNotes-badges.png). The same component
 * sits on the arrangement track header, the mixer strip and the inspector (one popover, one set of edit functions in
 * store/trackNotes.ts). Header and mixer show the badge only when the track has open notes and badges are on; the inspector always
 * shows its entry, so a note can be added to a track that has none. Esc / outside click / Done close it; focus returns to the badge.
 */
export function TrackNotesButton({ track, surface }: { track: Pick<MusicTrack, 'id' | 'name' | 'note' | 'trackNotes'>; surface: TrackNotesSurface }): React.JSX.Element | null {
  const view = useTrackNotesView()
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const pending = useRef(new Map<string, () => void>())
  const { anchor, ref, style } = usePopoverPlace<HTMLSpanElement, HTMLDivElement>(open)
  const count = trackOpenNotes(track)
  const req = view.request
  useEffect(() => {
    if (req && req.trackId === track.id && req.surface === surface) {
      consumeTrackNotesRequest(req.n)
      setOpen(true)
    }
  }, [req, track.id, surface])
  const close = (reason: string): void => {
    for (const flush of [...pending.current.values()]) flush()
    pending.current.clear()
    setOpen(false)
    if (reason !== 'replaced') btn.current?.focus()
  }
  const { surfaceProps } = useMenuDismiss({ open, onClose: close, refs: [ref, btn], idle: false })
  useEffect(() => {
    if (open) ref.current?.querySelector<HTMLElement>('select, textarea, button')?.focus()
  }, [open, ref])
  const onPanelKey = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      close('escape')
      return
    }
    if (e.key !== 'Tab' || !ref.current) return
    // Focus trap (spec: popover keeps focus until it closes).
    const items = [...ref.current.querySelectorAll<HTMLElement>('select, textarea, button:not([disabled])')]
    if (!items.length) return
    const first = items[0], last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }
  const shown = surface === 'inspector' || open || (view.badges && count > 0)
  if (!shown) return null
  const label = trackNotesLabel(count, track.name)
  return (
    <span ref={anchor} className={`tn-anchor tn-${surface}`}>
      <Button
        ref={btn}
        kind={surface === 'inspector' ? 'secondary' : 'ghost'}
        className={surface === 'inspector' ? 'tn-entry' : 'tn-badge'}
        data-testid={`track-notes-${surface}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={surface === 'inspector' && count === 0 ? `Notes on ${track.name}` : label}
        title={count ? `${label}. Click to see and edit them` : 'Add a note to this track (saved in the project)'}
        onClick={() => (open ? close('toggle') : setOpen(true))}
      >
        {surface === 'inspector' ? (count ? `Notes · ${count} open` : 'Notes · add a note') : count}
      </Button>
      {open ? (
        <div ref={ref} role="dialog" aria-modal="false" aria-label={`Notes on ${track.name}`} className="ui-popover tn-popover" data-testid="track-notes-popover" style={style} {...surfaceProps} onKeyDown={onPanelKey}>
          <TrackNotesEditor track={track} pending={pending.current} onDone={() => close('action')} />
        </div>
      ) : null}
    </span>
  )
}

interface Draft { id: string; type: TrackNoteType; status: TrackNoteStatus; text: string }

/** Popover body: every note of the track (type, status, text, delete), + Add note, Done. Refusals are shown, never with note text. */
function TrackNotesEditor({ track, pending, onDone }: { track: Pick<MusicTrack, 'id' | 'name' | 'note' | 'trackNotes'>; pending: Map<string, () => void>; onDone: () => void }): React.JSX.Element {
  const rows = trackNoteRows(track)
  const [why, setWhy] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(rows.length ? null : { id: newTrackNoteId(), type: 'idea', status: 'open', text: '' })
  const firstOpen = rows.find((r) => r.status === 'open')
  const commitDraft = (d: Draft | null): void => {
    pending.delete('draft')
    if (!d || !d.text.trim()) return
    const err = addTrackNote(track.id, d)
    setWhy(err)
    if (!err) setDraft(null)
  }
  if (draft) pending.set('draft', () => commitDraft(draft))
  else pending.delete('draft')
  return (
    <div className="tn-editor">
      <div className="tn-head">
        <strong className="tn-track">{track.name}</strong>
        {firstOpen ? <span className={`tn-chip tn-type-${firstOpen.type}`} data-testid="track-notes-chip">{TRACK_NOTE_TYPE_LABEL[firstOpen.type]}</span> : null}
      </div>
      <ul className="tn-list" aria-label={`Notes on ${track.name}`}>
        {rows.map((r) => (
          <NoteRow key={r.id} trackId={track.id} row={r} pending={pending} setWhy={setWhy} />
        ))}
        {draft ? (
          <li className="tn-row" data-testid="track-note-draft">
            <div className="tn-selects">
              <Select label="Type" className="tn-field" value={draft.type} options={TYPE_OPTIONS} testId="track-note-type" onChange={(type) => setDraft({ ...draft, type })} />
              <Select label="Status" className="tn-field" value={draft.status} options={STATUS_OPTIONS} testId="track-note-status" onChange={(status) => setDraft({ ...draft, status })} />
            </div>
            <TextArea label="New note" className="tn-field" rows={3} maxLength={2000} value={draft.text} data-testid="track-note-text" placeholder="Type a note…" onChange={(text) => setDraft({ ...draft, text })} onBlur={() => commitDraft(draft)} />
          </li>
        ) : null}
      </ul>
      {why ? <p className="ui-hint ui-tone-error" role="status" data-testid="track-notes-why">{why}</p> : null}
      <div className="tn-actions">
        <Button kind="secondary" data-testid="track-notes-add" disabled={draft !== null} title={draft ? 'Type the new note first' : 'Add another note to this track'} onClick={() => setDraft({ id: newTrackNoteId(), type: 'idea', status: 'open', text: '' })}>+ Add note</Button>
        <Button kind="primary" data-testid="track-notes-done" onClick={onDone}>Done</Button>
      </div>
    </div>
  )
}

function NoteRow({ trackId, row, pending, setWhy }: { trackId: string; row: TrackNoteRow; pending: Map<string, () => void>; setWhy: (w: string | null) => void }): React.JSX.Element {
  const [text, setText] = useState(row.text)
  useEffect(() => setText(row.text), [row.text])
  const commit = (value: string): void => {
    pending.delete(row.id)
    if (value === row.text) return
    const err = updateTrackNote(trackId, row.id, { text: value })
    setWhy(err)
    if (err) setText(row.text)
  }
  if (text !== row.text) pending.set(row.id, () => commit(text))
  else pending.delete(row.id)
  const legacyTip = row.legacy ? LEGACY_TIP : undefined
  return (
    <li className={`tn-row${row.status === 'done' ? ' is-done' : ''}`} data-testid="track-note-row" data-status={row.status} data-legacy={row.legacy ? 'true' : undefined}>
      <div className="tn-selects">
        <Select label="Type" className="tn-field" value={row.type} options={TYPE_OPTIONS} testId="track-note-type" disabled={row.legacy} title={legacyTip} onChange={(type) => setWhy(updateTrackNote(trackId, row.id, { type }))} />
        <Select label="Status" className="tn-field" value={row.status} options={STATUS_OPTIONS} testId="track-note-status" disabled={row.legacy} title={legacyTip} onChange={(status) => setWhy(updateTrackNote(trackId, row.id, { status }))} />
      </div>
      <TextArea label={row.legacy ? 'Strip note' : 'Note'} className="tn-field" rows={3} maxLength={row.legacy ? 500 : 2000} value={text} data-testid="track-note-text" onChange={setText} onBlur={() => commit(text)} />
      <Button kind="ghost" className="tn-delete" data-testid="track-note-delete" aria-label="Delete this note" title="Delete this note (Undo brings it back)" onClick={() => { pending.delete(row.id); setWhy(removeTrackNote(trackId, row.id)) }}>Delete</Button>
    </li>
  )
}
