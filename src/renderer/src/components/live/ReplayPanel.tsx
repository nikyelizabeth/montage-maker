import { useCallback, useEffect, useRef, useState } from 'react'
import { Badge, Button, Checkbox, Section, Select } from '../../ui'
import {
  LIVE_REPLAY_BLOCK_TEXT,
  LIVE_REPLAY_PRESETS_SEC,
  applyReplaySave,
  applyReplayStatus,
  clearReplayOnStop,
  formatLiveReplayBudget,
  liveReplayBlock,
  liveReplayIdle,
  parseReplayPreview,
  parseReplayStatus,
  type LiveReplayState
} from '../../../../shared/live/replay'
import { REPLAY_DEFAULT_SECONDS } from '../../../../shared/captureReplay'

/**
 * Live instant replay (LP-replay; dark behind `liveStudio`). Live owns no buffer: this drives the one encrypted CaptureRing
 * in the main process through the shared capture:replay-* commands. Save is always a deliberate click and never stops the
 * Live recording. Live Stop clears the preview. The panel shows counters only, never footage.
 */
export interface ReplayPanelProps {
  state: LiveReplayState
  /** Whether the person wants the buffer on (it fills once a Live recording runs). */
  wanted: boolean
  seconds: number
  recording: boolean
  curtainActive: boolean
  busy: boolean
  onToggle: (on: boolean) => void
  onSeconds: (s: number) => void
  onPreview: () => void
  onSave: () => void
}

export function ReplayPanel(p: ReplayPanelProps): React.JSX.Element {
  const status = { ...p.state.status, enabled: p.state.status.enabled || (p.wanted && !p.recording) }
  const block = liveReplayBlock({ status: p.state.status, recording: p.recording, curtainActive: p.curtainActive })
  const actionOff = block !== null || p.busy
  return (
    <Section title="Instant replay">
      <div data-testid="live-replay-panel" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2, 8px)' }}>
        <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {p.state.status.enabled && p.recording ? <Badge tone="warn">BUFFERING</Badge> : <Badge>Off</Badge>}
          <Checkbox label="Keep last" checked={p.wanted} testId="live-replay-toggle" disabled={p.curtainActive} onChange={p.onToggle} />
          <Select
            label="Seconds"
            value={String(p.seconds)}
            disabled={!p.wanted || p.curtainActive}
            onChange={(v) => p.onSeconds(Number(v))}
            options={LIVE_REPLAY_PRESETS_SEC.map((s) => ({ value: String(s), label: `${s} s` }))}
          />
        </div>
        <span className="ui-hint" data-testid="live-replay-budget">{formatLiveReplayBudget(status)}</span>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <Button kind="ghost" disabled={actionOff} onClick={p.onPreview} data-testid="live-replay-preview">Preview last</Button>
          <Button disabled={actionOff} onClick={p.onSave} data-testid="live-replay-save">Save last</Button>
        </div>
        {p.state.preview ? (
          <span className="ui-hint" data-testid="live-replay-preview-info">
            Would keep {Math.round(p.state.preview.seconds)} s · {p.state.preview.chunks} chunk{p.state.preview.chunks === 1 ? '' : 's'}
          </span>
        ) : null}
        {block && !p.curtainActive ? <span className="ui-hint" data-testid="live-replay-block">{LIVE_REPLAY_BLOCK_TEXT[block]}</span> : null}
        {p.state.notice ? <span className="ui-hint" role="status" data-testid="live-replay-notice">{p.state.notice}</span> : null}
      </div>
    </Section>
  )
}

interface CaptureReplayApi {
  replayConfig?: (seconds: number | null) => Promise<unknown>
  replayPreview?: () => Promise<unknown>
  replaySave?: (userInitiated: boolean) => Promise<unknown>
}
const capApi = (): CaptureReplayApi | null => (window as unknown as { api?: { capture?: CaptureReplayApi } }).api?.capture ?? null

/** Pad/hotkey hook: the same deliberate save command as the button (never a second path). Resolves quietly when there is no buffer. */
export async function saveLiveReplayFromPad(): Promise<void> {
  try { await capApi()?.replaySave?.(true) } catch { /* nothing buffered: the panel shows the state */ }
}

/** Container. `recording` is the Live program record truth; when it turns false the preview is cleared (Live Stop). */
export function ReplaySection({ recording, curtainActive = false }: { recording: boolean; curtainActive?: boolean }): React.JSX.Element | null {
  const [state, setState] = useState<LiveReplayState>(() => liveReplayIdle())
  const [wanted, setWanted] = useState(false)
  const [seconds, setSeconds] = useState<number>(REPLAY_DEFAULT_SECONDS)
  const [busy, setBusy] = useState(false)
  const secondsRef = useRef(seconds)
  secondsRef.current = seconds
  const wasRecording = useRef(false)

  const refresh = useCallback(async () => {
    const c = capApi()
    if (!c?.replayPreview) return
    try {
      const r = (await c.replayPreview()) as { status?: unknown } | null
      setState((s) => applyReplayStatus(s, parseReplayStatus(r?.status)))
    } catch { /* the buffer is a convenience */ }
  }, [])

  useEffect(() => {
    const was = wasRecording.current
    wasRecording.current = recording
    if (recording && !was && wanted) {
      void capApi()?.replayConfig?.(secondsRef.current)?.then((st) => setState((s) => applyReplayStatus(s, parseReplayStatus(st)))).catch(() => undefined)
    }
    if (!recording && was) setState((s) => clearReplayOnStop(s))
  }, [recording, wanted])

  useEffect(() => {
    if (!recording || !wanted) return
    const t = window.setInterval(() => { void refresh() }, 2000)
    return () => window.clearInterval(t)
  }, [recording, wanted, refresh])

  const configure = useCallback(async (on: boolean, s: number) => {
    const c = capApi()
    if (!c?.replayConfig) return
    try {
      const st = parseReplayStatus(await c.replayConfig(on ? s : null))
      setState((cur) => (on ? applyReplayStatus(cur, st) : clearReplayOnStop(applyReplayStatus(cur, st))))
    } catch { setState((cur) => ({ ...cur, notice: 'Replay is not available.' })) }
  }, [])

  if (!capApi()?.replayConfig) return null
  return (
    <ReplayPanel
      state={state}
      wanted={wanted}
      seconds={seconds}
      recording={recording}
      curtainActive={curtainActive}
      busy={busy}
      onToggle={(on) => { setWanted(on); void configure(on, seconds) }}
      onSeconds={(n) => { setSeconds(n); if (wanted) void configure(true, n) }}
      onPreview={() => {
        setBusy(true)
        void capApi()?.replayPreview?.().then((r) => {
          const o = r as { status?: unknown; preview?: unknown } | null
          setState((cur) => ({ ...applyReplayStatus(cur, parseReplayStatus(o?.status)), preview: parseReplayPreview(o?.preview), notice: null }))
        }).catch(() => setState((cur) => ({ ...cur, notice: 'Could not read the buffer.' }))).finally(() => setBusy(false))
      }}
      onSave={() => {
        setBusy(true)
        void capApi()?.replaySave?.(true).then((r) => setState((cur) => applyReplaySave(cur, r)))
          .catch(() => setState((cur) => ({ ...cur, notice: 'Could not save the buffer.' }))).finally(() => setBusy(false))
      }}
    />
  )
}
