import { useEffect, useMemo, useState } from 'react'
import { addCue, ADR_CAPS, AdrError, removeCue, sortedCues, updateCue, type AdrCue, type AdrSection } from '../../../../shared/music/adrCues'
import { readMusic } from '../../../../shared/music/model'
import { FPS, framesToSamples, framesToTimecode, samplesToFrames, timecodeToFrames, type Fps } from '../../../../shared/music/timebase'
import { registerCommands } from '../../store/commands'
import { musicCommand } from '../../store/musicEdits'
import { musicPlayhead } from '../../store/musicTransport'
import { useProjectState } from '../../store/project'
import { Button, Dialog, Select, TextField, TimecodeField } from '../../ui'
import { labsFlagEnabled } from '../LabsSettingsSection'
import { AdrLoopControls } from './AdrLoopControls'

/**
 * POST-ADR cue list (Ctrl K › ADR cues…, Labs: ADR cues). Cues are plain data on the music section (`adrCues.ts`): add one at the
 * playhead, edit character / line / in / out, delete, and pick a cue to record it (`AdrLoopControls`). Every change is one undo
 * step through the `setAdr` music command. Cue text is never written to the take journal. Keyboard: Up/Down move through the list,
 * Delete removes the selected cue, everything else is reachable with Tab.
 */
export const ADR_LABS_ID = 'labs.adr'
const FPS_OPTIONS = (Object.keys(FPS) as (keyof typeof FPS)[]).map((k) => ({ value: k as string, label: `${k} fps` }))
const DEFAULT_LENGTH_SECONDS = 3

export function AdrCueHost(): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  useEffect(
    () =>
      registerCommands({
        'music.adrCues': {
          run: () => {
            if (!labsFlagEnabled(ADR_LABS_ID)) {
              window.dispatchEvent(new CustomEvent('mm-notice', { detail: 'Enable ADR cues in Settings → Labs first.' }))
              return
            }
            setOpen(true)
          }
        }
      }),
    []
  )
  return open ? <AdrCuePanel onClose={() => setOpen(false)} /> : null
}

function newCueId(): string {
  return `adr-${crypto.randomUUID()}`
}

export function AdrCuePanel({ onClose }: { onClose: () => void }): React.JSX.Element {
  const project = useProjectState().project
  const read = readMusic(project.music)
  const section = read.status === 'ok' ? read.section : null
  const adr: AdrSection = section?.adr ?? { cues: [] }
  const [selected, setSelected] = useState<string | null>(null)
  const [fpsKey, setFpsKey] = useState<string>('24')
  const [note, setNote] = useState('')
  const fps: Fps = FPS[fpsKey as keyof typeof FPS]
  const rate = section?.sampleRate ?? 48000
  const cues = useMemo(() => sortedCues(adr), [adr])
  const cue = cues.find((c) => c.id === selected) ?? null

  /** One undo step. A refusal thrown while building (invalid cue) becomes a message; nothing changes. */
  const apply = (build: () => AdrSection): string | null => {
    let next: AdrSection
    try { next = build() } catch (e) {
      const why = e instanceof AdrError ? e.message : 'The cue is invalid.'
      setNote(why)
      return why
    }
    const why = musicCommand({ op: 'setAdr', adr: next })
    setNote(why ?? '')
    return why
  }

  const tc = (sample: number): string => framesToTimecode(samplesToFrames(sample, rate, fps), fps)
  const parseTc = (text: string): number | null => {
    try { return framesToSamples(timecodeToFrames(text.trim(), fps), rate, fps) } catch { return null }
  }

  const add = (): void => {
    const start = Math.max(0, Math.round(musicPlayhead()))
    const id = newCueId()
    const why = apply(() => addCue(adr, { id, character: 'Character', line: '', inSample: start, outSample: start + Math.round(DEFAULT_LENGTH_SECONDS * rate), status: 'open' }))
    if (!why) setSelected(id)
  }
  const remove = (id: string): void => {
    const idx = cues.findIndex((c) => c.id === id)
    if (apply(() => removeCue(adr, id)) === null) setSelected(cues[idx + 1]?.id ?? cues[idx - 1]?.id ?? null)
  }
  const patch = (id: string, p: Parameters<typeof updateCue>[2]): void => { apply(() => updateCue(adr, id, p)) }

  const onListKey = (e: React.KeyboardEvent): void => {
    const i = cues.findIndex((c) => c.id === selected)
    if (e.key === 'ArrowDown' && i < cues.length - 1) { e.preventDefault(); setSelected(cues[i + 1].id) }
    else if (e.key === 'ArrowUp' && i > 0) { e.preventDefault(); setSelected(cues[i - 1].id) }
    else if (e.key === 'Delete' && cue) { e.preventDefault(); remove(cue.id) }
  }

  return (
    <Dialog title="ADR cues" size="L" onClose={onClose} className="adr-dialog" actions={<Button data-testid="adr-close" onClick={onClose}>Close</Button>}>
      {!section ? (
        <p className="ui-hint">Open or create a Music project first.</p>
      ) : (
        <div className="adr-body">
          <div className="adr-toolbar">
            <Button kind="primary" onClick={add} disabled={cues.length >= ADR_CAPS.cues} data-testid="adr-add" title="Add a cue that starts at the playhead">Add cue at playhead</Button>
            <Select label="Timecode" value={fpsKey} options={FPS_OPTIONS} onChange={setFpsKey} testId="adr-fps" />
          </div>
          {cues.length === 0 ? (
            <p className="ui-hint" data-testid="adr-empty">No cues yet. Move the playhead to where the line starts and choose Add cue at playhead.</p>
          ) : (
            <ul className="adr-list" role="listbox" aria-label="ADR cues" tabIndex={0} onKeyDown={onListKey} data-testid="adr-list">
              {cues.map((c) => (
                <li key={c.id} role="option" aria-selected={c.id === selected} className={c.id === selected ? 'adr-row is-selected' : 'adr-row'} onClick={() => setSelected(c.id)}>
                  <span className="adr-tc">{tc(c.inSample)}</span>
                  <span className="adr-char">{c.character}</span>
                  <span className="adr-line">{c.line || '(no line text)'}</span>
                  <span className="adr-status">{c.status ?? 'open'}{c.takeIds?.length ? ` · ${c.takeIds.length} take${c.takeIds.length === 1 ? '' : 's'}` : ''}</span>
                </li>
              ))}
            </ul>
          )}
          {cue ? <CueEditor key={cue.id} cue={cue} tc={tc} parseTc={parseTc} patch={patch} remove={remove} /> : null}
          {cue ? <AdrLoopControls cue={cue} adr={adr} section={section} onAdr={apply} /> : null}
          {note ? <p className="ui-hint ui-tone-error" role="alert" data-testid="adr-error">{note}</p> : null}
        </div>
      )}
    </Dialog>
  )
}

function CueEditor({ cue, tc, parseTc, patch, remove }: { cue: AdrCue; tc: (s: number) => string; parseTc: (t: string) => number | null; patch: (id: string, p: Parameters<typeof updateCue>[2]) => void; remove: (id: string) => void }): React.JSX.Element {
  const [character, setCharacter] = useState(cue.character)
  const [line, setLine] = useState(cue.line)
  return (
    <div className="adr-editor" role="group" aria-label="Edit cue" data-testid="adr-editor">
      <TextField label="Character" value={character} maxLength={80} onChange={setCharacter} onBlur={() => { if (character !== cue.character) patch(cue.id, { character }) }} data-testid="adr-character" />
      <TextField label="Line" value={line} maxLength={2000} onChange={setLine} onBlur={() => { if (line !== cue.line) patch(cue.id, { line }) }} data-testid="adr-line" />
      <TimecodeField label="In" value={tc(cue.inSample)} parse={parseTc} onCommit={(s) => patch(cue.id, { inSample: s })} testId="adr-in" />
      <TimecodeField label="Out" value={tc(cue.outSample)} parse={parseTc} onCommit={(s) => patch(cue.id, { outSample: s })} testId="adr-out" />
      <Select label="Status" value={cue.status ?? 'open'} options={[{ value: 'open', label: 'Open' }, { value: 'recorded', label: 'Recorded' }, { value: 'approved', label: 'Approved' }]} onChange={(status) => patch(cue.id, { status })} testId="adr-status" />
      <Button kind="danger" onClick={() => remove(cue.id)} data-testid="adr-delete" title="Delete this cue (takes stay in the project)">Delete cue</Button>
    </div>
  )
}
