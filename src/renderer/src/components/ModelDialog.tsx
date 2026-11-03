import { useCallback, useEffect, useState } from 'react'
import type { ModelInfo, ModelsProgress, ModelsStatus } from '../../../shared/ai'
import { formatBytes } from './StorageDialog'

interface Props {
  onClose: () => void
}

/** Model-based search needs this model (the role 'embed' entry of the manifest). */
const isSearchModel = (m: ModelInfo): boolean => m.role === 'embed'

/** "Download search model": size, licence, free-disk warning, progress and cancel. Everything is decided in main; this only shows it. */
export function ModelDialog({ onClose }: Props): React.JSX.Element {
  const [status, setStatus] = useState<ModelsStatus | null>(null)
  const [progress, setProgress] = useState<ModelsProgress | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const refresh = useCallback(() => void window.api.models.status().then(setStatus), [])
  useEffect(refresh, [refresh])
  useEffect(() => window.api.models.onProgress(setProgress), [])

  const model = status?.models.find(isSearchModel) ?? null
  const needed = model ? Math.ceil(model.size * 1.2) : 0
  const lowDisk = !!model && status?.freeBytes != null && status.freeBytes < needed

  const download = async (): Promise<void> => {
    if (!model) return
    setBusy(true)
    setMessage(null)
    setProgress(null)
    const res = await window.api.models.download(model.id)
    setBusy(false)
    setProgress(null)
    if (!res.ok) setMessage(res.error)
    refresh()
  }
  const remove = async (): Promise<void> => {
    if (!model) return
    const res = await window.api.models.remove(model.id)
    if (!res.ok) setMessage(res.error)
    refresh()
  }

  const pct = progress && progress.total > 0 ? Math.min(100, Math.floor((progress.done / progress.total) * 100)) : null

  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="model-title">
        <h2 id="model-title">Search model</h2>
        {!status ? (
          <p className="muted">Checking…</p>
        ) : !status.available ? (
          <p className="muted">Models aren’t available right now.</p>
        ) : !model ? (
          <p className="muted">The search model isn’t part of this version yet. Basic analysis (brightness, loudness, silence, shots) works without it.</p>
        ) : (
          <>
            <p>
              Search by meaning (“a person”, “sky”) needs a one-time download of <strong>{formatBytes(model.size)}</strong>. It runs on this PC only; your media never leaves it. The model is
              shared by every profile on this PC.
            </p>
            <p className="hint">
              Licence: <strong>{model.licence}</strong>
            </p>
            {model.state === 'installed' && <p>Installed.</p>}
            {model.state === 'unpinned' && <p className="muted">Not available in this build yet.</p>}
            {!status.canManage && model.state !== 'installed' && <p className="muted">Only the owner or an administrator can download it.</p>}
            {lowDisk && model.state !== 'installed' && (
              <p className="error" role="alert">
                Low disk space: about {formatBytes(needed)} is needed, {formatBytes(status.freeBytes ?? 0)} free.
              </p>
            )}
            {busy && (
              <div role="progressbar" aria-valuenow={pct ?? undefined} aria-valuemin={0} aria-valuemax={100} aria-label="Download progress">
                <div className="hint">{pct === null ? 'Starting…' : `${pct}% (${formatBytes(progress?.done ?? 0)} of ${formatBytes(progress?.total ?? model.size)})`}</div>
                <progress max={100} value={pct ?? undefined} style={{ width: '100%' }} />
              </div>
            )}
          </>
        )}
        {message && <p className="error">{message}</p>}
        <div className="modal-actions">
          {model && status?.canManage && model.state !== 'installed' && model.state !== 'unpinned' && !busy && (
            <button className="primary" disabled={lowDisk} title={lowDisk ? 'Free some disk space first' : 'Downloads and checks the model'} onClick={() => void download()}>
              Download
            </button>
          )}
          {busy && model && (
            <button onClick={() => void window.api.models.cancel(model.id)} title="Stops the download and deletes the partial file">
              Cancel download
            </button>
          )}
          {model && status?.canManage && model.state === 'installed' && !busy && (
            <button onClick={() => void remove()} title="Deletes the model from this PC (all profiles). Search by meaning stops working until it is downloaded again.">
              Remove model
            </button>
          )}
          <button onClick={onClose} disabled={busy} autoFocus>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
