import { FILTER_LABELS, type FilterName, type LengthMode, type RenderSettings, type Resolution } from '../../../shared/types'
import { filterScope, projectEffects, scopeFilter, type FilterRule, type Scoped } from '../../../shared/montage/effects'
import { QUALITY_LABELS, type OutputQuality } from '../../../shared/perf'

interface Props {
  settings: RenderSettings
  onChange: (patch: Partial<RenderSettings>) => void
}

export const LENGTH_MODES: { id: LengthMode; label: string; hint: string }[] = [
  { id: 'media', label: 'Match media', hint: 'Video ends when the media ends; music fades out there.' },
  { id: 'audio', label: 'Fit to music', hint: 'Every item is stretched or shortened so the video ends with the music.' },
  { id: 'loopMedia', label: 'Loop media', hint: 'Media repeats until the music ends.' }
]

export const RESOLUTIONS: { id: Resolution; label: string }[] = [
  { id: '1920x1080', label: '1080p landscape' },
  { id: '1280x720', label: '720p landscape' },
  { id: '3840x2160', label: '4K landscape' },
  { id: '1080x1920', label: '1080p vertical' },
  { id: '1080x1080', label: 'Square' }
]

function Num({
  value,
  onChange,
  min = 0.1,
  step = 0.5,
  disabled,
  label
}: {
  value: number
  onChange: (n: number) => void
  min?: number
  step?: number
  disabled?: boolean
  label?: string
}): React.JSX.Element {
  return (
    <input
      type="number"
      value={value}
      min={min}
      step={step}
      disabled={disabled}
      aria-label={label}
      onChange={(e) => {
        const n = Number(e.target.value)
        if (isFinite(n) && n >= min) onChange(n)
      }}
    />
  )
}

const secs = (n: number): string => `${Number(n.toFixed(2))} s`

export function itemLengthSummary(s: RenderSettings): string {
  return [
    `Photos ${secs(s.photoDuration)}`,
    `GIFs ${s.gifUseNatural ? 'natural' : secs(s.gifDuration)}`,
    `Videos ${s.videoUseNatural ? 'natural' : secs(s.videoDuration)}`
  ].join(' · ')
}

export function ItemLengthFields({ settings: s, onChange }: Props): React.JSX.Element {
  return (
    <div className="settings">
      <label className="field">
        <span>Photos</span>
        <Num value={s.photoDuration} onChange={(photoDuration) => onChange({ photoDuration })} />
        <span className="muted">sec</span>
      </label>
      <label className="field">
        <span>GIFs</span>
        <select value={s.gifUseNatural ? 'natural' : 'fixed'} onChange={(e) => onChange({ gifUseNatural: e.target.value === 'natural' })}>
          <option value="natural">Natural length</option>
          <option value="fixed">Fixed</option>
        </select>
        {s.gifUseNatural ? (
          <>
            <span className="muted">min</span>
            <Num value={s.gifMinDuration} min={0} label="Minimum GIF length" onChange={(gifMinDuration) => onChange({ gifMinDuration })} />
          </>
        ) : (
          <Num value={s.gifDuration} label="GIF length" onChange={(gifDuration) => onChange({ gifDuration })} />
        )}
        <span className="muted">sec</span>
      </label>
      <label className="field">
        <span>Videos</span>
        <select
          value={s.videoUseNatural ? 'natural' : 'fixed'}
          onChange={(e) => onChange({ videoUseNatural: e.target.value === 'natural' })}
        >
          <option value="natural">Natural length</option>
          <option value="fixed">Fixed</option>
        </select>
        {!s.videoUseNatural && <Num value={s.videoDuration} label="Video length" onChange={(videoDuration) => onChange({ videoDuration })} />}
        {!s.videoUseNatural && <span className="muted">sec</span>}
      </label>
      <p className="hint">Per-item lengths on each card override these.</p>
    </div>
  )
}

export function musicTimingSummary(s: RenderSettings): string {
  const mode = LENGTH_MODES.find((m) => m.id === s.lengthMode)?.label ?? ''
  return [mode, s.loopAudio ? 'loop music' : null, s.audioFadeOut > 0 ? `fade ${secs(s.audioFadeOut)}` : 'no fade'].filter(Boolean).join(' · ')
}

export function MusicTimingFields({ settings: s, onChange }: Props): React.JSX.Element {
  return (
    <div className="settings">
      <div className="segmented" role="group" aria-label="Video length">
        {LENGTH_MODES.map((m) => (
          <button key={m.id} className={s.lengthMode === m.id ? 'active' : ''} aria-pressed={s.lengthMode === m.id} onClick={() => onChange({ lengthMode: m.id })}>
            {m.label}
          </button>
        ))}
      </div>
      <p className="hint">{LENGTH_MODES.find((m) => m.id === s.lengthMode)?.hint}</p>
      <label className="check">
        <input type="checkbox" checked={s.loopAudio} onChange={(e) => onChange({ loopAudio: e.target.checked })} />
        Loop music if it's shorter than the video
      </label>
      <label className="field">
        <span>Music fade-out</span>
        <Num value={s.audioFadeOut} min={0} onChange={(audioFadeOut) => onChange({ audioFadeOut })} />
        <span className="muted">sec</span>
      </label>
    </div>
  )
}

export function filterSummary(s: RenderSettings): string {
  const f = projectEffects(s).filter
  const one = scopeFilter(f)
  if (one) return one === 'none' ? 'No filter' : FILTER_LABELS[one]
  return `Alternating (${f.value?.options.length ?? 0})`
}

export function FilterFields({ settings: s, onChange }: Props): React.JSX.Element {
  const scoped = projectEffects(s).filter
  const one = scopeFilter(scoped)
  const list = one ? s.alternateFilters : (scoped.value?.options.map((o) => o[0]?.name ?? 'none') ?? [])
  const set = (filter: Scoped<FilterRule>): void => onChange({ effects: { ...(s.effects ?? {}), filter } })
  const cycle = (names: FilterName[]): Scoped<FilterRule> => ({ mode: 'override', value: { pick: 'cycle', options: names.map((name) => [{ name }]) } })
  return (
    <div className="settings">
      <select aria-label="Filter" value={one ?? 'alternate'} onChange={(e) => set(e.target.value === 'alternate' ? cycle(list.length ? list : ['colorBoost']) : filterScope(e.target.value as FilterName))}>
        {(Object.keys(FILTER_LABELS) as FilterName[]).map((f) => (
          <option key={f} value={f}>
            {f === 'none' ? 'None' : `${FILTER_LABELS[f]} (whole video)`}
          </option>
        ))}
        <option value="alternate">Alternate filters per clip</option>
      </select>
      {!one && (
        <div className="checks">
          {(Object.keys(FILTER_LABELS) as FilterName[]).map((f) => (
            <label key={f} className="check">
              <input
                type="checkbox"
                checked={list.includes(f)}
                onChange={(e) => {
                  const next = e.target.checked ? (Object.keys(FILTER_LABELS) as FilterName[]).filter((x) => x === f || list.includes(x)) : list.filter((x) => x !== f)
                  set(next.length ? cycle(next) : filterScope('none'))
                }}
              />
              {FILTER_LABELS[f]}
            </label>
          ))}
        </div>
      )}
    </div>
  )
}

export function outputSummary(s: RenderSettings): string {
  const res = RESOLUTIONS.find((r) => r.id === s.resolution)?.label ?? s.resolution
  return `${res} · ${s.fps} fps · ${QUALITY_LABELS[s.quality ?? 'standard']}`
}

export function OutputFields({ settings: s, onChange }: Props): React.JSX.Element {
  return (
    <div className="settings">
      <label className="field">
        <span>Size</span>
        <select value={s.resolution} onChange={(e) => onChange({ resolution: e.target.value as Resolution })}>
          {RESOLUTIONS.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>FPS</span>
        <select value={s.fps} onChange={(e) => onChange({ fps: Number(e.target.value) })}>
          {[24, 25, 30, 60].map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </label>
      <label className="field" title="Mapped to matching settings for each encoder. CPU and GPU encoders can produce different quality and file sizes.">
        <span>Quality</span>
        <select value={s.quality ?? 'standard'} onChange={(e) => onChange({ quality: e.target.value as OutputQuality })}>
          {(Object.keys(QUALITY_LABELS) as OutputQuality[]).map((q) => (
            <option key={q} value={q}>
              {QUALITY_LABELS[q]}
            </option>
          ))}
        </select>
      </label>
      <p className="hint">CPU and GPU encoders can produce different quality and file sizes. Framing (Fit, Fill, Adaptive) is under Layout and panels.</p>
    </div>
  )
}

export function batchSummary(s: RenderSettings): string {
  return s.batchCount > 1 ? `${s.batchCount} videos${s.shuffleEachRender ? ', each shuffled' : ''}` : 'One video'
}

export function BatchFields({ settings: s, onChange }: Props): React.JSX.Element {
  return (
    <div className="settings">
      <label className="field">
        <span>Videos to make</span>
        <Num value={s.batchCount} min={1} step={1} onChange={(n) => onChange({ batchCount: Math.round(n) })} />
      </label>
      <label className="check">
        <input type="checkbox" checked={s.shuffleEachRender} onChange={(e) => onChange({ shuffleEachRender: e.target.checked })} />
        Randomize order for videos after the first
      </label>
      <p className="hint">The first video matches the preview. The others use their own seed, so exporting again gives the same videos.</p>
    </div>
  )
}
