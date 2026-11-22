import { useCallback, useEffect, useState } from 'react'
import type { ModelInfo, ModelsProgress, ModelsStatus } from '../../../shared/ai'
import { Button, Dialog } from '../ui'
import { formatBytes } from './StorageDialog'

interface Props {
  kind?: 'search' | 'assistant' | 'captions'
  onClose: () => void
}

const KIND_TEXT: Record<'search' | 'assistant' | 'captions', { title: string; removeTitle: string; removeWord: string; notInVersion: string }> = {
  captions: {
    title: 'Captions engine',
    removeTitle: 'Deletes the captions engine from this PC (all profiles). Automatic captions stop until it is downloaded again.',
    removeWord: 'engine',
    notInVersion: 'Captions are not part of this version yet.'
  },
  assistant: {
    title: 'AI model',
    removeTitle: 'Deletes AI from this PC (all profiles). It stops working until it is downloaded again.',
    removeWord: 'AI',
    notInVersion: 'AI isn’t part of this version yet.'
  },
  search: {
    title: 'Search model',
    removeTitle: 'Deletes the model from this PC (all profiles). Search by meaning stops working until it is downloaded again.',
    removeWord: 'model',
    notInVersion: 'The search model isn’t part of this version yet. Basic analysis (brightness, loudness, silence, shots) works without it.'
  }
}

/** Runtime ids are `llama-<tag>-vulkan|cpu`; the CPU build is for PCs without a suitable graphics card. */
const isCpuRuntime = (m: ModelInfo): boolean => m.role === 'llm-runtime' && m.id.endsWith('-cpu')

/** The files one dialog needs: search, assistant (llama + llm), or captions (whisper runtime + ggml-base). */
function partsFor(kind: 'search' | 'assistant' | 'captions', status: ModelsStatus | null, cpuOnly: boolean): ModelInfo[] {
  if (!status) return []
  if (kind === 'search') return status.models.filter((m) => m.role === 'embed')
  if (kind === 'captions') {
    const runtime = status.models.find((m) => m.role === 'stt-runtime')
    const stt = status.models.find((m) => m.role === 'stt')
    return runtime && stt ? [runtime, stt] : []
  }
  const runtime = status.models.find((m) => m.role === 'llm-runtime' && isCpuRuntime(m) === cpuOnly)
  const llm = status.models.find((m) => m.role === 'llm')
  return runtime && llm ? [runtime, llm] : []
}

/**
 * "Download search model" / "Download assistant model": size, licence, free-disk warning, progress and cancel.
 * Everything is decided in main; this only shows it and asks for the parts in order.
 */
export function ModelDialog({ kind = 'search', onClose }: Props): React.JSX.Element {
  const [status, setStatus] = useState<ModelsStatus | null>(null)
  const [progress, setProgress] = useState<ModelsProgress | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [cpuOnly, setCpuOnly] = useState(false)

  const refresh = useCallback(() => void window.api.models.status().then(setStatus), [])
  useEffect(refresh, [refresh])
  useEffect(() => window.api.models.onProgress(setProgress), [])

  const parts = partsFor(kind, status, cpuOnly)
  const missing = parts.filter((m) => m.state !== 'installed')
  const all = parts.length > 0
  const installed = all && missing.length === 0
  const unpinned = parts.some((m) => m.state === 'unpinned')
  const total = parts.reduce((n, m) => n + m.size, 0)
  const needed = Math.ceil(missing.reduce((n, m) => n + m.size, 0) * 1.2)
  const lowDisk = all && status?.freeBytes != null && status.freeBytes < needed
  const licences = [...new Set(parts.map((m) => m.licence))].join(', ')
  const assistant = kind === 'assistant'
  const captions = kind === 'captions'
  // Unpinned entries have no size yet; never show "0 B".
  const sizeEl = total > 0 ? <strong>{formatBytes(total)}</strong> : <strong>a large file</strong>

  const download = async (): Promise<void> => {
    setBusy(true)
    setMessage(null)
    setProgress(null)
    for (const m of missing) {
      const res = await window.api.models.download(m.id)
      if (!res.ok) {
        setMessage(res.error)
        break
      }
    }
    setBusy(false)
    setProgress(null)
    refresh()
  }
  const cancel = (): void => void Promise.all(parts.map((m) => window.api.models.cancel(m.id)))
  const remove = async (): Promise<void> => {
    for (const m of parts) {
      const res = await window.api.models.remove(m.id)
      if (!res.ok) setMessage(res.error)
    }
    refresh()
  }

  const pct = progress && progress.total > 0 ? Math.min(100, Math.floor((progress.done / progress.total) * 100)) : null
  const { title, removeTitle, removeWord, notInVersion } = KIND_TEXT[kind]

  return (
    <Dialog
      title={title}
      dismissible={!busy}
      onClose={onClose}
      actions={
        <>
          {all && status?.canManage && !installed && !unpinned && !busy && (
            <Button kind="primary" disabled={lowDisk} title={lowDisk ? 'Free some disk space first' : 'Downloads and checks the files'} onClick={() => void download()}>
              Download
            </Button>
          )}
          {busy && (
            <Button onClick={cancel} title="Stops the download and deletes the partial file">
              Cancel download
            </Button>
          )}
          {all && status?.canManage && installed && !busy && (
            <Button onClick={() => void remove()} title={removeTitle}>
              Remove {removeWord}
            </Button>
          )}
          <Button onClick={onClose} disabled={busy} autoFocus>
            Close
          </Button>
        </>
      }
    >
      <div>
        {!status ? (
          <p className="muted">Checking…</p>
        ) : !status.available ? (
          <p className="muted">Models aren’t available right now.</p>
        ) : !all ? (
          <p className="muted">{notInVersion}</p>
        ) : (
          <>
            <p>
              {captions ? (
                <>
                  Automatic captions need a one-time download of {sizeEl} (whisper.cpp and a speech model). Speech stays on this PC; nothing is
                  sent to a network service. Shared by every profile on this PC.
                </>
              ) : assistant ? (
                <>
                  AI needs a one-time download of {sizeEl} (a language model and the program that runs it). It runs on this PC only; your media and
                  project never leave it. It is shared by every profile on this PC.
                </>
              ) : (
                <>
                  Search by meaning (“a person”, “sky”) needs a one-time download of {sizeEl}. It runs on this PC only; your media never leaves it. The model is
                  shared by every profile on this PC.
                </>
              )}
            </p>
            <p className="hint">
              Licence: <strong>{licences}</strong>
            </p>
            {assistant && !installed && !busy && (
              <label className="hint">
                <input type="checkbox" checked={cpuOnly} onChange={(e) => setCpuOnly(e.target.checked)} /> This PC has no suitable graphics card (use the slower processor-only build)
              </label>
            )}
            {installed && <p>Installed.</p>}
            {unpinned && !installed && <p className="muted">Not available in this build yet.</p>}
            {!status.canManage && !installed && <p className="muted">Only the owner or an administrator can download it.</p>}
            {lowDisk && !installed && (
              <p className="error" role="alert">
                Low disk space: about {formatBytes(needed)} is needed, {formatBytes(status.freeBytes ?? 0)} free.
              </p>
            )}
            {busy && (
              <div role="progressbar" aria-valuenow={pct ?? undefined} aria-valuemin={0} aria-valuemax={100} aria-label="Download progress">
                <div className="hint">{progress?.note ?? (pct === null ? 'Starting…' : `${pct}% (${formatBytes(progress?.done ?? 0)} of ${formatBytes(progress?.total ?? total)})`)}</div>
                <progress max={100} value={pct ?? undefined} style={{ width: '100%' }} />
              </div>
            )}
          </>
        )}
        {message && <p className="error">{message}</p>}
      </div>
    </Dialog>
  )
}
