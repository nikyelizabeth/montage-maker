import { useCallback, useEffect, useState } from 'react'
import { Badge, Button, Notice } from '../ui'
import type { ModelInfo, ModelsStatus } from '../../../shared/ai'
import { WHISPER_MODEL_ID, WHISPER_RUNTIME_ID, type LocalRuntimeKind } from '../../../shared/models'
import { ModelDialog } from './ModelDialog'
import { formatBytes } from './StorageDialog'
import {
  enhanceCatalogueRows,
  enhancePackLabel,
  externalRuntimeAbsentRows,
  formatBuiltinLlamaLabel,
  formatDiscoverSummary,
  formatLocalRuntimeTestMessage,
  formatModelState,
  identityLabel,
  mergeLocalListIds,
  preferredLocalLlmRows,
  runtimeRowFromDiscover,
  vramWarningCopy,
  type DiscoveredLocalModel,
  type ExternalRuntimeRow,
  type LocalRuntimeDiscoverView
} from './localAiControlsUi'

/** Single `window.api.models` site (UI-layer ratchet) — catalogue + opt-in localRuntime IPC. */
const modelsApi = (): typeof window.api.models => window.api.models

function toDiscoverView(r: {
  ok: boolean
  kind: LocalRuntimeKind
  baseUrl?: string
  models?: DiscoveredLocalModel[]
  code?: string
  message?: string
}): LocalRuntimeDiscoverView {
  if (r.ok && r.baseUrl && r.models) return { ok: true, kind: r.kind, baseUrl: r.baseUrl, models: r.models }
  return { ok: false, kind: r.kind, code: r.code ?? 'unreachable', message: r.message ?? 'Not reachable.' }
}

/**
 * Preferences → Advanced → Local models (LA-2 + LA-controls-discovery-ipc).
 * Lists model-manager catalogue rows with Local identity; honest VRAM/RAM advisory;
 * opt-in Discover / Test for Ollama and LM Studio (loopback only in main).
 */
export function LocalAiControlsSection(): React.JSX.Element {
  const [status, setStatus] = useState<ModelsStatus | null>(null)
  const [runtimeRows, setRuntimeRows] = useState<ExternalRuntimeRow[]>(() => externalRuntimeAbsentRows())
  const [discovered, setDiscovered] = useState<DiscoveredLocalModel[]>([])
  const [builtinLabel, setBuiltinLabel] = useState(() => formatBuiltinLlamaLabel({ running: false, baseUrl: null }))
  const [toolMsg, setToolMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [enhanceMsg, setEnhanceMsg] = useState('')
  const [enhanceBusy, setEnhanceBusy] = useState(false)
  const [enhanceProgress, setEnhanceProgress] = useState<{ id: string; pct: number } | null>(null)

  const load = useCallback((): void => {
    modelsApi()
      .status()
      .then(setStatus)
      .catch(() => setStatus(null))
    modelsApi()
      .builtinLlamaSnapshot()
      .then((s) => setBuiltinLabel(formatBuiltinLlamaLabel(s)))
      .catch(() => setBuiltinLabel(formatBuiltinLlamaLabel({ running: false, baseUrl: null })))
  }, [])
  useEffect(load, [load])
  useEffect(() => {
    return modelsApi().onProgress((p) => {
      const pct = p.total > 0 ? Math.min(100, Math.floor((p.done / p.total) * 100)) : 0
      setEnhanceProgress({ id: p.id, pct })
    })
  }, [])

  const catalogueRows: ModelInfo[] = status?.available ? preferredLocalLlmRows(status.models) : []
  const enhanceRows: ModelInfo[] = status?.available ? enhanceCatalogueRows(status.models) : []
  const warning = vramWarningCopy({
    llmInstalled: catalogueRows.find((m) => m.role === 'llm')?.state === 'installed',
    llmSizeBytes: catalogueRows.find((m) => m.role === 'llm')?.size ?? null
  })
  const merged = mergeLocalListIds(
    catalogueRows.map((m) => m.id),
    discovered
  )
  const catalogueById = new Map(catalogueRows.map((m) => [m.id, m]))

  const downloadEnhance = async (id: string): Promise<void> => {
    setEnhanceBusy(true)
    setEnhanceMsg('')
    setEnhanceProgress(null)
    try {
      const res = await modelsApi().download(id)
      setEnhanceMsg(res.ok ? 'Download finished and verified.' : res.error || 'Download failed.')
    } catch {
      setEnhanceMsg('Download could not start.')
    } finally {
      setEnhanceBusy(false)
      setEnhanceProgress(null)
      load()
    }
  }
  const cancelEnhance = (id: string): void => {
    void modelsApi().cancel(id)
  }
  const removeEnhance = async (id: string): Promise<void> => {
    setEnhanceBusy(true)
    setEnhanceMsg('')
    try {
      const res = await modelsApi().remove(id)
      setEnhanceMsg(res.ok ? 'Pack removed.' : res.error || 'Could not remove.')
    } catch {
      setEnhanceMsg('Remove could not run.')
    } finally {
      setEnhanceBusy(false)
      load()
    }
  }

  const discover = async (): Promise<void> => {
    setBusy(true)
    setToolMsg('')
    try {
      const both = await modelsApi().discoverLocalRuntimes({ optIn: true })
      const ollama = toDiscoverView(both.ollama)
      const lmstudio = toDiscoverView(both.lmstudio)
      setRuntimeRows([runtimeRowFromDiscover(ollama), runtimeRowFromDiscover(lmstudio)])
      const models: DiscoveredLocalModel[] = []
      if (ollama.ok) models.push(...ollama.models)
      if (lmstudio.ok) models.push(...lmstudio.models)
      setDiscovered(models)
      setToolMsg(formatDiscoverSummary(ollama, lmstudio))
    } catch {
      setToolMsg('Discover could not run.')
    } finally {
      setBusy(false)
    }
  }

  const testOne = async (kind: LocalRuntimeKind): Promise<void> => {
    setBusy(true)
    setToolMsg('')
    try {
      const r = await modelsApi().testLocalRuntime({ kind, optIn: true })
      setToolMsg(
        formatLocalRuntimeTestMessage(
          r.ok
            ? { ok: true, kind: r.kind, baseUrl: r.baseUrl, modelCount: r.modelCount }
            : { ok: false, kind: r.kind, code: r.code, message: r.message }
        )
      )
      if (r.ok) {
        setRuntimeRows((prev) =>
          prev.map((row) =>
            row.kind === kind
              ? { ...row, stateLabel: `Found on ${r.baseUrl} — ${r.modelCount} model${r.modelCount === 1 ? '' : 's'}.` }
              : row
          )
        )
      }
    } catch {
      setToolMsg('The connection test could not run.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section data-testid="local-ai-controls" data-setting="local-models-panel" aria-label="Local models">
      <p className="hint">
        Local models stay on this PC. The model manager is the single catalogue — Online AI providers are listed separately
        under Online AI and never replace these rows. Discover and Test only run when you choose them (loopback on this PC,
        never a LAN scan).
      </p>

      <Notice tone="warn" testId="local-ai-vram-warning">
        {warning}
      </Notice>

      <p className="hint" data-testid="local-ai-builtin-llama">
        {builtinLabel}
      </p>

      <div className="field" data-testid="local-ai-catalogue">
        <span>Installed / catalogue (local)</span>
        <span className="prefs-actions" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          {!status?.available ? (
            <span className="hint" data-testid="local-ai-catalogue-unavailable">
              Local models are not available in this session.
            </span>
          ) : merged.length === 0 ? (
            <span className="hint" data-testid="local-ai-catalogue-empty">
              No local language-model entries in the catalogue.
            </span>
          ) : (
            merged.map((entry) => {
              const m = catalogueById.get(entry.id)
              const source =
                entry.source === 'catalogue'
                  ? identityLabel(m?.identity ?? 'local')
                  : entry.source === 'ollama'
                    ? 'Ollama'
                    : 'LM Studio'
              const state = m ? formatModelState(m.state) : 'Discovered'
              return (
                <Badge key={`${entry.source}-${entry.id}`} tone={m?.state === 'installed' ? 'accent' : 'neutral'}>
                  <span data-testid={`local-ai-model-${entry.id}`}>
                    {source}: {entry.id} — {state}
                  </span>
                </Badge>
              )
            })
          )}
        </span>
      </div>

      <div className="field" data-testid="local-ai-external-runtimes">
        <span>Optional local runtimes</span>
        <span className="prefs-actions" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          {runtimeRows.map((r) => (
            <span key={r.id} className="hint" data-testid={`local-ai-runtime-${r.kind}`}>
              {r.label}: {r.stateLabel}
            </span>
          ))}
        </span>
      </div>

      <div className="field" data-testid="local-ai-discover-tools">
        <span />
        <span className="prefs-actions">
          <Button onClick={() => void discover()} disabled={busy} data-testid="local-ai-discover">
            Discover
          </Button>{' '}
          <Button onClick={() => void testOne('ollama')} disabled={busy} data-testid="local-ai-test-ollama">
            Test Ollama
          </Button>{' '}
          <Button onClick={() => void testOne('lmstudio')} disabled={busy} data-testid="local-ai-test-lmstudio">
            Test LM Studio
          </Button>
        </span>
      </div>

      {toolMsg ? (
        <p className="hint" role="status" data-testid="local-ai-tool-msg">
          {toolMsg}
        </p>
      ) : null}

      <div className="field" data-testid="local-ai-enhance-packs">
        <span>Optional enhance packs</span>
        <span className="prefs-actions" style={{ flexWrap: 'wrap', gap: 'var(--space-2)', flexDirection: 'column', alignItems: 'flex-start' }}>
          <span className="hint">
            Download only when you choose — never at start-up. Interrupted downloads resume; a failed verify keeps the last
            good pack. Still / video enhance jobs are not in this version yet.
          </span>
          {!status?.available || enhanceRows.length === 0 ? (
            <span className="hint" data-testid="local-ai-enhance-empty">
              No enhance packs listed in this build.
            </span>
          ) : (
            enhanceRows.map((m) => {
              const downloading = m.state === 'downloading' || (enhanceBusy && enhanceProgress?.id === m.id)
              const pct = enhanceProgress?.id === m.id ? enhanceProgress.pct : null
              return (
                <span key={m.id} data-testid={`local-ai-enhance-${m.id}`} style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', alignItems: 'center' }}>
                  <Badge tone={m.state === 'installed' ? 'accent' : 'neutral'}>
                    {enhancePackLabel(m.id)} — {formatModelState(m.state)}
                    {pct != null ? ` (${pct}%)` : ''}
                  </Badge>
                  {m.state !== 'installed' && status?.canManage ? (
                    <Button onClick={() => void downloadEnhance(m.id)} disabled={enhanceBusy || downloading} data-testid={`local-ai-enhance-download-${m.id}`}>
                      Download
                    </Button>
                  ) : null}
                  {downloading ? (
                    <Button onClick={() => cancelEnhance(m.id)} data-testid={`local-ai-enhance-cancel-${m.id}`}>
                      Cancel
                    </Button>
                  ) : null}
                  {m.state === 'installed' && status?.canManage ? (
                    <Button onClick={() => void removeEnhance(m.id)} disabled={enhanceBusy} data-testid={`local-ai-enhance-remove-${m.id}`}>
                      Remove
                    </Button>
                  ) : null}
                </span>
              )
            })
          )}
          {enhanceMsg ? (
            <span className="hint" role="status" data-testid="local-ai-enhance-msg">
              {enhanceMsg}
            </span>
          ) : null}
        </span>
      </div>
    </section>
  )
}

/**
 * Preferences → Advanced → Captions (K9). Lives in this file so `window.api.models` stays on the
 * existing LocalAiControls allowlist entry (ratchet must not grow).
 */
export function CaptionsSettingsSection(): React.JSX.Element {
  const [status, setStatus] = useState<ModelsStatus | null>(null)
  const [showDialog, setShowDialog] = useState(false)
  const refresh = useCallback(() => void modelsApi().status().then(setStatus), [])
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
