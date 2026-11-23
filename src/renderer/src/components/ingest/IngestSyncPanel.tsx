import { useState } from 'react'
import type { SyncResult } from '../../../../shared/ingest/sync'
import { Badge, Button, Dialog, ProgressBar, type Tone } from '../../ui'
import { METHOD_LABEL, STATUS_LABEL, cancelSyncAnalysis, offsetLabel, pickSyncFiles, runSyncAnalysis } from '../../store/ingestSync'

type Named = { id: string; name: string }
const TONE: Record<SyncResult['status'], Tone> = { matched: 'ok', ambiguous: 'warn', mismatch: 'error', missing: 'neutral' }

/**
 * Media › Sync camera clips with recorder audio. Results only: ambiguous and mismatched clips are shown with the reason and are
 * never applied (nothing here changes the project).
 */
export function IngestSyncPanel({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [videos, setVideos] = useState<Named[]>([])
  const [recorders, setRecorders] = useState<Named[]>([])
  const [busy, setBusy] = useState(false)
  const [results, setResults] = useState<SyncResult[] | null>(null)
  const [error, setError] = useState('')
  const nameOf = (list: Named[], id: string | null): string => list.find((x) => x.id === id)?.name ?? '—'

  const pick = async (kind: 'video' | 'recorder'): Promise<void> => {
    const r = await pickSyncFiles(kind)
    if (r.cancelled) return
    setResults(null)
    setError('')
    if (kind === 'video') setVideos(r.items)
    else setRecorders(r.items)
  }
  const analyse = async (): Promise<void> => {
    setBusy(true)
    setError('')
    setResults(null)
    try {
      const r = await runSyncAnalysis()
      if (r.error) setError(r.error)
      else setResults(r.results)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      title="Sync camera clips with recorder audio"
      size="L"
      onClose={busy ? () => undefined : onClose}
      dismissible={!busy}
      actions={
        <>
          {busy && <Button onClick={() => void cancelSyncAnalysis()} data-testid="sync-cancel">Cancel</Button>}
          {!busy && <Button kind="primary" disabled={!videos.length || !recorders.length} onClick={() => void analyse()} data-testid="sync-run">Analyse</Button>}
          {!busy && <Button onClick={onClose} data-testid="sync-close">Close</Button>}
        </>
      }>
      <div data-testid="sync-panel" className="ingest-offload">
        <div>
          <Button onClick={() => void pick('video')} disabled={busy} data-testid="sync-pick-video">{videos.length ? 'Change camera clips…' : 'Choose camera clips…'}</Button>{' '}
          {videos.length > 0 && <span data-testid="sync-videos">{videos.length} camera clip{videos.length === 1 ? '' : 's'}</span>}
        </div>
        <div>
          <Button onClick={() => void pick('recorder')} disabled={busy} data-testid="sync-pick-recorder">{recorders.length ? 'Change recorder files…' : 'Choose recorder files…'}</Button>{' '}
          {recorders.length > 0 && <span data-testid="sync-recorders">{recorders.length} recorder file{recorders.length === 1 ? '' : 's'}</span>}
        </div>
        {busy && <div data-testid="sync-progress"><ProgressBar label="Comparing…" /></div>}
        {error && <p role="alert" data-testid="sync-error">{error}</p>}
        {results && (
          <table data-testid="sync-results" style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 var(--space-2, 6px)', textAlign: 'left', marginTop: 'var(--space-3, 10px)' }}>
            <thead>
              <tr><th scope="col">Camera clip</th><th scope="col">Recorder file</th><th scope="col">Result</th><th scope="col">Offset</th><th scope="col">Method</th><th scope="col">Detail</th></tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.videoId} data-testid="sync-row" data-status={r.status}>
                  <td>{nameOf(videos, r.videoId)}</td>
                  <td>{r.status === 'ambiguous' ? (r.candidates ?? []).map((c) => nameOf(recorders, c)).join(', ') : nameOf(recorders, r.audioId)}</td>
                  <td><Badge tone={TONE[r.status]}>{STATUS_LABEL[r.status]}</Badge></td>
                  <td style={{ whiteSpace: 'nowrap' }}>{offsetLabel(r)}</td>
                  <td>{METHOD_LABEL[r.method]}</td>
                  <td>{r.detail}{r.status === 'ambiguous' ? ' Nothing was applied.' : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Dialog>
  )
}
