import { useEffect, useRef, useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { MASTER_OUTPUT, MAX_GAIN_DB, MIN_GAIN_DB, OUTPUT_TARGET_TYPES, OUTPUT_TRACK_TYPES, outputChain } from '../../../../shared/music/model'
import { dbLabel } from '../../../../shared/musicUi'
import { nextMixName } from '../../../../shared/music/mixer'
import { musicCommand } from '../../store/musicEdits'
import { InsertStrip } from './InsertStrip'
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

function TrackStrip({ track, targets }: { track: MusicSection['tracks'][number]; targets: MusicSection['tracks'] }): React.JSX.Element {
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
      <InsertStrip target={track.id} name={track.name} inserts={track.inserts} />
      <PanKnob pan={pan} label={track.name} onChange={setPan} />
      <Fader db={db} label={track.name} onChange={(v) => setDb(clampDb(v))} />
      <output className="mu-readout" aria-live="off">
        {dbLabel(db)} dB
      </output>
      {OUTPUT_TRACK_TYPES.includes(track.type) ? (
        <select className="mx-output" data-testid="mixer-output" aria-label={`Output of ${track.name}`} title="Output" value={track.output?.to ?? MASTER_OUTPUT} onChange={(e) => musicCommand({ op: 'setOutput', id: track.id, to: e.target.value })}>
          <option value={MASTER_OUTPUT}>Master</option>
          {targets.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      ) : null}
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

function MasterStrip({ gainDb, inserts }: { gainDb: number; inserts: MusicSection['master']['inserts'] }): React.JSX.Element {
  const [db, setDb, end] = useGesture(gainDb, (v) => musicCommand({ op: 'setMaster', gainDb: clampDb(v) }))
  return (
    <section className="mx-strip mx-master" data-testid="mixer-master" aria-label="Channel Master" onPointerUp={end} onKeyUp={end}>
      <h4 className="mx-name">Master</h4>
      <InsertStrip target="@master" name="Master" inserts={inserts} />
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

/** DAW-C7: the kinds of mixer track that can be added from the mixer (audio tracks come from imports). */
const ADD_KINDS: Array<{ type: 'folder' | 'bus' | 'aux'; label: 'Folder' | 'Group' | 'Return' }> = [
  { type: 'folder', label: 'Folder' },
  { type: 'bus', label: 'Group' },
  { type: 'aux', label: 'Return' }
]

export function Mixer({ section }: { section: MusicSection }): React.JSX.Element {
  const [notice, setNotice] = useState('')
  const add = (type: 'folder' | 'bus' | 'aux', label: 'Folder' | 'Group' | 'Return'): void => {
    const why = musicCommand({ op: 'addTrack', id: crypto.randomUUID(), name: nextMixName(section, label), type })
    setNotice(why ?? '')
  }
  return (
    <div className="mixer" data-testid="mixer" role="group" aria-label="Mixer">
      <div className="mx-strips">
        {section.tracks.map((t) => (
          <TrackStrip key={t.id} track={t} targets={section.tracks.filter((x) => OUTPUT_TARGET_TYPES.includes(x.type) && x.id !== t.id && !outputChain(section, x.id).includes(t.id))} />
        ))}
        <div className="mx-add" role="group" aria-label="Add mixer track">
          {ADD_KINDS.map((k) => (
            <button key={k.type} type="button" className="mu-toggle" data-testid={`mixer-add-${k.type}`} onClick={() => add(k.type, k.label)}>
              + {k.label}
            </button>
          ))}
          {notice ? <output role="status">{notice}</output> : null}
        </div>
      </div>
      <MasterStrip gainDb={section.master.gainDb} inserts={section.master.inserts} />
      <RecordInputs />
    </div>
  )
}
