import { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge, Button, ErrorNotice, Notice, ProgressBar, SearchField, SegmentedControl, Switch } from '../../ui'
import type { PluginList, PluginListResult, PluginRow } from '../../../../shared/plugins/scan'
import { aloneReason, type HostingChange, type HostingMode, type HostingSettings } from '../../../../shared/plugins/hostGroups'
import { pluginService } from '../../store/plugins'
import { ConfirmDialog } from '../JobsCleanup'
import { InfoTip } from '../InfoTip'
import { InsertChainPresetsPanel, PluginWhereUsedPanel } from './pluginManagerExtras'

// DAW-E6b hosting modes (design section 16): how hosted plugins share processes. Individual is the default.
const HOSTING: { id: HostingMode; label: string }[] = [
  { id: 'individual', label: 'Each alone' },
  { id: 'grouped', label: 'Per track' },
  { id: 'shared', label: 'Shared' },
]
const ALONE_TEXT = { user: 'Runs alone (your choice)', history: 'Isolated after a crash', quarantine: 'Runs alone (was quarantined)' } as const
/** "1 crash", "2 crashes, a hang", "quarantine": the cause list after "Isolated automatically after". */
function historyText(h: HostingSettings['history'][string]): string {
  const part = (n: number, one: string, many: string): string | null => (n ? (n === 1 ? one : `${n} ${many}`) : null)
  return [part(h.crashes, '1 crash', 'crashes'), part(h.hangs, 'a hang', 'hangs'), part(h.quarantines, 'quarantine', 'quarantines')].filter(Boolean).join(', ')
}

/**
 * Plugin Browser (DAW-E2 / REACH-19). Lists the VST3 plugins found by the out-of-process scanner in a two-pane
 * manager (list + scan/folders/details). Nothing is scanned until the user presses Scan new only; main refuses every
 * call unless the Music Studio flag or the test hooks are on. Favourites, per-plugin scan latency, force Re-scan all
 * and CLAP stay dark until real host data / IPC exist — never faked.
 */
type Filter = 'all' | 'instrument' | 'effect' | 'quarantined'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'instrument', label: 'Instruments' },
  { id: 'effect', label: 'Effects' },
  { id: 'quarantined', label: 'Problems' },
]

function matches(r: PluginRow, q: string, f: Filter): boolean {
  if (f === 'quarantined' ? r.status !== 'quarantined' : f !== 'all' && r.category !== f) return false
  const s = q.trim().toLowerCase()
  return !s || r.name.toLowerCase().includes(s) || r.vendor.toLowerCase().includes(s) || r.file.toLowerCase().includes(s)
}

/** Last path segment, for accessible names that tell rows apart. */
function fileName(p: string): string {
  return p.split(/[\\/]/).filter(Boolean).pop() ?? p
}

/** Count line under the filters: all listed plug-ins, then problem count (safety note lives in the scan pane). */
function PluginSummary({ total, quarantined }: { total: number; quarantined: number }): React.JSX.Element {
  return (
    <p className="mu-note" data-testid="plugin-summary">
      {total} plug-in{total === 1 ? '' : 's'}
      {quarantined ? ` · ${quarantined} problem${quarantined === 1 ? '' : 's'}` : ''}
    </p>
  )
}

/** Short Status chip label; long reason/detail go on the row title and the side-pane detail. */
function statusChip(r: PluginRow): { label: 'Quarantined' | 'OK'; tone: 'warn' | 'ok' } {
  return r.status === 'quarantined' ? { label: 'Quarantined', tone: 'warn' } : { label: 'OK', tone: 'ok' }
}

/** Full status text for title tooltips and the selected detail Status field. */
function statusTitle(r: PluginRow): string {
  if (r.status === 'quarantined') {
    return ['Quarantined', r.reason, r.detail].filter(Boolean).join(' — ')
  }
  return r.trustedScan ? 'OK (Trusted scan)' : 'OK'
}

function ScanProgress({ progress }: { progress: { done: number; total: number } }): React.JSX.Element {
  return (
    <div data-testid="plugin-scan-progress">
      <ProgressBar label="Scanning plugins" value={progress.total ? progress.done / progress.total : undefined} />
      <span className="mu-note">{progress.total ? `${progress.done} of ${progress.total} plugin files` : 'Looking for plugin files'}</span>
    </div>
  )
}

export function PluginBrowser(): React.JSX.Element {
  const [list, setList] = useState<PluginList | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [rebuiltSeen, setRebuiltSeen] = useState(false)
  const [confirm, setConfirm] = useState<{ file: string; title: string; body: string; nonce: string } | null>(null)
  const [hosting, setHosting] = useState<HostingSettings | null>(null)
  useEffect(() => {
    let live = true
    void pluginService.getHosting().then((h) => { if (live) setHosting(h) })
    return () => { live = false }
  }, [])
  const changeHosting = async (c: HostingChange): Promise<void> => {
    const next = await pluginService.setHosting(c)
    if (next) setHosting(next)
    else setError('The plugin hosting setting could not be changed.')
  }

  const take = useCallback((r: PluginListResult): void => {
    if (r.ok) { setList(r); setError(null) } else setError(r.error)
  }, [])

  useEffect(() => {
    let live = true
    void pluginService.list().then((r) => { if (live) take(r) })
    const offProgress = pluginService.onProgress((p) => setProgress(p))
    const offChanged = pluginService.onChanged(() => { void pluginService.list().then((r) => { if (live) take(r) }) })
    return () => { live = false; offProgress(); offChanged() }
  }, [take])

  const scan = async (): Promise<void> => {
    setBusy(true)
    setProgress({ done: 0, total: 0 })
    try { take(await pluginService.scan()) } finally { setBusy(false); setProgress(null) }
  }
  const act = async (run: () => Promise<PluginListResult>): Promise<void> => { take(await run()) }
  // DAW-E2c: main writes the warning (plugin path, hash, claimed vendor) and a single-use nonce; OK sends the nonce back.
  const askTrusted = async (file: string): Promise<void> => {
    const r = await pluginService.scanTrusted(file)
    if (!r.ok && 'confirm' in r) setConfirm({ file, ...r.confirm })
    else take(r)
  }
  const runTrusted = async (c: { file: string; nonce: string }): Promise<void> => {
    setBusy(true)
    try { take(await pluginService.scanTrusted(c.file, c.nonce)) } finally { setBusy(false) }
  }

  const rows = useMemo(() => (list ? list.rows.filter((r) => matches(r, query, filter)) : []), [list, query, filter])
  // Collapse Vendor/Type when every visible row would only show "—", so Format/Status/Actions keep full labels at 1366.
  const showVendor = rows.some((r) => r.status !== 'quarantined')
  const showType = rows.some((r) => r.category === 'instrument' || r.category === 'effect')
  const listClass = [
    'mu-audio-table',
    !showVendor ? 'mu-plugins-hide-vendor' : null,
    !showType ? 'mu-plugins-hide-type' : null,
  ].filter(Boolean).join(' ')
  const quarantined = list ? list.rows.filter((r) => r.status === 'quarantined').length : 0
  const scanning = busy || !!list?.scanning
  const selected = list?.rows.find((r) => r.key === selectedKey) ?? null
  const userFolders = list?.folders.filter((f) => !f.standard) ?? []
  const lastScanLabel = list?.lastScan
    ? `Last scan: ${new Date(list.lastScan).toLocaleString()}${list.rows.length ? ` · ${list.rows.length} plug-in${list.rows.length === 1 ? '' : 's'}` : ''}`
    : 'No scan yet'

  return (
    <div className="mu-audio mu-plugins" data-testid="plugin-browser">
      <div className="mu-plugins-layout" data-testid="plugin-browser-layout">
        <div className="mu-plugins-main">
          <div className="mu-audio-head">
            <SearchField label="Search plugins" value={query} onChange={setQuery} placeholder="Search plugins" testId="plugin-search" />
          </div>
          <SegmentedControl
            label="Show"
            items={FILTERS.map((f) => ({ ...f, badge: f.id === 'quarantined' && quarantined ? quarantined : undefined, testId: `plugin-filter-${f.id}` }))}
            value={filter}
            onChange={setFilter}
          />
          {list && list.rows.length > 0 ? <PluginSummary total={list.rows.length} quarantined={quarantined} /> : null}
          {scanning && progress ? <ScanProgress progress={progress} /> : null}
          {error ? <ErrorNotice title="Plugins">{error}</ErrorNotice> : null}
          {list?.cacheState === 'rebuilt' && !rebuiltSeen ? (
            <Notice onDismiss={() => setRebuiltSeen(true)} testId="plugin-cache-rebuilt">The saved plugin list could not be read and was started again. Scan to fill it.</Notice>
          ) : null}
          {list && list.rows.length === 0 && !scanning ? (
            <p className="mu-note" data-testid="plugin-empty">No plugins listed yet. Press Scan new only.</p>
          ) : null}
          {rows.length > 0 ? (
            <div className="mu-plugins-scroll" data-testid="plugin-list-scroll">
              <table className={listClass} data-testid="plugin-list">
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Vendor</th>
                    <th scope="col">Type</th>
                    <th scope="col">Format</th>
                    <th scope="col">Status</th>
                    <th scope="col"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const chip = statusChip(r)
                    const alone = hosting && r.uid ? aloneReason(hosting, r.uid) : null
                    const rowTitle = [r.file, statusTitle(r), alone ? ALONE_TEXT[alone] : null].filter(Boolean).join('\n')
                    return (
                    <tr
                      key={r.key}
                      data-testid={r.status === 'quarantined' ? 'plugin-row-quarantined' : 'plugin-row'}
                      className={selectedKey === r.key ? 'is-selected' : undefined}
                      title={rowTitle}
                    >
                      <td>
                        <Button kind="ghost" className="mu-plugins-name" aria-pressed={selectedKey === r.key} onClick={() => setSelectedKey(selectedKey === r.key ? null : r.key)} data-testid="plugin-select" title={r.name}>{r.name}</Button>
                      </td>
                      <td>{r.status === 'quarantined' ? '—' : r.vendor || <span className="mu-note">Unknown</span>}</td>
                      <td>{r.category === 'instrument' ? 'Instrument' : r.category === 'effect' ? 'Effect' : '—'}</td>
                      <td data-testid="plugin-format">{r.format}</td>
                      <td>
                        <span data-testid={r.status === 'quarantined' ? 'plugin-reason' : 'plugin-status-ok'}>
                          <Badge tone={chip.tone}>{chip.label}</Badge>
                        </span>
                        {alone ? <span className="sr-only" data-testid="plugin-alone-note">{ALONE_TEXT[alone]}</span> : null}
                        {r.trustedScan ? <span className="sr-only" data-testid="plugin-trusted-scan">Trusted scan</span> : null}
                      </td>
                      <td>
                        {r.status === 'quarantined' ? (
                          <Button
                            kind="ghost"
                            disabled={scanning}
                            title="Read this file again at the next scan"
                            aria-label={`Try again: ${fileName(r.file)}`}
                            onClick={() => void act(() => pluginService.clearQuarantine(r.file))}
                            data-testid="plugin-clear-quarantine"
                          >
                            Try again
                          </Button>
                        ) : null}
                        {r.canScanTrusted ? (
                          <Button
                            kind="ghost"
                            disabled={scanning}
                            title="Scan this plugin outside the plugin sandbox (asks first)"
                            aria-label={`Scan as Trusted: ${fileName(r.file)}`}
                            onClick={() => void askTrusted(r.file)}
                            data-testid="plugin-scan-trusted"
                          >
                            Scan as Trusted…
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : list && list.rows.length > 0 ? (
            <p className="mu-note">No plugin matches.</p>
          ) : null}
          <InsertChainPresetsPanel />
        </div>

        <aside className="mu-plugins-side" aria-label="Scan and plug-in details" data-testid="plugin-browser-side">
          {selected ? (
            <section className="mu-plugins-selected" aria-label={`Selected plugin: ${selected.name}`} data-testid="plugin-selected">
              <h3>{selected.name}</h3>
              <dl className="mu-plugins-facts">
                <dt>Vendor</dt><dd>{selected.status === 'quarantined' ? '—' : selected.vendor || 'Unknown'}</dd>
                <dt>Version</dt><dd>{selected.version || '—'}</dd>
                <dt>Type</dt><dd>{selected.category === 'instrument' ? 'Instrument' : selected.category === 'effect' ? 'Effect' : '—'}</dd>
                <dt>Format</dt><dd>{selected.format}</dd>
                <dt>Status</dt>
                <dd data-testid="plugin-selected-status">
                  {selected.status === 'quarantined' ? 'Quarantined' : 'OK'}
                  {selected.trustedScan ? ' (Trusted scan)' : ''}
                </dd>
                {selected.status === 'quarantined' && selected.reason ? (
                  <><dt>Reason</dt><dd data-testid="plugin-selected-reason">{selected.reason}</dd></>
                ) : null}
                {selected.detail ? <><dt>Detail</dt><dd data-testid="plugin-detail">{selected.detail}</dd></> : null}
                <dt>File</dt><dd><span className="mu-plugins-path" title={selected.file}>{selected.file}</span></dd>
                {hosting && selected.uid ? (
                  <>
                    <dt className="mu-plugins-hosting-dt">Hosting</dt>
                    <dd className="mu-plugins-hosting-row">
                      <Switch
                        label="Always run alone"
                        checked={hosting.alone.includes(selected.uid)}
                        onChange={(on) => void changeHosting({ kind: 'alone', key: selected.uid!, alone: on })}
                        testId="plugin-run-alone"
                      />
                      {hosting.history[selected.uid] ? (
                        <>
                          <span className="mu-note" data-testid="plugin-history">Isolated automatically after {historyText(hosting.history[selected.uid]!)}</span>
                          <Button kind="ghost" onClick={() => void changeHosting({ kind: 'forget', key: selected.uid! })} data-testid="plugin-forget-history" title="Let this plugin share a process again (the next crash isolates it again)">Forget</Button>
                        </>
                      ) : null}
                    </dd>
                  </>
                ) : null}
              </dl>
              {selected.uid && selected.status !== 'quarantined' ? <PluginWhereUsedPanel row={selected} /> : null}
              {selected.status === 'quarantined' ? (
                <div className="mu-plugins-selected-actions">
                  <Button
                    kind="secondary"
                    disabled={scanning}
                    title="Read this file again at the next scan"
                    onClick={() => void act(() => pluginService.clearQuarantine(selected.file))}
                    data-testid="plugin-side-try-again"
                  >
                    Retry scan
                  </Button>
                  {selected.canScanTrusted ? (
                    <Button
                      kind="ghost"
                      disabled={scanning}
                      onClick={() => void askTrusted(selected.file)}
                      data-testid="plugin-side-scan-trusted"
                    >
                      Scan as Trusted…
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : (
            <p className="mu-note" data-testid="plugin-side-empty">Select a plug-in to see details.</p>
          )}

          <section className="mu-plugins-scan-card" data-testid="plugin-scan-card" aria-label="Scan">
            <p className="mu-note" data-testid="plugin-last-scan">{lastScanLabel}</p>
            {scanning && progress ? <ProgressBar label="Scanning plugins" value={progress.total ? progress.done / progress.total : undefined} /> : null}
            <div className="mu-plugins-scan-actions">
              <Button
                kind="secondary"
                disabled
                title="Re-scan all needs a host option that re-reads every file; use Scan new only (skips unchanged) or Try again on a problem row"
                data-testid="plugin-rescan-all"
              >
                Re-scan all
              </Button>
              {scanning ? (
                <Button kind="secondary" onClick={() => void pluginService.cancelScan()} data-testid="plugin-scan-stop">Stop</Button>
              ) : null}
              <Button kind="primary" loading={scanning} disabled={scanning} onClick={() => void scan()} data-testid="plugin-scan">
                Scan new only
              </Button>
            </div>
            <InfoTip topic="Scan modes">
              <p><b>Scan new only</b> reads new or changed plug-in files. Unchanged files keep their last result.</p>
              <p><b>Re-scan all</b> is not available yet (it needs a host force-rescan). Use <b>Try again</b> on a problem row to re-read that file.</p>
            </InfoTip>
          </section>

          {hosting ? (
            <div className="mu-plugins-hosting" data-testid="plugin-hosting">
              <SegmentedControl
                label="Run plugins"
                showLabel
                items={HOSTING.map((h) => ({ ...h, testId: `plugin-hosting-${h.id}` }))}
                value={hosting.mode}
                onChange={(mode) => void changeHosting({ kind: 'mode', mode })}
              />
              <InfoTip topic="Plugin hosting">
                <p><b>Each alone</b> (default): every plugin runs in its own process. A crash affects only that plugin.</p>
                <p><b>Per track</b>: the plugins of one track share a process. <b>Shared</b>: all plugins share as few processes as possible. Both use less memory and start faster; a crash restarts the other plugins of that process with their settings.</p>
                <p>Plugins that crashed, hung or were quarantined, and plugins set to Always run alone, always run alone. Sandboxed plugins only share with copies of the same plugin.</p>
              </InfoTip>
            </div>
          ) : null}

          <section className="mu-plugins-folders-card" aria-label="Plugin folders">
            <h3>Plugin folders</h3>
            <table className="mu-audio-table mu-plugins-folders" data-testid="plugin-folders">
              <tbody>
                {(list?.folders ?? []).map((f) => (
                  <tr key={`${f.standard ? 's' : 'u'}:${f.path}`}>
                    <td><span className="mu-plugins-path" title={f.path}>{f.path}</span></td>
                    <td>{f.standard ? <span className="mu-note" title="Standard VST3 folder">Standard</span> : <Button kind="ghost" disabled={scanning} onClick={() => void act(() => pluginService.removeFolder(f.path))}>Remove</Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mu-audio-test">
              <Button kind="secondary" disabled={scanning || userFolders.length >= 32} onClick={() => void act(() => pluginService.addFolder())} data-testid="plugin-add-folder">Add folder…</Button>
            </div>
          </section>

          <p className="mu-note mu-plugins-safety" data-testid="plugin-safety">
            Each plug-in is scanned in its own process so a crash never takes down the app.
          </p>
        </aside>
      </div>
      {confirm ? (
        <ConfirmDialog
          title={confirm.title}
          body={confirm.body}
          ok="Scan as Trusted"
          danger
          onOk={() => void runTrusted(confirm)}
          onClose={() => setConfirm(null)}
        />
      ) : null}
    </div>
  )
}
