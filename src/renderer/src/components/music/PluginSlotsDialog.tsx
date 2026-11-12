import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { newSlot, readChain, type PluginSlot } from '../../../../shared/plugins/pluginState'
import type { PluginDescription, PluginRow } from '../../../../shared/plugins/scan'
import { MAX_HOSTED_SLOTS } from '../../../../shared/plugins/pluginSlotProtocol'
import { musicCommand } from '../../store/musicEdits'
import { pluginService, useChainRuntime } from '../../store/plugins'
import { instrumentPickerLabel } from '../../../../shared/plugins/slotPlan'
import { Badge, Button, Dialog, Notice, Section, Select, Slider } from '../../ui'

/**
 * DAW-E3a2: the hosted plugins of one track (or the master): insert a scanned effect, bypass, dry/wet, re-enable after a
 * crash, remove. Every edit is ONE `setPluginSlots` command (one undo step); main starts/stops the hosts on the next sync.
 * Paths never leave main: the picker sends the plugin's uid and names only (the scan row key carries the uid).
 * DAW-E3b: on an instrument track an "Instrument" picker sets the track's hosted instrument: the first
 * instrument slot of the list plays the track's MIDI instead of the built-in synth (choosing another replaces it).
 */
export function PluginSlotsDialog({ chain, name, raw, instrumentTrack = false, onClose }: { chain: string; name: string; raw: unknown; instrumentTrack?: boolean; onClose: () => void }): React.JSX.Element {
  const runtime = useChainRuntime(chain)
  const [rows, setRows] = useState<PluginRow[]>([])
  const [instRows, setInstRows] = useState<PluginRow[]>([])
  const [why, setWhy] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    void pluginService.list().then((r) => {
      if (!live || !r.ok) return
      setRows(r.rows.filter((x) => x.status === 'ok' && x.category === 'effect'))
      setInstRows(r.rows.filter((x) => x.status === 'ok' && x.category === 'instrument'))
    })
    return () => { live = false }
  }, [])
  const read = readChain(raw)
  const list = Array.isArray(raw) ? (raw as unknown[]) : []
  const editable = read.status === 'ok'
  const send = (next: unknown[], label: string): void => setWhy(musicCommand({ op: 'setPluginSlots', target: chain, slots: next, label }))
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
            if (r.status !== 'ok') return <li key={`bad${i}`} className="mu-plugslot" data-testid="plugin-slot"><span>{r.notice}</span></li>
            const s = r.slot
            const rt = runtime.get(s.id)
            const inst = s.plugin.category === 'instrument'
            // DAW-E3b: instruments do not count toward the effect limit; only the first one plays (on an instrument track)
            const over = inst ? (instruments++ > 0 || !instrumentTrack) : hosted++ >= MAX_HOSTED_SLOTS
            const overText = inst ? (instrumentTrack ? 'Not running: a track plays one instrument plugin (the first one).' : 'Not running: an instrument plugin needs an instrument track.')
              : `Not running: up to ${MAX_HOSTED_SLOTS} hosted plugins per track for now.`
            const crashed = rt?.forcedBypass === true && !s.bypass
            // UIREVIEW-DAW-E3a2 M1/M2: the toggle shows what the engine does. A crashed or not-running slot is not processing:
            // shown off, and (unless the user bypassed it) not clickable, so a click cannot turn a crash into a user bypass.
            // DAW-E3b: a slot the service refused (could not start) or gave up on is not processing either
            const down = rt?.state === 'refused' || rt?.state === 'unavailable'
            const idle = (over || down) && !s.bypass
            const processing = !s.bypass && !crashed && !over && !down
            const tip = crashed ? 'Bypassed after a crash: use Re-enable' : idle ? (down ? 'Not running: see the note below' : overText) : s.bypass ? 'Bypassed: click to enable' : 'Active: click to bypass'
            return (
              <li key={s.id} className={`mu-plugslot${!processing ? ' bypassed' : ''}`} data-testid="plugin-slot" data-state={rt?.state ?? 'none'} data-chain={chain} data-slot-id={s.id} data-kind={inst ? 'instrument' : 'effect'}>
                <div className="mu-plugslot-head">
                  <Button className="mu-plugslot-power" selected={processing} tone="ok" disabled={crashed || idle}
                    aria-label={crashed || idle ? `${s.plugin.name} on ${name}: ${tip}` : `${s.bypass ? 'Enable' : 'Bypass'} ${s.plugin.name} on ${name}`} title={tip}
                    data-testid="plugin-slot-bypass" onClick={() => change(s.id, { bypass: !s.bypass }, s.bypass ? 'Enable plugin' : 'Bypass plugin')}>●</Button>
                  <span className="mu-plugslot-name" title={`${s.plugin.name}${s.plugin.vendor ? ` (${s.plugin.vendor})` : ''}`}>{s.plugin.name}</span>
                  {inst ? <span data-testid="plugin-slot-kind"><Badge tone="accent">Instrument</Badge></span> : null}
                  {processing && rt && rt.latency > 0 ? <span className="mu-plugslot-lat" title="Added latency (samples)">{rt.latency} smp</span> : null}
                  <Button aria-label={`Remove ${s.plugin.name}`} data-testid="plugin-slot-remove" onClick={() => send(list.filter((x) => (x as PluginSlot)?.id !== s.id), `Remove ${s.plugin.name}`)}>Remove</Button>
                </div>
                {inst
                  // UIREVIEW-DAW-E3b L1: not processing -> dimmed (still operable, the value is stored)
                  ? <div data-testid="plugin-slot-level" data-processing={processing ? 'yes' : 'no'} title={processing ? undefined : 'The instrument is not running; the level applies when it runs.'}
                      style={processing ? undefined : { opacity: 'var(--state-disabled-opacity)' }}>
                      <Slider label="Level" value={Math.round(s.mix * 100)} min={0} max={100} format={(v) => `${v} %`} onChange={(v) => change(s.id, { mix: v / 100 }, 'Change instrument level')} />
                    </div>
                  : <Slider label="Dry/wet" value={Math.round(s.mix * 100)} min={0} max={100} format={(v) => `${v} %`} onChange={(v) => change(s.id, { mix: v / 100 }, 'Change plugin dry/wet')} />}
                {crashed ? (
                  <div className="mu-plugslot-crash" data-testid="plugin-slot-crashed">
                    <Notice tone="warn">
                      <span>Bypassed after a crash</span>
                      <Button data-testid="plugin-slot-reenable" onClick={() => void pluginService.reenableSlot(chain, s.id)}>Re-enable</Button>
                    </Notice>
                  </div>
                ) : null}
                {over ? <p className="mu-plugslot-note">{overText}</p> : rt?.message && !crashed ? <p className="mu-plugslot-note" role="status">{rt.message}</p> : null}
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
      </div>
    </Dialog>,
    document.body
  )
}
