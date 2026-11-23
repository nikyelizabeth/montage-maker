import { useEffect, useRef, useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { TRACK_NOTE_STATUSES, TRACK_NOTE_TYPES, type TimelineNote, type TrackNoteStatus, type TrackNoteType } from '../../../../shared/music/projectNotes'
import { Button } from '../../ui/Button'
import { Select, TextArea } from '../../ui/Fields'
import { useMenuDismiss } from '../../ui/useMenuDismiss'
import { usePopoverPlace } from '../usePopoverPlace'
import { musicLoop, musicPlayhead, validLoop } from '../../store/musicTransport'
import { TRACK_NOTE_STATUS_LABEL, TRACK_NOTE_TYPE_LABEL } from '../../store/trackNotes'
import {
  addTimelineNote,
  consumeAddTimelineNote,
  consumeEditTimelineNote,
  laneChips,
  newTimelineNoteId,
  NOTES_LANE_H,
  notesLaneShown,
  removeTimelineNote,
  timelineNoteChipText,
  updateTimelineNote,
  useTimelineNotesView
} from '../../store/timelineNotes'
import './trackNotes.css'

const TYPE_OPTIONS = TRACK_NOTE_TYPES.map((t) => ({ value: t, label: TRACK_NOTE_TYPE_LABEL[t] }))
const STATUS_OPTIONS = TRACK_NOTE_STATUSES.map((s) => ({ value: s, label: TRACK_NOTE_STATUS_LABEL[s] }))

interface Draft { id: string; start: number; end?: number; type: TrackNoteType; status: TrackNoteStatus; text: string }
type Editing = { kind: 'note'; id: string } | { kind: 'draft'; draft: Draft }

/** "Bar 5" style place for labels (never note text): seconds, rounded. */
const placeLabel = (n: { start: number; end?: number }, sr: number): string => {
  const s = (v: number): string => `${(v / sr).toFixed(1)} s`
  return n.end !== undefined ? `${s(n.start)} to ${s(n.end)}` : `at ${s(n.start)}`
}

/**
 * NOTES-timeline: the thin NOTES lane under the ruler of the Music arrangement (ProjectNotes.png). Region notes are bars over their
 * range, point notes are short chips at their time. Click = jump the playhead to the note; double-click / F2 = edit (type, status,
 * text, delete) in a popover; "+" or double-click on empty lane = new note at the playhead (over the loop range when it is on) or at
 * the clicked place. Hidden when the lane pref is off, or (default) when the song has no timeline notes.
 */
export function NotesLane({ section, sr, pps, width, headerW, onJump }: { section: MusicSection; sr: number; pps: number; width: number; headerW: number; onJump: (sample: number) => void }): React.JSX.Element | null {
  const view = useTimelineNotesView()
  const notes = section.timelineNotes ?? []
  const [editing, setEditing] = useState<Editing | null>(null)
  const chips = laneChips(notes, sr, pps)
  const rows = Math.max(1, ...chips.map((c) => c.row + 1))
  const shown = notesLaneShown(view.lane, notes.length) || editing !== null
  const startDraft = (start: number, end?: number): void => setEditing({ kind: 'draft', draft: { id: newTimelineNoteId(), start: Math.max(0, Math.round(start)), ...(end !== undefined ? { end: Math.round(end) } : {}), type: 'idea', status: 'open', text: '' } })
  const draftAtPlayhead = (): void => {
    const loop = musicLoop()
    if (loop.enabled && validLoop(loop)) startDraft(loop.start!, loop.end!)
    else startDraft(musicPlayhead())
  }
  useEffect(() => {
    if (view.addRequest === null) return
    consumeAddTimelineNote(view.addRequest)
    draftAtPlayhead()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.addRequest])
  useEffect(() => {
    if (view.editRequest === null) return
    const id = view.editRequest
    consumeEditTimelineNote()
    if (notes.some((n) => n.id === id)) setEditing({ kind: 'note', id })
  }, [view.editRequest, notes])
  // A note removed (undo, delete) while its popover is open: close it.
  useEffect(() => {
    if (editing?.kind === 'note' && !notes.some((n) => n.id === editing.id)) setEditing(null)
  }, [editing, notes])
  if (!shown) return null
  const px = (s: number): number => (s / sr) * pps
  const editNote = editing?.kind === 'note' ? notes.find((n) => n.id === editing.id) ?? null : null
  const anchorAt = editing?.kind === 'draft' ? px(editing.draft.start) : editNote ? px(editNote.start) : 0
  return (
    <div className="arr-row notes-lane-row" data-testid="notes-lane" style={{ height: NOTES_LANE_H * rows }}>
      <div className="arr-head notes-lane-head" style={{ width: headerW }}>
        <span className="notes-lane-title" id="notes-lane-title">NOTES</span>
        <Button kind="ghost" className="notes-lane-add" data-testid="notes-lane-add" aria-label="Add a timeline note" title="Add a note at the playhead (over the loop range when the loop is on)" onClick={draftAtPlayhead}>
          +
        </Button>
      </div>
      <div
        className="arr-lane notes-lane"
        role="group"
        aria-labelledby="notes-lane-title"
        style={{ width }}
        onDoubleClick={(e) => {
          if (e.target !== e.currentTarget) return
          const x = e.clientX - e.currentTarget.getBoundingClientRect().left
          startDraft((x / pps) * sr)
        }}
      >
        <div className="notes-lane-band" aria-hidden="true" />
        {chips.map((c) => {
          const n = notes.find((x) => x.id === c.id)!
          const done = (n.status ?? 'open') === 'done'
          return (
            <Button
              key={c.id}
              kind="ghost"
              className={`notes-chip${c.point ? ' is-point' : ' is-region'}${done ? ' is-done' : ''}`}
              data-testid="notes-lane-chip"
              data-note-id={c.id}
              data-kind={c.point ? 'point' : 'region'}
              style={{ left: c.left, width: c.width, top: c.row * NOTES_LANE_H + 3 }}
              aria-label={`Timeline note ${placeLabel(n, sr)}${done ? ', done' : ''}. Click to jump, double-click or F2 to edit`}
              title="Click to jump the playhead here. Double-click (or F2) to edit"
              onClick={() => onJump(n.start)}
              onDoubleClick={() => setEditing({ kind: 'note', id: n.id })}
              onKeyDown={(e) => {
                if (e.key === 'F2') {
                  e.preventDefault()
                  setEditing({ kind: 'note', id: n.id })
                }
              }}
            >
              {c.point ? '' : timelineNoteChipText(n.text)}
            </Button>
          )
        })}
        {editing ? (
          <NotePopover
            key={editing.kind === 'note' ? editing.id : editing.draft.id}
            left={anchorAt}
            note={editNote}
            draft={editing.kind === 'draft' ? editing.draft : null}
            sr={sr}
            onClose={() => setEditing(null)}
          />
        ) : null}
      </div>
    </div>
  )
}

function NotePopover({ left, note, draft, sr, onClose }: { left: number; note: TimelineNote | null; draft: Draft | null; sr: number; onClose: () => void }): React.JSX.Element {
  const { anchor, ref, style } = usePopoverPlace<HTMLSpanElement, HTMLDivElement>(true)
  const [text, setText] = useState(note?.text ?? draft?.text ?? '')
  const [type, setType] = useState<TrackNoteType>(note?.type ?? draft?.type ?? 'idea')
  const [status, setStatus] = useState<TrackNoteStatus>(note?.status ?? draft?.status ?? 'open')
  const [why, setWhy] = useState<string | null>(null)
  const returnTo = useRef<HTMLElement | null>(typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null)
  const commit = (): boolean => {
    let err: string | null = null
    if (draft) {
      if (!text.trim()) return true // an empty draft is simply dropped
      err = addTimelineNote({ id: draft.id, start: draft.start, end: draft.end, type, status, text })
    } else if (note) {
      if (text !== note.text) err = updateTimelineNote(note.id, { text })
    }
    setWhy(err)
    return err === null
  }
  const close = (reason: string): void => {
    if (reason !== 'escape' && !commit()) return
    onClose()
    returnTo.current?.focus?.()
  }
  const { surfaceProps } = useMenuDismiss({ open: true, onClose: close, refs: [ref], idle: false })
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('textarea')?.focus()
  }, [ref])
  const onKey = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      close('escape')
      return
    }
    if (e.key !== 'Tab' || !ref.current) return
    const items = [...ref.current.querySelectorAll<HTMLElement>('select, textarea, button:not([disabled])')]
    if (!items.length) return
    const first = items[0], last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }
  const where = placeLabel(note ?? draft ?? { start: 0 }, sr)
  return (
    <span ref={anchor} className="notes-lane-anchor" style={{ left }}>
      <div ref={ref} role="dialog" aria-modal="false" aria-label={draft ? 'New timeline note' : 'Timeline note'} className="ui-popover tn-popover" data-testid="notes-lane-popover" style={style} {...surfaceProps} onKeyDown={onKey}>
        <div className="tn-editor">
          <div className="tn-head">
            <strong className="tn-track">{draft ? 'New note' : 'Note'}</strong>
            <span className="ui-hint">{(note?.end ?? draft?.end) !== undefined ? 'Region' : 'Point'} {where}</span>
          </div>
          <div className="tn-selects">
            <Select label="Type" className="tn-field" value={type} options={TYPE_OPTIONS} testId="notes-lane-type" onChange={(v) => { setType(v); if (note) setWhy(updateTimelineNote(note.id, { type: v })) }} />
            <Select label="Status" className="tn-field" value={status} options={STATUS_OPTIONS} testId="notes-lane-status" onChange={(v) => { setStatus(v); if (note) setWhy(updateTimelineNote(note.id, { status: v })) }} />
          </div>
          <TextArea label="Note" className="tn-field" rows={3} maxLength={2000} value={text} data-testid="notes-lane-text" placeholder="Type a note…" onChange={setText} onBlur={() => { if (note) commit() }} />
          {why ? <p className="ui-hint ui-tone-error" role="status" data-testid="notes-lane-why">{why}</p> : null}
          <div className="tn-actions">
            {note ? (
              <Button kind="ghost" className="tn-delete" data-testid="notes-lane-delete" title="Delete this note (Undo brings it back)" onClick={() => { const err = removeTimelineNote(note.id); if (err) setWhy(err); else onClose() }}>Delete</Button>
            ) : (
              <span />
            )}
            <Button kind="primary" data-testid="notes-lane-done" onClick={() => close('action')}>Done</Button>
          </div>
        </div>
      </div>
    </span>
  )
}
