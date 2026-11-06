import { useEffect, useRef, useState } from 'react'
import { SAMPLE_RATES } from '../../../../shared/music/timebase'
import { availableTemplates, DEFAULT_TEMPLATE, MAX_BPM, MIN_BPM, normalizeStarterOptions, STARTER_DEFAULTS, type StarterOptions } from '../../../../shared/music/starter'

/**
 * The small first-run sheet of "New Music Project" (DAW-B6). Everything is prefilled, so one click on Create accepts the defaults;
 * Escape or Cancel leaves without creating anything. `sampleRate` is the one saved in the audio device setup, if there is one.
 */
export function NewMusicDialog(p: { sampleRate?: number; onCreate: (o: StarterOptions) => void; onCancel: () => void }): React.JSX.Element {
  const [template, setTemplate] = useState(DEFAULT_TEMPLATE)
  const [bpm, setBpm] = useState(String(STARTER_DEFAULTS.bpm))
  const [num, setNum] = useState(String(STARTER_DEFAULTS.num))
  const [den, setDen] = useState(String(STARTER_DEFAULTS.den))
  const [rate, setRate] = useState(p.sampleRate ?? STARTER_DEFAULTS.sampleRate)
  const create = useRef<HTMLButtonElement>(null)
  useEffect(() => create.current?.focus(), [])
  const accept = (): void => p.onCreate(normalizeStarterOptions({ template, bpm: Number(bpm), num: Number(num), den: Number(den), sampleRate: rate }))
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && p.onCancel()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="newmusic-title" data-testid="new-music-sheet">
        <h2 id="newmusic-title">New Music Project</h2>
        <p className="muted">Tempo and time signature can be changed later. The sample rate is fixed for this project.</p>
        <label className="field">
          <span>Start from</span>
          <select value={template} onChange={(e) => setTemplate(e.target.value)} data-testid="nm-template">
            {availableTemplates().map((t) => (
              <option key={t.id} value={t.id} title={t.hint}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Tempo (bpm)</span>
          <input type="number" min={MIN_BPM} max={MAX_BPM} value={bpm} onChange={(e) => setBpm(e.target.value)} data-testid="nm-bpm" />
        </label>
        <label className="field">
          <span>Time signature</span>
          <span>
            <input type="number" min={1} max={32} value={num} onChange={(e) => setNum(e.target.value)} style={{ width: 56 }} data-testid="nm-num" aria-label="Beats per bar" /> /{' '}
            <select value={den} onChange={(e) => setDen(e.target.value)} data-testid="nm-den" aria-label="Beat unit">
              {[2, 4, 8, 16].map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </span>
        </label>
        <label className="field">
          <span>Sample rate</span>
          <select value={rate} onChange={(e) => setRate(Number(e.target.value))} data-testid="nm-rate">
            {SAMPLE_RATES.map((r) => (
              <option key={r} value={r}>
                {r / 1000} kHz
              </option>
            ))}
          </select>
        </label>
        <div className="modal-actions">
          <button type="button" onClick={p.onCancel}>
            Cancel
          </button>
          <button type="button" className="primary" ref={create} onClick={accept} data-testid="nm-create">
            Create
          </button>
        </div>
      </div>
    </div>
  )
}
