import {
  FILTER_LABELS,
  type FilterMode,
  type FilterName,
  type FitMode,
  type LengthMode,
  type RenderSettings,
  type Resolution
} from '../../../shared/types'
import { QUALITY_LABELS, type OutputQuality } from '../../../shared/perf'

interface Props {
  settings: RenderSettings
  onChange: (patch: Partial<RenderSettings>) => void
}

const LENGTH_MODES: { id: LengthMode; label: string; hint: string }[] = [
  { id: 'media', label: 'Match media', hint: 'Video ends when the media ends; music fades out there.' },
  { id: 'audio', label: 'Fit to music', hint: 'Every item is stretched or shortened so the video ends with the music.' },
  { id: 'loopMedia', label: 'Loop media', hint: 'Media repeats until the music ends.' }
]

function Num({
  value,
  onChange,
  min = 0.1,
  step = 0.5,
  disabled
}: {
  value: number
  onChange: (n: number) => void
  min?: number
  step?: number
  disabled?: boolean
}): React.JSX.Element {
  return (
    <input
      type="number"
      value={value}
      min={min}
      step={step}
      disabled={disabled}
      onChange={(e) => {
        const n = Number(e.target.value)
        if (isFinite(n) && n >= min) onChange(n)
      }}
    />
  )
}

export function SettingsPanel({ settings: s, onChange }: Props): React.JSX.Element {
  return (
    <div className="panel settings">
      <h3>Item length</h3>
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
            <Num value={s.gifMinDuration} min={0} onChange={(gifMinDuration) => onChange({ gifMinDuration })} />
          </>
        ) : (
          <Num value={s.gifDuration} onChange={(gifDuration) => onChange({ gifDuration })} />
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
        {!s.videoUseNatural && <Num value={s.videoDuration} onChange={(videoDuration) => onChange({ videoDuration })} />}
        {!s.videoUseNatural && <span className="muted">sec</span>}
      </label>
      <p className="hint">Per-item lengths on each card override these.</p>

      <h3>Video length</h3>
      <div className="segmented">
        {LENGTH_MODES.map((m) => (
          <button key={m.id} className={s.lengthMode === m.id ? 'active' : ''} onClick={() => onChange({ lengthMode: m.id })}>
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

      <h3>Filter</h3>
      <select value={s.filterMode} onChange={(e) => onChange({ filterMode: e.target.value as FilterMode })}>
        {(Object.keys(FILTER_LABELS) as FilterName[]).map((f) => (
          <option key={f} value={f}>
            {f === 'none' ? 'None' : `${FILTER_LABELS[f]} (whole video)`}
          </option>
        ))}
        <option value="alternate">Alternate filters per frame</option>
      </select>
      {s.filterMode === 'alternate' && (
        <div className="checks">
          {(Object.keys(FILTER_LABELS) as FilterName[]).map((f) => (
            <label key={f} className="check">
              <input
                type="checkbox"
                checked={s.alternateFilters.includes(f)}
                onChange={(e) =>
                  onChange({
                    alternateFilters: e.target.checked
                      ? (Object.keys(FILTER_LABELS) as FilterName[]).filter((x) => x === f || s.alternateFilters.includes(x))
                      : s.alternateFilters.filter((x) => x !== f)
                  })
                }
              />
              {FILTER_LABELS[f]}
            </label>
          ))}
        </div>
      )}

      <h3>Output</h3>
      <label className="field">
        <span>Size</span>
        <select value={s.resolution} onChange={(e) => onChange({ resolution: e.target.value as Resolution })}>
          <option value="1920x1080">1080p landscape</option>
          <option value="1280x720">720p landscape</option>
          <option value="3840x2160">4K landscape</option>
          <option value="1080x1920">1080p vertical</option>
          <option value="1080x1080">Square</option>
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
      <p className="hint">CPU and GPU encoders can produce different quality and file sizes.</p>
      <label className="field">
        <span>Fit</span>
        <select value={s.fitMode} onChange={(e) => onChange({ fitMode: e.target.value as FitMode })}>
          <option value="contain">Fit whole image (black bars)</option>
          <option value="cover">Fill frame (crop)</option>
        </select>
      </label>

      <h3>Batch</h3>
      <label className="field">
        <span>Videos to make</span>
        <Num value={s.batchCount} min={1} step={1} onChange={(n) => onChange({ batchCount: Math.round(n) })} />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={s.shuffleEachRender}
          onChange={(e) => onChange({ shuffleEachRender: e.target.checked })}
        />
        Randomize order for each video
      </label>
    </div>
  )
}
