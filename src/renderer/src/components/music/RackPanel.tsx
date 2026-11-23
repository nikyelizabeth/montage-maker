import { useState } from 'react'
import type { MusicTrack } from '../../../../shared/music/model'
import { RACK_CAPS, RACK_VOICE_POLICIES, compileRackSnapshot, readRack, type Rack, type RackLayer, type RackMacro, type RackVoicePolicy } from '../../../../shared/music/rack'
import { defaultRack, newRackLayerId, rackSlotChoices, setTrackRack } from '../../store/musicEdits'
import { Button, Notice, Section, Select, Slider, Switch } from '../../ui'

const POLICY_LABEL: Record<RackVoicePolicy, string> = { dropOldest: 'Drop the oldest note', dropNewest: 'Refuse the new note' }
const nextMacroId = (macros: readonly RackMacro[]): string => {
  const used = new Set(macros.map((m) => m.id))
  for (let n = macros.length + 1; ; n++) if (!used.has(`m${n}`)) return `m${n}`
}
const keyName =(k: number): string => `${['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][k % 12]}${Math.floor(k / 12) - 1} (${k})`

/**
 * MX-racksd: the Rack panel of an instrument track (musicStudio only). A rack plays several of the track's hosted plugins as
 * layers: key and velocity ranges with fades, a gain per layer, up to 8 layers, a voice cap with an overload policy and macros that
 * move layer gains. Every edit is ONE `setRack` command ("Change rack"; a drag of one slider coalesces into one step).
 * Layers point at the track's own plugin slots (never a path or a new host); layers past the 4th hosted plugin, bypassed layers and
 * layers whose plugin was removed pass through, and the panel says so.
 */
export function RackPanel({ track }: { track: MusicTrack }): React.JSX.Element {
  const [why, setWhy] = useState<string | null>(null)
  const slots = rackSlotChoices(track as { pluginSlots?: unknown })
  const slotIds = slots.map((s) => s.id)
  const raw = (track as { rack?: unknown }).rack
  const rack = readRack(raw, slotIds)
  const run = (next: Rack | null, coalesce?: string): void => setWhy(setTrackRack(track.id, next, coalesce ? { coalesce: `rack:${track.id}:${coalesce}` } : {}))

  if (raw !== undefined && !rack) {
    // an unreadable blob (older/newer/damaged, or a layer whose slot was removed) is kept as it is and bypassed
    return (
      <div data-testid="rack-panel">
        <Section title="Rack">
          <Notice tone="warn">This track&apos;s rack cannot be read with its current plugins, so it is bypassed and kept as saved.</Notice>
          <Button kind="ghost" data-testid="rack-remove" onClick={() => run(null)}>Remove rack</Button>
          {why ? <p className="muted" role="status">{why}</p> : null}
        </Section>
      </div>
    )
  }
  if (!rack) {
    const start = defaultRack(slotIds)
    return (
      <div data-testid="rack-panel">
        <Section title="Rack">
          <Button kind="ghost" data-testid="rack-add" disabled={!start} onClick={() => start && run(start)}>Add rack</Button>
          {!start ? <p className="muted">Add a plugin to this track first; a rack plays its plugins as layers.</p> : null}
          {why ? <p className="muted" role="status">{why}</p> : null}
        </Section>
      </div>
    )
  }

  const notices = compileRackSnapshot(rack, slotIds).notices
  const setLayer = (id: string, patch: Partial<RackLayer>, coalesce?: string): void =>
    run({ ...rack, layers: rack.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)) }, coalesce && `${id}:${coalesce}`)
  const rangeOf = (l: RackLayer, key: 'keyRange' | 'velocityRange', lo: number, hi: number): [number, number] => (l[key] as [number, number] | undefined) ?? [lo, hi]
  const macros = rack.macros ?? []
  const setMacro = (id: string, patch: Partial<RackMacro>, coalesce?: string): void =>
    run({ ...rack, macros: macros.map((m) => (m.id === id ? { ...m, ...patch } : m)) }, coalesce && `${id}:${coalesce}`)

  return (
    <div data-testid="rack-panel">
      <Section title="Rack">
        {notices.map((n) => <Notice key={n.layer} tone="warn">{`${n.layer}: ${n.message}`}</Notice>)}
        {rack.layers.map((l) => {
          const [kLo, kHi] = rangeOf(l, 'keyRange', 0, 127)
          const [vLo, vHi] = rangeOf(l, 'velocityRange', 1, 127)
          return (
            <div key={l.id} data-testid={`rack-layer-${l.id}`} className="inspector-fields">
              <Select
                label={`Layer ${l.id}: plugin`}
                value={l.deviceRef}
                options={slots.map((s) => ({ value: s.id, label: s.name }))}
                onChange={(v) => setLayer(l.id, { deviceRef: v })}
                testId={`rack-layer-device-${l.id}`}
              />
              <Switch label="Bypass layer" checked={l.bypass === true} onChange={() => setLayer(l.id, { bypass: l.bypass === true ? undefined : true })} testId={`rack-layer-bypass-${l.id}`} />
              {l.bypass === true ? <p className="muted">Bypassed: audio passes through this layer.</p> : null}
              {/* FIX-MX-effects-racks-review M1: zone/fade/gain Advanced, collapsed so bypass/macros/voice stay reachable at 1366 */}
              <Section title="Advanced" defaultOpen={false}>
                <div data-testid={`rack-layer-advanced-${l.id}`} className="inspector-fields">
                  <Slider label="Lowest key" value={kLo} min={0} max={kHi} format={keyName} onChange={(v) => setLayer(l.id, { keyRange: [v, kHi] }, 'klo')} />
                  <Slider label="Highest key" value={kHi} min={kLo} max={127} format={keyName} onChange={(v) => setLayer(l.id, { keyRange: [kLo, v] }, 'khi')} />
                  <Slider label="Key fade" value={l.keyFade ?? 0} min={0} max={127} onChange={(v) => setLayer(l.id, { keyFade: v }, 'kf')} />
                  <Slider label="Lowest velocity" value={vLo} min={1} max={vHi} onChange={(v) => setLayer(l.id, { velocityRange: [v, vHi] }, 'vlo')} />
                  <Slider label="Highest velocity" value={vHi} min={vLo} max={127} onChange={(v) => setLayer(l.id, { velocityRange: [vLo, v] }, 'vhi')} />
                  <Slider label="Velocity fade" value={l.velocityFade ?? 0} min={0} max={126} onChange={(v) => setLayer(l.id, { velocityFade: v }, 'vf')} />
                  <Slider label="Layer gain" value={l.gainDb ?? 0} min={-60} max={24} step={0.5} reset={0} format={(v) => `${v.toFixed(1)} dB`} onChange={(v) => setLayer(l.id, { gainDb: v }, 'gain')} />
                </div>
              </Section>
              <Button kind="ghost" data-testid={`rack-layer-remove-${l.id}`} disabled={rack.layers.length <= 1} onClick={() => run({ ...rack, layers: rack.layers.filter((x) => x.id !== l.id), macros: macros.map((m) => ({ ...m, targets: m.targets.filter((t) => t.layer !== l.id) })) })}>
                Remove layer
              </Button>
            </div>
          )
        })}
        <Button kind="ghost" data-testid="rack-layer-add" disabled={rack.layers.length >= RACK_CAPS.layers || slots.length === 0} onClick={() => run({ ...rack, layers: [...rack.layers, { id: newRackLayerId(rack), deviceRef: slots[0]!.id }] })}>
          Add layer
        </Button>
        <Slider label="Voice cap" value={rack.voiceCap ?? 16} min={1} max={RACK_CAPS.voiceCap} onChange={(v) => run({ ...rack, voiceCap: v }, 'cap')} />
        <Select
          label="When the voice cap is reached"
          value={rack.voicePolicy ?? 'dropOldest'}
          options={RACK_VOICE_POLICIES.map((p) => ({ value: p, label: POLICY_LABEL[p] }))}
          onChange={(v) => run({ ...rack, voicePolicy: v })}
          testId="rack-policy"
        />
      </Section>
      <Section title="Macros">
        {macros.map((m) => {
          const t = m.targets.find((x) => x.prop === 'layerGainDb')
          return (
            <div key={m.id} data-testid={`rack-macro-${m.id}`} className="inspector-fields">
              <Slider label={m.name} value={m.value} min={0} max={1} step={0.01} reset={0} format={(v) => v.toFixed(2)} onChange={(v) => setMacro(m.id, { value: v }, 'value')} />
              <Select
                label="Moves the gain of"
                value={t?.layer ?? ''}
                options={[{ value: '', label: 'Nothing yet' }, ...rack.layers.map((l) => ({ value: l.id, label: slots.find((s) => s.id === l.deviceRef)?.name ?? l.id }))]}
                onChange={(layer) => setMacro(m.id, { targets: layer ? [{ prop: 'layerGainDb', layer, from: t?.from ?? -12, to: t?.to ?? 0 }] : [] })}
                testId={`rack-macro-target-${m.id}`}
              />
              {t ? <Slider label="At macro 0" value={t.from} min={-60} max={24} step={0.5} format={(v) => `${v.toFixed(1)} dB`} onChange={(v) => setMacro(m.id, { targets: [{ ...t, from: v }] }, 'from')} /> : null}
              {t ? <Slider label="At macro 1" value={t.to} min={-60} max={24} step={0.5} format={(v) => `${v.toFixed(1)} dB`} onChange={(v) => setMacro(m.id, { targets: [{ ...t, to: v }] }, 'to')} /> : null}
              <Button kind="ghost" data-testid={`rack-macro-remove-${m.id}`} onClick={() => run({ ...rack, macros: macros.filter((x) => x.id !== m.id) })}>Remove macro</Button>
            </div>
          )
        })}
        <Button kind="ghost" data-testid="rack-macro-add" disabled={macros.length >= RACK_CAPS.macros} onClick={() => run({ ...rack, macros: [...macros, { id: nextMacroId(macros), name: `Macro ${macros.length + 1}`, value: 0, targets: [] }] })}>
          Add macro
        </Button>
      </Section>
      <Button kind="ghost" data-testid="rack-remove" onClick={() => run(null)}>Remove rack</Button>
      {why ? <p className="muted" role="status" data-testid="rack-why">{why}</p> : null}
    </div>
  )
}
