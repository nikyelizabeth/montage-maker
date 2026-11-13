import { useMemo, useState } from 'react'
import type { AnalysisData } from '../../../../shared/music/analysis'
import {
  BEAT_MAPPING_LABS_ID,
  buildTempoMapFromMarkers,
  removeBeatMarker,
  suggestMarkersFromAnalysis,
  upsertBeatMarker,
  type BeatMarker,
  type BeatMapSig
} from '../../../../shared/music/beatMap'
import type { TempoEvent } from '../../../../shared/music/timebase'
import { Button, TextField } from '../../ui'
import { labsFlagEnabled } from '../LabsSettingsSection'
import './beatMapPanel.css'

export { BEAT_MAPPING_LABS_ID }

function newMarkerId(markers: readonly BeatMarker[]): string {
  let n = markers.length + 1
  const ids = new Set(markers.map((m) => m.id))
  while (ids.has(`bm-${n}`)) n++
  return `bm-${n}`
}

function nextBar(markers: readonly BeatMarker[]): number {
  let max = 0
  for (const m of markers) if (m.bar > max) max = m.bar
  return max + 1
}

function nextSample(markers: readonly BeatMarker[], sampleRate: number): number {
  let max = 0
  for (const m of markers) if (m.sample > max) max = m.sample
  // Default one bar later at 120 bpm 4/4.
  return max + Math.round((4 * 60 * sampleRate) / 120)
}

export interface BeatMapPanelProps {
  sampleRate: number
  /** Constant meter for Phase 1 (arrangement sig wiring later). */
  sig?: BeatMapSig
  /** Optional analysis for Suggest from beats. */
  analysis?: Pick<AnalysisData, 'beats' | 'onsets'> | null
  /**
   * Called when the user applies a valid tempo map. Parent owns project undo
   * (one step). Arrangement ruler mount is a later lane A task.
   */
  onApply?: (tempo: TempoEvent[], markers: readonly BeatMarker[]) => void
}

/**
 * Labs Beat mapping panel (shared ui/ only). Edit bar markers, preview the step
 * tempo map that keeps audio samples in place, apply via callback.
 */
export function BeatMapPanel({ sampleRate, sig = { num: 4, den: 4 }, analysis, onApply }: BeatMapPanelProps): React.JSX.Element | null {
  const labsOn = labsFlagEnabled(BEAT_MAPPING_LABS_ID)
  const [markers, setMarkers] = useState<BeatMarker[]>([{ id: 'bm-1', sample: 0, bar: 1 }])
  const [draftBar, setDraftBar] = useState('')
  const [draftSample, setDraftSample] = useState('')
  const [note, setNote] = useState('')

  const built = useMemo(() => buildTempoMapFromMarkers(markers, sampleRate, sig), [markers, sampleRate, sig])

  if (!labsOn) return null

  const addMarker = (): void => {
    const bar = draftBar.trim() === '' ? nextBar(markers) : Math.round(Number(draftBar))
    const sample = draftSample.trim() === '' ? nextSample(markers, sampleRate) : Math.round(Number(draftSample))
    if (!Number.isFinite(bar) || bar < 1 || !Number.isFinite(sample) || sample < 0) {
      setNote('Bar must be ≥ 1 and sample ≥ 0.')
      return
    }
    setMarkers((prev) => upsertBeatMarker(prev, { id: newMarkerId(prev), sample, bar }))
    setDraftBar('')
    setDraftSample('')
    setNote('')
  }

  const suggest = (): void => {
    const next = suggestMarkersFromAnalysis(analysis, { beatsPerBar: sig.num, barsPerMarker: 1 })
    if (next.length < 2) {
      setNote('No analysis beats or onsets to suggest from.')
      return
    }
    setMarkers(next)
    setNote(`Suggested ${next.length} markers from analysis.`)
  }

  const apply = (): void => {
    if (!built.ok) {
      setNote(built.reason)
      return
    }
    onApply?.(built.tempo, markers)
    setNote(`Tempo map ready (${built.tempo.length} event${built.tempo.length === 1 ? '' : 's'}). Audio stays at absolute samples.`)
  }

  return (
    <section className="beat-map-panel" data-testid="beat-map-panel" role="group" aria-label="Beat mapping">
      <h4 className="beat-map-panel__title">Beat mapping</h4>
      <p className="beat-map-panel__status">
        Place bar downbeats on free-time audio. The grid and MIDI follow; audio keeps its sample positions.
      </p>

      <ul className="beat-map-panel__list" data-testid="beat-map-marker-list">
        {markers.map((m) => (
          <li key={m.id} className="beat-map-panel__row" data-testid={`beat-map-row-${m.id}`}>
            <TextField
              label="Bar"
              type="number"
              min={1}
              step={1}
              value={String(m.bar)}
              data-testid={`beat-map-bar-${m.id}`}
              onChange={(v) => {
                const bar = Math.round(Number(v))
                if (!Number.isFinite(bar) || bar < 1) return
                setMarkers((prev) => upsertBeatMarker(prev, { ...m, bar }))
              }}
            />
            <TextField
              label="Sample"
              type="number"
              min={0}
              step={1}
              value={String(m.sample)}
              data-testid={`beat-map-sample-${m.id}`}
              onChange={(v) => {
                const sample = Math.round(Number(v))
                if (!Number.isFinite(sample) || sample < 0) return
                setMarkers((prev) => upsertBeatMarker(prev, { ...m, sample }))
              }}
            />
            <Button
              kind="ghost"
              data-testid={`beat-map-remove-${m.id}`}
              aria-label={`Remove marker bar ${m.bar}`}
              disabled={markers.length <= 1}
              onClick={() => setMarkers((prev) => removeBeatMarker(prev, m.id))}
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>

      <div className="beat-map-panel__row">
        <TextField
          label="New bar"
          type="number"
          min={1}
          step={1}
          value={draftBar}
          placeholder={String(nextBar(markers))}
          data-testid="beat-map-draft-bar"
          onChange={setDraftBar}
        />
        <TextField
          label="New sample"
          type="number"
          min={0}
          step={1}
          value={draftSample}
          placeholder={String(nextSample(markers, sampleRate))}
          data-testid="beat-map-draft-sample"
          onChange={setDraftSample}
        />
        <Button kind="secondary" data-testid="beat-map-add" onClick={addMarker}>
          Add marker
        </Button>
      </div>

      <div className="beat-map-panel__actions">
        <Button kind="secondary" data-testid="beat-map-suggest" onClick={suggest} disabled={!analysis}>
          Suggest from beats
        </Button>
        <Button kind="primary" data-testid="beat-map-apply" onClick={apply} disabled={!built.ok}>
          Apply tempo map
        </Button>
      </div>

      {built.ok ? (
        <ul className="beat-map-panel__tempo" data-testid="beat-map-tempo-preview" aria-label="Tempo preview">
          {built.tempo.map((e) => (
            <li key={e.tick}>
              <span>Tick {e.tick}</span>
              <span>{e.bpm.toFixed(2)} bpm</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="beat-map-panel__status is-error" role="status" data-testid="beat-map-error">
          {built.reason}
        </p>
      )}
      {note ? (
        <p className="beat-map-panel__status" role="status" data-testid="beat-map-note">
          {note}
        </p>
      ) : null}
    </section>
  )
}
