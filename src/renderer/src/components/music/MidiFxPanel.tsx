import { useState } from 'react'
import type { MusicTrack } from '../../../../shared/music/model'
import {
  CHORD_QUALITIES,
  MIDI_FX_CAPS,
  MIDI_FX_KINDS,
  VELOCITY_CURVES,
  readMidiFx,
  type ChordQuality,
  type MidiFxChain,
  type MidiFxDevice,
  type VelocityCurveKind
} from '../../../../shared/music/midiFx'
import { setTrackMidiFx } from '../../store/musicEdits'
import { Button, Notice, Section, Select, Slider, Switch } from '../../ui'

const KIND_LABEL: Record<string, string> = {
  noteEcho: 'Note echo',
  chordGen: 'Chord generator',
  randomizer: 'Randomizer',
  velocityCurve: 'Velocity curve',
  noteLength: 'Note length',
  noteRepeat: 'Note repeat / arp'
}
const CURVE_LABEL: Record<VelocityCurveKind, string> = { linear: 'Linear', soft: 'Soft', hard: 'Hard', fixed: 'Fixed' }

type Dev = MidiFxChain['devices'][number]

const newDeviceId = (devices: readonly Dev[], kind: string): string => {
  const used = new Set(devices.map((d) => d.id))
  for (let n = 1; ; n++) if (!used.has(`${kind}${n}`)) return `${kind}${n}`
}
/** A new device with safe defaults (valid per `midiFxDeviceProblem`). */
function defaultDevice(kind: (typeof MIDI_FX_KINDS)[number], id: string): MidiFxDevice {
  switch (kind) {
    case 'noteEcho': return { id, kind, repeats: 3, spacingTicks: 240, feedback: 60 }
    case 'chordGen': return { id, kind, quality: 'major', octave: 0 }
    case 'randomizer': return { id, kind, seed: 1, chance: 50, pitchRange: 0, velocityRange: 16, timingTicks: 0 }
    case 'velocityCurve': return { id, kind, curve: 'linear', fixed: 100 }
    case 'noteLength': return { id, kind, mode: 'scale', value: 100 }
    case 'noteRepeat': return { id, kind }
  }
}

/**
 * MX-midi-fx-ui: the MIDI FX chain of a MIDI/instrument track (musicStudio only). Devices run in order on the played notes; each
 * can be bypassed (kept in the chain), moved or removed. Every edit is ONE `setMidiFx` command ("Change MIDI FX"; a drag of one
 * slider coalesces into one step). The chain is a playback transform: it never rewrites the clips. Note repeat / arp is only
 * referenced here (its own settings stay where they are). Unknown device kinds are kept as saved and bypassed.
 */
export function MidiFxPanel({ track }: { track: MusicTrack }): React.JSX.Element {
  const [why, setWhy] = useState<string | null>(null)
  const raw = (track as { midiFx?: unknown }).midiFx
  const chain = readMidiFx(raw)
  const run = (next: unknown | null, coalesce?: string): void =>
    setWhy(setTrackMidiFx(track.id, next, coalesce ? { coalesce: `midiFx:${track.id}:${coalesce}` } : {}))
  const [kindToAdd, setKindToAdd] = useState<(typeof MIDI_FX_KINDS)[number]>('noteEcho')

  if (raw !== undefined && !chain) {
    return (
      <div data-testid="midifx-panel">
        <Section title="MIDI FX">
          <Notice tone="warn">This track&apos;s MIDI FX cannot be read, so they are bypassed and kept as saved.</Notice>
          <Button kind="ghost" data-testid="midifx-remove" onClick={() => run(null)}>Remove MIDI FX</Button>
          {why ? <p className="muted" role="status">{why}</p> : null}
        </Section>
      </div>
    )
  }

  const devices = chain?.devices ?? []
  const save = (next: Dev[], coalesce?: string): void => run({ ...(chain ?? {}), devices: next }, coalesce)
  const setDev = (id: string, patch: Record<string, unknown>, coalesce?: string): void =>
    save(devices.map((d) => (d.id === id ? ({ ...d, ...patch } as Dev) : d)), coalesce && `${id}:${coalesce}`)
  const move = (i: number, by: -1 | 1): void => {
    const next = [...devices]
    const j = i + by
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    save(next)
  }
  const num = (d: Dev, key: string, fallback: number): number => {
    const v = (d as Record<string, unknown>)[key]
    return typeof v === 'number' ? v : fallback
  }

  return (
    <div data-testid="midifx-panel">
      <Section title="MIDI FX">
        {devices.map((d, i) => {
          const known = (MIDI_FX_KINDS as readonly string[]).includes(d.kind)
          return (
            <div key={d.id} data-testid={`midifx-device-${d.id}`} className="inspector-fields">
              <strong>{KIND_LABEL[d.kind] ?? d.kind}</strong>
              <Switch label="Bypass" checked={d.bypass === true || !known} disabled={!known} onChange={() => setDev(d.id, { bypass: d.bypass === true ? undefined : true })} testId={`midifx-bypass-${d.id}`} />
              {!known ? <p className="muted">Unknown device: kept as saved and bypassed.</p> : null}
              {d.kind === 'noteEcho' ? (
                <>
                  <Slider label="Repeats" value={num(d, 'repeats', 3)} min={1} max={MIDI_FX_CAPS.echoRepeats} onChange={(v) => setDev(d.id, { repeats: v }, 'rep')} />
                  <Slider label="Spacing (ticks)" value={num(d, 'spacingTicks', 240)} min={1} max={7680} onChange={(v) => setDev(d.id, { spacingTicks: v }, 'sp')} />
                  <Slider label="Feedback" value={num(d, 'feedback', 60)} min={0} max={100} format={(v) => `${v}%`} onChange={(v) => setDev(d.id, { feedback: v }, 'fb')} />
                </>
              ) : null}
              {d.kind === 'chordGen' ? (
                <>
                  <Select label="Chord" value={String(d.quality)} options={CHORD_QUALITIES.map((q) => ({ value: q, label: q }))} onChange={(v) => setDev(d.id, { quality: v as ChordQuality })} testId={`midifx-chord-${d.id}`} />
                  <Select label="Extra octave" value={String(num(d, 'octave', 0))} options={[{ value: '-1', label: 'Below' }, { value: '0', label: 'None' }, { value: '1', label: 'Above' }]} onChange={(v) => setDev(d.id, { octave: Number(v) })} testId={`midifx-octave-${d.id}`} />
                </>
              ) : null}
              {d.kind === 'randomizer' ? (
                <>
                  <Slider label="Chance" value={num(d, 'chance', 50)} min={0} max={100} format={(v) => `${v}%`} onChange={(v) => setDev(d.id, { chance: v }, 'ch')} />
                  <Slider label="Pitch range (semitones)" value={num(d, 'pitchRange', 0)} min={0} max={24} onChange={(v) => setDev(d.id, { pitchRange: v }, 'pr')} />
                  <Slider label="Velocity range" value={num(d, 'velocityRange', 16)} min={0} max={64} onChange={(v) => setDev(d.id, { velocityRange: v }, 'vr')} />
                  <Slider label="Timing (ticks)" value={num(d, 'timingTicks', 0)} min={0} max={480} onChange={(v) => setDev(d.id, { timingTicks: v }, 'tt')} />
                  <Button kind="ghost" data-testid={`midifx-reseed-${d.id}`} onClick={() => setDev(d.id, { seed: (num(d, 'seed', 1) + 1) % 0x100000000 })}>New seed</Button>
                </>
              ) : null}
              {d.kind === 'velocityCurve' ? (
                <>
                  <Select label="Curve" value={String(d.curve)} options={VELOCITY_CURVES.map((c) => ({ value: c, label: CURVE_LABEL[c] }))} onChange={(v) => setDev(d.id, { curve: v as VelocityCurveKind })} testId={`midifx-curve-${d.id}`} />
                  {d.curve === 'fixed' ? <Slider label="Fixed velocity" value={num(d, 'fixed', 100)} min={1} max={127} onChange={(v) => setDev(d.id, { fixed: v }, 'fx')} /> : null}
                </>
              ) : null}
              {d.kind === 'noteLength' ? (
                <>
                  <Select label="Mode" value={String(d.mode)} options={[{ value: 'scale', label: 'Scale (%)' }, { value: 'set', label: 'Set length (ticks)' }]} onChange={(v) => setDev(d.id, v === 'set' ? { mode: 'set', value: 120 } : { mode: 'scale', value: 100 })} testId={`midifx-lenmode-${d.id}`} />
                  {d.mode === 'set'
                    ? <Slider label="Length (ticks)" value={num(d, 'value', 120)} min={1} max={1920} onChange={(v) => setDev(d.id, { value: v }, 'len')} />
                    : <Slider label="Length" value={num(d, 'value', 100)} min={10} max={400} format={(v) => `${v}%`} onChange={(v) => setDev(d.id, { value: v }, 'len')} />}
                </>
              ) : null}
              {d.kind === 'noteRepeat' ? <p className="muted">Uses this track&apos;s note repeat / arp settings.</p> : null}
              <Button kind="ghost" data-testid={`midifx-up-${d.id}`} disabled={i === 0} onClick={() => move(i, -1)}>Move earlier</Button>
              <Button kind="ghost" data-testid={`midifx-down-${d.id}`} disabled={i === devices.length - 1} onClick={() => move(i, 1)}>Move later</Button>
              <Button kind="ghost" data-testid={`midifx-delete-${d.id}`} onClick={() => save(devices.filter((x) => x.id !== d.id))}>Remove device</Button>
            </div>
          )
        })}
        <Select label="New device" value={kindToAdd} options={MIDI_FX_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k]! }))} onChange={(v) => setKindToAdd(v as (typeof MIDI_FX_KINDS)[number])} testId="midifx-kind" />
        <Button kind="ghost" data-testid="midifx-add" disabled={devices.length >= MIDI_FX_CAPS.devices} onClick={() => save([...devices, defaultDevice(kindToAdd, newDeviceId(devices, kindToAdd))])}>
          Add device
        </Button>
      </Section>
      {chain ? <Button kind="ghost" data-testid="midifx-remove" onClick={() => run(null)}>Remove MIDI FX</Button> : null}
      {why ? <p className="muted" role="status" data-testid="midifx-why">{why}</p> : null}
    </div>
  )
}
