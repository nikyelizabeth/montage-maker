/**
 * VariationsHost (VAR-UI-manager): binds the `variation.*` registry commands (one implementation each), mounts the manager
 * dialog, and exports the two small surfaces that reach the same commands: the studio-bar switcher and the inspector
 * inherit/override section. Switching changes the preview through the shared resolver (`previewProject`), never a second player.
 */
import { useEffect, useState } from 'react'
import { Badge, Button, InspectorRow, Menu, Notice, Section, TextField, type MenuEntry } from '../ui'
import { registerCommands, runCommand } from '../store/commands'
import { useSelection } from '../store/selection'
import {
  activeOverlay, currentBlock, duplicateVariation, itemInfo, nextVariation, overrideClip, resetClipToMaster, selectedClipIds,
  setClipExcluded, setOverrideDuration, setVariationsDialog, switchVariation, useVariations, variationFrame, variationsDialog
} from '../store/variations'
import { itemKey } from '../../../shared/variations/model'
import { VariationsDialog } from './VariationsDialog'

export function VariationsHost(): React.JSX.Element {
  useEffect(
    () =>
      registerCommands({
        'variation.manage': { run: () => setVariationsDialog('list') },
        'variation.create': { run: () => setVariationsDialog('create') },
        'variation.duplicate': {
          run: () => {
            const o = activeOverlay()
            if (o) duplicateVariation(o.id)
            else setVariationsDialog('list')
          }
        },
        'variation.switch': { run: () => void nextVariation() },
        'variation.delete': { run: () => setVariationsDialog(activeOverlay() ? 'delete' : 'list') },
        'variation.resolveConflict': { run: () => setVariationsDialog('conflicts') },
        'variation.resetClip': {
          run: () => {
            const id = selectedClipIds()[0]
            if (id) resetClipToMaster(id)
          }
        }
      }),
    []
  )
  // Locking or closing the dialog never leaves a half edit: every change is one store.edit step; the dialog is only a view.
  useEffect(() => () => { if (variationsDialog()) setVariationsDialog(null) }, [])
  return <VariationsDialog />
}

/** Studio-bar switcher: shown only when the project has variations (nothing changes for projects without). */
export function VariationSwitcher(): React.JSX.Element | null {
  const { block, active, project } = useVariations()
  if (!block?.overlays.length) return null
  const entries: MenuEntry[] = [
    { id: 'master', label: 'Master', checked: !active, run: () => void switchVariation(null) },
    ...block.overlays.map((o): MenuEntry => ({ id: o.id, label: o.name, checked: active?.id === o.id, run: () => void switchVariation(o.id) })),
    { separator: true, id: 'sep' },
    { id: 'manage', label: 'Variations…', commandId: 'variation.manage', run: () => void runCommand('variation.manage') }
  ]
  const warn = block.overlays.reduce((n, o) => n + o.conflicts.length, 0)
  const warnText = `${warn} conflict${warn === 1 ? '' : 's'}`
  const frame = variationFrame(project, active)
  const title = frame && !frame.inPreview ? `Show the master or a variation in the preview. Frame ${frame.label}: the preview still shows the master frame.` : 'Show the master or a variation in the preview'
  return (
    <span className="variation-switcher" data-testid="variation-switcher">
      <Menu label="Variation" title={title} entries={entries} trigger={<span>{active ? active.name : 'Master'} ▾</span>} />
      {warn ? (
        <Button kind="ghost" className="variation-conflict-btn" data-testid="variation-conflict-badge" aria-label={`${warnText} with the master: show them`} title={`${warnText} with the master. Click to choose.`}
          onClick={() => void runCommand('variation.resolveConflict')}>
          <Badge tone="warn">{warnText}</Badge>
        </Button>
      ) : null}
    </span>
  )
}

const STATE_TEXT = {
  inherited: { short: 'Inherited', long: 'Inherited from master' },
  overridden: { short: 'Overridden', long: 'Overridden here' },
  excluded: { short: 'Left out', long: 'Left out here' }
} as const

/** M1: honest frame line. The preview keeps the master's frame until variation export applies the variation's own frame. */
function FrameLine({ frame }: { frame: { label: string; inPreview: boolean } | null }): React.JSX.Element | null {
  if (!frame) return null
  return <InspectorRow label="Frame"><span data-testid="variation-frame">{frame.inPreview ? frame.label : `${frame.label} (preview shows master)`}</span></InspectorRow>
}

/** Inspector section for the selected clip: inherited / overridden / left out, Reset to master, one own change (length). */
export function VariationClipSection(): React.JSX.Element | null {
  const { active, project } = useVariations()
  const selection = useSelection()
  const [text, setText] = useState('')
  const [why, setWhy] = useState<string | null>(null)
  const id = active ? selectedClipIds()[0] : undefined
  const info = id ? itemInfo(project, itemKey('clip', id)) : null
  const own = id && active ? active.overrides[itemKey('clip', id)] : undefined
  const duration = typeof (own?.value.duration) === 'number' ? (own.value.duration as number) : undefined
  useEffect(() => { setText(duration !== undefined ? String(duration) : ''); setWhy(null) }, [id, duration, active?.id])
  void selection
  if (!active || !currentBlock()) return null
  const frame = <FrameLine frame={variationFrame(project, active)} />
  // M4: the clip's state sits in the section header and Length + Reset to master are the first body row, so all three
  // show without scrolling in the short Properties panel at 1366x768.
  const state = info ? STATE_TEXT[info.state] : null
  const head = info && state ? (
    <span className="variation-state" title={state.long} data-testid="variation-state">
      <Badge tone={info.state === 'inherited' ? 'neutral' : 'accent'}>{state.short}</Badge>
      {info.conflict ? <Badge tone="warn">Conflict</Badge> : null}
    </span>
  ) : null
  return (
    <Section title={`Variation: ${active.name}`} actions={head}>
      <div data-testid="variation-inspector">
        {!id || !info ? <><p className="muted small">Select a clip to see whether it follows the master.</p>{frame}</> : (
          <>
            <div className="variation-quick">
              <span className="small" aria-hidden="true">Length</span>
              <TextField label="Length in this variation (seconds)" className="variation-length" value={text} onChange={setText} placeholder="sec" title="Seconds" data-testid="variation-clip-length" />
              <Button onClick={() => { const v = Number(text); setWhy(setOverrideDuration(id, v)) }}>Set</Button>
              <Button data-testid="variation-reset" disabled={info.state === 'inherited'} onClick={() => setWhy(resetClipToMaster(id))}>Reset to master</Button>
            </div>
            <div className="variation-actions">
              {info.state === 'inherited' ? <Button data-testid="variation-override" onClick={() => setWhy(overrideClip(id))}>Override in this variation</Button> : null}
              {info.state === 'excluded' ? <Button onClick={() => setWhy(setClipExcluded(id, false))}>Put back</Button> : <Button onClick={() => setWhy(setClipExcluded(id, true))}>Leave out</Button>}
            </div>
            {why ? <Notice tone="warn">{why}</Notice> : null}
            {frame}
          </>
        )}
        <p className="muted small" data-testid="variation-master-note">Other sections edit the master.</p>
      </div>
    </Section>
  )
}
