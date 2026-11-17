/**
 * Mixer VCA strips and macro controls (G-4). A VCA strip is a control strip: a fader that moves its members relative to
 * their own faders, mute, solo, Spill (the mixer shows only the tracks it controls) and a menu with members, parent VCA,
 * the attributes it passes on, Fold to faders and Remove. A macro is one slider that sets several mix values together.
 * Every edit goes through `musicCommand` with the pure builders in shared/music/vca.ts and macros.ts: a drag is one undo
 * step (coalesced), every menu action is one step.
 */
import { useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { assignVcaCommand, foldVcaCommand, readVcas, removeVcaCommand, setVcaCommand, vcaEffect, vcasOfTrack, vcaTrackIds, VCA_CAPS, type VcaGroup } from '../../../../shared/music/vca'
import { editMacroTargetCommand, macroKindRange, macroTargetValue, moveMacroCommand, readMacros, removeMacroCommand, type MacroTargetKind, type MixMacro } from '../../../../shared/music/macros'
import { musicCommand } from '../../store/musicEdits'
import { addAutomationLane } from '../../store/automationControl'
import { Button, Checkbox, Select, Slider, TextField } from '../../ui'
import { DetailsMenu } from '../../ui/DetailsMenu'
import { Fader } from './Strip'

const dbText = (db: number): string => `${db > 0 ? '+' : ''}${db.toFixed(1)} dB`
const ATTRS: Array<{ key: 'gain' | 'mute' | 'solo'; label: string }> = [{ key: 'gain', label: 'Level' }, { key: 'mute', label: 'Mute' }, { key: 'solo', label: 'Solo' }]

/**
 * A number field that commits on Enter or blur (typing "-" or "1." mid-entry must not write a half value into the project).
 * Out-of-range input is clamped by the command; Esc puts the stored value back.
 */
function RangeField(p: { label: string; testId: string; value: number; range: { min: number; max: number }; step: number; onCommit: (v: number) => void }): React.JSX.Element {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = (): void => {
    if (draft === null) return
    const v = Number(draft)
    setDraft(null)
    if (draft.trim() !== '' && Number.isFinite(v) && v !== p.value) p.onCommit(v)
  }
  return (
    <TextField
      label={p.label}
      type="number"
      data-testid={p.testId}
      min={p.range.min}
      max={p.range.max}
      step={p.step}
      value={draft ?? String(Math.round(p.value * 100) / 100)}
      onChange={setDraft}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit()
        else if (e.key === 'Escape' && draft !== null) { e.stopPropagation(); setDraft(null) }
      }}
    />
  )
}

/** Parents a VCA may take: not itself, not one of its own descendants, and not one that would nest too deep. */
function parentChoices(vcas: readonly VcaGroup[], id: string): VcaGroup[] {
  const below = (v: VcaGroup): boolean => {
    let at: string | null | undefined = v.parent
    for (let n = 0; at && n <= VCA_CAPS.depth; n++) { if (at === id) return true; at = vcas.find((x) => x.id === at)?.parent }
    return false
  }
  const depthOf = (v: VcaGroup): number => { let d = 0; let at = v.parent; while (at && d <= VCA_CAPS.depth) { d++; at = vcas.find((x) => x.id === at)?.parent } return d }
  return vcas.filter((v) => v.id !== id && !below(v) && depthOf(v) < VCA_CAPS.depth - 1)
}

export function VcaStrip(p: { section: MusicSection; vca: VcaGroup; spilled: boolean; faderTop: number; onSpill: (id: string | null) => void }): React.JSX.Element {
  const { section, vca } = p
  const vcas = readVcas(section)
  const [why, setWhy] = useState<string | null>(null)
  const run = (cmd: Parameters<typeof musicCommand>[0] | null, opts?: { coalesce?: string }): void => {
    if (!cmd) return
    setWhy(musicCommand(cmd, opts))
  }
  const members = vcaTrackIds(vcas, vca.id)
  const fold = foldVcaCommand(section, vca.id)
  const parentName = vca.parent ? vcas.find((v) => v.id === vca.parent)?.name : null
  const hasLane = (section.automation ?? []).some((c) => c.target === vca.id && c.prop === 'volume')
  return (
    <section
      className={`mx-strip mx-vca${p.spilled ? ' selected' : ''}`}
      data-testid="mixer-vca"
      data-vca-id={vca.id}
      aria-label={`VCA ${vca.name}`}
      style={vca.color ? ({ '--strip-color': vca.color } as React.CSSProperties) : undefined}
    >
      <div className="mx-top" />
      <h4 className="mx-name" title={`VCA ${vca.name}: moves ${members.length} track${members.length === 1 ? '' : 's'} with their own faders; sums no audio`}>{vca.name}</h4>
      <span className="mx-vca-kind">VCA{parentName ? ` › ${parentName}` : ''}</span>
      <div className="mu-fader-row">
        <Fader db={vca.gainDb} label={`VCA ${vca.name}`} maxDb={p.faderTop} onChange={(db) => run(setVcaCommand(section, vca.id, { gainDb: Math.round(db * 10) / 10 }, 'Move VCA'), { coalesce: `vca:${vca.id}` })} />
      </div>
      <p className="mx-vca-db" data-testid="mixer-vca-db">{dbText(vca.gainDb)}</p>
      <div className="mu-toggles" role="group" aria-label={`VCA ${vca.name} controls`}>
        <Button className="mu-toggle t-mute" selected={vca.mute} data-testid="mixer-vca-mute" aria-label={`Mute VCA ${vca.name}`} title="Mute every track this VCA controls" onClick={() => run(setVcaCommand(section, vca.id, { mute: !vca.mute }, vca.mute ? 'Unmute VCA' : 'Mute VCA'))}>M</Button>
        <Button className="mu-toggle t-solo" tone="warn" selected={vca.solo} data-testid="mixer-vca-solo" aria-label={`Solo VCA ${vca.name}`} title="Solo every track this VCA controls" onClick={() => run(setVcaCommand(section, vca.id, { solo: !vca.solo }, vca.solo ? 'Unsolo VCA' : 'Solo VCA'))}>S</Button>
      </div>
      <div className="mx-vca-row">
      <Button className="mx-vca-spill" data-testid="mixer-vca-spill" selected={p.spilled} title={p.spilled ? 'Show every strip again (Esc)' : 'Spill: show only the tracks this VCA controls'} onClick={() => p.onSpill(p.spilled ? null : vca.id)}>
        Spill
      </Button>
      <DetailsMenu className="mx-menu mx-vca-menu" data-testid="mixer-vca-menu" summaryClassName="btn" summaryLabel="VCA settings" summaryTitle={`${vca.name}: members, parent, attributes, fold`}>
        <div className="mx-vca-tools" role="group" aria-label={`VCA ${vca.name} settings`}>
          <p className="muted small">Members</p>
          {section.tracks.filter((t) => t.type !== 'folder').map((t) => (
            <Checkbox key={t.id} label={t.name} testId="mixer-vca-member" checked={vca.members.includes(t.id)} onChange={(on) => run(assignVcaCommand(section, vca.id, [t.id], on))} />
          ))}
          <Select
            label="Controlled by"
            value={vca.parent ?? ''}
            options={[{ value: '', label: 'No VCA (top level)' }, ...parentChoices(vcas, vca.id).map((v) => ({ value: v.id, label: v.name }))]}
            onChange={(v: string) => run(setVcaCommand(section, vca.id, { parent: v || null }, v ? 'Nest VCA' : 'Un-nest VCA'))}
          />
          <p className="muted small">Passes on</p>
          {ATTRS.map((a) => (
            <Checkbox key={a.key} label={a.label} testId={`mixer-vca-attr-${a.key}`} checked={vca.attrs?.[a.key] !== false} onChange={(on) => run(setVcaCommand(section, vca.id, { attrs: { ...vca.attrs, [a.key]: on } }, 'Change VCA attributes'))} />
          ))}
          <Button
            data-testid="mixer-vca-automate"
            disabled={hasLane}
            title={hasLane ? 'This VCA already has a level lane in the arrangement' : 'Add a level lane for this VCA in the arrangement: it moves every member with its own fader'}
            onClick={() => setWhy(addAutomationLane({ target: vca.id, prop: 'volume' }))}
          >
            {hasLane ? 'Level lane shown' : 'Automate VCA level'}
          </Button>
          <div className="mx-vca-fold">
            <Button data-testid="mixer-vca-fold" disabled={!fold} title={fold ? 'Write this VCA level into each member fader and set the VCA to 0 dB (the mix does not change)' : 'Nothing to fold: the VCA is at 0 dB, passes no level, or a member strip is locked'} onClick={() => run(fold)}>
              Fold to faders
            </Button>
            {fold ? null : <span className="muted small" data-testid="mixer-vca-fold-why">Nothing to fold</span>}
          </div>
          <Button data-testid="mixer-vca-remove" tone="danger" title="Remove this VCA: members go back to their own faders" onClick={() => { if (p.spilled) p.onSpill(null); run(removeVcaCommand(section, vca.id)) }}>
            Remove VCA
          </Button>
        </div>
      </DetailsMenu>
      </div>
      {why ? <p className="mx-why small" role="status" data-testid="mixer-vca-why">{why}</p> : null}
      <div className="mx-band" />
    </section>
  )
}

export function MacroStrip(p: { section: MusicSection; macro: MixMacro }): React.JSX.Element {
  const { section, macro } = p
  const [why, setWhy] = useState<string | null>(null)
  const names = macro.targets.map((t) => {
    const owner = t.kind === 'vcaGain' ? readVcas(section).find((v) => v.id === t.id)?.name : section.tracks.find((x) => x.id === t.id)?.name
    const what = t.kind === 'pan' ? 'pan' : 'level'
    const at = macroTargetValue(t, macro.value)
    return owner ? `${owner} ${what} ${t.kind === 'pan' ? at.toFixed(2) : dbText(at)}` : null
  }).filter((x): x is string => x !== null)
  return (
    <section className="mx-strip mx-macro" data-testid="mixer-macro" data-macro-id={macro.id} aria-label={`Macro ${macro.name}`}>
      <div className="mx-top" />
      <h4 className="mx-name" title={names.join(', ') || 'No targets'}>{macro.name}</h4>
      <span className="mx-vca-kind">Macro</span>
      <Slider
        label={macro.name}
        value={Math.round(macro.value * 100)}
        min={0}
        max={100}
        format={(v: number) => `${v}%`}
        onChange={(v: number) => setWhy(musicCommand(moveMacroCommand(section, macro.id, v / 100) ?? { op: 'batch', label: 'Move macro', commands: [] }, { coalesce: `macro:${macro.id}` }))}
      />
      <p className="muted small mx-macro-targets" data-testid="mixer-macro-targets">{names.length} target{names.length === 1 ? '' : 's'}</p>
      <DetailsMenu className="mx-menu mx-vca-menu" data-testid="mixer-macro-menu" summaryClassName="btn" summaryLabel="Macro settings" summaryTitle={`${macro.name}: what each target does from 0% to 100%`}>
        <div className="mx-vca-tools mx-macro-tools" role="group" aria-label={`Macro ${macro.name} targets`}>
          {macro.targets.length === 0 ? <p className="muted small">No targets</p> : null}
          {macro.targets.map((t, i) => {
            const owner = t.kind === 'vcaGain' ? readVcas(section).find((v) => v.id === t.id)?.name : section.tracks.find((x) => x.id === t.id)?.name
            const edit = (patch: Parameters<typeof editMacroTargetCommand>[3]): void => {
              const cmd = editMacroTargetCommand(section, macro.id, i, patch)
              if (cmd) setWhy(musicCommand(cmd))
            }
            const pan = t.kind === 'pan'
            return (
              <div key={`${t.kind}:${t.id}`} className="mx-macro-target" data-testid="mixer-macro-target" data-target-id={t.id}>
                <p className="small mx-macro-owner">{owner ?? 'Missing strip'}</p>
                {t.kind === 'vcaGain' ? (
                  <p className="muted small">VCA level</p>
                ) : (
                  <Select label="Sets" testId="mixer-macro-kind" value={t.kind} options={[{ value: 'gainDb', label: 'Level' }, { value: 'pan', label: 'Pan' }]} onChange={(k) => edit({ kind: k as MacroTargetKind })} />
                )}
                <RangeField label={pan ? 'At 0% (pan)' : 'At 0% (dB)'} testId="mixer-macro-min" value={t.min} range={macroKindRange(t.kind)} step={pan ? 0.05 : 0.5} onCommit={(v) => edit({ min: v })} />
                <RangeField label={pan ? 'At 100% (pan)' : 'At 100% (dB)'} testId="mixer-macro-max" value={t.max} range={macroKindRange(t.kind)} step={pan ? 0.05 : 0.5} onCommit={(v) => edit({ max: v })} />
              </div>
            )
          })}
        </div>
      </DetailsMenu>
      <Button data-testid="mixer-macro-remove" title="Remove this macro (the values it set stay)" onClick={() => setWhy(musicCommand(removeMacroCommand(section, macro.id)))}>Remove</Button>
      {why ? <p className="mx-why small" role="status">{why}</p> : null}
      <div className="mx-band" />
    </section>
  )
}

/**
 * Small "VCA -3 dB" chip on a member strip: what its VCAs add on top of its own fader (the fader itself never moves).
 * Nothing when no VCA controls the track. Sits over the bottom of the fader row so strips keep their shared row layout.
 */
export function VcaMemberChip(p: { section: MusicSection; trackId: string }): React.JSX.Element | null {
  const vcas = readVcas(p.section)
  if (vcas.length === 0) return null
  const from = vcasOfTrack(vcas, p.trackId)
  if (from.length === 0) return null
  const e = vcaEffect(vcas, p.trackId)
  const db = Math.round(e.offsetDb * 10) / 10
  const short = `${db > 0 ? '+' : db < 0 ? '−' : '±'}${Math.abs(db) % 1 === 0 ? Math.abs(db).toFixed(0) : Math.abs(db).toFixed(1)}`
  const names = from.map((v) => v.name).join(', ')
  const title = `Controlled by ${names}: ${dbText(db)} on top of this fader${e.mute ? '; muted by a VCA' : ''}${e.solo ? '; soloed by a VCA' : ''}`
  return (
    <span className={`mx-vca-chip${e.mute ? ' is-muted' : ''}`} data-testid="mixer-vca-chip" data-db={db} title={title} aria-label={title}>
      VCA {short} dB
    </span>
  )
}

/** VCA strips and macros after the track strips (nothing when the project has none). */
export function MixerVcaStrips(p: { section: MusicSection; spill: string | null; faderTop: number; onSpill: (id: string | null) => void }): React.JSX.Element | null {
  const vcas = readVcas(p.section)
  const macros = readMacros(p.section)
  if (vcas.length === 0 && macros.length === 0) return null
  return (
    <>
      {vcas.map((v) => <VcaStrip key={v.id} section={p.section} vca={v} spilled={p.spill === v.id} faderTop={p.faderTop} onSpill={p.onSpill} />)}
      {macros.map((m) => <MacroStrip key={m.id} section={p.section} macro={m} />)}
    </>
  )
}
