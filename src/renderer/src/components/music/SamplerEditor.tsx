import { useState } from 'react'
import type { MusicSection, MusicSource, MusicTrack } from '../../../../shared/music/model'
import { samplerFromInstrument } from '../../../../shared/music/instrumentSampler'
import { MAX_SAMPLER_VOICES } from '../../../../shared/audioProtocol'
import { addZone, removeZone, setVoices, updateZone, noteName, type EditResult, type ZonePatch } from '../../../../shared/music/samplerEdit'
import { musicCommand } from '../../store/musicEdits'
import { musicPlayhead } from '../../store/musicTransport'

type ImportReply = { ok?: boolean; error?: string; items?: { ref: string; name: string; duration: number; channels: number; sourceRate: number | null }[]; skipped?: { error: string }[] }

/**
 * DAW-D10b cp3: sampler editor for one MIDI/instrument track. Zones map a sample to a key range, velocity layer and round-robin slot
 * with tune, gain and an amp envelope. Every change is one undoable `setInstrument` command (the sampler plan lives inside the
 * track's instrument; the synth preset is kept and plays again if every zone is removed). Samples are registered as project audio
 * sources (protected Library items stay encrypted; nothing is copied). Plain inputs, so everything works from the keyboard.
 */
export function SamplerEditor({ track, section, onError }: { track: MusicTrack; section: MusicSection; onError: (message: string) => void }): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const inst = track.instrument ?? { preset: 'builtin.init' }
  const plan = samplerFromInstrument(inst)
  const sources = new Map((section.sources ?? []).map((s) => [s.id, s]))
  const commit = (r: EditResult, add?: MusicSource[]): void => {
    if (!r.ok) return onError(r.error)
    onError(musicCommand({ op: 'setInstrument', id: track.id, instrument: r.instrument, ...(add?.length ? { sources: add } : {}) }) ?? '')
  }
  const addSamples = async (): Promise<void> => {
    setBusy(true)
    try {
      const files = await window.api.pickFiles('audio')
      if (!files.length) return
      const reply = (await window.api.audio.playback.importRefs({ refs: files, playhead: musicPlayhead(), sampleRate: section.sampleRate })) as ImportReply | undefined
      if (!reply || reply.ok === false) return onError(reply?.error ?? 'The audio engine did not answer.')
      let next: EditResult = { ok: true, instrument: inst }
      const add: MusicSource[] = []
      for (const it of reply.items ?? []) {
        const known = [...sources.values(), ...add].find((s) => s.ref === it.ref)
        const source: MusicSource = known ?? { id: crypto.randomUUID(), ref: it.ref, name: it.name, duration: it.duration, channels: it.channels, sampleRate: it.sourceRate ?? section.sampleRate }
        if (!known) add.push(source)
        if (next.ok) next = addZone(next.instrument, source.id)
      }
      if (!add.length && !(reply.items ?? []).length) return onError(reply.skipped?.[0]?.error ?? 'Nothing was added.')
      commit(next, add)
    } finally { setBusy(false) }
  }
  const num = (label: string, i: number, key: keyof ZonePatch, o: { min: number; max: number; step?: number; int?: boolean }): React.JSX.Element => {
    const z = plan!.zones[i]!
    const v = (z[key] as number | undefined) ?? (DEFAULTS[key] as number)
    return <label>{label} <input type="number" min={o.min} max={o.max} step={o.step ?? 1} value={v} data-testid={`sampler-${key}-${i}`}
      onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) commit(updateZone(inst, i, { [key]: o.step !== undefined || o.int === false ? n : Math.round(n) } as ZonePatch)) }} /></label>
  }
  return <details className="sampler-editor" data-testid="sampler-editor" open={!!plan}>
    <summary>Sampler{plan ? ` (${plan.zones.length} ${plan.zones.length === 1 ? 'zone' : 'zones'})` : ''}</summary>
    <div className="arr-toolbar">
      <button disabled={busy} onClick={() => void addSamples()} data-testid="sampler-add">Add samples…</button>
      {plan && <label>Voices <input type="number" min={1} max={MAX_SAMPLER_VOICES} value={plan.voices ?? 16} data-testid="sampler-voices" onChange={(e) => commit(setVoices(inst, Number(e.target.value)))} /></label>}
    </div>
    {!plan && <p className="muted">Add one or more samples to play this track from your own recordings instead of the built-in voice. Remove every zone to go back to the built-in voice.</p>}
    {plan && <table className="sampler-zones"><caption className="muted">Zones: each plays its sample for the keys and velocities it covers.</caption>
      <tbody>{plan.zones.map((z, i) => <tr key={i} data-testid={`sampler-zone-${i}`}>
        <th scope="row">{sources.get(z.media)?.name ?? 'Missing sample'} <span className="muted">{noteName(z.lowNote ?? 0)}–{noteName(z.highNote ?? 127)}</span></th>
        <td>{num('Low key', i, 'lowNote', { min: 0, max: 127 })}</td>
        <td>{num('High key', i, 'highNote', { min: 0, max: 127 })}</td>
        <td>{num('Root key', i, 'rootNote', { min: 0, max: 127 })}</td>
        <td>{num('Low velocity', i, 'lowVel', { min: 1, max: 127 })}</td>
        <td>{num('High velocity', i, 'highVel', { min: 1, max: 127 })}</td>
        <td>{num('Round-robin slot', i, 'rrIndex', { min: 0, max: 1023 })}</td>
        <td>{num('Tune (cents)', i, 'tuneCents', { min: -4800, max: 4800, int: false })}</td>
        <td>{num('Gain', i, 'gain', { min: 0, max: 4, step: 0.01 })}</td>
        <td>{num('Attack (s)', i, 'attack', { min: 0, max: 10, step: 0.001 })}</td>
        <td>{num('Decay (s)', i, 'decay', { min: 0, max: 10, step: 0.001 })}</td>
        <td>{num('Sustain', i, 'sustain', { min: 0, max: 1, step: 0.01 })}</td>
        <td>{num('Release (s)', i, 'release', { min: 0, max: 10, step: 0.001 })}</td>
        <td><button onClick={() => commit(removeZone(inst, i))} aria-label={`Remove zone ${i + 1}`} data-testid={`sampler-remove-${i}`}>Remove</button></td>
      </tr>)}</tbody></table>}
  </details>
}

const DEFAULTS: Record<string, number> = { lowNote: 0, highNote: 127, rootNote: 60, lowVel: 1, highVel: 127, rrIndex: 0, tuneCents: 0, gain: 1, attack: 0, decay: 0, sustain: 1, release: 0 }
