import { useEffect, useRef, useState } from 'react'
import { registerCommands } from '../../store/commands'
import { METER_BALLISTICS, METER_HOLDS, METER_MODES, type MeterBallistics, type MeterHold, type MeterMode } from '../../../../shared/meterBridge'
import { SCOPE_BAND_COUNT, bandLabel, correlationLabel, kMeterValue, type KScale, type ScopesReading } from '../../../../shared/meterScopes'
import { SegmentedControl, Select, Switch } from '../../ui'
import { InfoTip } from '../InfoTip'
import { LevelMeter } from './Strip'
import { setMeterBridge, useMeterBridge, usePreFaderAvailable } from './meterOptions'

/** Mixer meter-bridge options: one place for every strip meter (view preference, never part of the project). */
export function MeterOptionsPanel(): React.JSX.Element {
  const o = useMeterBridge()
  const preAvailable = usePreFaderAvailable()
  useEffect(
    () =>
      registerCommands({
        'music.meterOptions': {
          run: () => {
            const tools = document.querySelector<HTMLDetailsElement>('[data-testid="mixer-tools"]')
            if (tools) tools.open = true
            const panel = document.querySelector<HTMLElement>('[data-testid="meter-options"]')
            panel?.scrollIntoView({ block: 'nearest' })
            panel?.querySelector<HTMLElement>('select, button, input')?.focus()
          }
        }
      }),
    []
  )
  return (
    <section className="mixer-monitor" data-testid="meter-options" role="group" aria-label="Meter options">
      <h4 className="mx-name">
        Meters
        <InfoTip topic="Meter options">
          How the mixer strips show level. Peak shows every sample peak, RMS and VU the average level, K-20/14/12 the K-system
          scale (0 = -20/-14/-12 dBFS RMS). Falls and holds change only the display, never the sound or an export.
        </InfoTip>
      </h4>
      <Select
        label="Meter type"
        testId="meter-mode"
        title={METER_MODES.find((m) => m.id === o.mode)?.title}
        options={METER_MODES.map((m) => ({ value: m.id, label: m.label }))}
        value={o.mode}
        onChange={(id: MeterMode) => setMeterBridge({ mode: id })}
      />
      <SegmentedControl
        label="Fall"
        showLabel
        items={METER_BALLISTICS.map((m) => ({ ...m, testId: `meter-fall-${m.id}` }))}
        value={o.ballistics}
        onChange={(id: MeterBallistics) => setMeterBridge({ ballistics: id })}
      />
      <SegmentedControl
        label="Peak hold"
        showLabel
        items={METER_HOLDS.map((m) => ({ ...m, testId: `meter-hold-${m.id}` }))}
        value={o.hold}
        onChange={(id: MeterHold) => setMeterBridge({ hold: id })}
      />
      <Switch
        label="Pre-fader"
        checked={preAvailable && o.tap === 'pre'}
        disabled={!preAvailable}
        testId="meter-tap-pre"
        title={preAvailable ? 'Meter the signal before the fader (still moves when the strip is muted or the fader is down)' : 'Available once the audio engine has reported pre-fader levels: play the song once'}
        onChange={(on) => setMeterBridge({ tap: on ? 'pre' : 'post' })}
      />
    </section>
  )
}

const K_ITEMS = [
  { id: '20', label: 'K-20', title: '0 = -20 dBFS RMS', testId: 'scopes-k-20' },
  { id: '14', label: 'K-14', title: '0 = -14 dBFS RMS', testId: 'scopes-k-14' },
  { id: '12', label: 'K-12', title: '0 = -12 dBFS RMS', testId: 'scopes-k-12' }
]

const fmt = (v: number | null, unit: string, digits = 1): string => (v === null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(digits)}${unit}`)

/** Spectrum floor/top (dBFS) and goniometer size (px of the 100-unit viewBox). */
const SPEC_FLOOR = -90
const SPEC_TOP = 0

/**
 * Mastering scopes from the engine's master analysis (loudness.scopes): K-meter, correlation, balance, mid/side, 1/3-octave
 * spectrum and goniometer. Shows nothing invented: without a reading every value is "—" and the drawings stay empty.
 */
export function MasteringScopes({ scopes, on, onToggle, error }: { scopes: ScopesReading | null; on: boolean; onToggle: (on: boolean) => void; error: string | null }): React.JSX.Element {
  const [k, setK] = useState<KScale>(14)
  const s = scopes
  const rms = s ? (s.rmsL === null && s.rmsR === null ? null : Math.max(s.rmsL ?? -Infinity, s.rmsR ?? -Infinity)) : null
  const kVal = kMeterValue(rms, k)
  const vu = s && (s.vuL !== null || s.vuR !== null) ? Math.max(s.vuL ?? -Infinity, s.vuR ?? -Infinity) : null
  const corr = s?.correlation ?? null
  const bal = s?.balance ?? null
  // Ctrl K toggle: registered once; reads the latest state through a ref so it never re-registers per render.
  const toggle = useRef({ on, onToggle })
  toggle.current = { on, onToggle }
  useEffect(() => registerCommands({ 'music.masteringScopes': { run: () => toggle.current.onToggle(!toggle.current.on) } }), [])
  return (
    <div className="monitor-speakers" data-testid="mastering-scopes" role="group" aria-label="Scopes">
      <h5 className="mx-cap monitor-box-head">
        Scopes
        <InfoTip topic="Scopes">
          K-meter: average level on the K-system scale (0 = -20/-14/-12 dBFS RMS). Phase: +1 mono, 0 wide, below 0 out of phase
          (parts cancel in mono). Spectrum: 20 Hz to 20 kHz in 1/3 octaves, lines at 100 Hz, 1 kHz and 10 kHz, top 0 dBFS.
          Goniometer: vertical line = mono, wide cloud = wide stereo, horizontal line = out of phase. Analysis runs off the audio
          thread and never changes the sound.
        </InfoTip>
      </h5>
      <Switch
        label="Loudness and scopes"
        checked={on}
        testId="mastering-scopes-on"
        title="Analyse the master output (off the audio thread) for loudness, K-meter, phase and spectrum"
        onChange={onToggle}
      />
      {error ? (
        <p className="muted small" role="status" data-testid="mastering-scopes-error">
          {error}
        </p>
      ) : null}
      <SegmentedControl label="K-meter scale" showLabel items={K_ITEMS} value={String(k)} onChange={(id) => setK(Number(id) as KScale)} />
      <div className="mu-fader-row" data-testid="scopes-meters">
        <LevelMeter kind="rms" db={rms ?? -Infinity} label={`K-${k} meter`} vertical />
      </div>
      <p className="muted small" data-testid="scopes-k-readout" aria-live="off">
        K-{k} {fmt(kVal, '')} · RMS L {fmt(s?.rmsL ?? null, ' dB')} R {fmt(s?.rmsR ?? null, ' dB')} · VU-style {fmt(vu, ' dB')}
      </p>
      <div className="scopes-row">
        <CorrelationBar value={corr} min={s?.correlationMin ?? null} />
        <p className="muted small" data-testid="scopes-correlation" data-value={corr ?? ''}>
          Phase {fmt(corr, '', 2)} ({correlationLabel(corr)}) · min {fmt(s?.correlationMin ?? null, '', 2)} · Balance {bal === null ? '—' : bal === 0 ? 'centre' : `${Math.abs(bal * 100).toFixed(0)} % ${bal < 0 ? 'left' : 'right'}`}
        </p>
        <p className="muted small" data-testid="scopes-midside">
          Mid {fmt(s?.mid ?? null, ' dB')} · Side {fmt(s?.side ?? null, ' dB')}
        </p>
      </div>
      <div className="scopes-row">
        <Spectrum bands={s?.bands ?? null} />
        <Goniometer points={s?.gonio ?? null} />
      </div>
    </div>
  )
}

function CorrelationBar({ value, min }: { value: number | null; min: number | null }): React.JSX.Element {
  const x = (v: number): number => 50 + v * 48
  return (
    <svg className="scopes-corr" viewBox="0 0 100 12" role="meter" aria-label="Phase correlation" aria-valuemin={-1} aria-valuemax={1} aria-valuenow={value ?? 0} aria-valuetext={value === null ? 'no signal' : `${value.toFixed(2)}, ${correlationLabel(value)}`} data-testid="scopes-corr-bar">
      <rect className="scopes-frame" x="1" y="1" width="98" height="10" rx="2" />
      <line className="scopes-axis" x1="50" y1="1" x2="50" y2="11" />
      {min !== null ? <line className="scopes-min" x1={x(min)} y1="1" x2={x(min)} y2="11" /> : null}
      {value !== null ? <rect className={value < 0 ? 'scopes-bad' : 'scopes-good'} x={Math.min(50, x(value))} y="3" width={Math.abs(x(value) - 50) || 0.8} height="6" /> : null}
    </svg>
  )
}

function Spectrum({ bands }: { bands: (number | null)[] | null }): React.JSX.Element {
  const w = 100 / SCOPE_BAND_COUNT
  const label = bands ? bands.map((b, i) => `${bandLabel(i)} Hz ${b === null ? 'none' : `${b.toFixed(0)} dB`}`).join(', ') : 'no reading'
  return (
    <svg className="scopes-spectrum" viewBox="0 0 100 50" role="img" aria-label={`Spectrum, 1/3 octave: ${label}`} data-testid="scopes-spectrum">
      <rect className="scopes-frame" x="0" y="0" width="100" height="50" />
      {bands?.map((b, i) => {
        if (b === null) return null
        const f = Math.max(0, Math.min(1, (b - SPEC_FLOOR) / (SPEC_TOP - SPEC_FLOOR)))
        return <rect key={i} className="scopes-good" x={i * w + 0.3} y={50 - f * 50} width={w - 0.6} height={f * 50} />
      })}
      {[10, 17, 27].map((i) => (
        <line key={i} className="scopes-axis" x1={i * w + w / 2} y1="0" x2={i * w + w / 2} y2="50" />
      ))}
    </svg>
  )
}

function Goniometer({ points }: { points: number[] | null }): React.JSX.Element {
  const dots: React.JSX.Element[] = []
  if (points) {
    for (let i = 0; i + 1 < points.length; i += 2) {
      // side to the right, mid up; full scale (1.0) at the edge
      const cx = 50 + Math.max(-1, Math.min(1, points[i]!)) * 48
      const cy = 50 - Math.max(-1, Math.min(1, points[i + 1]!)) * 48
      dots.push(<circle key={i} className="scopes-dot" cx={cx} cy={cy} r="0.9" />)
    }
  }
  return (
    <svg className="scopes-gonio" viewBox="0 0 100 100" role="img" aria-label="Goniometer: a vertical line is mono, a wide cloud is wide stereo, a horizontal line is out of phase" data-testid="scopes-gonio">
      <rect className="scopes-frame" x="1" y="1" width="98" height="98" />
      <line className="scopes-axis" x1="50" y1="2" x2="50" y2="98" />
      <line className="scopes-axis" x1="2" y1="50" x2="98" y2="50" />
      {dots}
    </svg>
  )
}
