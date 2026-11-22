import { useCallback, useEffect, useState } from 'react'
import { Badge, Button, Checkbox, Dialog, ErrorNotice, Select, TextField } from '../../ui'
import { liveService } from '../../store/liveService'
import { validateIngestUrl } from '../../../../shared/live/broadcastProfile'
import {
  SETUP_APPLIED_EVENT,
  SETUP_STORAGE,
  SIMULATED_CAPACITY,
  type CapacityTier,
  type SetupRecommendation
} from '../../../../shared/live/setupRecommend'

/**
 * Live setup wizard (LV-1 / BC-setup-wizard, dark behind `liveStudio`). Connection test + capacity
 * recommendations with manual override. Apply only saves advisory settings for Go Live — this dialog
 * never presses Go Live and never puts the studio on air by itself.
 */
const URL_KEY = 'mm.live.broadcast.serverUrl'

type TestResult = {
  ok: boolean
  error?: string
  reached?: boolean
  rttMs?: number | null
  sample?: { tier: CapacityTier; uploadKbps: number | null; source: string }
  recommendation?: SetupRecommendation
  wentLive?: boolean
}

const PRESETS: { value: SetupRecommendation['preset']; label: string }[] = [
  { value: 'ultrafast', label: 'ultrafast' },
  { value: 'superfast', label: 'superfast' },
  { value: 'veryfast', label: 'veryfast' },
  { value: 'faster', label: 'faster' },
  { value: 'fast', label: 'fast' }
]

const RES: { label: string; w: number; h: number }[] = [
  { label: '854 × 480', w: 854, h: 480 },
  { label: '1280 × 720', w: 1280, h: 720 },
  { label: '1920 × 1080', w: 1920, h: 1080 }
]

function readStoredUrl(): string {
  try { return window.localStorage.getItem(URL_KEY) ?? '' } catch { return '' }
}

function writeApplied(rec: SetupRecommendation, serverUrl: string): void {
  try {
    window.localStorage.setItem(URL_KEY, serverUrl)
    window.localStorage.setItem(SETUP_STORAGE.width, String(rec.width))
    window.localStorage.setItem(SETUP_STORAGE.height, String(rec.height))
    window.localStorage.setItem(SETUP_STORAGE.fps, String(rec.fps))
    window.localStorage.setItem(SETUP_STORAGE.videoKbps, String(rec.videoKbps))
    window.localStorage.setItem(SETUP_STORAGE.preset, rec.preset)
    window.localStorage.setItem(SETUP_STORAGE.tier, rec.tier)
    window.localStorage.setItem(SETUP_STORAGE.source, rec.source)
    window.dispatchEvent(new Event(SETUP_APPLIED_EVENT))
  } catch { /* private storage */ }
}

export function LiveSetupWizard({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [serverUrl, setServerUrl] = useState(readStoredUrl)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<TestResult | null>(null)
  const [rec, setRec] = useState<SetupRecommendation | null>(null)
  const [simulateTier, setSimulateTier] = useState<CapacityTier>('mid')
  // Harness / CI: prefer labelled simulated capacity so we never need a real platform.
  const [useSimulate, setUseSimulate] = useState(true)

  const urlProblem = serverUrl.trim() ? validateIngestUrl(serverUrl.trim()) : null

  const applyOverride = useCallback((next: Partial<SetupRecommendation>) => {
    setRec((prev) => {
      if (!prev) return prev
      const width = next.width ?? prev.width
      const height = next.height ?? prev.height
      const fps = next.fps ?? prev.fps
      const videoKbps = next.videoKbps ?? prev.videoKbps
      const preset = next.preset ?? prev.preset
      return {
        ...prev,
        ...next,
        width, height, fps, videoKbps, preset,
        label: `${width}×${height} @ ${fps} · ${videoKbps} kbps · ${preset}`
      }
    })
  }, [])

  const runTest = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const r = (await liveService.setupTest({
        serverUrl: serverUrl.trim(),
        simulate: useSimulate,
        simulateTier: useSimulate ? simulateTier : undefined
      }, true)) as TestResult
      setResult(r)
      if (r.recommendation) setRec(r.recommendation)
      if (!r.ok) setError(r.error ?? 'The connection test did not succeed.')
      if (r.wentLive === true) setError('Setup test must not go live.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The connection test failed.')
    } finally {
      setBusy(false)
    }
  }

  const onApply = (): void => {
    if (!rec) return
    writeApplied(rec, serverUrl.trim())
    onClose()
  }

  // Re-open: surface last applied recommendation if present; keep Simulated tier aligned with restored tier (M2).
  useEffect(() => {
    try {
      const w = Number(window.localStorage.getItem(SETUP_STORAGE.width))
      const h = Number(window.localStorage.getItem(SETUP_STORAGE.height))
      const fps = Number(window.localStorage.getItem(SETUP_STORAGE.fps))
      const videoKbps = Number(window.localStorage.getItem(SETUP_STORAGE.videoKbps))
      const preset = window.localStorage.getItem(SETUP_STORAGE.preset) as SetupRecommendation['preset'] | null
      const rawTier = window.localStorage.getItem(SETUP_STORAGE.tier)
      const tier: CapacityTier = rawTier === 'low' || rawTier === 'mid' || rawTier === 'high' ? rawTier : 'mid'
      const source = (window.localStorage.getItem(SETUP_STORAGE.source) as SetupRecommendation['source'] | null) ?? 'simulated'
      if (w > 0 && h > 0 && fps > 0 && videoKbps > 0 && preset) {
        setSimulateTier(tier)
        setRec({
          width: w, height: h, fps, videoKbps, preset, encoder: 'libx264', tier, source,
          label: `${w}×${h} @ ${fps} · ${videoKbps} kbps · ${preset}`,
          rationale: 'Previously applied advisory settings.'
        })
      }
    } catch { /* ignore */ }
  }, [])

  const resIdx = rec ? Math.max(0, RES.findIndex((r) => r.w === rec.width && r.h === rec.height)) : 1

  return (
    <Dialog
      title="Live setup"
      size="L"
      onClose={onClose}
      actions={
        <>
          <Button data-testid="live-setup-cancel" onClick={onClose}>Cancel</Button>
          <Button kind="primary" data-testid="live-setup-apply" disabled={!rec} onClick={onApply}>Apply</Button>
        </>
      }
    >
      <div data-testid="live-setup-wizard" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2, 8px)' }}>
        <p className="ui-hint" data-testid="live-setup-hint">
          Apply saves the suggestion only. Go Live stays a separate step.
        </p>
        <TextField
          label="Server address"
          value={serverUrl}
          onChange={setServerUrl}
          placeholder="rtmps://your-server.example/live"
          spellCheck={false}
          autoComplete="off"
          error={urlProblem ?? undefined}
          data-testid="live-setup-url"
        />
        <div className="row" style={{ gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <Checkbox
            label="Use labelled simulated capacity (CI / offline)"
            checked={useSimulate}
            onChange={setUseSimulate}
            testId="live-setup-simulate"
          />
          {useSimulate ? (
            <Select
              label="Simulated tier"
              value={simulateTier}
              testId="live-setup-simulate-tier"
              onChange={(v) => setSimulateTier(v as CapacityTier)}
              options={(Object.keys(SIMULATED_CAPACITY) as CapacityTier[]).map((t) => ({ value: t, label: t }))}
            />
          ) : null}
          <Button
            kind="primary"
            data-testid="live-setup-test"
            disabled={busy || (!useSimulate && (!serverUrl.trim() || !!urlProblem))}
            onClick={() => void runTest()}
          >{busy ? 'Testing…' : 'Test connection'}</Button>
          <Button data-testid="live-setup-recheck" disabled={busy || !rec} onClick={() => void runTest()}>Recheck</Button>
        </div>
        {result ? (
          <div data-testid="live-setup-result" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <Badge tone={result.ok ? 'ok' : 'error'}>{result.ok ? 'Ready' : 'Not ready'}</Badge>
              <span data-testid="live-setup-source"><Badge tone="neutral">{result.sample?.source === 'simulated' ? 'Simulated' : 'Measured'}</Badge></span>
              {result.sample ? <span className="ui-hint" data-testid="live-setup-tier">Tier {result.sample.tier}</span> : null}
              {result.reached ? <span className="ui-hint" data-testid="live-setup-rtt">Reached{result.rttMs != null ? ` · ${result.rttMs} ms` : ''}</span> : null}
              <span className="ui-hint" data-testid="live-setup-went-live">{result.wentLive ? 'ON AIR (bug)' : 'Not on air'}</span>
            </div>
            {rec ? <div className="ui-hint" data-testid="live-setup-rationale">{rec.rationale}</div> : null}
          </div>
        ) : null}
        {rec ? (
          <div data-testid="live-setup-recommend" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div data-testid="live-setup-recommend-label"><strong>{rec.label}</strong></div>
            <Select
              label="Size (override)"
              value={String(Math.max(0, resIdx))}
              testId="live-setup-res"
              onChange={(v) => {
                const r = RES[Number(v)]
                if (r) applyOverride({ width: r.w, height: r.h })
              }}
              options={RES.map((r, i) => ({ value: String(i), label: r.label }))}
            />
            <TextField
              label="Video bitrate (kbps)"
              value={String(rec.videoKbps)}
              onChange={(v) => {
                const n = Number(v)
                if (Number.isFinite(n)) applyOverride({ videoKbps: Math.min(30_000, Math.max(200, Math.floor(n))) })
              }}
              data-testid="live-setup-kbps"
            />
            <Select
              label="Encoder preset"
              value={rec.preset}
              testId="live-setup-preset"
              onChange={(v) => applyOverride({ preset: v as SetupRecommendation['preset'] })}
              options={PRESETS}
            />
            <span className="ui-hint" data-testid="live-setup-encoder">Encoder {rec.encoder} (software path today)</span>
          </div>
        ) : null}
        {error ? <ErrorNotice>{error}</ErrorNotice> : null}
      </div>
    </Dialog>
  )
}
