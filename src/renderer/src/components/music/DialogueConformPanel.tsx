import { useEffect, useMemo, useState } from 'react'
import { CONFORM_CAPS, conformReviewText, DialogueConformError, parsePictureChangeMap, planDialogueConform, type PictureChange, type PictureChangeKind, type PictureChangeMap } from '../../../../shared/music/dialogueConform'
import { dmeRoleOf } from '../../../../shared/music/dmeRoles'
import { readMusic } from '../../../../shared/music/model'
import { FPS, framesToSamples, framesToTimecode, samplesToFrames, timecodeToFrames, type Fps } from '../../../../shared/music/timebase'
import { registerCommands } from '../../store/commands'
import { musicCommand } from '../../store/musicEdits'
import { musicPlayhead } from '../../store/musicTransport'
import { useProjectState } from '../../store/project'
import { Button, Checkbox, Dialog, Select, TimecodeField } from '../../ui'
import { labsFlagEnabled } from '../LabsSettingsSection'

/**
 * POST-conform dialogue conform (Ctrl K › Conform dialogue to picture change…, Labs: Dialogue conform). NOT the Library "Conform to
 * originals" dialog. Describe how the picture changed (inserts and deletes, in the old picture's timecode), pick the dialogue tracks, read
 * the preview of every move and trim, then Apply: one undo step, source files never touched. Clips a change falls inside, and clips that
 * lie wholly in deleted picture, are listed for review and left where they are.
 */
export const DIALOGUE_CONFORM_LABS_ID = 'labs.dialogueConform'
const FPS_OPTIONS = (Object.keys(FPS) as (keyof typeof FPS)[]).map((k) => ({ value: k as string, label: `${k} fps` }))
const KIND_OPTIONS: Array<{ value: PictureChangeKind; label: string }> = [{ value: 'insert', label: 'Picture added' }, { value: 'delete', label: 'Picture removed' }]
const DEFAULT_LENGTH_SECONDS = 2

export function DialogueConformHost(): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  useEffect(
    () =>
      registerCommands({
        'music.dialogueConform': {
          run: () => {
            if (!labsFlagEnabled(DIALOGUE_CONFORM_LABS_ID)) {
              window.dispatchEvent(new CustomEvent('mm-notice', { detail: 'Enable Dialogue conform in Settings → Labs first.' }))
              return
            }
            setOpen(true)
          }
        }
      }),
    []
  )
  return open ? <DialogueConformPanel onClose={() => setOpen(false)} /> : null
}

export function DialogueConformPanel({ onClose }: { onClose: () => void }): React.JSX.Element {
  const project = useProjectState().project
  const read = readMusic(project.music)
  const section = read.status === 'ok' ? read.section : null
  const map: PictureChangeMap = section?.pictureChange ?? { changes: [] }
  const audioTracks = useMemo(() => (section?.tracks ?? []).filter((t) => t.type === 'audio'), [section])
  const dialogueIds = useMemo(() => (section ? audioTracks.filter((t) => dmeRoleOf(section, t.id).role === 'dialogue').map((t) => t.id) : []), [section, audioTracks])
  const [chosen, setChosen] = useState<Record<string, boolean> | null>(null)
  const [fpsKey, setFpsKey] = useState<string>('24')
  const [kind, setKind] = useState<PictureChangeKind>('delete')
  const [note, setNote] = useState('')
  const fps: Fps = FPS[fpsKey as keyof typeof FPS]
  const rate = section?.sampleRate ?? 48000
  const isChosen = (id: string): boolean => (chosen ? chosen[id] === true : dialogueIds.includes(id))
  const scope = audioTracks.filter((t) => isChosen(t.id)).map((t) => t.id)
  const plan = useMemo(() => (section ? planDialogueConform(section.tracks, map, scope) : null), [section, map, scope.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps

  const tc = (sample: number): string => framesToTimecode(samplesToFrames(sample, rate, fps), fps)
  const parseTc = (text: string): number | null => {
    try { return framesToSamples(timecodeToFrames(text.trim(), fps), rate, fps) } catch { return null }
  }
  const trackName = (id: string): string => section?.tracks.find((t) => t.id === id)?.name ?? id
  const clipLabel = (trackId: string, clipId: string): string => `${trackName(trackId)} · ${clipId}`

  /** One undo step; a refusal becomes a message and nothing changes. */
  const save = (changes: PictureChange[]): string | null => {
    let next: PictureChangeMap
    try { next = parsePictureChangeMap({ ...map, changes }) } catch (e) {
      const why = e instanceof DialogueConformError ? e.message : 'The picture change is invalid.'
      setNote(why)
      return why
    }
    const why = musicCommand({ op: 'setPictureChange', pictureChange: next })
    setNote(why ?? '')
    return why
  }
  const add = (): void => {
    const at = Math.max(0, Math.round(musicPlayhead()))
    const change: PictureChange = { id: `pc-${crypto.randomUUID()}`, kind, at, length: Math.round(DEFAULT_LENGTH_SECONDS * rate) }
    save([...map.changes, change])
  }
  const patch = (id: string, p: Partial<PictureChange>): void => { save(map.changes.map((c) => (c.id === id ? { ...c, ...p } : c))) }
  const remove = (id: string): void => { save(map.changes.filter((c) => c.id !== id)) }
  const apply = (): void => {
    if (!plan || plan.moves.length === 0) return
    const why = musicCommand({ op: 'conformDialogue', moves: plan.moves })
    setNote(why ?? '')
    if (!why) onClose()
  }

  return (
    <Dialog title="Conform dialogue to picture change" size="L" onClose={onClose} className="dconf-dialog" actions={
      <>
        <Button data-testid="dconf-close" onClick={onClose}>Close</Button>
        <Button kind="primary" data-testid="dconf-apply" onClick={apply} disabled={!plan || plan.moves.length === 0} title="Move and trim the clips listed in the preview as one undo step">Apply conform</Button>
      </>
    }>
      {!section ? (
        <p className="ui-hint">Open or create a Music project first.</p>
      ) : (
        <div className="dconf-body">
          <div className="dconf-toolbar">
            <Select label="Add" value={kind} options={KIND_OPTIONS} onChange={(v) => setKind(v as PictureChangeKind)} testId="dconf-kind" />
            <Button onClick={add} disabled={map.changes.length >= CONFORM_CAPS.changes} data-testid="dconf-add" title="Add a picture change that starts at the playhead">Add change at playhead</Button>
            <Select label="Timecode" value={fpsKey} options={FPS_OPTIONS} onChange={setFpsKey} testId="dconf-fps" />
          </div>
          {map.changes.length === 0 ? (
            <p className="ui-hint" data-testid="dconf-empty">No picture changes yet. Move the playhead to where picture was added or removed in the old cut, then choose Add change at playhead.</p>
          ) : (
            <ul className="dconf-list" aria-label="Picture changes" data-testid="dconf-changes">
              {map.changes.map((c) => (
                <li key={c.id} className="dconf-row">
                  <span className="dconf-kind">{c.kind === 'insert' ? 'Added' : 'Removed'}</span>
                  <TimecodeField label="At" value={tc(c.at)} parse={parseTc} onCommit={(s) => patch(c.id, { at: s })} testId={`dconf-at-${c.id}`} />
                  <TimecodeField label="Length" value={tc(c.length)} parse={parseTc} onCommit={(s) => patch(c.id, { length: s })} testId={`dconf-len-${c.id}`} />
                  <Button kind="danger" onClick={() => remove(c.id)} title="Remove this picture change" data-testid={`dconf-remove-${c.id}`}>Remove</Button>
                </li>
              ))}
            </ul>
          )}
          <fieldset className="dconf-tracks">
            <legend>Dialogue tracks to conform</legend>
            {audioTracks.length === 0 ? <p className="ui-hint">No audio tracks.</p> : null}
            {audioTracks.map((t) => (
              <Checkbox key={t.id} label={t.name} checked={isChosen(t.id)} onChange={(v) => setChosen({ ...Object.fromEntries(audioTracks.map((x) => [x.id, isChosen(x.id)])), [t.id]: v })} testId={`dconf-track-${t.id}`} />
            ))}
          </fieldset>
          <div className="dconf-preview" aria-live="polite" data-testid="dconf-preview">
            <h4 className="dconf-h">Preview</h4>
            {!plan || (plan.moves.length === 0 && plan.review.length === 0) ? (
              <p className="ui-hint">{map.changes.length === 0 ? 'Add a picture change to see what would move.' : 'No clips on the chosen tracks would change.'}</p>
            ) : null}
            {plan?.moves.map((m) => (
              <div key={`${m.trackId}/${m.clipId}`} className="dconf-move" data-testid="dconf-move">
                <span className="dconf-clip">{clipLabel(m.trackId, m.clipId)}</span>
                <span>{m.kind === 'trim' ? 'Trim' : 'Move'}: {tc(m.fromStart)} → {tc(m.toStart)}{m.kind === 'trim' ? `, ${tc(m.fromLength)} → ${tc(m.toLength)} long` : ''}</span>
              </div>
            ))}
            {plan && plan.review.length > 0 ? <h4 className="dconf-h">Needs your review (left where it is)</h4> : null}
            {plan?.review.map((r) => (
              <div key={`${r.trackId}/${r.clipId}`} className="dconf-move is-review" data-testid="dconf-review">
                <span className="dconf-clip">{clipLabel(r.trackId, r.clipId)}</span>
                <span>{conformReviewText(r.reason)}</span>
              </div>
            ))}
            {plan && plan.unchanged > 0 ? <p className="ui-hint">{plan.unchanged} clip{plan.unchanged === 1 ? '' : 's'} not affected.</p> : null}
          </div>
          {note ? <p className="ui-hint ui-tone-error" role="alert" data-testid="dconf-error">{note}</p> : null}
        </div>
      )}
    </Dialog>
  )
}
