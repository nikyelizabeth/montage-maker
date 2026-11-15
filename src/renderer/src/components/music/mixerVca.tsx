/**
 * Mixer VCA strips and macro controls (G-4). A VCA strip is a control strip: a fader that moves its members relative to
 * their own faders, mute, solo, Spill (the mixer shows only the tracks it controls) and a menu with members, parent VCA,
 * the attributes it passes on, Fold to faders and Remove. A macro is one slider that sets several mix values together.
 * Every edit goes through `musicCommand` with the pure builders in shared/music/vca.ts and macros.ts: a drag is one undo
 * step (coalesced), every menu action is one step.
 */
import { useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { assignVcaCommand, foldVcaCommand, readVcas, removeVcaCommand, setVcaCommand, vcaTrackIds, VCA_CAPS, type VcaGroup } from '../../../../shared/music/vca'
import { macroTargetValue, moveMacroCommand, readMacros, removeMacroCommand, type MixMacro } from '../../../../shared/music/macros'
import { musicCommand } from '../../store/musicEdits'
import { Button, Checkbox, Select, Slider } from '../../ui'
import { DetailsMenu } from '../../ui/DetailsMenu'
import { Fader } from './Strip'

const dbText = (db: number): string => `${db > 0 ? '+' : ''}${db.toFixed(1)} dB`
const ATTRS: Array<{ key: 'gain' | 'mute' | 'solo'; label: string }> = [{ key: 'gain', label: 'Level' }, { key: 'mute', label: 'Mute' }, { key: 'solo', label: 'Solo' }]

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
      <Button data-testid="mixer-macro-remove" title="Remove this macro (the values it set stay)" onClick={() => setWhy(musicCommand(removeMacroCommand(section, macro.id)))}>Remove</Button>
      {why ? <p className="mx-why small" role="status">{why}</p> : null}
      <div className="mx-band" />
    </section>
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
