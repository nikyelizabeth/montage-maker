import { useState } from 'react'
import type { MusicSection, MusicSource, MusicTrack } from '../../../../shared/music/model'
import { samplerFromInstrument } from '../../../../shared/music/instrumentSampler'
import { MAX_SAMPLER_VOICES } from '../../../../shared/audioProtocol'
import { exportPatch, parsePatch, parseSfz, bindPatch } from '../../../../shared/music/samplerPatch'
import { addZone, relinkZone, missingZoneIndexes, removeZone, setSampler, setVoices, updateZone, noteName, type EditResult, type ZonePatch } from '../../../../shared/music/samplerEdit'
import { musicCommand } from '../../store/musicEdits'
import { musicPlayhead } from '../../store/musicTransport'
import { SampleSlices } from './SampleSlices'
import { SampleBrowser } from './SampleBrowser'
import { ZoneLoop } from './ZoneLoop'
import { sampleRefsFromIds } from './sampleDrop'
import { ASSET_DRAG, dragKind, endDrag } from '../../store/dragPayload'
import { useLibrary } from '../../store/library'

type ImportReply = { ok?: boolean; error?: string; items?: { ref: string; name: string; duration: number; channels: number; sourceRate: number | null }[]; skipped?: { error: string }[] }

/**
 * DAW-D10b cp3: sampler editor for one MIDI/instrument track. Zones map a sample to a key range, velocity layer and round-robin slot
 * with tune, gain and an amp envelope. Every change is one undoable `setInstrument` command (the sampler plan lives inside the
 * track's instrument; the synth preset is kept and plays again if every zone is removed). Samples are registered as project audio
 * sources (protected Library items stay encrypted; nothing is copied). Plain inputs, so everything works from the keyboard.
 */
export function SamplerEditor({ track, section, onError }: { track: MusicTrack; section: MusicSection; onError: (message: string) => void }): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const [loopTick, setLoopTick] = useState(0)
  const lib = useLibrary()
  const inst = track.instrument ?? { preset: 'builtin.init' }
  const plan = samplerFromInstrument(inst)
  const sources = new Map((section.sources ?? []).map((s) => [s.id, s]))
  const commit = (r: EditResult, add?: MusicSource[]): void => {
    if (!r.ok) return onError(r.error)
    onError(musicCommand({ op: 'setInstrument', id: track.id, instrument: r.instrument, ...(add?.length ? { sources: add } : {}) }) ?? '')
  }
  /** Adds one zone per file (one undoable edit). Shared by the Add button and drops from the sample browser (DAW-D13c cp4). */
  const addFromRefs = async (files: string[]): Promise<void> => {
    if (!files.length) return
    setBusy(true)
    try {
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
  const addSamples = async (): Promise<void> => {
    setBusy(true)
    let files: string[] = []
    try { files = await window.api.pickFiles('audio') } finally { setBusy(false) }
    await addFromRefs(files)
  }
  /** A drop of sample-browser items adds them as zones; other drags are not ours. */
  const onDrop = (e: React.DragEvent): void => {
    if (dragKind(e.dataTransfer) !== 'assets') return
    e.preventDefault()
    endDrag()
    let ids: unknown = []
    try { ids = JSON.parse(e.dataTransfer.getData(ASSET_DRAG) || '[]') } catch { ids = [] }
    const refs = sampleRefsFromIds(ids, lib?.assets ?? [])
    if (!refs.length) return onError('Only audio items from the Library can be dropped on the sampler.')
    void addFromRefs(refs)
  }
  /** D11: pick a replacement file for an absent zone; it is registered as a project source and linked in one undoable edit. */
  const relinkSample = async (i: number): Promise<void> => {
    setBusy(true)
    try {
      const files = await window.api.pickFiles('sampleRelink')
      if (!files.length) return
      const reply = (await window.api.audio.playback.importRefs({ refs: files.slice(0, 1), playhead: musicPlayhead(), sampleRate: section.sampleRate })) as ImportReply | undefined
      const it = reply?.items?.[0]
      if (!it) return onError(reply?.skipped?.[0]?.error ?? 'That file could not be used as a sample.')
      const known = [...sources.values()].find((s) => s.ref === it.ref)
      const source: MusicSource = known ?? { id: crypto.randomUUID(), ref: it.ref, name: it.name, duration: it.duration, channels: it.channels, sampleRate: it.sourceRate ?? section.sampleRate }
      const registered = new Set([...sources.keys(), source.id])
      commit(relinkZone(inst, i, source.id, registered), known ? [] : [source])
    } finally { setBusy(false) }
  }
  const missing = new Set(missingZoneIndexes(inst, new Set(sources.keys())))
  const [unsupported, setUnsupported] = useState<string[]>([])
  const importPatch = async (): Promise<void> => {
    setBusy(true)
    setUnsupported([])
    try {
      const file = await window.api.sampler.openPatch()
      if (!file) return
      if ('error' in file) return onError(file.error)
      const parsed = file.sfz ? parseSfz(file.text) : parsePatch(file.text)
      if (!parsed.ok) return onError(parsed.error)
      if (parsed.patch.zones.length === 0) return onError('The patch has no zones.')
      // Import each distinct sample file through the normal path (protected profiles encrypt it); nothing is copied by us.
      const mediaByName = new Map<string, string>()
      const add: MusicSource[] = []
      const missing: string[] = []
      for (const name of new Set(parsed.patch.zones.map((z) => z.sample))) {
        const abs = await window.api.sampler.resolveSample(file.dir, name)
        if (!abs) { missing.push(name); continue }
        const reply = (await window.api.audio.playback.importRefs({ refs: [abs], playhead: musicPlayhead(), sampleRate: section.sampleRate })) as ImportReply | undefined
        const it = reply?.items?.[0]
        if (!it) { missing.push(name); continue }
        const known = [...sources.values(), ...add].find((s) => s.ref === it.ref)
        const source: MusicSource = known ?? { id: crypto.randomUUID(), ref: it.ref, name: it.name, duration: it.duration, channels: it.channels, sampleRate: it.sourceRate ?? section.sampleRate }
        if (!known) add.push(source)
        mediaByName.set(name, source.id)
      }
      if (missing.length) return onError(`Nothing was imported. These samples were not found or could not be read: ${missing.join(', ')}`)
      const bound = bindPatch(parsed.patch, (s) => mediaByName.get(s) ?? null)
      if (!bound.ok) return onError(`Missing samples: ${bound.missing.join(', ')}`)
      setUnsupported(parsed.unsupported)
      commit(setSampler(inst, bound.sampler), add)
    } finally { setBusy(false) }
  }
  const exportPatchFile = async (): Promise<void> => {
    if (!plan) return
    const out = exportPatch(plan, (media) => sources.get(media)?.name ?? null)
    if (!out.ok) return onError(out.error)
    await window.api.sampler.savePatch(`${track.name || 'sampler'}.json`, out.text)
  }
  const num = (label: string, i: number, key: keyof ZonePatch, o: { min: number; max: number; step?: number; int?: boolean }): React.JSX.Element => {
    const z = plan!.zones[i]!
    const v = (z[key] as number | undefined) ?? (DEFAULTS[key] as number)
    return <label>{label} <input type="number" min={o.min} max={o.max} step={o.step ?? 1} value={v} data-testid={`sampler-${key}-${i}`}
      onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n)) commit(updateZone(inst, i, { [key]: o.step !== undefined || o.int === false ? n : Math.round(n) } as ZonePatch)) }} /></label>
  }
  return <details className="sampler-editor" data-testid="sampler-editor" open={!!plan}
    onDragOver={(e) => { if (dragKind(e.dataTransfer) === 'assets') { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' } }}
    onDrop={onDrop}>
    <summary>Sampler{plan ? ` (${plan.zones.length} ${plan.zones.length === 1 ? 'zone' : 'zones'})` : ''}</summary>
    <SampleBrowser onLoopFound={() => setLoopTick((n) => n + 1)} />
    <div className="arr-toolbar">
      <button disabled={busy} onClick={() => void addSamples()} data-testid="sampler-add">Add samples…</button>
      <button disabled={busy} onClick={() => void importPatch()} data-testid="sampler-import-patch">Import patch or SFZ…</button>
      {plan && <button disabled={busy} onClick={() => void exportPatchFile()} data-testid="sampler-export-patch">Export patch…</button>}
      {plan && <label>Voices <input type="number" min={1} max={MAX_SAMPLER_VOICES} value={plan.voices ?? 16} data-testid="sampler-voices" onChange={(e) => commit(setVoices(inst, Number(e.target.value)))} /></label>}
    </div>
    {unsupported.length > 0 && <div role="status" className="muted" data-testid="sampler-unsupported">Imported, but these SFZ settings are not supported and were ignored: {unsupported.join(', ')}</div>}
    {!plan && <p className="muted">Add one or more samples to play this track from your own recordings instead of the built-in voice. Remove every zone to go back to the built-in voice.</p>}
    {plan && <table className="sampler-zones"><caption className="muted">Zones: each plays its sample for the keys and velocities it covers.</caption>
      <tbody>{plan.zones.map((z, i) => <tr key={i} data-testid={`sampler-zone-${i}`}>
        <th scope="row">{sources.get(z.media)?.name ?? 'Missing sample'} <span className="muted">{noteName(z.lowNote ?? 0)}–{noteName(z.highNote ?? 127)}</span>
          {missing.has(i) && <> <button disabled={busy} onClick={() => void relinkSample(i)} data-testid={`sampler-relink-${i}`} aria-label={`Relink missing sample for zone ${i + 1}`}>Relink…</button></>}
          <ZoneLoop index={i} assetId={lib?.assets.find((a) => a.kind === 'audio' && a.src === sources.get(z.media)?.ref)?.id}
            fileRate={sources.get(z.media)?.sampleRate ?? section.sampleRate} start={z.loopStartSample} end={z.loopEndSample}
            apply={(patch) => commit(updateZone(inst, i, patch))} refreshKey={loopTick} /></th>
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
    {plan && plan.zones.map((z, i) => <details key={`slices-${i}`} className="sampler-slices-zone" data-testid={`sampler-slices-${i}`}>
      <summary>Slices: {sources.get(z.media)?.name ?? 'Missing sample'}{z.slices?.length ? ` (${z.slices.length + 1} slices)` : ''}</summary>
      <SampleSlices inst={inst} index={i} source={sources.get(z.media)} points={z.slices ?? []} sampleRate={section.sampleRate} commit={commit} />
    </details>)}
  </details>
}

const DEFAULTS: Record<string, number> = { lowNote: 0, highNote: 127, rootNote: 60, lowVel: 1, highVel: 127, rrIndex: 0, tuneCents: 0, gain: 1, attack: 0, decay: 0, sustain: 1, release: 0 }
