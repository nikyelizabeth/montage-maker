import { useEffect, useMemo, useState } from 'react'
import { MIX_TRACK_TYPES } from '../../../../shared/music/model'
import { cpuPercent, latencySamplesText } from '../../../../shared/music/pdcDisplay'
import {
  BUSY_LOAD, CULPRIT_LABEL, MASTER_ID, buildPerfRows, dropoutTime, rowLatency, rowPercent, sortPerfRows,
  type DropoutEntry, type PerfPlugin, type PerfReport, type PerfRow, type PerfSortKey, type PerfTrackInfo,
} from '../../../../shared/music/perfDiagnostics'
import { usePdc } from '../../store/pdc'
import { clearDropouts, setPerfNames, usePerf } from '../../store/perf'
import { useAllSlotRuntime } from '../../store/plugins'
import { useProjectState } from '../../store/project'
import { Badge, Button, ProgressBar, SegmentedControl } from '../../ui'
import { InfoTip } from '../InfoTip'

/**
 * DAW-E6c (EP-4): the Performance panel (Tools › Performance…). While it is mounted main asks the engine for load figures at
 * 2 Hz; closed, nothing is asked and the engine stops timing nodes. Shows the engine's buffer/rate/xruns, load per core, CPU per
 * track, bus, master and hosted plugin (sortable by cost) and the dropout log with the likely culprit and what to try.
 */
const BUS_TYPES = new Set(['folder', 'bus', 'aux'])
const SORTS: { id: PerfSortKey; label: string }[] = [
  { id: 'load', label: 'Average' },
  { id: 'peak', label: 'Peak' },
  { id: 'latency', label: 'Latency' },
  { id: 'name', label: 'Name' },
]
const KIND_LABEL: Record<PerfRow['kind'], string> = { track: 'Track', bus: 'Bus', master: 'Master', plugin: 'Plugin' }

function projectTracks(project: unknown): PerfTrackInfo[] {
  const music = (project as { music?: { tracks?: unknown } } | null)?.music
  const list = Array.isArray(music?.tracks) ? (music.tracks as { id?: unknown; name?: unknown; type?: unknown }[]) : []
  return list
    .filter((t) => typeof t?.id === 'string' && (typeof t.type !== 'string' || MIX_TRACK_TYPES.includes(t.type) || t.type === 'instrument' || t.type === 'drum' || t.type === 'midi'))
    .map((t) => ({ id: t.id as string, name: typeof t.name === 'string' && t.name ? t.name : (t.id as string), bus: typeof t.type === 'string' && BUS_TYPES.has(t.type) }))
}

function Summary({ r }: { r: PerfReport | null }): React.JSX.Element {
  if (!r) return <p className="perf-wait" data-testid="perf-wait">Waiting for the audio engine… Play the project to see figures.</p>
  const bufMs = r.sampleRate > 0 ? ((r.bufferFrames * 1000) / r.sampleRate).toFixed(1) : '–'
  return (
    <dl className="perf-summary" data-testid="perf-summary">
      <div><dt>Buffer</dt><dd>{r.bufferFrames} samples ({bufMs} ms)</dd></div>
      <div><dt>Rate</dt><dd>{r.sampleRate > 0 ? `${(r.sampleRate / 1000).toFixed(1)} kHz` : '–'}</dd></div>
      <div><dt>Engine</dt><dd>{r.cpuLoad >= BUSY_LOAD ? <Badge tone="warn">{`! ${cpuPercent(r.cpuLoad)}`}</Badge> : cpuPercent(r.cpuLoad)}</dd></div>
      <div><dt>Dropouts</dt><dd data-testid="perf-xruns">{r.xruns} device · {r.callbackOverruns} late blocks</dd></div>
    </dl>
  )
}

function Cores({ r }: { r: PerfReport | null }): React.JSX.Element | null {
  if (!r) return null
  return (
    <section className="perf-cores-sec" aria-labelledby="perf-cores-h">
      <h3 className="perf-h" id="perf-cores-h">Load per core</h3>
      <ul className="perf-cores" data-testid="perf-cores">
      {r.cores.map((v, i) => {
        const label = i === 0 ? 'Audio thread' : `Worker ${i}`
        return (
          <li key={i} className={v >= BUSY_LOAD ? 'is-busy' : undefined}>
            <span className="perf-core-name">{label}</span>
            <ProgressBar label={`${label} ${cpuPercent(v)}`} value={Math.min(1, v)} />
            <span className="perf-num">{cpuPercent(v)}</span>
          </li>
        )
      })}
      </ul>
    </section>
  )
}

function RowsTable({ rows, sampleRate }: { rows: PerfRow[]; sampleRate: number }): React.JSX.Element {
  return (
    // Own scroll area (keyboard: Tab reaches it, arrows scroll); the dropout log has the other one, so neither pushes Close away.
    <div className="perf-table-wrap" role="region" aria-label="CPU per track and plugin" tabIndex={0} data-testid="perf-table-scroll">
      <table className="perf-table" data-testid="perf-table">
        <thead>
          <tr><th scope="col">Name</th><th scope="col">Kind</th><th scope="col" className="perf-num">Average</th><th scope="col" className="perf-num">Peak</th><th scope="col" className="perf-num">Latency</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} data-testid="perf-row" data-key={r.key} data-overload={r.overload}>
              <th scope="row">{r.kind === 'plugin' ? <>{r.name}<span className="perf-parent"> on {r.parent}</span></> : r.name}</th>
              <td>{KIND_LABEL[r.kind]}</td>
              <td className="perf-num">{r.overload ? <Badge tone="warn">{`! ${rowPercent(r.load)}`}</Badge> : rowPercent(r.load)}</td>
              <td className="perf-num">{rowPercent(r.peak)}</td>
              <td className="perf-num" title={r.latencySamples ? latencySamplesText(r.latencySamples) : undefined}>{rowLatency(r.latencySamples, sampleRate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function DropoutLog({ log }: { log: DropoutEntry[] }): React.JSX.Element {
  if (log.length === 0) return <p className="perf-empty" data-testid="perf-log-empty">No dropouts while this panel was open.</p>
  return (
    <div className="perf-log-wrap" role="region" aria-label="Dropout log" tabIndex={0} data-testid="perf-log-scroll">
    <ol className="perf-log" data-testid="perf-log">
      {log.map((e, i) => (
        <li key={`${e.at}-${i}`} data-testid="perf-log-entry" data-culprit={e.culprit}>
          <div className="perf-log-head">
            <Badge tone={e.culprit === 'system' ? 'neutral' : 'warn'}>{CULPRIT_LABEL[e.culprit]}</Badge>
            <span className="perf-num">{new Date(e.at).toLocaleTimeString()}</span>
            <span className="perf-num" title="Transport position">at {dropoutTime(e)}</span>
            {e.count > 1 ? <span className="perf-num">×{e.count}</span> : null}
          </div>
          <p className="perf-log-text">{e.text}</p>
          <ul className="perf-tips" aria-label="What to try">
            {e.suggestions.map((s, k) => <li key={k}>{s.text}</li>)}
          </ul>
        </li>
      ))}
    </ol>
    </div>
  )
}

export function PerformancePanel(): React.JSX.Element {
  const { report, log } = usePerf(true)
  const pdc = usePdc(true)
  const runtime = useAllSlotRuntime()
  const { project } = useProjectState()
  const tracks = useMemo(() => projectTracks(project), [project])
  const [sort, setSort] = useState<PerfSortKey>('load')
  useEffect(() => {
    const byId = new Map(tracks.map((t) => [t.id, t.name]))
    setPerfNames((id) => (id === MASTER_ID ? 'Master' : byId.get(id)))
  }, [tracks])
  const plugins: PerfPlugin[] = useMemo(() => [...runtime.values()].map((s) => ({
    track: s.chain, slotId: s.slotId, name: s.pluginName, load: s.metrics ?? null, latencySamples: s.latency,
  })), [runtime])
  const rows = useMemo(() => sortPerfRows(buildPerfRows(report, tracks, plugins, pdc?.tracks ?? {}), sort), [report, tracks, plugins, pdc, sort])
  const sampleRate = report?.sampleRate ?? 48000
  return (
    <div className="perf-panel" data-testid="perf-panel">
      <Summary r={report} />
      <Cores r={report} />
      <div className="perf-sortbar">
        <SegmentedControl label="Sort by" showLabel items={SORTS} value={sort} onChange={setSort} />
        <InfoTip topic="these figures">
          Average and Peak are shares of the audio block: 100 % means a track alone used the whole time one block may take.
          &quot;&lt;1 %&quot; means a little work, &quot;0 %&quot; means none at all.
          Plugins show their own processing time in their host. Figures update twice a second while this panel is open.
        </InfoTip>
      </div>
      <RowsTable rows={rows} sampleRate={sampleRate} />
      <div className="perf-log-bar">
        <h3 className="perf-h">Dropouts</h3>
        <Button kind="ghost" onClick={clearDropouts} disabled={log.length === 0}>Clear</Button>
      </div>
      <DropoutLog log={log} />
    </div>
  )
}
