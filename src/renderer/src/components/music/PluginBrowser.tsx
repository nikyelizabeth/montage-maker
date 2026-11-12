import { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge, Button, ErrorNotice, Notice, ProgressBar, SearchField, SegmentedControl } from '../../ui'
import type { PluginList, PluginListResult, PluginRow } from '../../../../shared/plugins/scan'
import { pluginService } from '../../store/plugins'
import { ConfirmDialog } from '../JobsCleanup'

/**
 * Plugin Browser (DAW-E2). Lists the VST3 plugins found by the out-of-process scanner, searchable, with quarantined files
 * and their reasons. Nothing is scanned until the user presses Scan; main refuses every call unless the Music Studio flag
 * or the test hooks are on. Folders are chosen in a main-process dialog (no typed paths); a quarantined file is cleared
 * explicitly and is read again at the next scan.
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
  const quarantined = list ? list.rows.filter((r) => r.status === 'quarantined').length : 0
  const scanning = busy || !!list?.scanning
  const selected = list?.rows.find((r) => r.key === selectedKey) ?? null
  const userFolders =list?.folders.filter((f) => !f.standard) ?? []

  return (
    <div className="mu-audio mu-plugins" data-testid="plugin-browser">
      <div className="mu-audio-head">
        <SearchField label="Search plugins" value={query} onChange={setQuery} placeholder="Search plugins" testId="plugin-search" />
        <div className="mu-audio-test">
          {scanning ? (
            <Button kind="secondary" onClick={() => void pluginService.cancelScan()} data-testid="plugin-scan-stop">Stop</Button>
          ) : null}
          <Button kind="primary" loading={scanning} disabled={scanning} onClick={() => void scan()} data-testid="plugin-scan">Scan</Button>
        </div>
      </div>
      <SegmentedControl
        label="Show"
        items={FILTERS.map((f) => ({ ...f, badge: f.id === 'quarantined' && quarantined ? quarantined : undefined, testId: `plugin-filter-${f.id}` }))}
        value={filter}
        onChange={setFilter}
      />
      {list && list.rows.length > 0 ? (
        <p className="mu-note" data-testid="plugin-summary">
          {list.rows.length - quarantined} plugin{list.rows.length - quarantined === 1 ? '' : 's'}
          {quarantined ? ` · ${quarantined} problem${quarantined === 1 ? '' : 's'}` : ''}
          {' · each file is scanned in a separate process; a crash never takes down the app'}
        </p>
      ) : null}
      {scanning && progress ? (
        <div data-testid="plugin-scan-progress">
          <ProgressBar label="Scanning plugins" value={progress.total ? progress.done / progress.total : undefined} />
          <span className="mu-note">{progress.total ? `${progress.done} of ${progress.total} plugin files` : 'Looking for plugin files'}</span>
        </div>
      ) : null}
      {error ? <ErrorNotice title="Plugins">{error}</ErrorNotice> : null}
      {list?.cacheState === 'rebuilt' && !rebuiltSeen ? (
        <Notice onDismiss={() => setRebuiltSeen(true)} testId="plugin-cache-rebuilt">The saved plugin list could not be read and was started again. Scan to fill it.</Notice>
      ) : null}
      {list && list.rows.length === 0 && !scanning ? (
        <p className="mu-note" data-testid="plugin-empty">No plugins listed yet. Press Scan.</p>
      ) : null}
      {rows.length > 0 ? (
        <div className="mu-plugins-scroll" data-testid="plugin-list-scroll">
        <table className="mu-audio-table" data-testid="plugin-list">
          <thead>
            <tr><th scope="col">Name</th><th scope="col">Vendor</th><th scope="col">Type</th><th scope="col">Format</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} data-testid={r.status === 'quarantined' ? 'plugin-row-quarantined' : 'plugin-row'} title={r.file}>
                <td>
                  <Button kind="ghost" aria-pressed={selectedKey === r.key} onClick={() => setSelectedKey(selectedKey === r.key ? null : r.key)} data-testid="plugin-select">{r.name}</Button>
                </td>
                <td>{r.status === 'quarantined' ? '—' : r.vendor || <span className="mu-note">Unknown</span>}</td>
                <td>{r.category === 'instrument' ? 'Instrument' : r.category === 'effect' ? 'Effect' : '—'}</td>
                <td data-testid="plugin-format">{r.format}</td>
                <td>
                  {r.status === 'quarantined' ? (
                    <>
                      <Badge tone="warn">Quarantined</Badge> <span data-testid="plugin-reason">{r.reason}</span>
                      {r.detail ? <span className="mu-note mu-plugins-detail" data-testid="plugin-detail">{r.detail}</span> : null}
                    </>
                  ) : (
                    // Scanned, not yet loadable: hosting plugins on tracks is a later step (DAW-E3), so never "Ready".
                    <>
                      <Badge tone="neutral">Found</Badge>
                      {r.trustedScan ? <span className="mu-note" data-testid="plugin-trusted-scan" title="Read by a Trusted scan, outside the plugin sandbox"> Trusted scan</span> : null}
                    </>
                  )}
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
            ))}
          </tbody>
        </table>
        </div>
      ) : list && list.rows.length > 0 ? (
        <p className="mu-note">No plugin matches.</p>
      ) : null}
      {selected ? (
        <section className="mu-plugins-selected" aria-label={`Selected plugin: ${selected.name}`} data-testid="plugin-selected">
          <h3>{selected.name}</h3>
          <dl className="mu-plugins-facts">
            <dt>Vendor</dt><dd>{selected.status === 'quarantined' ? '—' : selected.vendor || 'Unknown'}</dd>
            <dt>Version</dt><dd>{selected.version || '—'}</dd>
            <dt>Type</dt><dd>{selected.category === 'instrument' ? 'Instrument' : selected.category === 'effect' ? 'Effect' : '—'}</dd>
            <dt>Format</dt><dd>{selected.format}</dd>
            <dt>Status</dt><dd>{selected.status === 'quarantined' ? `Quarantined${selected.reason ? `: ${selected.reason}` : ''}` : 'Found'}{selected.trustedScan ? ' (Trusted scan)' : ''}</dd>
            {selected.detail ? <><dt>Detail</dt><dd>{selected.detail}</dd></> : null}
            <dt>File</dt><dd className="mu-plugins-path">{selected.file}</dd>
          </dl>
        </section>
      ) : null}
      <h3>Plugin folders</h3>
      <table className="mu-audio-table mu-plugins-folders" data-testid="plugin-folders">
        <tbody>
          {(list?.folders ?? []).map((f) => (
            <tr key={`${f.standard ? 's' : 'u'}:${f.path}`}>
              <td>{f.path}</td>
              <td>{f.standard ? <span className="mu-note" title="Standard VST3 folder">Standard</span> : <Button kind="ghost" disabled={scanning} onClick={() => void act(() => pluginService.removeFolder(f.path))}>Remove</Button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mu-audio-test">
        <Button kind="secondary" disabled={scanning || userFolders.length >= 32} onClick={() => void act(() => pluginService.addFolder())} data-testid="plugin-add-folder">Add folder…</Button>
        {list?.lastScan ? <span className="mu-note">Last scan {new Date(list.lastScan).toLocaleString()}</span> : null}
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
