import { useEffect, useRef, useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { MASTER_OUTPUT, MAX_GAIN_DB, MIN_GAIN_DB, OUTPUT_TARGET_TYPES, SEND_TRACK_TYPES } from '../../../../shared/music/model'
import { dbLabel } from '../../../../shared/musicUi'
import { groupGains } from '../../../../shared/mixerFeel'
import { musicCommand } from '../../store/musicEdits'
import { pickStrip, useMixerSelection } from '../../store/mixerSelection'
import { resetStripClip, useStripLevel } from '../../store/trackMeters'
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

const SEND_DEFAULT_DB = -12

/**
 * DAW-CARRY-2b: routing of one strip: where it plays to (master, a group or a return), polarity, and sends to returns.
 * Each change is one `setOutput` / `setTrack` / `setSend` / `removeSend` command (one undo step); a refusal (a loop) is shown.
 */
function RoutingControls({ section, track }: { section: MusicSection; track: MusicSection['tracks'][number] }): React.JSX.Element {
  const [why, setWhy] = useState<string | null>(null)
  const run = (cmd: Parameters<typeof musicCommand>[0]): void => setWhy(musicCommand(cmd))
  const targets = section.tracks.filter((x) => x.id !== track.id && OUTPUT_TARGET_TYPES.includes(x.type))
  const returns = section.tracks.filter((x) => x.type === 'aux')
  const sends = track.sends ?? []
  const canSend = SEND_TRACK_TYPES.includes(track.type)
  return (
    <div className="mx-routing" data-testid="mixer-routing" role="group" aria-label={`${track.name} routing`}>
      <label className="small">
        Output
        <select data-testid="mixer-output" value={track.output?.to ?? MASTER_OUTPUT} aria-label={`Output of ${track.name}`} onChange={(e) => run({ op: 'setOutput', id: track.id, to: e.target.value })}>
          <option value={MASTER_OUTPUT}>Master</option>
          {targets.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className={`mu-toggle${track.invert ? ' on' : ''}`} data-testid="mixer-invert" aria-pressed={track.invert === true} aria-label={`Invert polarity of ${track.name}`} title="Invert polarity" onClick={() => run({ op: 'setTrack', id: track.id, invert: !track.invert })}>
        Ø
      </button>
      {canSend
        ? sends.map((s) => (
            <div key={s.id} className="mx-send" data-testid="mixer-send">
              <span className="small">{section.tracks.find((x) => x.id === s.to)?.name ?? 'Return'}</span>
              <input type="range" min={MIN_GAIN_DB} max={MAX_GAIN_DB} step={0.5} value={s.level} aria-label={`Send level of ${track.name} to ${section.tracks.find((x) => x.id === s.to)?.name ?? 'return'}`} onChange={(e) => run({ op: 'setSend', trackId: track.id, send: { ...s, level: clampDb(Number(e.target.value)) } })} />
              <button type="button" className={`mu-toggle${s.post ? ' on' : ''}`} aria-pressed={s.post} title={s.post ? 'Post-fader (follows the fader)' : 'Pre-fader'} onClick={() => run({ op: 'setSend', trackId: track.id, send: { ...s, post: !s.post } })}>
                {s.post ? 'Post' : 'Pre'}
              </button>
              <button type="button" className="mu-toggle" aria-label={`Remove send to ${section.tracks.find((x) => x.id === s.to)?.name ?? 'return'}`} onClick={() => run({ op: 'removeSend', trackId: track.id, sendId: s.id })}>
                ×
              </button>
            </div>
          ))
        : null}
      {canSend && returns.some((r) => !sends.some((s) => s.to === r.id)) ? (
        <select data-testid="mixer-add-send" value="" aria-label={`Add a send from ${track.name}`} onChange={(e) => e.target.value && run({ op: 'setSend', trackId: track.id, send: { id: crypto.randomUUID(), to: e.target.value, level: SEND_DEFAULT_DB, post: true } })}>
          <option value="">Add send…</option>
          {returns.filter((r) => !sends.some((s) => s.to === r.id)).map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      ) : null}
      {why ? (
        <p className="muted small" role="status" data-testid="mixer-routing-refused">
          {why}
        </p>
      ) : null}
    </div>
  )
}

/**
 * MX-1: post-fader level of one strip, from the audio thread's per-block reports. Left and right peak bars share one peak hold, the
 * RMS bar is the louder channel, and the CLIP latch (a sample at or above 0 dBFS) stays lit until it is clicked.
 */
function StripMeters({ id, name }: { id: string; name: string }): React.JSX.Element {
  const lv = useStripLevel(id)
  return (
    <div className="mx-meters" data-testid="mixer-strip-meters" data-peak-l={lv.peakDbL.toFixed(2)} data-peak-r={lv.peakDbR.toFixed(2)} data-rms={lv.rmsDb.toFixed(2)} data-clip={lv.clip}>
      <LevelMeter kind="peak" db={lv.peakDbL} hold={lv.hold.db} label={`${name} left`} vertical />
      <LevelMeter kind="peak" db={lv.peakDbR} hold={lv.hold.db} label={`${name} right`} vertical />
      <LevelMeter kind="rms" db={lv.rmsDb} label={name} vertical />
      <button type="button" className={`mx-clip${lv.clip ? ' on' : ''}`} data-testid="mixer-clip" aria-pressed={lv.clip} aria-label={`Clip indicator of ${name}: ${lv.clips} clip${lv.clips === 1 ? '' : 's'}${lv.clip ? ', click to reset' : ''}`} title={lv.clip ? 'Clipped. Click to reset the clip indicator, the clip count, the max peak and the peak hold' : 'No clipping. Click to reset the clip count, the max peak and the peak hold'} onClick={() => resetStripClip(id)}>
        {lv.clip ? 'CLIP' : 'OK'}
        {lv.clips > 0 ? ` ×${lv.clips}` : ''}
      </button>
      <output className="mu-readout" data-testid="mixer-max-readout" aria-label={`${name} max peak`} aria-live="off">
        {`max ${lv.maxDb > -Infinity ? dbLabel(lv.maxDb) : '-inf'} dB`}
      </output>
      <output className="mu-readout" data-testid="mixer-peak-readout" aria-live="off">
        {lv.hold.db > -Infinity ? `${dbLabel(lv.hold.db)} dB` : '-inf dB'}
      </output>
      {/* MX-1b: clip warnings are announced once per new clip, not on every report */}
      <span className="sr-only" role="status" data-testid="mixer-clip-live">{lv.clips > 0 ? `${name} clipped, ${lv.clips} time${lv.clips === 1 ? '' : 's'}` : ''}</span>
    </div>
  )
}

interface FaderGesture { starts: Record<string, number>; latest: Record<string, number> }

function TrackStrip({ section, track, db, selected, onFader, onFaderEnd }: { section: MusicSection; track: MusicSection['tracks'][number]; db: number; selected: boolean; onFader: (db: number, alt: boolean) => void; onFaderEnd: () => void }): React.JSX.Element {
  const [pan, setPan, endPan] = useGesture(track.pan, (v) => musicCommand({ op: 'setTrack', id: track.id, pan: Math.max(-1, Math.min(1, v)) }))
  const end = (): void => {
    endPan()
    onFaderEnd()
  }
  const additive = (e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }): boolean => e.ctrlKey || e.metaKey || e.shiftKey
  return (
    <section className={`mx-strip${selected ? ' selected' : ''}`} data-testid="mixer-strip" data-track-type={track.type} data-selected={selected} aria-label={`Channel ${track.name}`} onPointerUp={end} onKeyUp={end}>
      <h4
        className="mx-name"
        title={`${track.name}: click to select (Ctrl/Cmd or Shift to add)`}
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        aria-label={`Select ${track.name}`}
        data-testid="mixer-select"
        onClick={(e) => pickStrip(track.id, additive(e))}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            pickStrip(track.id, additive(e))
          }
        }}
      >
        {track.name}
      </h4>
      {TYPE_LABEL[track.type] ? <span className="mx-type">{TYPE_LABEL[track.type]}</span> : null}
      <PanKnob pan={pan} label={track.name} onChange={setPan} onEnd={endPan} />
      <div className="mu-fader-row">
        <Fader db={db} label={track.name} onChange={onFader} onEnd={onFaderEnd} />
        <StripMeters id={track.id} name={track.name} />
      </div>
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
      <RoutingControls section={section} track={track} />
    </section>
  )
}

function MasterStrip({ gainDb }: { gainDb: number }): React.JSX.Element {
  const [db, setDb, end] = useGesture(gainDb, (v) => musicCommand({ op: 'setMaster', gainDb: clampDb(v) }))
  return (
    <section className="mx-strip mx-master" data-testid="mixer-master" aria-label="Channel Master" onPointerUp={end} onKeyUp={end}>
      <h4 className="mx-name">Master</h4>
      <div className="mu-fader-row">
        <Fader db={db} label="Master" onChange={(v) => setDb(clampDb(v))} onEnd={end} />
        <MixerMeter label="Master" />
      </div>
      <output className="mu-readout" aria-live="off">
        {dbLabel(db)} dB
      </output>
    </section>
  )
}

/**
 * MX-1b: fader moves. Dragging (or nudging) a fader moves the selected strips with it, keeping their offsets; Alt sets every
 * selected strip to the same value. The shown values follow the gesture, and the whole gesture is ONE `batch` command (one undo
 * step) when it ends. With no selection only the dragged strip moves. Nothing here creates a group or changes the mix ordering.
 */
export function Mixer({ section }: { section: MusicSection }): React.JSX.Element {
  const selection = useMixerSelection()
  const [live, setLive] = useState<Record<string, number> | null>(null)
  const gesture = useRef<FaderGesture | null>(null)
  const levelOf = (id: string, db: number): number => live?.[id] ?? db
  const faderMove = (anchorId: string, db: number, alt: boolean): void => {
    if (!gesture.current) {
      const ids = new Set<string>(selection.has(anchorId) || alt ? [...selection, anchorId] : [anchorId])
      const starts: Record<string, number> = {}
      for (const t of section.tracks) if (ids.has(t.id) && (t.type === 'audio' || t.type === 'bus' || t.type === 'aux')) starts[t.id] = t.gainDb
      if (starts[anchorId] === undefined) return
      gesture.current = { starts, latest: starts }
    }
    const g = gesture.current
    const out = groupGains(g.starts, anchorId, clampDb(db), alt, MIN_GAIN_DB, MAX_GAIN_DB)
    g.latest = out
    setLive(out)
  }
  const faderEnd = (): void => {
    const g = gesture.current
    gesture.current = null
    setLive(null)
    if (!g) return
    const cmds = Object.keys(g.latest)
      .filter((id) => g.latest[id] !== g.starts[id])
      .map((id) => ({ op: 'setTrack' as const, id, gainDb: g.latest[id] }))
    if (cmds.length === 0) return
    musicCommand(cmds.length === 1 ? cmds[0] : { op: 'batch', label: `Move ${cmds.length} faders`, commands: cmds })
  }
  return (
    <div className="mixer" data-testid="mixer" role="group" aria-label="Mixer">
      <div className="mx-strips">
        {section.tracks.map((t) => t.type === 'audio' || t.type === 'bus' || t.type === 'aux' ? (
          <TrackStrip
            key={t.id}
            section={section}
            track={t}
            db={levelOf(t.id, t.gainDb)}
            selected={selection.has(t.id)}
            onFader={(db, alt) => faderMove(t.id, db, alt)}
            onFaderEnd={faderEnd}
          />
        ) : (
          <section key={t.id} className="mx-strip" data-testid="mixer-pending-track" aria-label={`Saved track ${t.name}`}>
            <h4 className="mx-name">{t.name}</h4>
            <p className="muted small">{t.type === 'midi' ? 'Edit MIDI notes in the piano roll below. Plays through the built-in instrument.' : `Saved ${TYPE_LABEL[t.type] ?? t.type} track. It plays through the built-in instrument when it has MIDI clips; editing it is unavailable in this version.`}</p>
          </section>
        ))}
      </div>
      <div className="mx-add" role="group" aria-label="Add routing track">
        <button type="button" className="btn" data-testid="mixer-add-group" onClick={() => musicCommand({ op: 'addTrack', id: crypto.randomUUID(), name: `Group ${section.tracks.filter((t) => t.type === 'bus').length + 1}`, type: 'bus' })}>
          Add group
        </button>
        <button type="button" className="btn" data-testid="mixer-add-return" onClick={() => musicCommand({ op: 'addTrack', id: crypto.randomUUID(), name: `Return ${section.tracks.filter((t) => t.type === 'aux').length + 1}`, type: 'aux' })}>
          Add return
        </button>
      </div>
      <MasterStrip gainDb={section.master.gainDb} />
      <RecordInputs />
    </div>
  )
}
