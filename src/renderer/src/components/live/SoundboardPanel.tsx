import { useEffect, useMemo, useRef, useState } from 'react'
import { Button, Notice, Section, TextField } from '../../ui'
import { validSoundPath, type PadEffect } from '../../../../shared/live/soundboard'
import {
  createMidiPadInput, createSoundboardController, createStoragePadStore, type KeyValueStorage, type SoundPlayer
} from '../../../../shared/live/soundboardRuntime'

/**
 * Live soundboard panel (LP-soundboard-pads). Dark behind `liveStudio`. Pads are user audio files; pressing a
 * pad here goes through the same `handlePadEvent` as hotkeys/MIDI/HID, so debounce, lock and toggle rules match.
 * Playback, device adapters and lights are wired by the caller through `onEffect` (none are bundled here).
 */
interface Props {
  locked: boolean
  armed: boolean
  onEffect: (e: PadEffect) => void
  /** Profile whose pad set is stored (localStorage, validated on load). */
  profileId?: string
  /** Real playback via the audio path; absent = pads are silent (no fake playback). */
  player?: SoundPlayer
}

const SILENT: SoundPlayer = { start: () => undefined, stop: () => undefined }

function browserStorage(): KeyValueStorage | null {
  try { return window.localStorage } catch { return null }
}

export function SoundboardPanel({ locked, armed, onEffect, profileId = 'default', player }: Props): React.JSX.Element {
  const onEffectRef = useRef(onEffect)
  onEffectRef.current = onEffect
  const playerRef = useRef(player ?? SILENT)
  playerRef.current = player ?? SILENT
  const controller = useMemo(() => {
    const storage = browserStorage()
    return createSoundboardController({
      player: { start: (p, e) => playerRef.current.start(p, e), stop: (id) => playerRef.current.stop(id) },
      sinks: {
        scene: (sceneId) => onEffectRef.current({ type: 'scene', sceneId }),
        mute: (sourceId) => onEffectRef.current({ type: 'mute', sourceId }),
        marker: (label) => onEffectRef.current({ type: 'marker', label }),
        replay: () => onEffectRef.current({ type: 'replay' })
      },
      store: storage ? createStoragePadStore(storage, profileId) : undefined
    })
  }, [profileId])
  const [, bump] = useState(0)
  const refresh = (): void => bump((n) => n + 1)
  const set = controller.set()
  const rt = controller.runtime()
  const [path, setPath] = useState('')
  const [note, setNote] = useState<string | null>(null)

  // Locking the session stops every playing pad.
  useEffect(() => { if (locked) { controller.stopAll(); refresh() } }, [locked, controller])
  useEffect(() => () => controller.stopAll(), [controller])

  // Global MIDI pads: main forwards raw note/CC bytes while subscribed (flag + unlocked gated there); pad rules run here.
  const lockedRef = useRef(locked)
  lockedRef.current = locked
  const armedRef = useRef(armed)
  armedRef.current = armed
  useEffect(() => {
    const bridge = window.api.audio?.liveSoundboardMidi
    if (!bridge) return
    const input = createMidiPadInput(controller, () => ({ focused: true, locked: lockedRef.current, armed: armedRef.current }))
    const off = bridge.onMidi((bytes) => {
      if (Array.isArray(bytes)) { input(bytes as number[]); refresh() }
    })
    void bridge.subscribe(true)
    return () => { off(); void bridge.subscribe(false) }
  }, [controller])

  const add = (): void => {
    if (!validSoundPath(path)) { setNote('Choose a local audio file (wav, mp3, flac, ogg, m4a, aac).'); return }
    const id = `pad${set.sounds.length + 1}`
    const label = path.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, '') ?? id
    controller.replaceSet({
      ...set,
      sounds: [...set.sounds, { id, label, path, loop: false, gain: 1 }],
      macros: [...set.macros, { id: `m-${id}`, source: 'hotkey', trigger: `pad:${id}`, action: 'soundboard', target: id }]
    })
    setPath('')
    setNote(null)
    refresh()
  }

  const press = (padId: string): void => {
    setNote(controller.handle({ source: 'hotkey', trigger: `pad:${padId}`, at: Date.now() }, { focused: true, locked, armed }))
    refresh()
  }

  const stopAll = (): void => { controller.stopAll(); refresh() }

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
