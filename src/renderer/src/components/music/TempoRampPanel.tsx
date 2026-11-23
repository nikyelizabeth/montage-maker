import { useMemo, useState } from 'react'
import { TICKS_PER_QUARTER, TempoMap, MAX_BPM, MIN_BPM, type TempoEvent } from '../../../../shared/music/timebase'
import type { MusicSection } from '../../../../shared/music/model'
import { canRamp } from '../../../../shared/music/tempoRamps'
import { musicCommand, replaceTempoMap } from '../../store/musicEdits'
import { useMusicPlayhead } from '../../store/musicTransport'
import { Button, Switch, TextField as UiTextField } from '../../ui'

const say = (err: string | null): void => {
  if (err) window.alert(err)
}

/** One bpm field committed on Enter or blur (one undo step per commit). */
function BpmField({ value, onCommit, testId }: { value: number; onCommit: (bpm: number) => void; testId: string }): React.JSX.Element {
  const [text, setText] = useState<string | null>(null)
  const done = (): void => {
    const t = text
    setText(null)
    if (t === null) return
    const v = Number(t)
    if (t.trim() !== '' && Number.isFinite(v) && v !== value && v >= MIN_BPM && v <= MAX_BPM) onCommit(v)
  }
  return (
    <UiTextField
      label="BPM"
      type="number"
      data-testid={testId}
      value={text ?? String(value)}
      min={MIN_BPM}
      max={MAX_BPM}
      step={0.1}
      onChange={setText}
      onBlur={done}
      onKeyDown={(e) => {
        if (e.key === 'Enter') done()
        else if (e.key === 'Escape') setText(null)
      }}
    />
  )
}

/**
 * Tempo events with a "ramp to next" switch per event (MX-tempo-ramps). Edits are MusicCommands (setTempo with `ramp`) so each is one
 * undo step; removing an event uses the existing whole-map replace. All timing is the project's TempoMap; nothing here integrates tempo.
 */
export function TempoRampPanel({ section }: { section: MusicSection }): React.JSX.Element {
  const playhead = useMusicPlayhead()
  const events = section.tempoMap
  const map = useMemo(() => {
    try { return new TempoMap({ tempo: section.tempoMap, sig: section.timeSigMap }, section.sampleRate) } catch { return null }
  }, [section.tempoMap, section.timeSigMap, section.sampleRate])
  const barOf = (tick: number): string => {
    if (!map) return String(tick)
    const b = map.ticksToBbt(tick)
    return `${b.bar}.${b.beat}`
  }
  const addAtPlayhead = (): void => {
    if (!map) return
    const tick = Math.round(map.samplesToTicks(playhead) / TICKS_PER_QUARTER) * TICKS_PER_QUARTER // snapped to a beat
    if (events.some((e) => e.tick === tick)) { say('There is already a tempo change on this beat.'); return }
    const before = [...events].reverse().find((e) => e.tick < tick) ?? events[0]
    say(musicCommand({ op: 'setTempo', tick, bpm: before.bpm }))
  }
  const remove = (e: TempoEvent): void => say(replaceTempoMap(events.filter((x) => x.tick !== e.tick)))
  return (
    <div className="inspector-fields" data-testid="tempo-ramp-panel">
      {events.map((e, i) => (
        <div key={e.tick} className="inspector-row" data-testid={`tempo-event-${i}`}>
          <span className="muted">Bar {barOf(e.tick)}</span>
          <BpmField value={e.bpm} testId={`tempo-bpm-${i}`} onCommit={(bpm) => say(musicCommand({ op: 'setTempo', tick: e.tick, bpm }))} />
          <Switch
            label="Ramp to next"
            checked={!!e.ramp}
            disabled={!canRamp(events, i)}
            title={canRamp(events, i) ? 'Glide the tempo smoothly to the next tempo change' : 'The last tempo change has nothing to ramp to'}
            testId={`tempo-ramp-${i}`}
            onChange={() => say(musicCommand({ op: 'setTempo', tick: e.tick, bpm: e.bpm, ramp: !e.ramp }))}
          />
          {e.tick !== 0 && <Button data-testid={`tempo-remove-${i}`} title="Remove this tempo change" onClick={() => remove(e)}>Remove</Button>}
        </div>
      ))}
      <Button data-testid="tempo-add" title="Add a tempo change at the playhead (snapped to a beat)" onClick={addAtPlayhead}>Add tempo change</Button>
    </div>
  )
}
