import { useEffect, useState } from 'react'
import { ejectAllowed, type OffloadReport, type OrganiseMode } from '../../../../shared/ingest/types'
import { Button, Dialog, ProgressBar, Select, TextField } from '../../ui'
import {
  cancelIngest, ejectIngestCard, formatBytes, onIngestProgress, pickIngestFolder, runIngest, type IngestProgress
} from '../../store/ingestOffload'

/**
 * File › Import › Ingest: offload a card. Card → one or two folders, every file checked against the card
 * (SHA-256), a report, and Eject offered only after everything verified. The card is only read.
 */
export function IngestOffloadDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [source, setSource] = useState<{ path: string; files: number; bytes: number } | null>(null)
  const [dests, setDests] = useState<string[]>([])
  const [organise, setOrganise] = useState<OrganiseMode>('camera-day-reel')
  const [camera, setCamera] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<IngestProgress | null>(null)
  const [report, setReport] = useState<OffloadReport | null>(null)
  const [error, setError] = useState('')
  const [ejectNote, setEjectNote] = useState('')

  useEffect(() => onIngestProgress(setProgress), [])

  const pickSource = async (): Promise<void> => {
    const r = await pickIngestFolder('source')
    if (r.error) setError(r.error)
    else if (r.path) {
      setError('')
      setReport(null)
      setSource({ path: r.path, files: r.files ?? 0, bytes: r.bytes ?? 0 })
    }
  }
  const addDest = async (): Promise<void> => {
    const r = await pickIngestFolder('dest')
    if (r.path && !dests.includes(r.path) && dests.length < 2) setDests([...dests, r.path])
  }
  const start = async (): Promise<void> => {
    if (!source) return
    setBusy(true)
    setError('')
    setReport(null)
    setEjectNote('')
    setProgress(null)
    try {
      setReport(await runIngest({ source: source.path, destinations: dests, organise, camera }))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const canEject = report ? ejectAllowed(report) : false
  const canStart = !!source && source.files > 0 && dests.length > 0 && !busy

  return (
    <Dialog
      title="Offload a card"
      size="L"
      onClose={busy ? () => undefined : onClose}
      dismissible={!busy}
      actions={
        <>
          {busy && <Button onClick={() => void cancelIngest()} data-testid="ingest-cancel">Cancel copy</Button>}
          {!busy && !report && <Button kind="primary" disabled={!canStart} onClick={() => void start()} data-testid="ingest-start">Copy and verify</Button>}
          {!busy && canEject && (
            <Button
              data-testid="ingest-eject"
              onClick={() => void ejectIngestCard().then((r) => setEjectNote(r.ok ? 'The card was ejected. You can remove it.' : r.error ?? 'The card could not be ejected.'))}>
              Eject card
            </Button>
          )}
          {!busy && <Button onClick={onClose} data-testid="ingest-close">{report ? 'Done' : 'Close'}</Button>}
        </>
      }>
      <div data-testid="ingest-dialog" className="ingest-offload">
        <p className="muted small">The card is only read: nothing on it is changed or deleted.</p>
        <div>
          <Button onClick={() => void pickSource()} disabled={busy} data-testid="ingest-pick-source">{source ? 'Change card…' : 'Choose card or folder…'}</Button>{' '}
          {source && <span data-testid="ingest-source">{source.path} — {source.files} clips, {formatBytes(source.bytes)}</span>}
        </div>
        <div>
          {dests.map((d, i) => (
            <div key={d} data-testid="ingest-dest">
              Copy {i + 1}: {d}{' '}
              {!busy && !report && <Button kind="ghost" onClick={() => setDests(dests.filter((x) => x !== d))}>Remove</Button>}
            </div>
          ))}
          {dests.length < 2 && !busy && !report && (
            <Button onClick={() => void addDest()} data-testid="ingest-add-dest">{dests.length ? 'Add a second copy…' : 'Choose destination folder…'}</Button>
          )}
        </div>
        {!report && (
          <>
            <Select<OrganiseMode>
              label="Folders"
              value={organise}
              disabled={busy}
              testId="ingest-organise"
              onChange={setOrganise}
              options={[
                { value: 'none', label: 'Keep the card’s folders' },
                { value: 'day', label: 'By day' },
                { value: 'camera-day-reel', label: 'Camera / day / reel' }
              ]}
            />
            {organise === 'camera-day-reel' && <TextField label="Camera name (optional)" value={camera} onChange={setCamera} disabled={busy} data-testid="ingest-camera" />}
          </>
        )}
        {busy && (
          <div data-testid="ingest-progress">
            <ProgressBar label={progress ? `${progress.doneFiles} of ${progress.totalFiles}: ${progress.file}` : 'Starting…'} value={progress && progress.totalBytes ? progress.doneBytes / progress.totalBytes : undefined} />
          </div>
        )}
        {error && <p role="alert" data-testid="ingest-error">{error}</p>}
        {report && <IngestReportView r={report} />}
        {ejectNote && <p role="status" data-testid="ingest-eject-note">{ejectNote}</p>}
      </div>
    </Dialog>
  )
}

function IngestReportView({ r }: { r: OffloadReport }): React.JSX.Element {
  const bad = r.files.flatMap((f) => f.dest.map((d, i) => ({ f, d, i }))).filter((x) => x.d.status !== 'verified' && x.d.status !== 'already-there')
  return (
    <div data-testid="ingest-report" role="status">
      {r.refused ? (
        <p data-testid="ingest-refused">{r.refused}</p>
      ) : r.allVerified ? (
        <p data-testid="ingest-verified">All {r.totals.files} files were copied and checked against the card. Report saved next to the copies.</p>
      ) : (
        <p data-testid="ingest-not-verified">
          {r.cancelled ? 'Cancelled. ' : ''}Not everything is verified ({r.totals.verified} of {r.totals.files} files OK). Do not clear the card.
        </p>
      )}
      {bad.length > 0 && (
        <ul data-testid="ingest-failures">
          {bad.slice(0, 20).map((x, k) => (
            <li key={k}>{x.f.rel} → copy {x.i + 1}: {x.d.status}{x.d.detail ? ` (${x.d.detail})` : ''}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
