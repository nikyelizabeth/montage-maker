import { useState } from 'react'
import { Button, Notice, Section, TextField } from '../../ui'
import {
  emptyPadSet, handlePadEvent, initialPadRuntime, stopAllSounds, validSoundPath,
  type PadEffect, type PadSet
} from '../../../../shared/live/soundboard'

/**
 * Live soundboard panel (LP-soundboard-pads). Dark behind `liveStudio`. Pads are user audio files; pressing a
 * pad here goes through the same `handlePadEvent` as hotkeys/MIDI/HID, so debounce, lock and toggle rules match.
 * Playback, device adapters and lights are wired by the caller through `onEffect` (none are bundled here).
 */
interface Props {
  locked: boolean
  armed: boolean
  onEffect: (e: PadEffect) => void
}

export function SoundboardPanel({ locked, armed, onEffect }: Props): React.JSX.Element {
  const [set, setSet] = useState<PadSet>(emptyPadSet)
  const [rt, setRt] = useState(initialPadRuntime)
  const [path, setPath] = useState('')
  const [note, setNote] = useState<string | null>(null)

  const add = (): void => {
    if (!validSoundPath(path)) { setNote('Choose a local audio file (wav, mp3, flac, ogg, m4a, aac).'); return }
    const id = `pad${set.sounds.length + 1}`
    const label = path.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, '') ?? id
    setSet({
      sounds: [...set.sounds, { id, label, path, loop: false, gain: 1 }],
      macros: [...set.macros, { id: `m-${id}`, source: 'hotkey', trigger: `pad:${id}`, action: 'soundboard', target: id }]
    })
    setPath('')
    setNote(null)
  }

  const press = (padId: string): void => {
    const r = handlePadEvent(set, rt, { source: 'hotkey', trigger: `pad:${padId}`, at: Date.now() }, { focused: true, locked, armed })
    setRt(r.runtime)
    setNote(r.ignored)
    if (r.effect) onEffect(r.effect)
  }

  const stopAll = (): void => {
    const s = stopAllSounds(rt)
    setRt(s.runtime)
    s.effects.forEach(onEffect)
  }

  return (
    <Section title="Soundboard">
      <div data-testid="live-soundboard" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <TextField label="Audio file path" value={path} onChange={setPath} disabled={locked} />
        <Button data-testid="live-soundboard-add" disabled={locked} onClick={add}>Add pad</Button>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {set.sounds.map((p) => (
            <Button key={p.id} data-testid={`live-soundboard-pad-${p.id}`} disabled={locked} onClick={() => press(p.id)}>
              {rt.playing.includes(p.id) ? `■ ${p.label}` : p.label}
            </Button>
          ))}
        </div>
        {rt.playing.length ? <Button data-testid="live-soundboard-stop" onClick={stopAll}>Stop all</Button> : null}
        {note ? <Notice>{note}</Notice> : null}
      </div>
    </Section>
  )
}
