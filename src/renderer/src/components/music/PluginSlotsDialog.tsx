import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { newSlot, readChain, type PluginSlot } from '../../../../shared/plugins/pluginState'
import type { PluginDescription, PluginRow } from '../../../../shared/plugins/scan'
import { MAX_HOSTED_SLOTS } from '../../../../shared/plugins/pluginSlotProtocol'
import { musicCommand } from '../../store/musicEdits'
import { pluginService, useChainRuntime } from '../../store/plugins'
import { Button, Dialog, Notice, Select, Slider } from '../../ui'

/**
 * DAW-E3a2: the hosted plugins of one track (or the master): insert a scanned effect, bypass, dry/wet, re-enable after a
 * crash, remove. Every edit is ONE `setPluginSlots` command (one undo step); main starts/stops the hosts on the next sync.
 * Paths never leave main: the picker sends the plugin's uid and names only (the scan row key carries the uid).
 */
export function PluginSlotsDialog({ chain, name, raw, onClose }: { chain: string; name: string; raw: unknown; onClose: () => void }): React.JSX.Element {
  const runtime = useChainRuntime(chain)
  const [rows, setRows] = useState<PluginRow[]>([])
  const [why, setWhy] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    void pluginService.list().then((r) => { if (live && r.ok) setRows(r.rows.filter((x) => x.status === 'ok' && x.category === 'effect')) })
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
  let hosted = 0
  // Portal: opened from a mixer strip, the dialog must not stay inside the mixer's stacking context (the arrangement
  // playhead was drawn over it while playing).
  return createPortal(
    <Dialog title={`Plugins on ${name}`} onClose={onClose} size="M" actions={<Button onClick={onClose}>Close</Button>}>
      <div className="mu-plugslots" data-testid="plugin-slots" role="group" aria-label={`Plugins on ${name}`}>
        {!editable ? <Notice tone="warn">{read.status === 'corrupt' ? read.notice : ''}</Notice> : null}
        {editable && read.slots.length === 0 ? <p className="mu-plugslots-empty">No plugins on this track yet.</p> : null}
        <ul className="mu-plugslots-list">
          {editable ? read.slots.map((r, i) => {
            if (r.status !== 'ok') return <li key={`bad${i}`} className="mu-plugslot" data-testid="plugin-slot"><span>{r.notice}</span></li>
            const s = r.slot
            const rt = runtime.get(s.id)
            const over = hosted++ >= MAX_HOSTED_SLOTS
            const crashed = rt?.forcedBypass === true && !s.bypass
            // UIREVIEW-DAW-E3a2 M1/M2: the toggle shows what the engine does. A crashed or not-running slot is not processing:
            // shown off, and (unless the user bypassed it) not clickable, so a click cannot turn a crash into a user bypass.
            const idle = over && !s.bypass
            const processing = !s.bypass && !crashed && !over
            const tip = crashed ? 'Bypassed after a crash: use Re-enable' : idle ? `Not running: up to ${MAX_HOSTED_SLOTS} plugins per track` : s.bypass ? 'Bypassed: click to enable' : 'Active: click to bypass'
            return (
              <li key={s.id} className={`mu-plugslot${!processing ? ' bypassed' : ''}`} data-testid="plugin-slot" data-state={rt?.state ?? 'none'} data-chain={chain} data-slot-id={s.id}>
                <div className="mu-plugslot-head">
                  <Button className="mu-plugslot-power" selected={processing} tone="ok" disabled={crashed || idle}
                    aria-label={crashed || idle ? `${s.plugin.name} on ${name}: ${tip}` : `${s.bypass ? 'Enable' : 'Bypass'} ${s.plugin.name} on ${name}`} title={tip}
                    data-testid="plugin-slot-bypass" onClick={() => change(s.id, { bypass: !s.bypass }, s.bypass ? 'Enable plugin' : 'Bypass plugin')}>●</Button>
                  <span className="mu-plugslot-name" title={`${s.plugin.name}${s.plugin.vendor ? ` (${s.plugin.vendor})` : ''}`}>{s.plugin.name}</span>
                  {processing && rt && rt.latency > 0 ? <span className="mu-plugslot-lat" title="Added latency (samples)">{rt.latency} smp</span> : null}
                  <Button aria-label={`Remove ${s.plugin.name}`} data-testid="plugin-slot-remove" onClick={() => send(list.filter((x) => (x as PluginSlot)?.id !== s.id), `Remove ${s.plugin.name}`)}>Remove</Button>
                </div>
                <Slider label="Dry/wet" value={Math.round(s.mix * 100)} min={0} max={100} format={(v) => `${v} %`} onChange={(v) => change(s.id, { mix: v / 100 }, 'Change plugin dry/wet')} />
                {crashed ? (
                  <div className="mu-plugslot-crash" data-testid="plugin-slot-crashed">
                    <Notice tone="warn">
                      <span>Bypassed after a crash</span>
                      <Button data-testid="plugin-slot-reenable" onClick={() => void pluginService.reenableSlot(chain, s.id)}>Re-enable</Button>
                    </Notice>
                  </div>
                ) : null}
                {over ? <p className="mu-plugslot-note">Not running: up to {MAX_HOSTED_SLOTS} hosted plugins per track for now.</p> : rt?.message && !crashed ? <p className="mu-plugslot-note" role="status">{rt.message}</p> : null}
              </li>
            )
          }) : null}
        </ul>
        {editable ? (
          <Select
            label="Insert plugin..."
            testId="plugin-slot-insert"
            value=""
            options={[{ value: '', label: rows.length ? 'Choose an effect' : 'No scanned effects (open Plugins to scan)' }, ...rows.map((r) => ({ value: r.key, label: `${r.name}${r.vendor ? ` - ${r.vendor}` : ''}` }))]}
            disabled={rows.length === 0}
            onChange={(v) => insert(v)}
          />
        ) : null}
        {why ? <p className="mu-plugslot-note" role="status">{why}</p> : null}
      </div>
    </Dialog>,
    document.body
  )
}
