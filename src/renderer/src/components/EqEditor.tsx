import { useMemo, useState } from 'react'
import {
  activeBands,
  BAND_LABELS,
  cleanBand,
  EQ_GAIN,
  EQ_PRESETS,
  eqSummary,
  hasGain,
  hasQ,
  MAX_BANDS,
  MAX_FREQ,
  MIN_FREQ,
  presetEq,
  presetOf,
  responseDb,
  roleGain,
  roleIndex,
  ROLE_LABELS,
  ROLES,
  setRole,
  type BasicRole,
  type EqPresetId
} from '../../../shared/montage/eq'
import type { Eq, EqBand, EqBandType } from '../../../shared/types'

interface Props {
  value: Eq | null | undefined
  /** Several clips with different EQs: an edit sets all of them. */
  mixed?: boolean
  /** What the EQ applies to, e.g. "Master", "Panel 2", "3 clips". */
  target: string
  /** `coalesce` names a slider being dragged (one undo step per drag). */
  onChange: (eq: Eq | null, coalesce?: string) => void
}

const W = 240
const H = 64
const RANGE = 18

/** The EQ's response from 20 Hz to 20 kHz (log scale), ±18 dB. */
function Curve({ eq }: { eq: Eq | null | undefined }): React.JSX.Element {
  const points = useMemo(() => {
    const bands = activeBands(eq)
    const out: string[] = []
    for (let i = 0; i <= 60; i++) {
      const f = MIN_FREQ * Math.pow(MAX_FREQ / MIN_FREQ, i / 60)
      const db = Math.max(-RANGE, Math.min(RANGE, responseDb(bands, f) + (eq && !eq.bypass ? (eq.output ?? 0) : 0)))
      out.push(`${((i / 60) * W).toFixed(1)},${(H / 2 - (db / RANGE) * (H / 2)).toFixed(1)}`)
    }
    return out.join(' ')
  }, [eq])
  const x = (f: number): number => (Math.log(f / MIN_FREQ) / Math.log(MAX_FREQ / MIN_FREQ)) * W
  return (
    <svg className="eq-curve" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
      {[100, 1000, 10000].map((f) => (
        <line key={f} x1={x(f)} x2={x(f)} y1={0} y2={H} className="eq-grid" />
      ))}
      <line x1={0} x2={W} y1={H / 2} y2={H / 2} className="eq-grid" />
      <polyline points={points} className={eq?.bypass ? 'eq-line off' : 'eq-line'} />
    </svg>
  )
}

const dbText = (db: number): string => `${db > 0 ? '+' : ''}${db.toFixed(1)} dB`
const hz = (f: number): string => (f >= 1000 ? `${Number((f / 1000).toFixed(1))} kHz` : `${Math.round(f)} Hz`)

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  onReset,
  title
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
  onReset: () => void
  title?: string
}): React.JSX.Element {
  return (
    <label className="field slider">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} title={title} onChange={(e) => onChange(Number(e.target.value))} onDoubleClick={onReset} />
      <span className="value">{dbText(value)}</span>
    </label>
  )
}

/**
 * One EQ: a preset, the basic bass / mid / treble sliders, and (expanded) every band. Both views
 * edit the same band list, so there is never a second EQ stacked on the first.
 */
export function EqEditor({ value, mixed, target, onChange }: Props): React.JSX.Element {
  const [advanced, setAdvanced] = useState(false)
  const eq = mixed ? null : value
  const preset = presetOf(eq)
  const bands = eq?.bands ?? presetEq('flat').bands
  const setBands = (next: EqBand[], coalesce?: string): void => onChange({ ...(eq ?? {}), bands: next.map(cleanBand) }, coalesce)
  const setBand = (i: number, patch: Partial<EqBand>, coalesce?: string): void =>
    setBands(
      bands.map((b, k) => (k === i ? { ...b, ...patch } : b)),
      coalesce
    )

  return (
    <div className="eq-editor">
      <div className="row eq-head">
        <strong>EQ · {target}</strong>
        <span className="muted small">{mixed ? 'Mixed: a change sets all of them' : eqSummary(eq)}</span>
      </div>
      <Curve eq={eq} />
      <div className="row wrap">
        <label className="field">
          <span>Preset</span>
          <select
            value={mixed ? '__mixed' : (preset ?? '__custom')}
            title={preset ? EQ_PRESETS[preset].help : 'Edited by hand. Choose a preset to start again from it.'}
            onChange={(e) =>
              onChange({
                ...(eq ?? {}),
                bands: presetEq(e.target.value as EqPresetId).bands
              })
            }
          >
            {mixed && (
              <option value="__mixed" disabled>
                Mixed
              </option>
            )}
            {!mixed && !preset && (
              <option value="__custom" disabled>
                Custom
              </option>
            )}
            {(Object.keys(EQ_PRESETS) as EqPresetId[]).map((id) => (
              <option key={id} value={id} title={EQ_PRESETS[id].help}>
                {EQ_PRESETS[id].label}
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={!!eq?.bypass}
            disabled={!eq}
            title={eq ? 'Hear it without the EQ, in the preview and export (the settings are kept)' : 'Nothing to bypass: the EQ is flat'}
            onChange={(e) =>
              onChange({
                ...(eq ?? { bands }),
                bypass: e.target.checked || undefined
              })
            }
          />{' '}
          Bypass
        </label>
        <button disabled={!value && !mixed} title={!value && !mixed ? 'Already flat' : 'Back to a flat EQ with no output gain'} onClick={() => onChange(null)}>
          Reset
        </button>
        <button
          className="link"
          aria-expanded={advanced}
          title={advanced ? 'Back to the bass, mid and treble sliders' : 'Edit every band: type, frequency, gain and Q'}
          onClick={() => setAdvanced(!advanced)}
        >
          {advanced ? 'Basic view' : `All bands (${bands.length})`}
        </button>
      </div>
      {preset && <p className="hint">{EQ_PRESETS[preset].help} These presets are this app's own starting points.</p>}

      {!advanced &&
        ROLES.map((r: BasicRole) => {
          const i = roleIndex(eq ?? { bands }, r)
          return (
            <Slider
              key={r}
              label={`${ROLE_LABELS[r]}${i >= 0 ? ` · ${hz(bands[i].freq)}` : ''}`}
              value={roleGain(eq ?? { bands }, r)}
              min={-12}
              max={12}
              step={0.5}
              title={`−12 to +12 dB. Changes the ${BAND_LABELS[r === 'bass' ? 'lowshelf' : r === 'mid' ? 'peaking' : 'highshelf'].toLowerCase()} band in the band list. Double-click for 0 dB.`}
              onChange={(g) => onChange(setRole(eq ?? { bands }, r, g), `eq:${target}:${r}`)}
              onReset={() => onChange(setRole(eq ?? { bands }, r, 0))}
            />
          )
        })}

      {advanced && (
        <div className="eq-bands">
          {bands.map((b, i) => (
            <div key={i} className="eq-band">
              <select aria-label={`Band ${i + 1} type`} title="Shelves lift or lower everything below or above the frequency; a peak changes the range around it; high- and low-pass filters cut" value={b.type} onChange={(e) => setBand(i, { type: e.target.value as EqBandType })}>
                {(Object.keys(BAND_LABELS) as EqBandType[]).map((t) => (
                  <option key={t} value={t}>
                    {BAND_LABELS[t]}
                  </option>
                ))}
              </select>
              <button className="icon" aria-label={`Remove band ${i + 1}`} title="Remove this band" onClick={() => setBands(bands.filter((_, k) => k !== i))}>
                ✕
              </button>
              <div className="eq-band-values">
                <label>
                  <input
                    type="number"
                    min={MIN_FREQ}
                    max={MAX_FREQ}
                    step={10}
                    value={b.freq}
                    title={`Frequency the band works at, ${MIN_FREQ}–${MAX_FREQ.toLocaleString()} Hz`}
                    aria-label={`Band ${i + 1} frequency`}
                    onChange={(e) => setBand(i, { freq: Number(e.target.value) }, `eq:${target}:f${i}`)}
                  />{' '}
                  Hz
                </label>
                {hasGain(b.type) && (
                  <label>
                    <input
                      type="number"
                      min={-EQ_GAIN}
                      max={EQ_GAIN}
                      step={0.5}
                      value={b.gain}
                      title={`Boost or cut, −${EQ_GAIN} to +${EQ_GAIN} dB`}
                      aria-label={`Band ${i + 1} gain`}
                      onChange={(e) => setBand(i, { gain: Number(e.target.value) }, `eq:${target}:g${i}`)}
                    />{' '}
                    dB
                  </label>
                )}
                {hasQ(b.type) && (
                  <label>
                    Q{' '}
                    <input
                      type="number"
                      min={0.1}
                      max={18}
                      step={0.1}
                      value={b.q}
                      title={b.type === 'peaking' ? 'Width, 0.1–18: higher is narrower' : 'Resonance at the cut-off, 0.1–18 (0.71 is none)'}
                      aria-label={`Band ${i + 1} Q`}
                      onChange={(e) => setBand(i, { q: Number(e.target.value) }, `eq:${target}:q${i}`)}
                    />
                  </label>
                )}
              </div>
            </div>
          ))}
          <button disabled={bands.length >= MAX_BANDS} title={bands.length >= MAX_BANDS ? `At most ${MAX_BANDS} bands` : 'Add a peak band at 1 kHz'} onClick={() => setBands([...bands, { type: 'peaking', freq: 1000, gain: 0, q: 1 }])}>
            Add band
          </button>
          <p className="hint">Shelves have a fixed slope (as in the preview's audio engine). The basic sliders edit the first low shelf, peak and high shelf here.</p>
        </div>
      )}
      <Slider
        label="Output"
        value={eq?.output ?? 0}
        min={-12}
        max={12}
        step={0.5}
        title="Gain after the EQ, −12 to +12 dB, to make up for boosts or cuts. Double-click for 0 dB."
        onChange={(o) => onChange({ ...(eq ?? { bands }), output: o || undefined }, `eq:${target}:out`)}
        onReset={() => onChange({ ...(eq ?? { bands }), output: undefined })}
      />
    </div>
  )
}
