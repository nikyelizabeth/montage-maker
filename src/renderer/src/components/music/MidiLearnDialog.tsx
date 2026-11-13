import { useCallback, useEffect, useRef, useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { clearMidiControls, learnMidiControl, MIDI_LEARNABLE_TRANSPORT_ACTIONS, midiControlExtraBindings, removeMidiControlBinding, validateMidiControlMap, type MidiControlMap, type MidiControlSource, type MidiControlTarget } from '../../../../shared/midiControlMap'
import { Button, Dialog, Notice } from '../../ui'
import { loadMidiControlMap, onMidiLearned, saveMidiControlMap, setMidiLearn } from '../../store/midiControl'

/**
 * DAW-E8b cp4: learn dialog. "Learn" on a target arms main's learn mode; the next usable controller message arrives as
 * `midiControl:learned` and binds through the same pure `learnMidiControl` (refusals are shown verbatim). The table is saved
 * per profile through `midiControl:set`; nothing is written to the project.
 */
const targetKey = (t: MidiControlTarget): string => t.kind === 'transport' ? `transport:${t.action}` : `${t.kind}:${t.trackId}`
const sourceText = (s: MidiControlSource): string => `${s.kind === 'cc' ? 'CC' : 'Note'} ${s.number}, channel ${s.channel + 1}`
const TRANSPORT_LABEL: Record<string, string> = { play: 'Play', stop: 'Stop', record: 'Record', loop: 'Loop' }

export function MidiLearnDialog({ section, onClose }: { section: MusicSection; onClose: () => void }): React.JSX.Element {
  const [map, setMap] = useState<MidiControlMap>(clearMidiControls())
  const [learning, setLearning] = useState<MidiControlTarget | null>(null)
  const [message, setMessage] = useState('')
  const [loaded, setLoaded] = useState(false)
  const mapRef = useRef(map)
  mapRef.current = map
  const learningRef = useRef(learning)
  learningRef.current = learning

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

  const startLearn = (target: MidiControlTarget): void => {
    setMessage('')
    setLearning(target)
    setMidiLearn(true)
  }
  const stopLearn = (): void => { setLearning(null); setMidiLearn(false) }
  const unbind = (id: string): void => { void save(removeMidiControlBinding(map, id)).then(ok => { if (ok) setMessage('Unbound.') }) }

  const targets: { target: MidiControlTarget; label: string }[] = [
    ...MIDI_LEARNABLE_TRANSPORT_ACTIONS.map(action => ({ target: { kind: 'transport', action } as MidiControlTarget, label: TRANSPORT_LABEL[action] })),
    ...section.tracks.flatMap(t => [
      { target: { kind: 'trackVolume', trackId: t.id } as MidiControlTarget, label: `${t.name} volume` },
      { target: { kind: 'trackPan', trackId: t.id } as MidiControlTarget, label: `${t.name} pan` }
    ])
  ]
  const extra = midiControlExtraBindings(map, section.tracks.map(t => t.id))
  const extraRows: { id: string; label: string; note: string; binding: MidiControlMap['bindings'][number] }[] = [
    ...extra.unavailable.map(b => ({ id: b.id, label: 'Record', note: 'Not available yet', binding: b })),
    ...extra.orphans.map(b => ({ id: b.id, label: `${b.target.kind === 'trackPan' ? 'Pan' : 'Volume'} (other project)`, note: 'Track not in this project', binding: b }))
  ]
  const bindingFor =(t: MidiControlTarget) => map.bindings.find(b => targetKey(b.target) === targetKey(t))

  return (
    <Dialog title="Controller mapping" onClose={onClose} actions={<>
      <Button data-testid="midi-learn-clear" disabled={map.bindings.length === 0} onClick={() => void save(clearMidiControls()).then(ok => { if (ok) setMessage('All controller bindings cleared.') })}>Clear all</Button>
      <Button autoFocus data-testid="midi-learn-done" onClick={onClose}>Done</Button>
    </>}>
      {message ? <Notice tone={/^(Bound|Unbound|All controller)/.test(message) ? 'neutral' : 'warn'} data-testid="midi-learn-message">{message}</Notice> : null}
      {!loaded ? <p>Loading…</p> : (
        <ul data-testid="midi-learn-list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {targets.map(({ target, label }) => {
            const b = bindingFor(target)
            const armed = learning !== null && targetKey(learning) === targetKey(target)
            return (
              <li key={targetKey(target)} className="ui-inspector-row" data-testid="midi-learn-row">
                <span>{label}</span>
                <span className="small">{armed ? 'Move a control or press a key…' : b ? sourceText(b.source) : 'Not bound'}</span>
                {armed
                  ? <Button data-testid="midi-learn-cancel" onClick={stopLearn}>Cancel</Button>
                  : <Button data-testid="midi-learn-start" aria-label={`Learn ${label}`} onClick={() => startLearn(target)}>Learn</Button>}
                {b ? <Button aria-label={`Unbind ${label}`} data-testid="midi-learn-unbind" onClick={() => unbind(b.id)}>Unbind</Button> : null}
              </li>
            )
          })}
          {extraRows.length > 0 ? <li className="ui-inspector-row" data-testid="midi-learn-other-heading"><strong>Other projects</strong></li> : null}
          {extraRows.map(({ id, label, note, binding }) => (
            <li key={id} className="ui-inspector-row" data-testid="midi-learn-extra-row">
              <span>{label}</span>
              <span className="small">{note}, {sourceText(binding.source)}</span>
              <Button aria-label={`Unbind ${label}`} data-testid="midi-learn-unbind-extra" onClick={() => unbind(id)}>Unbind</Button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  )
}
