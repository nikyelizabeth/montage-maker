import { useEffect, useRef, useState } from 'react'
import type { PluginSlot, SlotView } from '../../../../shared/plugins/pluginState'
import type { PluginDescription } from '../../../../shared/plugins/scan'
import {
  SLOT_ACTION_COMMAND, SLOT_ACTION_LABEL, loadPresetEdit, relinkEdit, relinkOptions, slotActions, slotNotices, slotPanelTitle, type SlotAction, type SlotEdit,
} from '../../../../shared/plugins/slotActions'
import { runCommand } from '../../store/commands'
import { getState as getProjectState } from '../../store/project'
import { editorOf, editorsAvailable, pluginService, refreshPluginStatesForSave, setFocusedSlot, slotParams, useSlotParams, type PresetRow } from '../../store/plugins'
import { Button, Menu, Notice, Select, TextField } from '../../ui'
import type { MenuEntry } from '../../ui'

type SlotMenuItem = Exclude<MenuEntry, { separator: true }>
import { automateSlotEntries, type PluginParamInfo } from '../../../../shared/music/automationControl'
import { addAutomationLane, hasAutomationLane } from '../../store/automationControl'

/**
 * DAW-E4a2: the saved-settings part of a plugin slot row: its notices (missing -> Relink, other version -> Apply saved
 * settings, could not be restored / saved, old settings kept -> Discard) and the slot menu with the five slot commands.
 * Every action runs through the command registry (same as Ctrl K) with this slot focused.
 */
export function SlotSettingsNotices({ chain, slot, view, settings }: { chain: string; slot: PluginSlot; view: SlotView; settings: string | null }): React.JSX.Element | null {
  const notes = slotNotices(slot, view, settings)
  if (!notes.length) return null
  return (
    <div className="mu-plugslot-settings" data-testid="plugin-slot-settings">
      {notes.map((n) => (
        <div key={n.kind} data-testid={`plugin-slot-notice-${n.kind}`} data-status={view.status}>
          <Notice tone="warn">
            <span role="status">{n.text}</span>
            {/* UIREVIEW-DAW-E4a L1: the action button on its own line, not wrapped into the sentence */}
            {n.action ? <div className="mu-plugslot-notice-act"><Button data-testid={`plugin-slot-${n.action}`} onClick={() => runSlotCommand(chain, slot.id, n.action!)}>{SLOT_ACTION_LABEL[n.action]}</Button></div> : null}
          </Notice>
        </div>
      ))}
    </div>
  )
}

export function runSlotCommand(chain: string, slotId: string, action: SlotAction): void {
  setFocusedSlot(chain, slotId)
  void runCommand(SLOT_ACTION_COMMAND[action])
}

/** The slot's menu ("⋯" button; right-click on the row opens the same entries). */
export function slotMenuEntries(chain: string, slot: PluginSlot, view: SlotView): SlotMenuItem[] {
  return [...slotActions(slot, view).map((a) => ({ id: a, label: SLOT_ACTION_LABEL[a], run: () => runSlotCommand(chain, slot.id, a) })), ...editorMenuEntries(chain, slot, view), ...automateMenuEntries(chain, slot, slotParams(chain, slot.id))]
}

/**
 * DAW-E7d: "Automate dry/wet" (instrument: "Automate level") and, once the host lists a plugin's parameters, one
 * "Automate <parameter>" per parameter. Each creates the lane under the track (one undo step); an existing lane is kept.
 */
export function automateMenuEntries(chain: string, slot: PluginSlot, params: readonly PluginParamInfo[] = []): { id: string; label: string; checked: boolean; run: () => void }[] {
  const target = chain === '@master' ? 'master' : chain
  // FIX-DAW-E7d-review: an entry whose lane already exists is shown checked (the menu reads as "lane is there"); picking it again keeps the one lane.
  return automateSlotEntries(target, slot.id, slot.plugin.category === 'instrument', params).map((e) => ({ id: e.id, label: e.label, checked: hasAutomationLane(e.lane), run: () => { addAutomationLane(e.lane) } }))
}

/**
 * DAW-E5a / POLISH P5: Show / Dock / Close stay listed; disabled (not missing) when that action does not apply.
 * While shown, Show reads "Bring plugin editor to front".
 */
export function editorMenuEntries(chain: string, slot: PluginSlot, view: SlotView): SlotMenuItem[] {
  if (view.engine !== 'host' || !editorsAvailable()) return []
  const open = editorOf(chain, slot.id)
  const run = (id: string) => (): void => { setFocusedSlot(chain, slot.id); void runCommand(id) }
  const shown = open?.state === 'detached'
  return [
    { id: 'editorShow', label: shown ? 'Bring plugin editor to front' : 'Show plugin editor', disabled: shown, run: run('music.pluginEditorShow') },
    { id: 'editorDock', label: 'Dock plugin editor', disabled: !shown, run: run('music.pluginEditorDock') },
    { id: 'editorClose', label: 'Close plugin editor', disabled: !open, run: run('music.pluginEditorClose') },
  ]
}

export function SlotMenu({ chain, slot, view, track }: { chain: string; slot: PluginSlot; view: SlotView; track: string }): React.JSX.Element | null {
  useSlotParams(chain, slot.id) // asks for the running plugin's parameters; re-renders the menu when they arrive
  const entries = slotMenuEntries(chain, slot, view)
  if (!entries.length) return null
  return (
    <span data-testid="plugin-slot-menu">
      <Menu label={`${slot.plugin.name} on ${track}: settings`} title="Plugin settings" trigger={<span aria-hidden="true">⋯</span>} entries={entries} />
    </span>
  )
}

export type SlotPanel = { action: 'relink' | 'savePreset' | 'loadPreset'; slotId: string }

/** Inline panel of the Plugins dialog for Relink / Save preset / Load preset (one slot). */
export function SlotActionPanel({ chain, raw, installed, panel, onEdit, onClose }: {
  chain: string; raw: unknown; installed: readonly PluginDescription[]; panel: SlotPanel
  onEdit: (e: SlotEdit) => void; onClose: () => void
}): React.JSX.Element | null {
  const slot = (Array.isArray(raw) ? (raw as PluginSlot[]) : []).find((x) => x?.id === panel.slotId)
  const [why, setWhy] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [presets, setPresets] = useState<PresetRow[] | null>(null)
  const [pick, setPick] = useState('')
  const uid = slot?.plugin?.uid ?? ''
  const box = useRef<HTMLDivElement>(null)
  // UIREVIEW-DAW-E4a M1: the panel sits in its slot's row; on open (and once the presets are listed) it scrolls into view
  // and its first control takes focus (Relink: first "Relink" button; Load: the preset list; Save: the name field;
  // nothing to choose: Cancel).
  const ready = panel.action !== 'loadPreset' || presets !== null
  useEffect(() => {
    const el = box.current
    if (!el || !ready) return
    el.scrollIntoView?.({ block: 'nearest' })
    const first = el.querySelector<HTMLElement>('input:not([disabled]), select:not([disabled]), [data-panel-first]:not([disabled]), [data-testid="plugin-panel-cancel"]')
    first?.focus()
  }, [panel.action, panel.slotId, ready])
  // Cancel (and a finished action) hands focus back to the slot's "⋯" button
  const close = (): void => {
    const menu = box.current?.closest('[data-testid="plugin-slot"]')?.querySelector<HTMLElement>('[data-testid="plugin-slot-menu"] button')
    onClose()
    menu?.focus()
  }
  useEffect(() => {
    if (panel.action !== 'loadPreset' || !uid) return
    let live = true
    void pluginService.listPresets(uid).then((r) => {
      if (!live) return
      if (r.ok) setPresets(r.presets)
      else { setPresets([]); setWhy(r.error) }
    })
    return () => { live = false }
  }, [panel.action, uid])
  if (!slot) return null
  const done = (e: SlotEdit): void => {
    if (!e.ok) { setWhy(e.reason); return }
    onEdit(e)
    close()
  }
  const title = slotPanelTitle(panel.action, raw, slot.id)
  const cancel = <Button onClick={close} data-testid="plugin-panel-cancel">Cancel</Button>
  // UIREVIEW-DAW-E4a L4: one action row for both preset panels (primary, then Cancel)
  let primary: React.JSX.Element | null = null
  let body: React.JSX.Element
  if (panel.action === 'relink') {
    const options = relinkOptions(raw, slot.id, installed)
    body = options.length ? (
      <ul className="mu-plugslots-list" data-testid="plugin-relink-list">
        {options.map((d) => (
          <li key={d.uid} className="mu-plugslot">
            <div className="mu-plugslot-head">
              <span className="mu-plugslot-name">{d.name}{d.vendor ? ` - ${d.vendor}` : ''}{d.version ? ` ${d.version}` : ''}</span>
              <Button data-testid="plugin-relink-pick" data-panel-first="" onClick={() => done(relinkEdit(raw, slot.id, d))}>Relink</Button>
            </div>
          </li>
        ))}
      </ul>
    ) : <p className="mu-plugslot-note" data-testid="plugin-relink-none">No installed {slot.plugin.category} matches. Install the plugin or scan its folder in Plugins, then try again.</p>
  } else if (panel.action === 'savePreset') {
    body = <TextField label="Preset name" value={name} maxLength={100} onChange={setName} data-testid="plugin-preset-name" />
    primary = <Button type="submit" kind="primary" loading={busy} disabled={!name.trim()} data-testid="plugin-preset-save">Save preset</Button>
  } else {
    body = presets === null ? <p className="mu-plugslot-note">Loading presets...</p> : presets.length ? (
      <Select label="Preset" testId="plugin-preset-pick" value={pick} onChange={setPick}
        options={[{ value: '', label: 'Choose a preset' }, ...presets.map((p) => ({ value: p.id, label: p.name }))]} />
    ) : <p className="mu-plugslot-note" data-testid="plugin-preset-none">No presets for {slot.plugin.name} yet. Use "Save plugin preset..." to make one.</p>
    primary = presets?.length ? (
      <Button kind="primary" loading={busy} disabled={!pick} data-testid="plugin-preset-load" onClick={() => {
        setBusy(true)
        void pluginService.getPreset(pick).then((r) => {
          setBusy(false)
          if (!r.ok) setWhy(r.error)
          else done(loadPresetEdit(raw, slot.id, r.state, r.name))
        })
      }}>Load preset</Button>
    ) : null
  }
  const content = (
    <>
      {body}
      {why ? <p className="mu-plugslot-note" role="status" data-testid="plugin-panel-why">{why}</p> : null}
      <div className="mu-plugpanel-actions">{primary}{cancel}</div>
    </>
  )
  const savePreset = (ev: React.FormEvent): void => {
    ev.preventDefault()
    if (busy) return
    setBusy(true)
    void (async () => {
      // the plugin's current settings first (same read as a project save), then the slot's saved state is the preset
      await refreshPluginStatesForSave()
      const music = (getProjectState().project as { music?: { tracks?: { id?: unknown; pluginSlots?: unknown }[]; master?: { pluginSlots?: unknown } } }).music
      const list = chain === '@master' ? music?.master?.pluginSlots : music?.tracks?.find((t) => t?.id === chain)?.pluginSlots
      const live = (Array.isArray(list) ? (list as PluginSlot[]) : []).find((x) => x?.id === slot.id)
      if (!live?.state) { setBusy(false); setWhy('This plugin has no settings to save yet.'); return }
      const r = await pluginService.savePreset(live.plugin.uid, name, live.state, getProjectState().protection != null)
      setBusy(false)
      if (!r.ok) setWhy(r.error)
      else close()
    })()
  }
  // POLISH-DAW-E4a N2: non-collapsible heading — Cancel is the only way to close (no Section caret stub).
  return (
    <div ref={box} className="mu-plugpanel" data-testid={`plugin-panel-${panel.action}`} data-slot-id={slot.id}>
      <section className="ui-section">
        <h3 className="mu-plugpanel-title">{title}</h3>
        <div className="ui-section-body">
          {panel.action === 'savePreset' ? <form className="mu-plugpanel-form" onSubmit={savePreset}>{content}</form> : content}
        </div>
      </section>
    </div>
  )
}
