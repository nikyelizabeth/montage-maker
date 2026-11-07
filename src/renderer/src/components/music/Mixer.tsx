import { useEffect, useRef, useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { MAX_GAIN_DB, MIN_GAIN_DB } from '../../../../shared/music/model'
import { dbLabel } from '../../../../shared/musicUi'
import { musicCommand } from '../../store/musicEdits'
import { RecordInputs } from './RecordInputs'
import { Fader, LevelMeter, PanKnob } from './Strip'

/**
 * Mixer of the Music Studio (DAW-B9c), docked inside the Music workspace: one strip per audio track (fader, pan, mute, solo) and
 * the master strip. Faders and pan change locally while dragged and are committed as ONE `setTrack` / `setMaster` command when the
 * gesture ends (pointer up, key up), so Undo is one step per gesture, not per event. The engine reports only the output peak, so the
 * master strip carries the meter (with peak hold); track strips show no meter rather than a made-up one. Stereo for now.
 */
const clampDb = (db: number): number => Math.max(MIN_GAIN_DB, Math.min(MAX_GAIN_DB, db))
const toDb = (peak: number): number => (peak > 0.00001 ? 20 * Math.log10(peak) : -Infinity)
const HOLD_MS = 1500

/** A value shown while it is being dragged and committed once at the end of the gesture. */
function useGesture<T>(value: T, commit: (v: T) => void): [T, (v: T) => void, () => void] {
  const [local, setLocal] = useState<T | null>(null)
  const pending = useRef<T | null>(null)
  return [
    local ?? value,
    (v) => {
      pending.current = v
      setLocal(v)
    },
    () => {
      const v = pending.current
      pending.current = null
      setLocal(null)
      if (v !== null && v !== value) commit(v)
    }
  ]
}

function MixerMeter({ label }: { label: string }): React.JSX.Element {
  const [peak, setPeak] = useState(0)
  const [hold, setHold] = useState<{ db: number; at: number }>({ db: -Infinity, at: 0 })
  useEffect(
    () =>
      window.api.audio.onMeters((m) => {
        const p = Number((m as { outputPeak?: number }).outputPeak) || 0
        const db = toDb(p)
        const now = Date.now()
        setPeak(p)
        setHold((h) => (db >= h.db || now - h.at > HOLD_MS ? { db, at: now } : h))
      }),
    []
  )
  return (
    <span data-testid="mixer-master-meter" data-peak={peak.toFixed(4)}>
      <LevelMeter kind="peak" db={toDb(peak)} hold={hold.db} label={label} vertical />
    </span>
  )
}

/** DAW-C7: the label of a non-audio track kind (audio tracks show no label). */
const TYPE_LABEL: Record<string, string> = { folder: 'Folder', bus: 'Group', aux: 'Return' }

function TrackStrip({ track }: { track: MusicSection['tracks'][number] }): React.JSX.Element {
  const [db, setDb, endDb] = useGesture(track.gainDb, (v) => musicCommand({ op: 'setTrack', id: track.id, gainDb: clampDb(v) }))
  const [pan, setPan, endPan] = useGesture(track.pan, (v) => musicCommand({ op: 'setTrack', id: track.id, pan: Math.max(-1, Math.min(1, v)) }))
  const end = (): void => {
    endDb()
    endPan()
  }
  return (
    <section className="mx-strip" data-testid="mixer-strip" data-track-type={track.type} aria-label={`Channel ${track.name}`} onPointerUp={end} onKeyUp={end}>
      <h4 className="mx-name" title={track.name}>
        {track.name}
      </h4>
      {TYPE_LABEL[track.type] ? <span className="mx-type">{TYPE_LABEL[track.type]}</span> : null}
      <PanKnob pan={pan} label={track.name} onChange={setPan} />
      <Fader db={db} label={track.name} onChange={(v) => setDb(clampDb(v))} />
      <output className="mu-readout" aria-live="off">
        {dbLabel(db)} dB
      </output>
      <div className="mu-toggles" role="group" aria-label={`${track.name} controls`}>
        <button type="button" className={`mu-toggle t-mute${track.mute ? ' on' : ''}`} data-testid="mixer-mute" aria-pressed={track.mute} aria-label={`Mute ${track.name}`} title="Mute" onClick={() => musicCommand({ op: 'setTrack', id: track.id, mute: !track.mute })}>
          M
        </button>
        <button type="button" className={`mu-toggle t-solo${track.solo ? ' on' : ''}`} data-testid="mixer-solo" aria-pressed={track.solo} aria-label={`Solo ${track.name}`} title="Solo" onClick={() => musicCommand({ op: 'setTrack', id: track.id, solo: !track.solo })}>
          S
        </button>
      </div>
    </section>
  )
}

function MasterStrip({ gainDb }: { gainDb: number }): React.JSX.Element {
  const [db, setDb, end] = useGesture(gainDb, (v) => musicCommand({ op: 'setMaster', gainDb: clampDb(v) }))
  return (
    <section className="mx-strip mx-master" data-testid="mixer-master" aria-label="Channel Master" onPointerUp={end} onKeyUp={end}>
      <h4 className="mx-name">Master</h4>
      <div className="mu-fader-row">
        <Fader db={db} label="Master" onChange={(v) => setDb(clampDb(v))} />
        <MixerMeter label="Master" />
      </div>
      <output className="mu-readout" aria-live="off">
        {dbLabel(db)} dB
      </output>
    </section>
  )
}

export function Mixer({ section }: { section: MusicSection }): React.JSX.Element {
  return (
    <div className="mixer" data-testid="mixer" role="group" aria-label="Mixer">
      <div className="mx-strips">
        {section.tracks.map((t) => t.type === 'audio' ? (
          <TrackStrip key={t.id} track={t} />
        ) : (
          <section key={t.id} className="mx-strip" data-testid="mixer-pending-track" aria-label={`Saved track ${t.name}`}>
            <h4 className="mx-name">{t.name}</h4>
            <p className="muted small">{t.type === 'midi' ? 'Edit MIDI notes in the piano roll below. Plays through the built-in instrument.' : `Saved ${TYPE_LABEL[t.type] ?? t.type} track. It plays through the built-in instrument when it has MIDI clips; editing it is unavailable in this version.`}</p>
          </section>
        ))}
      </div>
      <MasterStrip gainDb={section.master.gainDb} />
      <RecordInputs />
    </div>
  )
}
