/**
 * AU-quantize (MX-14) "Audio quantize": detects the hits (transients) in one audio clip from the analysis already stored for its
 * Library song, shows how far each would move to the beat grid, and applies the result as ONE undo step ("Audio quantize"). The clip
 * is cut into slices that overlap with a short crossfade; the original audio is never changed. Not "Transform notes" (MIDI).
 * Analysis is read through the Library IPC (sealed for protected items) and held only in this dialog's state.
 */
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button, Dialog, SegmentedControl, Slider } from '../../ui'
import { InfoTip } from '../InfoTip'
import { storedMusic } from '../../store/musicAnalysis'
import { libraryIdForRef } from '../../store/fitToLength'
import { musicCommand } from '../../store/musicEdits'
import { scopedUndoLabel, undoScope, getState } from '../../store/project'
import { TempoMap } from '../../../../shared/music/timebase'
import { detectTransients, planAudioQuantize, shiftMs } from '../../../../shared/music/audioQuantize'
import { TRANSFORM_GRIDS, type GrooveTemplate, type TransformGrid } from '../../../../shared/music/noteTransforms'
import type { MusicClip, MusicSection } from '../../../../shared/music/model'

export const AUDIO_QUANTIZE_LABEL = 'Audio quantize'

const GRIDS = (Object.keys(TRANSFORM_GRIDS) as TransformGrid[]).map((g) => ({ id: g, label: g }))
const GROOVES: Array<{ id: GrooveTemplate; label: string }> = [
  { id: 'straight', label: 'Straight' },
  { id: 'mpc', label: 'MPC' },
  { id: 'shuffle', label: 'Shuffle' },
  { id: 'dotted', label: 'Dotted' }
]

/** Why this clip cannot be audio-quantized, or null when it can. */
export function audioQuantizeRefusal(section: MusicSection | null | undefined, clipId: string): string | null {
  const clip = section?.tracks.flatMap((t) => t.clips ?? []).find((c) => c.id === clipId)
  if (!section || !clip) return 'That clip is no longer in the project.'
  if (clip.media.kind !== 'music') return 'Audio quantize works on audio clips.'
  if (clip.stretch !== undefined || clip.offline !== undefined) return 'Audio quantize works on plain clips. Remove the clip’s stretch or processing first.'
  const src = (section.sources ?? []).find((s) => s.id === clip.media.id)
  if (!libraryIdForRef(src?.ref)) return 'Audio quantize needs a clip whose sound comes from your Library, so its hits can be found.'
  return null
}

/** Signed milliseconds: "+12.5 ms" / "−20.0 ms". */
const msText = (v: number): string => `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v).toFixed(1)} ms`

export function AudioQuantizeDialog({ clipId, onClose }: { clipId: string; onClose: () => void }): React.JSX.Element {
  const section = (getState().project.music as MusicSection | undefined) ?? null
  const refusal = audioQuantizeRefusal(section, clipId)
  const clip = section?.tracks.flatMap((t) => t.clips ?? []).find((c) => c.id === clipId) as MusicClip | undefined
  const [onsets, setOnsets] = useState<number[] | null | undefined>(undefined) // undefined = loading, null = no analysis
  const [grid, setGrid] = useState<TransformGrid>('1/8')
  const [groove, setGroove] = useState<GrooveTemplate>('straight')
  const [strength, setStrength] = useState(100)
  const [status, setStatus] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (refusal || !section || !clip) return
    let live = true
    const src = (section.sources ?? []).find((s) => s.id === clip.media.id)
    const libraryId = libraryIdForRef(src?.ref)
    if (!libraryId) return
    void storedMusic(libraryId).then((m) => {
      if (!live) return
      setOnsets(m && m.onsets.length > 0 && m.sampleRate > 0 ? m.onsets.map((s) => s / m.sampleRate) : null)
    }).catch(() => live && setOnsets(null))
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clipId])

  const plan = useMemo(() => {
    if (!section || !clip || !onsets) return null
    const sr = section.sampleRate
    const tempo = new TempoMap({ tempo: section.tempoMap, sig: section.timeSigMap }, sr)
    const marks = detectTransients(onsets, clip, sr)
    return { marks, plan: planAudioQuantize(clip, marks, tempo, sr, { grid, groove, strength }, () => crypto.randomUUID()) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onsets, grid, groove, strength, section?.tempoMap, section?.timeSigMap, clip?.start, clip?.length, clip?.sourceStart])

  const sr = section?.sampleRate ?? 48000
  const moves = plan?.plan.slices.filter((s) => s.mark && s.shift !== 0) ?? []
  const canUndo = scopedUndoLabel('music') === AUDIO_QUANTIZE_LABEL

  const apply = (): void => {
    if (!plan?.plan.command) return
    const refused = musicCommand(plan.plan.command)
    if (refused) setStatus(`Not applied: ${refused}`)
    else {
      setDone(true)
      setStatus(`Aligned ${moves.length} hit${moves.length === 1 ? '' : 's'} as one step. Play to listen; Undo (or Ctrl+Z) takes it back.`)
    }
  }
  const undo = (): void => {
    if (undoScope('music')) {
      setDone(false)
      setStatus('Audio quantize undone.')
    }
  }

  const body = refusal ? (
    <p data-testid="audio-quantize-refused">{refusal}</p>
  ) : (
    <div className="audio-quantize" data-testid="audio-quantize">
      <SegmentedControl showLabel label="Grid" items={GRIDS} value={grid} onChange={(g) => setGrid(g as TransformGrid)} />
      <SegmentedControl showLabel label="Feel" items={GROOVES} value={groove} onChange={(g) => setGroove(g as GrooveTemplate)} />
      <Slider label="Strength" value={strength} min={0} max={100} step={5} reset={100} format={(v) => `${v}%`} onChange={setStrength} />
      {onsets === undefined ? (
        <p className="muted small" role="status" data-testid="audio-quantize-loading">Finding the hits…</p>
      ) : onsets === null ? (
        <p className="muted small" role="status" data-testid="audio-quantize-none">
          No hits are stored for this song yet. Analyse it in the Library (Music analysis), then open Audio quantize again.
        </p>
      ) : plan && plan.marks.length === 0 ? (
        <p className="muted small" role="status" data-testid="audio-quantize-none">No hits found inside this clip.</p>
      ) : plan ? (
        <>
          <p className="muted small" role="status" data-testid="audio-quantize-summary">
            {plan.marks.length} hit{plan.marks.length === 1 ? '' : 's'} found; {moves.length} would move
            {plan.plan.skipped.length > 0 ? `; ${plan.plan.skipped.length} left alone (${plan.plan.skipped[0]!.reason})` : ''}.
          </p>
          <ul className="mx-list" data-testid="audio-quantize-moves" aria-label="Hits that would move">
            {moves.slice(0, 12).map((s) => (
              <li key={s.index} data-testid={`audio-quantize-move-${s.index}`}>
                {((s.mark!.sourceSample - clip!.sourceStart) / sr).toFixed(2)} s · {msText(shiftMs(s, sr))}
              </li>
            ))}
            {moves.length > 12 ? <li className="muted">and {moves.length - 12} more</li> : null}
          </ul>
        </>
      ) : null}
      {status ? <p className="muted small" role="status" data-testid="audio-quantize-status">{status}</p> : null}
    </div>
  )

  return createPortal(
    <Dialog
      title="Audio quantize"
      size="S"
      icon="info"
      onClose={onClose}
      actions={
        <>
          {canUndo ? <Button data-testid="audio-quantize-undo" onClick={undo}>Undo</Button> : null}
          {!refusal ? (
            <Button data-testid="audio-quantize-apply" kind="primary" disabled={done || !plan?.plan.command} onClick={apply} title="Align the hits to the grid as one undo step">
              Apply
            </Button>
          ) : null}
          <Button onClick={onClose}>Close</Button>
        </>
      }
    >
      {!refusal ? (
        <p className="muted small">
          Moves the hits in this audio clip toward the beat grid. The clip is cut into slices with short crossfades; the original audio is not changed.{' '}
          <InfoTip topic="Audio quantize">Different from Transform notes, which tidies MIDI notes. Nothing changes until you press Apply, and Apply is one undo step.</InfoTip>
        </p>
      ) : null}
      {body}
    </Dialog>,
    document.body
  )
}
