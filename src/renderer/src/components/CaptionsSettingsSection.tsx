import { useCallback, useEffect, useState } from 'react'
import type { ModelsStatus } from '../../../shared/ai'
import { WHISPER_MODEL_ID, WHISPER_RUNTIME_ID } from '../../../shared/models'
import { Button } from '../ui'
import { ModelDialog } from './ModelDialog'
import { formatBytes } from './StorageDialog'

/**
 * Preferences → Advanced → Captions: on-demand whisper.cpp download (K9).
 * Opt-in is the download itself; protected Library audio is never handed to the engine.
 */
export function CaptionsSettingsSection(): React.JSX.Element {
  const [status, setStatus] = useState<ModelsStatus | null>(null)
  const [showDialog, setShowDialog] = useState(false)
  const refresh = useCallback(() => void window.api.models.status().then(setStatus), [])
  useEffect(refresh, [refresh])

  const runtime = status?.models.find((m) => m.id === WHISPER_RUNTIME_ID)
  const model = status?.models.find((m) => m.id === WHISPER_MODEL_ID)
  const installed = runtime?.state === 'installed' && model?.state === 'installed'
  const total = (runtime?.size ?? 0) + (model?.size ?? 0)

  return (
    <section data-testid="captions-settings" data-setting="captions-panel" aria-label="Captions">
      <p className="muted">
        Automatic captions use a local speech engine on this PC. Nothing is sent to a network service. Protected Library
        items stay encrypted and are not transcribed until a sealed path ships.
      </p>
      {!status ? (
        <p className="muted">Checking…</p>
      ) : !status.available ? (
        <p className="muted">Captions models are not available in this session.</p>
      ) : (
        <>
          <p>
            {installed ? (
              <>Captions engine ready ({formatBytes(total)} on disk).</>
            ) : (
              <>
                Not installed yet
                {total > 0 ? <> (~{formatBytes(total)} download)</> : null}.
              </>
            )}
          </p>
          {status.canManage ? (
            <Button kind="primary" onClick={() => setShowDialog(true)} title="Download or remove the local captions engine">
              {installed ? 'Manage captions engine…' : 'Download captions engine…'}
            </Button>
          ) : (
            <p className="muted">Only the owner or an administrator can download models.</p>
          )}
        </>
      )}
      {showDialog ? (
        <ModelDialog
          kind="captions"
          onClose={() => {
            setShowDialog(false)
            refresh()
          }}
        />
      ) : null}
    </section>
  )
}
