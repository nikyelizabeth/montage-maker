import { useEffect, useState } from 'react'
import { Badge, Notice, ProgressBar, Section } from '../../ui'
import { liveService } from '../../store/liveService'
import {
  formatHealthMetric,
  healthLevelLabel,
  idleHealthSnapshot,
  type HealthLevel,
  type HealthTransition,
  type StreamHealthSnapshot
} from '../../../../shared/live/streamHealth'

/**
 * Stream health panel (ST-8 / BC-health, dark behind `liveStudio`). Read-only metrics from Go Live status —
 * bitrate, dropped/skipped frames, encoder/CPU/GPU load, network warnings, and a short transition log for
 * adaptive bitrate. Never shows stream keys, tokens or full URLs.
 */
type HealthPayload = { snapshot?: StreamHealthSnapshot; transitions?: readonly HealthTransition[] }

const toneFor = (level: HealthLevel): 'neutral' | 'ok' | 'warn' | 'error' => {
  if (level === 'ok') return 'ok'
  if (level === 'warn') return 'warn'
  if (level === 'critical') return 'error'
  return 'neutral'
}

const asHealth = (v: unknown): { snap: StreamHealthSnapshot; transitions: readonly HealthTransition[] } => {
  const h = v && typeof v === 'object' ? (v as { health?: HealthPayload }).health : null
  const snap = h?.snapshot && typeof h.snapshot === 'object' ? h.snapshot : idleHealthSnapshot()
  const transitions = Array.isArray(h?.transitions) ? h!.transitions! : []
  return { snap, transitions }
}

const row = (label: string, value: string, testId: string): React.JSX.Element => (
  <div className="row" style={{ justifyContent: 'space-between', gap: 8 }} data-testid={testId}>
    <span className="ui-hint">{label}</span>
    <span>{value}</span>
  </div>
)

export function StreamHealthPanel(): React.JSX.Element {
  const [snap, setSnap] = useState<StreamHealthSnapshot>(() => idleHealthSnapshot())
  const [transitions, setTransitions] = useState<readonly HealthTransition[]>([])

  useEffect(() => {
    let alive = true
    const pull = (): void => {
      void liveService.goLiveStatus().then((r) => {
        if (!alive) return
        const { snap: s, transitions: t } = asHealth(r)
        setSnap(s)
        setTransitions(t)
      }).catch(() => undefined)
    }
    pull()
    const id = setInterval(pull, 1000)
    return () => { alive = false; clearInterval(id) }
  }, [])

  const recent = transitions.slice(-8).reverse()

  return (
    <Section title="Stream health">
      <div data-testid="live-health-panel" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2, 8px)' }}>
        <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span data-testid="live-health-level"><Badge tone={toneFor(snap.level)}>{healthLevelLabel(snap.level)}</Badge></span>
          {snap.backup ? <Badge tone="warn">Backup server</Badge> : null}
          {snap.onAir ? <span className="ui-hint" data-testid="live-health-state">{snap.sinkState}</span> : null}
        </div>
        {row('Bitrate', snap.bitrateKbps === null && snap.targetKbps === null
          ? '—'
          : `${formatHealthMetric(snap.bitrateKbps, ' kbps')}${snap.targetKbps !== null ? ` / ${snap.targetKbps} kbps target` : ''}`, 'live-health-bitrate')}
        {row('Frames sent', String(snap.framesSent), 'live-health-sent')}
        {row('Dropped (encoder behind)', String(snap.framesDropped), 'live-health-dropped')}
        {row('Skipped (reconnecting)', String(snap.framesSkipped), 'live-health-skipped')}
        <div data-testid="live-health-encoder">
          <div className="ui-hint" style={{ marginBottom: 4 }}>Encoder load {snap.encoderLoad === null ? '—' : `${Math.round(snap.encoderLoad * 100)}%`}</div>
          {snap.encoderLoad === null
            ? <ProgressBar label="Encoder load unknown" />
            : <ProgressBar label="Encoder load" value={snap.encoderLoad} />}
        </div>
        <div data-testid="live-health-cpu">
          <div className="ui-hint" style={{ marginBottom: 4 }}>CPU {formatHealthMetric(snap.cpuPercent, '%')}</div>
          {snap.cpuPercent === null
            ? <ProgressBar label="CPU unknown" />
            : <ProgressBar label="CPU" value={snap.cpuPercent / 100} />}
        </div>
        <div data-testid="live-health-gpu">
          <div className="ui-hint" style={{ marginBottom: 4 }}>GPU {formatHealthMetric(snap.gpuPercent, '%')}</div>
          {snap.gpuPercent === null
            ? <span className="ui-hint">Not measured (software encoder)</span>
            : <ProgressBar label="GPU" value={snap.gpuPercent / 100} />}
        </div>
        {snap.networkWarnings.map((w, i) => (
          <Notice key={`${i}-${w.slice(0, 24)}`} tone="warn" testId={`live-health-warn-${i}`}>{w}</Notice>
        ))}
        {snap.lastError && !snap.onAir ? <Notice tone="warn" testId="live-health-last-error">{snap.lastError}</Notice> : null}
        {recent.length > 0 ? (
          <div data-testid="live-health-transitions" className="ui-hint" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span>Recent changes</span>
            {recent.map((t, i) => (
              <span key={`${t.atMs}-${t.kind}-${i}`}>{t.kind}: {t.from} → {t.to}{t.note ? ` (${t.note})` : ''}</span>
            ))}
          </div>
        ) : null}
      </div>
    </Section>
  )
}
