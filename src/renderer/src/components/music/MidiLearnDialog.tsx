import { useCallback, useEffect, useRef, useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { clearMidiControls, learnMidiControl, MIDI_TRANSPORT_ACTIONS, removeMidiControlBinding, validateMidiControlMap, type MidiControlMap, type MidiControlSource, type MidiControlTarget } from '../../../../shared/midiControlMap'
import { Button, Dialog, Notice } from '../../ui'

/**
 * DAW-E8b cp4: learn dialog. "Learn" on a target arms main's learn mode; the next usable controller message arrives as
 * `midiControl:learned` and binds through the same pure `learnMidiControl` (refusals are shown verbatim). The table is saved
 * per profile through `midiControl:set`; nothing is written to the project.
 */
const bridge = (): NonNullable<Window['api']['audio']>['midiControl'] | undefined => window.api.audio?.midiControl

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
    const r = await bridge()?.set(next) as { ok?: boolean; error?: string } | undefined
    if (r?.ok === false) { setMessage(r.error ?? 'The controller mapping could not be saved.'); return false }
    setMap(next)
    return true
  }, [])

  useEffect(() => {
    let alive = true
    void (async () => {
      const r = await bridge()?.get() as { map?: unknown; notice?: string } | undefined
      if (!alive) return
      setMap(validateMidiControlMap(r?.map) ?? clearMidiControls())
      if (r?.notice) setMessage(r.notice)
      setLoaded(true)
    })()
    const off = bridge()?.onLearned((bytes: unknown) => {
      const target = learningRef.current
      if (!target || !Array.isArray(bytes)) return
      setLearning(null)
      const result = learnMidiControl(mapRef.current, target, bytes as number[], `mb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`)
      if (result.status === 'bound') { void save(result.map).then(ok => { if (ok) setMessage('Bound.') }) }
      else if (result.status === 'refused') setMessage(result.reason)
      else setMessage('That message cannot be used for this control. Try another.')
    })
    return () => { alive = false; off?.(); void bridge()?.learn(false) }
  }, [save])

  const startLearn = (target: MidiControlTarget): void => {
    setMessage('')
    setLearning(target)
    void bridge()?.learn(true)
  }
  const stopLearn = (): void => { setLearning(null); void bridge()?.learn(false) }
  const unbind = (id: string): void => { void save(removeMidiControlBinding(map, id)).then(ok => { if (ok) setMessage('Unbound.') }) }

  const targets: { target: MidiControlTarget; label: string }[] = [
    ...MIDI_TRANSPORT_ACTIONS.map(action => ({ target: { kind: 'transport', action } as MidiControlTarget, label: TRANSPORT_LABEL[action] })),
    ...section.tracks.flatMap(t => [
      { target: { kind: 'trackVolume', trackId: t.id } as MidiControlTarget, label: `${t.name} volume` },
      { target: { kind: 'trackPan', trackId: t.id } as MidiControlTarget, label: `${t.name} pan` }
    ])
  ]
  const bindingFor = (t: MidiControlTarget) => map.bindings.find(b => targetKey(b.target) === targetKey(t))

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
        </ul>
      )}
    </Dialog>
  )
}
