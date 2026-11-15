import { useEffect, useRef, useState } from 'react'
import type { MusicInsert } from '../../../../../shared/audioInserts'
import { convIrLayoutLabel, convIrState } from '../../../../../shared/music/convIr'
import type { MusicSource } from '../../../../../shared/music/sources'
import { insertSpace, type SpacePreset } from '../../../../../shared/music/spacePresets'
import { Button, Select } from '../../../ui'
import { pickImpulseResponse } from '../../../store/convIrImport'
import { SpaceDesigner } from './SpaceDesigner'

// The Import impulse response command (Ctrl K) reaches the panel on screen through this bridge (view state only). The file
// picker belongs to the panel because the panel shows the refusal; a command for a panel not yet mounted waits for it.
const panels = new Map<string, () => void>()
let pendingImport: string | null = null

/**
 * Starts the import in the panel of convolution reverb `insertId`. Returns true when that panel is not on screen: the import
 * is remembered and the caller opens the editor, whose panel starts it as it mounts.
 */
export function requestIrImport(insertId: string): boolean {
  const run = panels.get(insertId)
  if (run) {
    run()
    return false
  }
  pendingImport = insertId
  return true
}

// Same bridge for "Measure a room…" (Ctrl K): the wizard opens from the reverb's panel so Save can point that reverb at it.
const measurePanels = new Map<string, () => void>()
let pendingMeasure: string | null = null

/** Opens the room measurement wizard in the panel of `insertId`; true = not on screen yet (the caller opens the editor). */
export function requestSpaceMeasure(insertId: string): boolean {
  const run = measurePanels.get(insertId)
  if (run) {
    run()
    return false
  }
  pendingMeasure = insertId
  return true
}

/**
 * Convolution reverb: the user's own impulse response (FEATURE-convolution-reverb-user-ir). Picks one WAV/AIFF file, checks
 * it (mono / stereo / 4-channel true stereo, at most 12 s) and hands a project source to `onPick`; the import goes through the
 * normal audio import, so a protected project stores it as protected project media. Shows what plays: the file (name, length,
 * layout) or, when the own file cannot be used, the reason and that the built-in space plays.
 */
export function ConvIrPanel({ ins, sources, sampleRate, onPick, spaces = [], onSpace, target }: {
  ins: MusicInsert
  sources: readonly MusicSource[]
  /** Project rate in Hz (the IR is decoded at this rate). */
  sampleRate: number
  onPick: (source: MusicSource) => void
  /** The section's usable space presets (`sectionSpaces`); the picker is shown when there is at least one. */
  spaces?: readonly SpacePreset[]
  /** A saved space was chosen: the caller sends the chain edit (`insertWithSpace`, one undo step). */
  onSpace?: (preset: SpacePreset) => void
  /** The chain this reverb is in (track id or "@master"); given = "Measure a room…" is offered and Save points this reverb at the room. */
  target?: string
}): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const [measuring, setMeasuring] = useState(false)
  useEffect(() => {
    if (!target) return
    const run = (): void => setMeasuring(true)
    measurePanels.set(ins.id, run)
    if (pendingMeasure === ins.id) {
      pendingMeasure = null
      run()
    }
    return () => { if (measurePanels.get(ins.id) === run) measurePanels.delete(ins.id) }
  }, [ins.id, target])
  const [refused, setRefused] = useState('')
  const st = convIrState(ins, { sources: [...sources] })
  const current = insertSpace(ins, spaces)
  const choose = async (): Promise<void> => {
    setRefused('')
    setBusy(true)
    try {
      const r = await pickImpulseResponse(sources, sampleRate)
      if (!r) return
      if (!r.ok) return setRefused(r.reason)
      onPick(r.source)
    } finally {
      setBusy(false)
    }
  }
  const latest = useRef(choose)
  latest.current = choose
  const busyRef = useRef(busy)
  busyRef.current = busy
  useEffect(() => {
    const run = (): void => { if (!busyRef.current) void latest.current() }
    panels.set(ins.id, run)
    if (pendingImport === ins.id) {
      pendingImport = null
      run()
    }
    return () => { if (panels.get(ins.id) === run) panels.delete(ins.id) }
  }, [ins.id])
  return (
    <div className="fx-conv-ir" data-testid="conv-ir">
      <Button kind="secondary" disabled={busy} onClick={() => void choose()} data-testid="conv-ir-import" title="Use your own impulse response file (WAV or AIFF; mono, stereo or 4-channel true stereo; up to 12 seconds)">
        Import impulse response…
      </Button>
      {target ? (
        <Button kind="secondary" disabled={busy} onClick={() => setMeasuring(true)} data-testid="conv-ir-measure" title="Measure a real room with a speaker and a microphone and save it as a space">
          Measure a room…
        </Button>
      ) : null}
      {measuring && target ? <SpaceDesigner use={{ target, insertId: ins.id }} onClose={() => setMeasuring(false)} /> : null}
      {spaces.length > 0 && onSpace ? (
        <Select
          label="Saved space"
          testId="conv-ir-space"
          value={current?.id ?? ''}
          options={[{ value: '', label: current ? current.name : 'Choose a saved space…', disabled: true }, ...spaces.map((p) => ({ value: p.id, label: p.name }))]}
          onChange={(id) => { const p = spaces.find((x) => x.id === id); if (p) onSpace(p) }}
        />
      ) : null}
      {st.kind === 'user' ? (
        <output className="fx-conv-ir-file" data-testid="conv-ir-file">
          {st.source.name} · {st.source.duration.toFixed(2)} s · {convIrLayoutLabel(st.source.channels)}
        </output>
      ) : null}
      {st.kind === 'fallback' ? <output role="status" className="fx-notice" data-testid="conv-ir-fallback">{st.reason}</output> : null}
      {refused ? <output role="alert" className="fx-notice" data-testid="conv-ir-refused">{refused}</output> : null}
    </div>
  )
}

export { withUserIr } from './convIrImport'
