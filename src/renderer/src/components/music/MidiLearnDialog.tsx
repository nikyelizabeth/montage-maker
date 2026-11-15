import { useCallback, useEffect, useRef, useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { clearMidiControls, learnMidiControl, MIDI_LEARNABLE_TRANSPORT_ACTIONS, midiControlExtraBindings, removeMidiControlBinding, validateMidiControlMap, type MidiControlMap, type MidiControlSource, type MidiControlTarget } from '../../../../shared/midiControlMap'
import { Button, Dialog, Notice, Popover } from '../../ui'
import { runCommand } from '../../store/commands'
import { loadMidiControlMap, onMidiLearned, saveMidiControlMap, setMidiLearn } from '../../store/midiControl'

/**
 * DAW-E8b cp4: learn dialog. "Learn" on a target arms main's learn mode; the next usable controller message arrives as
 * `midiControl:learned` and binds through the same pure `learnMidiControl` (refusals are shown verbatim). The table is saved
 * per profile through `midiControl:set`; nothing is written to the project.
 * FIX-DAW-E8b: rows are a fixed 3-column grid (label | status | actions), the armed row is highlighted and keeps keyboard focus
 * (Cancel while armed, back to Learn after), the armed state is announced politely, and Clear all asks first.
 */
const targetKey = (t: MidiControlTarget): string => t.kind === 'transport' ? `transport:${t.action}` : `${t.kind}:${t.trackId}`
const sourceText = (s: MidiControlSource): string => `${s.kind === 'cc' ? 'CC' : 'Note'} ${s.number}, channel ${s.channel + 1}`
const TRANSPORT_LABEL: Record<string, string> = { play: 'Play', stop: 'Stop', record: 'Record', loop: 'Loop' }
const ARMED_TEXT = 'Move a control or press a key…'

type ExtraRow = { id: string; label: string; source: MidiControlSource }

function ExtraGroup({ heading, testId, rows, onUnbind }: { heading: string; testId: string; rows: ExtraRow[]; onUnbind: (id: string) => void }): React.JSX.Element | null {
  if (rows.length === 0) return null
  return (
    <>
      <li className="midi-learn-heading" data-testid={testId}>{heading}</li>
      {rows.map(({ id, label, source }) => (
        <li key={id} className="midi-learn-row" data-testid="midi-learn-extra-row">
          <span className="midi-learn-label">{label}</span>
          <span className="midi-learn-status is-bound">{sourceText(source)}</span>
          <span className="midi-learn-actions">
            <Button aria-label={`Unbind ${label}`} data-testid="midi-learn-unbind-extra" onClick={() => onUnbind(id)}>Unbind</Button>
          </span>
        </li>
      ))}
    </>
  )
}

export function MidiLearnDialog({ section, onClose }: { section: MusicSection; onClose: () => void }): React.JSX.Element {
  const [map, setMap] = useState<MidiControlMap>(clearMidiControls())
  const [learning, setLearning] = useState<MidiControlTarget | null>(null)
  const [message, setMessage] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const mapRef = useRef(map)
  mapRef.current = map
  const learningRef = useRef(learning)
  learningRef.current = learning
  const listRef = useRef<HTMLUListElement>(null)
  const doneRef = useRef<HTMLButtonElement>(null)
  const lastArmed = useRef<string | null>(null)

  const save = useCallback(async (next: MidiControlMap): Promise<boolean> => {
    const r = await saveMidiControlMap(next)
    if (!r.ok) { setMessage(r.error ?? 'The controller mapping could not be saved.'); return false }
    setMap(next)
    return true
  }, [])

  useEffect(() => {
    let alive = true
    void (async () => {
      const r = await loadMidiControlMap()
      if (!alive) return
      setMap(validateMidiControlMap(r.map) ?? clearMidiControls())
      if (r.notice) setMessage(r.notice)
      setLoaded(true)
    })()
    const off = onMidiLearned((bytes: unknown) => {
      const target = learningRef.current
      if (!target || !Array.isArray(bytes)) return
      setLearning(null)
      const result = learnMidiControl(mapRef.current, target, bytes as number[], `mb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`)
      if (result.status === 'bound') { void save(result.map).then(ok => { if (ok) setMessage('Bound.') }) }
      else if (result.status === 'refused') setMessage(result.reason)
      else setMessage('That message cannot be used for this control. Try another.')
    })
    return () => { alive = false; off(); setMidiLearn(false) }
  }, [save])

  // Keyboard focus follows the armed row: Cancel while armed, that row's Learn when learning ends (bound, refused or cancelled).
  useEffect(() => {
    const ul = listRef.current
    if (!ul) return
    const row = (k: string): HTMLElement | null => [...ul.querySelectorAll<HTMLElement>('[data-key]')].find(el => el.dataset.key === k) ?? null
    if (learning) {
      lastArmed.current = targetKey(learning)
      row(lastArmed.current)?.querySelector<HTMLElement>('[data-testid="midi-learn-cancel"]')?.focus()
    } else if (lastArmed.current) {
      const k = lastArmed.current
      lastArmed.current = null
      row(k)?.querySelector<HTMLElement>('[data-testid="midi-learn-start"]')?.focus()
    }
  }, [learning])

  const startLearn = (target: MidiControlTarget): void => {
    setMessage('')
    setLearning(target)
    setMidiLearn(true)
  }
  const stopLearn = (): void => { setLearning(null); setMidiLearn(false) }
  const unbind = (id: string): void => { void save(removeMidiControlBinding(map, id)).then(ok => { if (ok) setMessage('Unbound.') }) }
  const clearAll = (): void => {
    setConfirmClear(false)
    void save(clearMidiControls()).then(ok => {
      if (ok) setMessage('All controller bindings cleared.')
      doneRef.current?.focus() // Clear all is disabled now; keep focus inside the dialog
    })
  }

  const targets: { target: MidiControlTarget; label: string }[] = [
    ...MIDI_LEARNABLE_TRANSPORT_ACTIONS.map(action => ({ target: { kind: 'transport', action } as MidiControlTarget, label: TRANSPORT_LABEL[action] })),
    ...section.tracks.flatMap(t => [
      { target: { kind: 'trackVolume', trackId: t.id } as MidiControlTarget, label: `${t.name} volume` },
      { target: { kind: 'trackPan', trackId: t.id } as MidiControlTarget, label: `${t.name} pan` }
    ])
  ]
  const extra = midiControlExtraBindings(map, section.tracks.map(t => t.id))
  const unavailableRows: ExtraRow[] = extra.unavailable.map(b => ({ id: b.id, label: 'Record', source: b.source }))
  // POLISH-DAW-E8b R4/R5: orphan rows name the target and that the track is not in this project.
  const orphanRows: ExtraRow[] = extra.orphans.map(b => ({
    id: b.id,
    label: `${b.target.kind === 'trackPan' ? 'Pan' : 'Volume'} (track not in this project)`,
    source: b.source,
  }))
  const bindingFor = (t: MidiControlTarget) => map.bindings.find(b => targetKey(b.target) === targetKey(t))
  const armedLabel = learning ? targets.find(x => targetKey(x.target) === targetKey(learning))?.label ?? '' : ''

  return (
    <Dialog title="Controller mapping" onClose={onClose} size="M" className="midi-learn-dialog"
      headExtra={
        <Popover label="About controller mapping" testId="midi-learn-help" trigger={<span aria-hidden="true">?</span>}>
          {(close) => (
            <div className="midi-learn-help-text">
              <p>
                Press Learn, then move a fader or knob (CC) or press a pad or key (note) on your MIDI controller. Bindings belong to your profile, not the project.
              </p>
              <Button
                data-testid="midi-learn-help-open"
                onClick={() => {
                  close()
                  // Opens Help (F1); App listens for mm-open-help to land on Guides › Music, mixer and EQ › Controller mapping when wired.
                  window.dispatchEvent(new CustomEvent('mm-open-help', { detail: { topic: 'music-mixer', heading: 'Controller mapping' } }))
                  void runCommand('help.tutorial')
                }}
              >
                Open Help: Controller mapping
              </Button>
            </div>
          )}
        </Popover>
      }
      actions={<>
        <Button data-testid="midi-learn-clear" disabled={map.bindings.length === 0} onClick={() => setConfirmClear(true)}>Clear all…</Button>
        <Button ref={doneRef} kind="primary" data-primary autoFocus data-testid="midi-learn-done" onClick={onClose}>Done</Button>
      </>}>
      {message ? <Notice tone={/^(Bound|Unbound|All controller)/.test(message) ? 'neutral' : 'warn'} testId="midi-learn-message">{message}</Notice> : null}
      <p className="sr-only" role="status" aria-live="polite" data-testid="midi-learn-live">{learning ? `Learning ${armedLabel}. ${ARMED_TEXT}` : ''}</p>
      {!loaded ? <p>Loading…</p> : (
        <ul ref={listRef} className="midi-learn-list" data-testid="midi-learn-list">
          {targets.map(({ target, label }) => {
            const b = bindingFor(target)
            const key = targetKey(target)
            const armed = learning !== null && targetKey(learning) === key
            return (
              <li key={key} data-key={key} className={`midi-learn-row${armed ? ' is-armed' : ''}`} data-testid="midi-learn-row" aria-current={armed ? 'true' : undefined}>
                <span className="midi-learn-label">{label}</span>
                <span className={`midi-learn-status${b && !armed ? ' is-bound' : ''}`}>{armed ? ARMED_TEXT : b ? sourceText(b.source) : 'Not bound'}</span>
                <span className="midi-learn-actions">
                  {armed
                    ? <Button data-testid="midi-learn-cancel" aria-label={`Cancel learning ${label}`} onClick={stopLearn}>Cancel</Button>
                    : <Button data-testid="midi-learn-start" aria-label={`Learn ${label}`} onClick={() => startLearn(target)}>Learn</Button>}
                  {b ? <Button aria-label={`Unbind ${label}`} data-testid="midi-learn-unbind" onClick={() => unbind(b.id)}>Unbind</Button> : null}
                </span>
              </li>
            )
          })}
          <ExtraGroup heading="Not available yet" testId="midi-learn-unavailable-heading" rows={unavailableRows} onUnbind={unbind} />
          <ExtraGroup heading="Tracks not in this project" testId="midi-learn-other-heading" rows={orphanRows} onUnbind={unbind} />
        </ul>
      )}
      {confirmClear ? (
        <Dialog title="Clear all controller bindings?" size="S" icon="warn" onClose={() => {
          setConfirmClear(false)
          // POLISH-DAW-E8b R2: Cancel returns focus to Clear all…
          queueMicrotask(() => document.querySelector<HTMLElement>('[data-testid="midi-learn-clear"]')?.focus())
        }} actions={<>
          <Button autoFocus data-testid="midi-learn-clear-cancel" onClick={() => {
            setConfirmClear(false)
            queueMicrotask(() => document.querySelector<HTMLElement>('[data-testid="midi-learn-clear"]')?.focus())
          }}>Cancel</Button>
          <Button kind="danger" data-testid="midi-learn-clear-ok" onClick={clearAll}>Clear all</Button>
        </>}>
          <p data-testid="midi-learn-clear-confirm">This removes all {map.bindings.length} controller {map.bindings.length === 1 ? 'binding' : 'bindings'} from your profile, including those for other projects. You can learn them again.</p>
        </Dialog>
      ) : null}
    </Dialog>
  )
}
