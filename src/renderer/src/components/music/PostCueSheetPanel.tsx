import { useEffect, useMemo, useState } from 'react'
import { markerTime, sortedMarkers } from '../../../../shared/montage/markers'
import { readMusic } from '../../../../shared/music/model'
import { CUE_CAPS, CUE_KINDS, CUE_KIND_LABEL, parsePostCueSheet, postCueSheetCsv, postCueSheetText, PostCueError, sortedCues, type CueKind, type PostCue, type PostCueSheet } from '../../../../shared/music/postCueSheet'
import { registerCommands } from '../../store/commands'
import { musicCommand } from '../../store/musicEdits'
import { musicPlayhead } from '../../store/musicTransport'
import { useProjectState } from '../../store/project'
import { saveCueSheetFile } from '../../store/postCueSheet'
import { Button, Dialog, Popover, Select, TextField } from '../../ui'
import { labsFlagEnabled } from '../LabsSettingsSection'

/**
 * POST-delivery-wiring cue sheet (Ctrl K › Post cue sheet…, Labs: Post cue sheet). NOT the CD cue sheet. A list of what plays and
 * when, with the source, licence and credit text the user types; only what is entered is exported (a blank stays blank, nothing is
 * marked "cleared"). Every edit is one undo step (`setPostCueSheet`). A protected project saves the file sealed (`.mmenc`) only:
 * the file is written by main, never by this window.
 */
export const POST_CUE_LABS_ID = 'labs.postCueSheet'
const KIND_OPTIONS = CUE_KINDS.map((k) => ({ value: k as string, label: CUE_KIND_LABEL[k] }))

/** "1:02.500", "1:02:03.5" or plain seconds to seconds; null when it is not a time. */
export function parseCueTime(text: string): number | null {
  const parts = text.trim().split(':')
  if (parts.length < 1 || parts.length > 3 || parts.some((p) => !/^\d+(\.\d+)?$/.test(p))) return null
  const n = parts.map(Number)
  const sec = n.length === 3 ? n[0]! * 3600 + n[1]! * 60 + n[2]! : n.length === 2 ? n[0]! * 60 + n[1]! : n[0]!
  return Number.isFinite(sec) && sec <= 1e7 ? sec : null
}

export function PostCueSheetHost(): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  useEffect(
    () =>
      registerCommands({
        'music.postCueSheet': {
          run: () => {
            if (!labsFlagEnabled(POST_CUE_LABS_ID)) {
              window.dispatchEvent(new CustomEvent('mm-notice', { detail: 'Enable Post cue sheet in Settings → Labs first.' }))
              return
            }
            setOpen(true)
          }
        }
      }),
    []
  )
  return open ? <PostCueSheetPanel onClose={() => setOpen(false)} /> : null
}

/** A text field that commits once, on blur or Enter (not per keystroke: one edit is one undo step). */
function CommitField({ label, value, onCommit, testId, hint, multiline }: { label: string; value: string; onCommit: (v: string) => void; testId: string; hint?: string; multiline?: boolean }): React.JSX.Element {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  const commit = (): void => { if (draft !== value) onCommit(draft) }
  return (
    <TextField label={label} value={draft} onChange={setDraft} hint={hint} data-testid={testId} spellCheck={false} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter' && !multiline) commit(); else if (e.key === 'Escape') setDraft(value) }} />
  )
}

export function PostCueSheetPanel({ onClose }: { onClose: () => void }): React.JSX.Element {
  const project = useProjectState().project
  const read = readMusic(project.music)
  const section = read.status === 'ok' ? read.section : null
  const sheet: PostCueSheet = section?.postCueSheet ?? { cues: [] }
  const rate = section?.sampleRate ?? 48000
  const cues = useMemo(() => sortedCues(sheet.cues), [sheet])
  const markers = useMemo(() => sortedMarkers(project.arrangement.markers ?? []), [project.arrangement.markers])
  const [selected, setSelected] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState('')
  const current = cues.find((c) => c.id === selected) ?? null

  /** One undo step; a refusal becomes a message and nothing changes. */
  const save = (next: PostCueSheet): boolean => {
    let parsed: PostCueSheet
    try { parsed = parsePostCueSheet(next) } catch (e) {
      setNote(e instanceof PostCueError ? e.message : 'The cue sheet is invalid.')
      return false
    }
    const why = musicCommand({ op: 'setPostCueSheet', postCueSheet: parsed })
    setNote(why ?? '')
    return !why
  }
  const setCues = (list: PostCue[]): boolean => save({ ...sheet, cues: list })
  const patch = (id: string, p: Partial<PostCue>): void => {
    const next = sheet.cues.map((c) => {
      if (c.id !== id) return c
      const merged = { ...c, ...p }
      for (const k of Object.keys(p) as (keyof PostCue)[]) if (merged[k] === '') delete merged[k]
      return merged
    })
    setCues(next)
  }
  const add = (): void => {
    const at = Math.max(0, musicPlayhead() / rate)
    const cue: PostCue = { id: `cue-${crypto.randomUUID()}`, title: 'New cue', kind: 'music', inSec: at, outSec: at + 5 }
    if (setCues([...sheet.cues, cue])) setSelected(cue.id)
  }
  const fromMarkers = (): void => {
    const have = new Set(sheet.cues.map((c) => c.id))
    const fresh: PostCue[] = markers
      .map((m): PostCue => ({ id: `mk-${m.id}`.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 64), title: m.name || 'Marker', kind: 'other', inSec: m.t, outSec: Math.max(m.t, m.end ?? m.t), ...(m.note ? { notes: m.note } : {}) }))
      .filter((c) => !have.has(c.id))
    if (fresh.length === 0) { setNote(markers.length === 0 ? 'This project has no markers.' : 'Every marker is already in the list.'); return }
    setCues([...sheet.cues, ...fresh])
  }
  const remove = (id: string): void => { if (setCues(sheet.cues.filter((c) => c.id !== id))) setSelected(null) }
  const exportFile = async (kind: 'csv' | 'txt'): Promise<void> => {
    if (sheet.cues.length === 0) { setNote('Add a cue first.'); return }
    const text = kind === 'csv' ? postCueSheetCsv(sheet) : postCueSheetText(sheet)
    const base = sheet.title ?? 'Project'
    const reply = await saveCueSheetFile(kind, text, base)
    if (!reply) { setNote('The cue sheet could not be saved.'); return }
    if (reply.cancelled) return
    if (!reply.ok) { setNote(reply.error ?? 'The cue sheet could not be saved.'); return }
    setNote('')
    setSaved(reply.sealed ? `Saved encrypted: ${reply.file}` : `Saved: ${reply.file}`)
  }

  return (
    <Dialog title="Post cue sheet" size="L" onClose={onClose} className="pcue-dialog" headExtra={
      <Popover label="About the post cue sheet" trigger={<span aria-hidden="true">?</span>}>
        <div data-testid="pcue-help">
          <p>List what plays and when: music, sound effects and dialogue. Source, composer, licence and credit are whatever you type; nothing is guessed and nothing is marked cleared.</p>
          <p>This is not the CD cue sheet. In a protected project the file is saved encrypted (.mmenc) only.</p>
        </div>
      </Popover>
    } actions={<Button data-testid="pcue-close" onClick={onClose}>Close</Button>}>
      {!section ? (
        <p className="ui-hint">Open or create a Music project first.</p>
      ) : (
        <div className="pcue-body">
          <div className="pcue-toolbar">
            <CommitField label="Sheet title" value={sheet.title ?? ''} onCommit={(v) => save({ ...sheet, title: v || undefined })} testId="pcue-title" />
            <Button onClick={add} disabled={sheet.cues.length >= CUE_CAPS.cues} data-testid="pcue-add" title="Add a cue that starts at the playhead">Add cue at playhead</Button>
            <Button onClick={fromMarkers} disabled={markers.length === 0} data-testid="pcue-from-markers" title={markers.length === 0 ? 'This project has no markers' : 'Add a cue for each marker that is not in the list yet'}>From markers</Button>
          </div>
          {cues.length === 0 ? (
            <p className="ui-hint" data-testid="pcue-empty">No cues yet. Move the playhead to where a sound starts and choose Add cue at playhead, or start from your markers.</p>
          ) : (
            <ul className="pcue-list" aria-label="Cues" data-testid="pcue-list">
              {cues.map((c, i) => (
                <li key={c.id} className={`pcue-row${c.id === selected ? ' is-selected' : ''}`}>
                  <Button kind={c.id === selected ? 'primary' : undefined} onClick={() => setSelected(c.id === selected ? null : c.id)} aria-pressed={c.id === selected} data-testid={`pcue-row-${c.id}`} title="Edit this cue">
                    {`${i + 1}. ${markerTime(c.inSec)}–${markerTime(c.outSec)}  ${c.title} (${CUE_KIND_LABEL[c.kind]})`}
                  </Button>
                  <Button kind="danger" onClick={() => remove(c.id)} title="Remove this cue" data-testid={`pcue-remove-${c.id}`}>Remove</Button>
                </li>
              ))}
            </ul>
          )}
          {current && (
            <fieldset className="pcue-edit" data-testid="pcue-edit">
              <legend>Edit cue</legend>
              <CommitField label="Title" value={current.title} onCommit={(v) => patch(current.id, { title: v })} testId="pcue-f-title" />
              <Select label="Type" value={current.kind} options={KIND_OPTIONS} onChange={(v) => patch(current.id, { kind: v as CueKind })} testId="pcue-f-kind" />
              <CommitField label="In (m:ss.mmm)" value={markerTime(current.inSec)} onCommit={(v) => { const s = parseCueTime(v); if (s === null) setNote('Use minutes and seconds, like 1:02.500.'); else patch(current.id, { inSec: s, outSec: Math.max(current.outSec, s) }) }} testId="pcue-f-in" />
              <CommitField label="Out (m:ss.mmm)" value={markerTime(current.outSec)} onCommit={(v) => { const s = parseCueTime(v); if (s === null) setNote('Use minutes and seconds, like 1:02.500.'); else patch(current.id, { outSec: s }) }} testId="pcue-f-out" />
              <CommitField label="Source (file, library item or speaker)" value={current.source ?? ''} onCommit={(v) => patch(current.id, { source: v })} testId="pcue-f-source" />
              <CommitField label="Composer" value={current.composer ?? ''} onCommit={(v) => patch(current.id, { composer: v })} testId="pcue-f-composer" />
              <CommitField label="Licence" value={current.licence ?? ''} onCommit={(v) => patch(current.id, { licence: v })} testId="pcue-f-licence" hint="Leave blank if you do not know." />
              <CommitField label="Credit text" value={current.attribution ?? ''} onCommit={(v) => patch(current.id, { attribution: v })} testId="pcue-f-attribution" />
              <CommitField label="Notes" value={current.notes ?? ''} onCommit={(v) => patch(current.id, { notes: v })} testId="pcue-f-notes" multiline />
            </fieldset>
          )}
          <div className="pcue-export">
            <Button onClick={() => void exportFile('csv')} disabled={cues.length === 0} data-testid="pcue-export-csv" title="Save the list as a CSV file for a spreadsheet">Export CSV…</Button>
            <Button onClick={() => void exportFile('txt')} disabled={cues.length === 0} data-testid="pcue-export-txt" title="Save the list as a plain text file">Export text…</Button>
          </div>
          {saved ? <p className="ui-hint" role="status" data-testid="pcue-saved">{saved}</p> : null}
          {note ? <p className="ui-hint ui-tone-error" role="alert" data-testid="pcue-error">{note}</p> : null}
        </div>
      )}
    </Dialog>
  )
}
