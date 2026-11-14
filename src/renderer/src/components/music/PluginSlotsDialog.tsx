import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { newSlot, readChain, slotView, type PluginSlot } from '../../../../shared/plugins/pluginState'
import type { PluginDescription, PluginRow } from '../../../../shared/plugins/scan'
import { MAX_HOSTED_SLOTS } from '../../../../shared/plugins/pluginSlotProtocol'
import { SLOT_ACTION_LABEL, installedFromRows, runSlotAction, unreadableSlotHeading } from '../../../../shared/plugins/slotActions'
import { musicCommand } from '../../store/musicEdits'
import { laneRelease, laneValue } from '../../store/automationControl'
import type { LaneRef } from '../../../../shared/music/automationControl'
import { clearSlotActionRequest, dockEditor, editorKeyOf, editorOf, editorToggle, editorsAvailable, pluginService, setFocusedSlot, setInstalledPlugins, showEditor, useChainRuntime, useEditors, useSlotActionRequest } from '../../store/plugins'
import { instrumentPickerLabel } from '../../../../shared/plugins/slotPlan'
import { Badge, Button, ContextMenu, Dialog, Notice, Section, Select, Slider } from '../../ui'
import { CPU_OVERLOAD, cpuPercent, latencyMs, latencySamplesText } from '../../../../shared/music/pdcDisplay'
import { SlotActionPanel, SlotMenu, SlotSettingsNotices, slotMenuEntries, type SlotPanel } from './PluginSlotSettings'
import { InstrumentOutputs } from './InstrumentOutputs'

type SlotRuntime = NonNullable<ReturnType<ReturnType<typeof useChainRuntime>['get']>>

/**
 * What a slot's row shows about its state.
 * UIREVIEW-DAW-E3a2 M1/M2: the toggle shows what the engine does. A crashed or not-running slot is not processing:
 * shown off, and (unless the user bypassed it) not clickable, so a click cannot turn a crash into a user bypass.
 * DAW-E3b: a slot the service refused (could not start) or gave up on is not processing either.
 * DAW-E4a2: a missing plugin never starts a host (audio passes through): not processing either.
 */
function slotState(s: PluginSlot, rt: SlotRuntime | undefined, view: ReturnType<typeof slotView> | null, over: boolean, inst: boolean, instrumentTrack: boolean): { overText: string; crashed: boolean; down: boolean; idle: boolean; processing: boolean; tip: string } {
  const overText = inst ? (instrumentTrack ? 'Not running: a track plays one instrument plugin (the first one).' : 'Not running: an instrument plugin needs an instrument track.')
    : `Not running: up to ${MAX_HOSTED_SLOTS} hosted plugins per track for now.`
  const crashed = rt?.forcedBypass === true && !s.bypass
  const down = rt?.state === 'refused' || rt?.state === 'unavailable' || view?.engine === 'pass-through'
  const idle = (over || down) && !s.bypass
  const processing = !s.bypass && !crashed && !over && !down
  const tip = crashed ? 'Bypassed after a crash: use Re-enable' : idle ? (down ? 'Not running: see the note below' : overText) : s.bypass ? 'Bypassed: click to enable' : 'Active: click to bypass'
  return { overText, crashed, down, idle, processing, tip }
}

/** The slot's load line: added latency, then CPU share, peak, host memory and underruns (when the service reports them). */
function SlotLoad({ rt, sampleRate }: { rt: SlotRuntime; sampleRate: number }): React.JSX.Element {
  return (
    <p className="mu-plugslot-load" data-testid={rt.metrics ? 'plugin-slot-load' : 'plugin-slot-stats'} data-cpu={rt.metrics?.cpu} data-overload={rt.metrics ? rt.metrics.cpu > CPU_OVERLOAD : undefined}
      title={rt.metrics ? `CPU ${cpuPercent(rt.metrics.cpu)} of the audio block (peak ${cpuPercent(rt.metrics.peakCpu)}). Memory ${rt.metrics.memoryMb} MB. Underruns ${rt.metrics.underruns} (audio device). Late blocks ${rt.metrics.hostLate} (this plugin).` : undefined}>
      {rt.latency > 0 ? <span className="mu-plugslot-lat" data-testid="plugin-slot-latency" title={`Added latency ${latencyMs(rt.latency, sampleRate)} (${latencySamplesText(rt.latency)})`}>{latencyMs(rt.latency, sampleRate)} · {latencySamplesText(rt.latency)}</span> : null}
      {rt.metrics ? (<>
        {rt.metrics.cpu > CPU_OVERLOAD ? <Badge tone="warn">! CPU {cpuPercent(rt.metrics.cpu)}</Badge> : <span>CPU {cpuPercent(rt.metrics.cpu)}</span>}
        <span>peak {cpuPercent(rt.metrics.peakCpu)}</span>
        <span>{rt.metrics.memoryMb} MB</span>
        <span>{rt.metrics.underruns} underruns</span>
      </>) : null}
    </p>
  )
}

/**
 * DAW-E5a: the plugin's own editor window (host-owned); refused truthfully when the plugin does not run.
 * FIX-DAW-E5a M2: a real toggle, shown (pressed) -> dock, docked/closed -> show.
 */
function SlotEditorButton({ chain, slot, trackName, blocked }: { chain: string; slot: PluginSlot; trackName: string; blocked: boolean }): React.JSX.Element {
  const ed = editorOf(chain, slot.id)
  const tg = editorToggle(ed?.state, slot.plugin.name, trackName)
  return (
    <Button data-testid="plugin-slot-editor" selected={tg.pressed} disabled={blocked}
      aria-label={tg.label} title={blocked ? 'The plugin is not running, so its editor cannot open' : tg.title}
      onClick={() => { setFocusedSlot(chain, slot.id); if (tg.action === 'dock' && ed) void dockEditor(ed.key); else void showEditor(chain, slot.id) }}>Editor</Button>
  )
}

/** The slot's level (instrument) or dry/wet (effect) slider; dimmed, still operable, while the slot is not processing. */
function SlotMixControl({ slot: s, inst, processing, lane, change }: { slot: PluginSlot; inst: boolean; processing: boolean; lane: LaneRef; change: (id: string, patch: Partial<PluginSlot>, label: string) => void }): React.JSX.Element {
  // UIREVIEW-DAW-E3b L1: not processing -> dimmed (still operable, the value is stored)
  if (inst) {
    return (
      <div data-testid="plugin-slot-level" data-processing={processing ? 'yes' : 'no'} title={processing ? undefined : 'The instrument is not running; the level applies when it runs.'}
        style={processing ? undefined : { opacity: 'var(--state-disabled-opacity)' }}>
        <Slider label="Level" value={Math.round(s.mix * 100)} min={0} max={100} format={(v) => `${v} %`} onChange={(v) => change(s.id, { mix: v / 100 }, 'Change instrument level')} />
      </div>
    )
  }
  // UIREVIEW-DAW-E4a L5: same rule for an effect that is not processing (missing, crashed, not running)
  // DAW-E7d: in write / touch / latch while playing, the move is recorded into the slot's dry/wet lane instead
  return (
    <div data-testid="plugin-slot-mix" data-processing={processing ? 'yes' : 'no'} title={processing || s.bypass ? undefined : 'The plugin is not running; dry/wet applies when it runs.'}
      style={processing ? undefined : { opacity: 'var(--state-disabled-opacity)' }}
      onPointerUp={() => laneRelease(lane)} onKeyUp={() => laneRelease(lane)} onBlur={() => laneRelease(lane)}>
      <Slider label="Dry/wet" value={Math.round(s.mix * 100)} min={0} max={100} format={(v) => `${v} %`} onChange={(v) => { if (!laneValue(lane, v / 100)) change(s.id, { mix: v / 100 }, 'Change plugin dry/wet') }} />
    </div>
  )
}

/**
 * DAW-E3a2: the hosted plugins of one track (or the master): insert a scanned effect, bypass, dry/wet, re-enable after a
 * crash, remove. Every edit is ONE `setPluginSlots` command (one undo step); main starts/stops the hosts on the next sync.
 * Paths never leave main: the picker sends the plugin's uid and names only (the scan row key carries the uid).
 * DAW-E3b: on an instrument track an "Instrument" picker sets the track's hosted instrument: the first
 * instrument slot of the list plays the track's MIDI instead of the built-in synth (choosing another replaces it).
 */
export function PluginSlotsDialog({ chain, name, raw, instrumentTrack = false, sampleRate = 48000, onClose }: { chain: string; name: string; raw: unknown; instrumentTrack?: boolean; sampleRate?: number; onClose: () => void }): React.JSX.Element {
  const runtime = useChainRuntime(chain)
  const { notice: edNotice } = useEditors() // DAW-E5a: re-render on editor changes (button state, menu entries)
  const [rows, setRows] = useState<PluginRow[]>([])
  const [instRows, setInstRows] = useState<PluginRow[]>([])
  const [why, setWhy] = useState<string | null>(null)
  // DAW-E4a2: the scan cache's plugins (both kinds) decide each slot's status; null until loaded (no "Missing" flash)
  const [installed, setInstalled] = useState<PluginDescription[] | null>(null)
  const [panel, setPanel] = useState<SlotPanel | null>(null)
  const [menuAt, setMenuAt] = useState<{ x: number; y: number; slotId: string } | null>(null)
  useEffect(() => {
    let live = true
    void pluginService.list().then((r) => {
      if (!live) return
      if (!r.ok) { setInstalled([]); return }
      setRows(r.rows.filter((x) => x.status === 'ok' && x.category === 'effect'))
      setInstRows(r.rows.filter((x) => x.status === 'ok' && x.category === 'instrument'))
      setInstalled(installedFromRows(r.rows))
      setInstalledPlugins(installedFromRows(r.rows)) // the mixer chips use the same list (UIREVIEW-DAW-E4a M3)
    })
    return () => { live = false }
  }, [])
  const read = readChain(raw)
  const list = Array.isArray(raw) ? (raw as unknown[]) : []
  const editable = read.status === 'ok'
  const send = (next: unknown[], label: string): void => setWhy(musicCommand({ op: 'setPluginSlots', target: chain, slots: next, label }))
  // DAW-E4a2: a slot command (Ctrl K, slot menu, notice button) for this chain, carried out once the plugin list is known
  const req = useSlotActionRequest()
  useEffect(() => {
    if (!req || req.chain !== chain || installed === null) return
    clearSlotActionRequest(req.n)
    const r = runSlotAction(req.action, raw, installed, req.slotId)
    if (r.kind === 'none') setWhy(`No plugin on ${name} offers "${SLOT_ACTION_LABEL[req.action]}".`)
    else if (r.kind === 'panel') { setWhy(null); setPanel(r.panel) }
    else if (!r.edit.ok) setWhy(r.edit.reason)
    else send(r.edit.slots, r.edit.label)
  }, [req, chain, installed]) // eslint-disable-line react-hooks/exhaustive-deps
  const mixLane = (slotId: string): LaneRef => ({ target: chain === '@master' ? 'master' : chain, prop: 'pluginMix', param: { slot: slotId } })
  const change = (id: string, patch: Partial<PluginSlot>, label: string): void =>
    send(list.map((x) => (typeof x === 'object' && x !== null && (x as PluginSlot).id === id ? { ...(x as PluginSlot), ...patch } : x)), label)
  const insert = (key: string): void => {
    const row = rows.find((r) => r.key === key)
    if (!row) return
    const d: PluginDescription = { uid: key.slice(key.lastIndexOf(':') + 1), name: row.name, vendor: row.vendor, version: row.version, format: 'VST3', category: 'effect', layouts: [] }
    send([...list, newSlot(crypto.randomUUID().slice(0, 12), d)], `Insert ${row.name}`)
  }
  const isInstrument = (x: unknown): boolean => typeof x === 'object' && x !== null && (x as PluginSlot).plugin?.category === 'instrument'
  const current = editable ? read.slots.find((r) => r.status === 'ok' && r.slot.plugin.category === 'instrument') : undefined
  // DAW-E3b: the track's instrument = the first instrument slot; a new choice replaces it in place (one undo step)
  const setInstrument = (key: string): void => {
    const row = instRows.find((r) => r.key === key)
    if (!row) return
    const d: PluginDescription = { uid: key.slice(key.lastIndexOf(':') + 1), name: row.name, vendor: row.vendor, version: row.version, format: 'VST3', category: 'instrument', layouts: [] }
    const slot = newSlot(crypto.randomUUID().slice(0, 12), d)
    const at = list.findIndex(isInstrument)
    send(at < 0 ? [slot, ...list] : list.map((x, i) => (i === at ? slot : x)), `Set instrument ${row.name}`)
  }
  let hosted = 0
  let instruments = 0
  const slotRows = editable ? read.slots.map((r, i) => ({ r, i })) : []
  const instSlotRows = instrumentTrack ? slotRows.filter(({ r }) => r.status === 'ok' && r.slot.plugin.category === 'instrument') : []
  const effectSlotRows = instrumentTrack ? slotRows.filter(({ r }) => !(r.status === 'ok' && r.slot.plugin.category === 'instrument')) : slotRows
  // UIREVIEW-DAW-E3b M1: the picker's value text follows the runtime state of the track's instrument slot
  const currentLabel = instrumentPickerLabel(current?.status === 'ok' ? current.slot.plugin.name : null, current?.status === 'ok' && current.slot.bypass === true,
    current?.status === 'ok' ? runtime.get(current.slot.id) : undefined)
  const renderSlot = ({ r, i }: (typeof slotRows)[number]): React.JSX.Element => {
            // UIREVIEW-DAW-E4a M2: an unreadable slot looks like the other problem states (warn Notice + heading); it stays
            // unchanged and offers no actions (keeping the data wins)
            if (r.status !== 'ok') return (
              <li key={`bad${i}`} className="mu-plugslot is-problem" data-testid="plugin-slot" data-status={r.status}>
                <div data-testid="plugin-slot-unreadable">
                  <Notice tone="warn">
                    <strong className="mu-plugslot-problem-head">{unreadableSlotHeading(r.status)}</strong>
                    <span>{r.notice}</span>
                  </Notice>
                </div>
              </li>
            )
            const s = r.slot
            const rt = runtime.get(s.id)
            const inst = s.plugin.category === 'instrument'
            // DAW-E3b: instruments do not count toward the effect limit; only the first one plays (on an instrument track)
            const over = inst ? (instruments++ > 0 || !instrumentTrack) : hosted++ >= MAX_HOSTED_SLOTS
            const view = installed ? slotView(r, installed) : null
            const { overText, crashed, down, idle, processing, tip } = slotState(s, rt, view, over, inst, instrumentTrack)
            return (
              <li key={s.id} className={`mu-plugslot${!processing ? ' bypassed' : ''}`} data-testid="plugin-slot" data-state={rt?.state ?? 'none'} data-chain={chain} data-slot-id={s.id} data-kind={inst ? 'instrument' : 'effect'}
                data-status={view?.status ?? 'loading'} onFocus={() => setFocusedSlot(chain, s.id)}
                onContextMenu={(ev) => { if (!view || !slotMenuEntries(chain, s, view).length) return; ev.preventDefault(); setFocusedSlot(chain, s.id); setMenuAt({ x: ev.clientX, y: ev.clientY, slotId: s.id }) }}>
                <div className="mu-plugslot-head">
                  <Button className="mu-plugslot-power" selected={processing} tone="ok" disabled={crashed || idle}
                    aria-label={crashed || idle ? `${s.plugin.name} on ${name}: ${tip}` : `${s.bypass ? 'Enable' : 'Bypass'} ${s.plugin.name} on ${name}`} title={tip}
                    data-testid="plugin-slot-bypass" onClick={() => change(s.id, { bypass: !s.bypass }, s.bypass ? 'Enable plugin' : 'Bypass plugin')}>●</Button>
                  <span className="mu-plugslot-name" title={`${s.plugin.name}${s.plugin.vendor ? ` (${s.plugin.vendor})` : ''}`}>{s.plugin.name}</span>
                  {inst ? <span data-testid="plugin-slot-kind"><Badge tone="accent">Instrument</Badge></span> : null}
                  {/* DAW-E5a: the plugin's own editor window (host-owned); refused truthfully when the plugin does not run */}
                  {/* FIX-DAW-E5a M2: a real toggle, shown (pressed) -> dock, docked/closed -> show */}
                  {view?.engine === 'host' && editorsAvailable() ? <SlotEditorButton chain={chain} slot={s} trackName={name} blocked={over || down} /> : null}
                  {view ? <SlotMenu chain={chain} slot={s} view={view} track={name} /> : null}
                  <Button aria-label={`Remove ${s.plugin.name}`} data-testid="plugin-slot-remove" onClick={() => send(list.filter((x) => (x as PluginSlot)?.id !== s.id), `Remove ${s.plugin.name}`)}>Remove</Button>
                </div>
                <SlotMixControl slot={s} inst={inst} processing={processing} lane={mixLane(s.id)} change={change} />
                {/* DAW-E6-3: the slot's load (service counters, 1/s): CPU share of the audio block, peak, host memory, underruns.
                    FIX-DAW-G2-review #2: the added latency leads this line (it no longer squeezes the plugin name in the header). */}
                {processing && rt && (rt.metrics || rt.latency > 0) ? <SlotLoad rt={rt} sampleRate={sampleRate} /> : null}
                {crashed ? (
                  <div className="mu-plugslot-crash" data-testid="plugin-slot-crashed">
                    <Notice tone="warn">
                      <span>Bypassed after a crash</span>
                      <Button data-testid="plugin-slot-reenable" onClick={() => void pluginService.reenableSlot(chain, s.id)}>Re-enable</Button>
                    </Notice>
                  </div>
                ) : null}
                {over ? <p className="mu-plugslot-note">{overText}</p> : rt?.message && !crashed ? <p className="mu-plugslot-note" role="status">{rt.message}</p> : null}
                {edNotice && edNotice.key === editorKeyOf(chain, s.id) ? <p className="mu-plugslot-note" role="status" data-testid="plugin-slot-editor-note">{edNotice.message}</p> : null}
                {view ? <SlotSettingsNotices chain={chain} slot={s} view={view} settings={rt?.settings ?? null} /> : null}
                {/* UIREVIEW-DAW-E4a M1: Relink / Save preset / Load preset open inside the row of the slot that asked */}
                {panel?.slotId === s.id && installed ? (
                  <SlotActionPanel key={`${panel.action}:${s.id}`} chain={chain} raw={raw} installed={installed} panel={panel}
                    onEdit={(e) => { if (e.ok) send(e.slots, e.label) }} onClose={() => setPanel(null)} />
                ) : null}
              </li>
            )
  }
  const effectPicker = editable ? (
    <Select
      label="Add effect"
      testId="plugin-slot-insert"
      value=""
      options={[{ value: '', label: rows.length ? 'Choose an effect' : 'No scanned effects (open Plugins to scan)' }, ...rows.map((r) => ({ value: r.key, label: `${r.name}${r.vendor ? ` - ${r.vendor}` : ''}` }))]}
      disabled={rows.length === 0}
      onChange={(v) => insert(v)}
    />
  ) : null
  // Portal: opened from a mixer strip, the dialog must not stay inside the mixer's stacking context (the arrangement
  // playhead was drawn over it while playing).
  return createPortal(
    <Dialog title={`Plugins on ${name}`} onClose={onClose} size="M" actions={<Button onClick={onClose}>Close</Button>}>
      <div className="mu-plugslots" data-testid="plugin-slots" role="group" aria-label={`Plugins on ${name}`}>
        {!editable ? <Notice tone="warn">{read.status === 'corrupt' ? read.notice : ''}</Notice> : null}
        {editable && read.slots.length === 0 && !instrumentTrack ? <p className="mu-plugslots-empty">No plugins on this track yet.</p> : null}
        {editable && instrumentTrack ? (
          // UIREVIEW-DAW-E3b M3: two labelled groups so the instrument picker (replaces in place) and the effect picker
          // (adds a slot) are told apart
          <>
            <div data-testid="plugin-group-instrument">
              <Section title="Instrument">
                {instSlotRows.length ? <ul className="mu-plugslots-list">{instSlotRows.map(renderSlot)}</ul> : null}
                <Select
                  label="Instrument"
                  testId="plugin-slot-instrument"
                  value=""
                  options={[{ value: '', label: current?.status === 'ok' || instRows.length ? currentLabel : 'No scanned instruments (open Plugins to scan)' },
                    ...instRows.map((r) => ({ value: r.key, label: `${r.name}${r.vendor ? ` - ${r.vendor}` : ''}` }))]}
                  disabled={instRows.length === 0}
                  onChange={(v) => setInstrument(v)}
                />
              </Section>
              {(() => { // DAW-G2: a running multi-output instrument offers its extra outputs as mixer channels
                const rt = current?.status === 'ok' ? runtime.get(current.slot.id) : undefined
                return current?.status === 'ok' && rt && (rt.outputBuses ?? 1) > 1
                  ? <InstrumentOutputs trackId={chain} pluginName={current.slot.plugin.name} offered={rt.outputBuses ?? 1} enabled={rt.outputs} state={rt.state} />
                  : null
              })()}
            </div>
            <div data-testid="plugin-group-effects">
              <Section title="Effects">
                {effectSlotRows.length ? <ul className="mu-plugslots-list">{effectSlotRows.map(renderSlot)}</ul> : <p className="mu-plugslots-empty">No effects on this track yet.</p>}
                {effectPicker}
              </Section>
            </div>
          </>
        ) : (
          <>
            <ul className="mu-plugslots-list">{effectSlotRows.map(renderSlot)}</ul>
            {effectPicker}
          </>
        )}
        {why ? <p className="mu-plugslot-note" role="status">{why}</p> : null}
        {menuAt && installed ? (() => {
          const r = read.status === 'ok' ? read.slots.find((x) => x.status === 'ok' && x.slot.id === menuAt.slotId) : undefined
          if (!r || r.status !== 'ok') return null
          return <ContextMenu at={menuAt} label={`${r.slot.plugin.name} settings`} entries={slotMenuEntries(chain, r.slot, slotView(r, installed))} onClose={() => setMenuAt(null)} />
        })() : null}
      </div>
    </Dialog>,
    document.body
  )
}
