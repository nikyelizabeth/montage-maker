/**
 * Modulation dialog (EP-2): add modulators (LFO, envelope, step sequence, MIDI source, audio follower), set them up, and
 * assign each to parameters with a depth and response curve. Opened from the mixer's Add row and Ctrl K (`music.modulation`).
 * Every edit is one `setModulation` command built by shared/music/modulation.ts (a slider drag is one coalesced undo step).
 * What plays and what does not comes from `modulationReport` (the same fold the engine path uses), shown per modulator and
 * per target. The audio follower is played by the engine (volume, pan, built-in effect dry/wet and ranged parameters of a
 * track after its source in the mix, and the master's volume and effects).
 * Plugin parameters are listed by name from the slot's parameter list; a plugin parameter target has a Base control.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import {
  addModulatorCommand, assignModulatorCommand, followerCanTarget, modTargetKey, modTargetLabel, modTargetOptions, modulationReport, modulatorsUnreadable,
  newModulator, readModulators, removeModulatorCommand, unassignModulatorCommand, updateModulatorCommand, type ModAssignment, type Modulator, type ModulatorPatch
} from '../../../../shared/music/modulation'
import type { LfoShape, MidiSignal, ModCurve, ModKind } from '../../../../shared/music/modulationModel'
import { musicCommand } from '../../store/musicEdits'
import { pluginParamLookup, useAllSlotParams } from '../../store/plugins'
import { Badge, Button, Dialog, Notice, Select, Slider, Switch } from '../../ui'
import { INSERT_NAMES } from './fx/insertEditorModel'
import { ModulatePicture, usePictureModFlag } from './modulatePicture'
import { ExpressionsSection } from '../expressions/ExpressionsSection'
import './modulation.css'

/** Effect type id -> the name the effect editor shows ("highpass" -> "High pass"). */
const effectName = (type: string): string | undefined => (INSERT_NAMES as Record<string, string>)[type]

const KINDS: Array<{ value: ModKind; label: string }> = [
  { value: 'lfo', label: 'LFO' }, { value: 'envelope', label: 'Envelope' }, { value: 'step', label: 'Step sequence' }, { value: 'midi', label: 'MIDI source' },
  { value: 'follower', label: 'Audio follower' }
]
const KIND_NAME: Record<ModKind, string> = { lfo: 'LFO', envelope: 'Envelope', step: 'Steps', midi: 'MIDI', follower: 'Audio follower' }
const SHAPES: Array<{ value: LfoShape; label: string }> = [
  { value: 'sine', label: 'Sine' }, { value: 'triangle', label: 'Triangle' }, { value: 'square', label: 'Square' }, { value: 'sawUp', label: 'Ramp up' }, { value: 'sawDown', label: 'Ramp down' }
]
/** Musical lengths in beats (quarter notes). */
const BEATS: Array<{ value: string; label: string }> = [
  ['0.25', '1/16'], ['0.5', '1/8'], ['1', '1/4'], ['2', '1/2'], ['4', '1 bar'], ['8', '2 bars'], ['16', '4 bars'], ['32', '8 bars']
].map(([value, label]) => ({ value, label }))
const CURVES: Array<{ value: ModCurve; label: string }> = [{ value: 'linear', label: 'Linear' }, { value: 'exp', label: 'Exponential' }, { value: 'log', label: 'Logarithmic' }]
const SIGNALS: Array<{ value: MidiSignal; label: string }> = [
  { value: 'velocity', label: 'Note velocity' }, { value: 'cc', label: 'Controller (CC)' }, { value: 'pitchBend', label: 'Pitch bend' },
  { value: 'channelPressure', label: 'Channel pressure' }, { value: 'polyPressure', label: 'Key pressure (MPE)' }
]
const MIDI_TYPES = new Set(['midi', 'instrument', 'drum'])
const pct = (v: number): string => `${v}%`
const beatOptions = (v: number | undefined): Array<{ value: string; label: string }> =>
  v === undefined || BEATS.some((b) => Number(b.value) === v) ? BEATS : [...BEATS, { value: String(v), label: `${v} beats` }]

function LfoSettings(p: { m: Modulator; set: (patch: ModulatorPatch, coalesce?: string) => void }): React.JSX.Element {
  const { m, set } = p
  const synced = m.rateBeats !== undefined
  return (
    <div className="mod-grid">
      <Select label="Shape" testId="mod-shape" value={m.shape ?? 'sine'} options={SHAPES} onChange={(v) => set({ shape: v })} />
      <Select label="Rate" testId="mod-sync" value={synced ? 'beats' : 'hz'} options={[{ value: 'beats', label: 'Follows tempo' }, { value: 'hz', label: 'Free (Hz)' }]}
        onChange={(v) => set(v === 'beats' ? { rateBeats: 4, rateHz: undefined } : { rateHz: 1, rateBeats: undefined })} />
      {synced
        ? <Select label="Cycle" testId="mod-cycle" value={String(m.rateBeats)} options={beatOptions(m.rateBeats)} onChange={(v) => set({ rateBeats: Number(v) })} />
        : <Slider label="Speed" value={Math.round((m.rateHz ?? 1) * 10)} min={1} max={200} format={(v) => `${(v / 10).toFixed(1)} Hz`} onChange={(v) => set({ rateHz: v / 10 }, 'rate')} />}
      <Slider label="Phase" value={Math.round((m.phase ?? 0) * 100)} min={0} max={100} format={pct} onChange={(v) => set({ phase: v / 100 }, 'phase')} />
    </div>
  )
}

function EnvelopeSettings(p: { m: Modulator; section: MusicSection; set: (patch: ModulatorPatch, coalesce?: string) => void }): React.JSX.Element {
  const { m, set } = p
  const ms = (v: number): string => `${v} ms`
  const trig = m.trigger?.track !== undefined ? `track:${m.trigger.track}` : `beats:${m.trigger?.everyBeats ?? 1}`
  const options = [
    ...BEATS.map((b) => ({ value: `beats:${b.value}`, label: `Every ${b.label}` })),
    ...p.section.tracks.filter((t) => MIDI_TYPES.has(t.type)).map((t) => ({ value: `track:${t.id}`, label: `Notes on ${t.name}` }))
  ]
  if (!options.some((o) => o.value === trig)) options.push({ value: trig, label: 'Removed track' })
  return (
    <div className="mod-grid">
      <Select label="Trigger" testId="mod-trigger" value={trig} options={options}
        onChange={(v) => set({ trigger: v.startsWith('track:') ? { track: v.slice(6) } : { everyBeats: Number(v.slice(6)) } })} />
      <Slider label="Attack" value={Math.round((m.attackSec ?? 0.01) * 1000)} min={0} max={2000} format={ms} onChange={(v) => set({ attackSec: v / 1000 }, 'attack')} />
      <Slider label="Decay" value={Math.round((m.decaySec ?? 0.2) * 1000)} min={0} max={4000} format={ms} onChange={(v) => set({ decaySec: v / 1000 }, 'decay')} />
      <Slider label="Sustain" value={Math.round((m.sustain ?? 0.6) * 100)} min={0} max={100} format={pct} onChange={(v) => set({ sustain: v / 100 }, 'sustain')} />
      <Slider label="Release" value={Math.round((m.releaseSec ?? 0.3) * 1000)} min={0} max={4000} format={ms} onChange={(v) => set({ releaseSec: v / 1000 }, 'release')} />
    </div>
  )
}

function StepSettings(p: { m: Modulator; set: (patch: ModulatorPatch, coalesce?: string) => void }): React.JSX.Element {
  const { m, set } = p
  const steps = m.steps ?? []
  const resize = (n: number): number[] => Array.from({ length: n }, (_, i) => steps[i] ?? steps[i % Math.max(1, steps.length)] ?? 0.5)
  return (
    <>
      <div className="mod-grid">
        <Select label="Step length" testId="mod-step-length" value={String(m.stepBeats)} options={beatOptions(m.stepBeats)} onChange={(v) => set({ stepBeats: Number(v) })} />
        <Select label="Steps" testId="mod-step-count" value={String(steps.length)} options={['4', '8', '16'].map((v) => ({ value: v, label: v }))} onChange={(v) => set({ steps: resize(Number(v)) })} />
      </div>
      <div className="mod-steps" role="group" aria-label="Step values">
        {steps.map((v, i) => (
          <Slider key={i} className="mod-step" label={`Step ${i + 1}`} value={Math.round(v * 100)} min={0} max={100} format={pct}
            onChange={(x) => set({ steps: steps.map((y, j) => (j === i ? x / 100 : y)) }, `step${i}`)} />
        ))}
      </div>
    </>
  )
}

function MidiSettings(p: { m: Modulator; section: MusicSection; set: (patch: ModulatorPatch, coalesce?: string) => void }): React.JSX.Element {
  const { m, set } = p
  const src = m.source ?? { track: '', signal: 'velocity' as MidiSignal }
  const tracks = p.section.tracks.filter((t) => MIDI_TYPES.has(t.type)).map((t) => ({ value: t.id, label: t.name }))
  if (!tracks.some((t) => t.value === src.track)) tracks.unshift({ value: src.track, label: src.track ? 'Removed track' : 'Choose a MIDI track' })
  return (
    <div className="mod-grid">
      <Select label="Source track" testId="mod-source" value={src.track} options={tracks} onChange={(v) => set({ source: { ...src, track: v } })} />
      <Select label="Signal" testId="mod-signal" value={src.signal ?? 'velocity'} options={SIGNALS}
        onChange={(v) => { const { number: _n, ...rest } = src; set({ source: { ...rest, signal: v, ...(v === 'cc' ? { number: 1 } : {}) } }) }} />
      {src.signal === 'cc' ? <Slider className="mod-wide" label="Controller" value={src.number ?? 1} min={0} max={127} onChange={(v) => set({ source: { ...src, number: v } }, 'cc')} /> : null}
    </div>
  )
}

function FollowerSettings(p: { m: Modulator; section: MusicSection; set: (patch: ModulatorPatch, coalesce?: string) => void }): React.JSX.Element {
  const { m, set } = p
  const ms = (v: number): string => `${v} ms`
  const src = m.source?.track ?? ''
  const tracks = p.section.tracks.filter((t) => t.type !== 'folder').map((t) => ({ value: t.id, label: t.name }))
  if (!tracks.some((t) => t.value === src)) tracks.unshift({ value: src, label: 'Removed track' })
  return (
    <div className="mod-grid">
      <Select label="Listens to" testId="mod-follow-source" value={src} options={tracks} onChange={(v) => set({ source: { track: v } })} />
      <Slider label="Attack" value={Math.round((m.attackSec ?? 0.01) * 1000)} min={0} max={500} format={ms} onChange={(v) => set({ attackSec: v / 1000 }, 'attack')} />
      <Slider label="Release" value={Math.round((m.releaseSec ?? 0.2) * 1000)} min={0} max={2000} format={ms} onChange={(v) => set({ releaseSec: v / 1000 }, 'release')} />
    </div>
  )
}

/** The source a new MIDI source / audio follower starts with (a stored modulator needs a real track), or null: none fits. */
function defaultSource(section: MusicSection, kind: ModKind): string | null {
  if (kind === 'midi') return section.tracks.find((t) => MIDI_TYPES.has(t.type))?.id ?? null
  if (kind === 'follower') return section.tracks.find((t) => t.type !== 'folder')?.id ?? null
  return ''
}

function TargetRow(p: { section: MusicSection; m: Modulator; a: ModAssignment; why: string | undefined; run: (c: Parameters<typeof musicCommand>[0], coalesce?: string) => void }): React.JSX.Element {
  const { section, m, a } = p
  const key = modTargetKey(a)
  const assign = (patch: Partial<ModAssignment>, coalesce?: string): void => p.run(assignModulatorCommand(section, m.id, { ...a, ...patch }), coalesce && `mod:${m.id}:${key}:${coalesce}`)
  const lists = useAllSlotParams()
  const name = modTargetLabel(section, a, pluginParamLookup(lists), effectName)
  return (
    <li className="mod-target" data-testid="mod-target">
      <span className="mod-target-name">{name}</span>
      <Slider label="Depth" value={Math.round(a.depth * 100)} min={-100} max={100} format={pct} onChange={(v) => assign({ depth: v / 100 }, 'depth')} />
      <Select label="Response" testId="mod-curve" value={a.curve ?? 'linear'} options={CURVES} onChange={(v) => assign({ curve: v })} />
      <Button kind="ghost" data-testid="mod-target-remove" aria-label={`Stop modulating ${name}`} title={`Stop modulating ${name}`} onClick={() => p.run(unassignModulatorCommand(section, m.id, key))}>Remove</Button>
      {/* a plugin parameter's value lives inside the plugin: without an automation lane, Base is where the modulation centres
          (its own row under Depth, so Depth | Response | Remove keep their columns) */}
      {a.prop === 'pluginParam'
        ? <Slider className="mod-base" label="Base" value={Math.round((a.base ?? 0.5) * 100)} min={0} max={100} format={pct} onChange={(v) => assign({ base: v / 100 }, 'base')} />
        : null}
      {/* the same boxed notice as the card's own notices (removed source, off) */}
      {p.why ? <div className="mod-why"><Notice tone="neutral" testId="mod-target-why">{p.why}</Notice></div> : null}
    </li>
  )
}

/** True when the card title already names the kind (default "LFO 1" / "MIDI source 1"), so a kind badge would only repeat it. */
function nameShowsKind(name: string, kind: ModKind): boolean {
  const badge = KIND_NAME[kind]
  const title = KINDS.find((k) => k.value === kind)!.label
  return name === badge || name.startsWith(`${badge} `) || name === title || name.startsWith(`${title} `)
}

function ModulatorCard(p: { section: MusicSection; m: Modulator; report: ReturnType<typeof modulationReport>; run: (c: Parameters<typeof musicCommand>[0], coalesce?: string) => void; picture?: boolean }): React.JSX.Element {
  const { section, m, report, run } = p
  const lists = useAllSlotParams()
  // an audio follower is offered only what the engine follows (no plugin parameters, no switch / choice settings) on a track
  // that plays after its source (or the master); stored assignments that break the rule keep their row and notice
  const follow = m.kind === 'follower' ? m.source?.track : undefined
  const options = useMemo(() => modTargetOptions(section, pluginParamLookup(lists), effectName)
    .filter((o) => m.kind !== 'follower' || followerCanTarget(section, o.target, follow)), [section, lists, m.kind, follow])
  const taken = new Set(m.targets.map(modTargetKey))
  const set = (patch: ModulatorPatch, coalesce?: string): void => run(updateModulatorCommand(section, m.id, patch), coalesce && `mod:${m.id}:${coalesce}`)
  const notPlaying = report.modulators[m.id]
  // No rename control in this dialog; hide the badge when the default name already shows the kind (e.g. "LFO 1" + "LFO").
  // Keep it when a stored name does not name the kind, so the kind stays visible.
  const showKindBadge = !nameShowsKind(m.name, m.kind)
  return (
    <section className="mod-card" data-testid="mod-card" data-mod-id={m.id} aria-label={`Modulator ${m.name}`}>
      <header className="mod-head">
        <h4 className="mod-name">{m.name}</h4>
        {showKindBadge ? <Badge>{KIND_NAME[m.kind]}</Badge> : null}
        <Switch label="On" testId="mod-enabled" checked={m.enabled !== false} onChange={(v) => set({ enabled: v }, undefined)} />
        <Switch label="Bipolar" testId="mod-bipolar" title="On: moves the parameter both ways around where it sits. Off: only upwards (or downwards with a negative depth)." checked={m.bipolar} onChange={(v) => set({ bipolar: v })} />
        <Button data-testid="mod-remove" title="Remove this modulator (the parameters go back to their automation)" onClick={() => run(removeModulatorCommand(section, m.id))}>Remove modulator</Button>
      </header>
      {notPlaying && m.enabled !== false ? <Notice tone="neutral">{notPlaying}</Notice> : null}
      {m.kind === 'lfo' ? <LfoSettings m={m} set={set} /> : null}
      {m.kind === 'envelope' ? <EnvelopeSettings m={m} section={section} set={set} /> : null}
      {m.kind === 'step' ? <StepSettings m={m} set={set} /> : null}
      {m.kind === 'midi' ? <MidiSettings m={m} section={section} set={set} /> : null}
      {m.kind === 'follower' ? <FollowerSettings m={m} section={section} set={set} /> : null}
      <ul className="mod-targets" aria-label="Modulated parameters">
        {m.targets.map((a) => <TargetRow key={modTargetKey(a)} section={section} m={m} a={a} why={report.assignments[`${m.id}\u0000${modTargetKey(a)}`]} run={run} />)}
      </ul>
      <Select label="Modulate" testId="mod-assign" value=""
        options={[{ value: '', label: m.targets.length ? 'Add a parameter…' : 'Choose a parameter…' }, ...options.filter((o) => !taken.has(o.key)).map((o) => ({ value: o.key, label: o.label }))]}
        onChange={(k) => { const o = options.find((x) => x.key === k); if (o) run(assignModulatorCommand(section, m.id, { ...o.target, depth: m.bipolar ? 0.25 : 0.5, ...(o.target.prop === 'pluginParam' ? { base: 0.5 } : {}) })) }} />
      {p.picture ? <ModulatePicture section={section} m={m} run={run} /> : null}
    </section>
  )
}

export function ModulationDialog(p: { section: MusicSection; onClose: () => void; picture?: boolean; focus?: 'picture' | 'expression' }): React.JSX.Element {
  const { section } = p
  // "Modulate picture": Music Video studio + Labs flag only (R14-modulation-video-b).
  const picture = usePictureModFlag() && !!p.picture
  const exprFocus = p.focus === 'expression'
  const body = useRef<HTMLDivElement>(null)
  // Ctrl K "Modulate picture…" lands on the first picture picker; with none (no modulators, or only followers) on Type, so
  // the next step is Add modulator. Runs after Dialog's own first-focus effect (parent effects run after child effects).
  useEffect(() => {
    if ((p.focus !== 'picture' && !exprFocus) || !body.current) return
    const target = (exprFocus ? body.current.querySelector<HTMLElement>('[data-testid="expr-source"]') ?? body.current.querySelector<HTMLElement>('[data-testid="expr-add"]') : null)
      ?? body.current.querySelector<HTMLElement>('[data-testid="mod-picture-add"]') ?? body.current.querySelector<HTMLElement>('[data-testid="mod-kind"]')
    target?.scrollIntoView({ block: 'nearest' })
    target?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const mods = readModulators(section)
  const report = useMemo(() => modulationReport(section), [section])
  const [kind, setKind] = useState<ModKind>('lfo')
  const [why, setWhy] = useState<string | null>(null)
  const run = (c: Parameters<typeof musicCommand>[0], coalesce?: string): void => setWhy(musicCommand(c, coalesce ? { coalesce } : {}))
  const add = (): void => {
    const n = mods.filter((m) => m.kind === kind).length + 1
    const source = defaultSource(section, kind)
    if (source === null) { setWhy(kind === 'midi' ? 'Add a MIDI or instrument track first: a MIDI source listens to one.' : 'Add a track first: an audio follower listens to one.'); return }
    const m = newModulator(`mod-${crypto.randomUUID().slice(0, 8)}`, kind, `${KINDS.find((k) => k.value === kind)!.label} ${n}`)
    run(addModulatorCommand(section, m.source ? { ...m, source: { ...m.source, track: source } } : m))
  }
  return (
    <Dialog title="Modulation" onClose={p.onClose} width={620} className="mod-dialog">
      <div className="mod" data-testid="modulation-dialog" ref={body}>
        {modulatorsUnreadable(section) ? <Notice>The modulators in this project were made by a newer version. They are kept but not played or shown.</Notice> : null}
        <div className="mod-add" role="group" aria-label="Add modulator">
          <Select label="Type" testId="mod-kind" value={kind} options={KINDS} onChange={setKind} />
          <Button data-testid="mod-add" kind="primary" onClick={add}>Add modulator</Button>
        </div>
        {mods.length === 0 ? <p className="muted small mod-empty">No modulators yet. Add one, then choose the parameters it moves.</p> : null}
        <div className="mod-list">
          {mods.map((m) => <ModulatorCard key={m.id} section={section} m={m} report={report} run={run} picture={picture} />)}
        </div>
        {picture ? <ExpressionsSection section={section} run={run} /> : null}
        {why ? <p className="mod-why small" role="status">{why}</p> : null}
      </div>
    </Dialog>
  )
}
