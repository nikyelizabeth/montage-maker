import { useEffect, useMemo, useState } from 'react'
import type { AnalysisData } from '../../../../shared/music/analysis'
import {
  BEAT_MAPPING_LABS_ID,
  buildTempoMapFromMarkers,
  moveBeatMarker,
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

/** Arrangement ruler Alt-click places/moves a bar marker (detail.sample = absolute samples). */
export const BEAT_MAP_PLACE_EVENT = 'mm-beat-map-place'

/** Snap radius for moving an existing marker instead of adding (~100 ms). */
function placeMoveRadius(sampleRate: number): number {
  return Math.max(1, Math.round(sampleRate / 10))
}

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
   * (one step). Return a refusal string to keep the panel note; null/void = ok.
   */
  onApply?: (tempo: TempoEvent[], markers: readonly BeatMarker[]) => string | null | void
}

/**
 * Labs Beat mapping panel (shared ui/ only). Edit bar markers, preview the step
 * tempo map that keeps audio samples in place, apply via callback.
 */
export function BeatMapPanel({ sampleRate, sig = { num: 4, den: 4 }, analysis, onApply }: BeatMapPanelProps): React.JSX.Element | null {
  const [labsOn, setLabsOn] = useState(() => labsFlagEnabled(BEAT_MAPPING_LABS_ID))
  const [markers, setMarkers] = useState<BeatMarker[]>([{ id: 'bm-1', sample: 0, bar: 1 }])
  const [draftBar, setDraftBar] = useState('')
  const [draftSample, setDraftSample] = useState('')
  const [note, setNote] = useState('')

  const built = useMemo(() => buildTempoMapFromMarkers(markers, sampleRate, sig), [markers, sampleRate, sig])

  useEffect(() => {
    const sync = (): void => setLabsOn(labsFlagEnabled(BEAT_MAPPING_LABS_ID))
    sync()
    window.addEventListener('montage-labs-changed', sync)
    return () => window.removeEventListener('montage-labs-changed', sync)
  }, [])

  useEffect(() => {
    if (!labsOn) return
    const onPlace = (e: Event): void => {
      const sample = Math.round(Number((e as CustomEvent<{ sample?: number }>).detail?.sample))
      if (!Number.isFinite(sample) || sample < 0) return
      setMarkers((prev) => {
        // Keep bar 1 pinned at sample 0; never drag origin away.
        const near = prev.find((m) => m.bar !== 1 && Math.abs(m.sample - sample) <= placeMoveRadius(sampleRate))
        if (near) return moveBeatMarker(prev, near.id, sample)
        if (sample === 0) return upsertBeatMarker(prev, { id: prev.find((m) => m.bar === 1)?.id ?? 'bm-1', sample: 0, bar: 1 })
        return upsertBeatMarker(prev, { id: newMarkerId(prev), sample, bar: nextBar(prev) })
      })
      setNote(sample === 0 ? 'Bar 1 stays at sample 0.' : 'Marker placed from the arrangement ruler (Alt-click).')
    }
    window.addEventListener(BEAT_MAP_PLACE_EVENT, onPlace)
    return () => window.removeEventListener(BEAT_MAP_PLACE_EVENT, onPlace)
  }, [labsOn, sampleRate])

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
    const refused = onApply?.(built.tempo, markers)
    if (typeof refused === 'string' && refused) {
      setNote(refused)
      return
    }
    setNote(`Applied tempo map (${built.tempo.length} event${built.tempo.length === 1 ? '' : 's'}). Audio stays at absolute samples. Undo with Undo (Music).`)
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
