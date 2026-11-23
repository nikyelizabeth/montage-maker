/**
 * PluginsV2 extras: insert-chain presets, where-used (current project), CPU per instance from host metrics.
 * Never invents values — CPU is "—" until the host reports slot metrics.
 */
import { useMemo, useState } from 'react'
import { readMusic } from '../../../../shared/music/model'
import { chainChipLabels, type InsertChainPreset } from '../../../../shared/music/insertChainPresets'
import { VOCAL_CHAINS } from '../../../../shared/music/vocalChain'
import { pluginWhereUsed, whereUsedSummary } from '../../../../shared/music/pluginWhereUsed'
import { cpuPercent } from '../../../../shared/music/pdcDisplay'
import type { PluginRow } from '../../../../shared/plugins/scan'
import { Button, TextField } from '../../ui'
import { InfoTip } from '../InfoTip'
import { getState } from '../../store/project'
import { slotRuntime, useAllSlotRuntime } from '../../store/plugins'
import {
  applyInsertChainPreset, applyVocalChainToSelected, chainTargetId, deleteInsertChainPreset, saveInsertChainPreset, useInsertChainPresets
} from '../../store/insertChainPresets'
import { useSyncExternalStore } from 'react'
import * as project from '../../store/project'

function useMusicSection() {
  return useSyncExternalStore(project.subscribe, () => {
    const r = readMusic(getState().project.music)
    return r.status === 'ok' ? r.section : null
  })
}

/** Where the selected plug-in is used in this project + CPU from live host metrics. */
export function PluginWhereUsedPanel({ row }: { row: PluginRow }): React.JSX.Element {
  const section = useMusicSection()
  const runtime = useAllSlotRuntime()
  const sites = useMemo(
    () => (section && row.uid ? pluginWhereUsed(section, { uid: row.uid, name: row.name, vendor: row.vendor }) : []),
    [section, row.uid, row.name, row.vendor]
  )
  // Touch runtime map so the panel re-renders when host metrics arrive.
  void runtime
  const cpus = sites.map((s) => {
    const cpu = slotRuntime(s.chain, s.slotId)?.metrics?.cpu
    return typeof cpu === 'number' && Number.isFinite(cpu) ? cpu : null
  })
  const known = cpus.filter((c): c is number => c !== null)
  const avg = known.length ? known.reduce((a, b) => a + b, 0) / known.length : null
  return (
    <section className="mu-plugins-where" data-testid="plugin-where-used" aria-label={`Where ${row.name} is used`}>
      <h3>Where it is used</h3>
      <p className="mu-note" data-testid="plugin-where-summary">{section ? whereUsedSummary(sites) : 'Open a music project to see where this plug-in is used.'}</p>
      {sites.length > 0 ? (
        <ul className="mu-plugins-where-list" data-testid="plugin-where-list">
          {sites.map((s) => {
            const cpu = slotRuntime(s.chain, s.slotId)?.metrics?.cpu
            const label = typeof cpu === 'number' && Number.isFinite(cpu) ? cpuPercent(cpu) : '—'
            return (
              <li key={`${s.chain}#${s.slotId}`} data-testid="plugin-where-site">
                <span>{s.name}</span>
                <span className="mu-note" data-testid="plugin-where-cpu" data-cpu={label}>{label}</span>
              </li>
            )
          })}
        </ul>
      ) : null}
      <p className="mu-note" data-testid="plugin-cpu-avg">
        CPU per instance {avg === null ? '—' : cpuPercent(avg)}
      </p>
      <InfoTip topic="Where used and CPU">
        <p>Where-used lists strips in the <b>current project</b> that host this plug-in. Other projects are not scanned yet.</p>
        <p><b>CPU per instance</b> comes from the audio host's live slot metrics while the plug-in is running. It shows — when the host has not reported a reading (engine stopped, slot not loaded, or metrics unavailable).</p>
      </InfoTip>
    </section>
  )
}

/** Chains & presets card: save/apply built-in insert chains from the selected track. */
export function InsertChainPresetsPanel(): React.JSX.Element {
  const store = useInsertChainPresets()
  const [name, setName] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const target = chainTargetId()
  const save = (): void => {
    const why = saveInsertChainPreset(name.trim() || 'Insert chain')
    setMsg(why)
    if (!why) setName('')
  }
  const apply = (p: InsertChainPreset): void => {
    setMsg(applyInsertChainPreset(p))
  }
  const remove = (id: string): void => {
    setMsg(deleteInsertChainPreset(id))
  }
  return (
    <section className="mu-plugins-chains" data-testid="plugin-chain-presets" aria-label="Chains and presets">
      <h3>Chains &amp; presets</h3>
      <InfoTip topic="Insert-chain presets">
        <p>Saves the <b>built-in</b> insert chain of the selected mixer track (or the first track). Hosted VST3 slots are not included — use a track or strip preset for those.</p>
        <p>Apply replaces that track's built-in inserts in one Undo step.</p>
      </InfoTip>
      {store.presets.length === 0 ? (
        <p className="mu-note" data-testid="plugin-chain-empty">No chain presets yet.</p>
      ) : (
        <ul className="mu-plugins-chain-list" data-testid="plugin-chain-list">
          {store.presets.map((p) => (
            <li key={p.id} data-testid="plugin-chain-row">
              <div className="mu-plugins-chain-body">
                <strong>{p.name}</strong>
                <span className="mu-note">{chainChipLabels(p.inserts).join(' → ')}</span>
              </div>
              <div className="mu-plugins-chain-actions">
                <Button kind="ghost" data-testid="plugin-chain-apply" disabled={!target} title={target ? 'Apply to the selected track' : 'Select a track first'} onClick={() => apply(p)}>Apply</Button>
                <Button kind="ghost" data-testid="plugin-chain-delete" onClick={() => remove(p.id)}>Delete</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="mu-plugins-chain-save">
        <TextField label="Chain name" value={name} onChange={setName} placeholder="Name" data-testid="plugin-chain-name" />
        <Button kind="secondary" data-testid="plugin-chain-save" disabled={!target} title={target ? 'Save the selected track\'s built-in insert chain' : 'Select a track with built-in effects first'} onClick={save}>
          + Save current insert chain
        </Button>
      </div>
      <h4>Vocal chains</h4>
      <ul className="mu-plugins-chain-list" data-testid="plugin-vocal-chains">
        {VOCAL_CHAINS.map((v) => (
          <li key={v.id} data-testid="plugin-vocal-chain-row">
            <div className="mu-plugins-chain-body">
              <strong>{v.name}</strong>
              <span className="mu-note">{v.summary}</span>
            </div>
            <div className="mu-plugins-chain-actions">
              <Button kind="ghost" data-testid="plugin-vocal-chain-apply" disabled={!target} title={target ? 'Apply to the selected track (one Undo step)' : 'Select a track first'} onClick={() => setMsg(applyVocalChainToSelected(v.id))}>Apply</Button>
            </div>
          </li>
        ))}
      </ul>
      {msg ? <p className="mu-note" role="status" data-testid="plugin-chain-msg">{msg}</p> : null}
    </section>
  )
}
