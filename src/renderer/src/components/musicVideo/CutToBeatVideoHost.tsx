/**
 * Video studio entry for Cut to beat (R14-cut-beat-K7-ui2 cp5): when the Video timeline has a soundtrack song,
 * Ctrl K / Edit › Trim / the clip context menu open the same dialog; beats come from the library analysis
 * (detector + library.beatsUndo overlay via effectiveMusic), memory-only for protected media.
 */
import React, { useEffect, useState } from 'react'
import { useMvCommands } from './useMvCommands'
import { Button, Dialog, Select } from '../../ui'
import { DEFAULT_CUT_TO_BEAT, NO_BEATS_REASON, runCutToBeat, type CutToBeatSettings } from '../../store/musicVideo/cutToBeatRun'
import { placedMusic } from '../../store/music'
import { useProjectState } from '../../store/project'
import { storedMusic } from '../../store/musicAnalysis'

const NO_SONG = 'Add a song to the soundtrack and analyse it (Detect tempo) first.'
const STEP_OPTIONS = [
  { value: '1', label: 'Every beat' },
  { value: '2', label: 'Every 2 beats' },
  { value: '4', label: 'Every 4 beats' },
  { value: 'bar', label: 'Every bar' }
]
const STRENGTH_OPTIONS = [
  { value: '1', label: 'All the way' },
  { value: '0.5', label: 'Halfway' },
  { value: '0.25', label: 'A quarter' }
]
const TOLERANCE_OPTIONS = [
  { value: '0', label: 'No limit' },
  { value: '0.1', label: '0.1 s' },
  { value: '0.25', label: '0.25 s' },
  { value: '0.5', label: '0.5 s' }
]

export function CutToBeatVideoHost(): React.JSX.Element {
  const { project } = useProjectState()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [cutSet, setCutSet] = useState<CutToBeatSettings>(DEFAULT_CUT_TO_BEAT)
  const [beats, setBeats] = useState<number[]>([])
  const [perBar, setPerBar] = useState(4)
  const [reason, setReason] = useState(NO_SONG)

  useEffect(() => {
    let cancelled = false
    const placed = placedMusic(project)
    if (!placed.length) {
      setBeats([])
      setReason(NO_SONG)
      return
    }
    const track = project.audio.find((t) => t.id === placed[0]!.clip.sourceId)
    const libId = track?.assetId
    if (!libId) {
      setBeats([])
      setReason(NO_SONG)
      return
    }
    setReason('Reading the song’s beats…')
    void storedMusic(libId).then((eff) => {
      if (cancelled) return
      if (!eff?.beats?.length) {
        setBeats([])
        setReason('No beats: analyse the soundtrack song first (Detect tempo).')
        return
      }
      const sr = eff.sampleRate || 48000
      setBeats(eff.beats.map((s) => s / sr))
      setPerBar(Math.max(1, eff.beatsPerBar || 4))
      setReason('')
    })
    return () => {
      cancelled = true
    }
  }, [project])

  useMvCommands(true, {
    'combined.cutToBeat': {
      run: () => (beats.length ? setOpen(true) : setNote(reason || NO_BEATS_REASON))
    }
  })

  useEffect(() => {
    if (!note) return
    const t = window.setTimeout(() => setNote(''), 8000)
    return () => window.clearTimeout(t)
  }, [note])

  return (
    <>
      {note ? (
        <div className="mv-assist-note" data-testid="mv-assist-note" title={note} role="status">
          {note}
        </div>
      ) : null}
      {open ? (
        <Dialog
          title="Cut to beat"
          size="S"
          onClose={() => setOpen(false)}
          actions={
            <>
              <Button kind="secondary" data-testid="mv-cutbeat-cancel" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                kind="primary"
                data-primary
                data-testid="mv-cutbeat-apply"
                disabled={!beats.length}
                title="Move the cuts you already have onto the detected song beats; lengths stay the same (Ctrl+Z undoes it)"
                onClick={() => {
                  setOpen(false)
                  setNote(runCutToBeat(cutSet, beats, perBar))
                }}
              >
                Cut to beat
              </Button>
            </>
          }
        >
          <div className="mv-cutbeat" data-testid="mv-cut-to-beat-panel">
            <Select
              label="Snap to"
              testId="mv-cutbeat-step"
              value={String(cutSet.step)}
              options={STEP_OPTIONS}
              onChange={(s) => setCutSet({ ...cutSet, step: s === 'bar' ? 'bar' : (Number(s) as 1 | 2 | 4) })}
            />
            <Select
              label="How far"
              title="How far each cut moves toward the nearest beat"
              testId="mv-cutbeat-strength"
              value={String(cutSet.strength)}
              options={STRENGTH_OPTIONS}
              onChange={(s) => setCutSet({ ...cutSet, strength: Number(s) })}
            />
            <Select
              label="At most"
              testId="mv-cutbeat-tolerance"
              value={String(cutSet.tolerance)}
              options={TOLERANCE_OPTIONS}
              onChange={(s) => setCutSet({ ...cutSet, tolerance: Number(s) })}
            />
            <Select
              label="Scenes"
              testId="mv-cutbeat-scope"
              value={cutSet.scope}
              options={[
                { value: 'all', label: 'All scenes' },
                { value: 'selection', label: 'Selected scenes' }
              ]}
              onChange={(scope) => setCutSet({ ...cutSet, scope })}
            />
          </div>
        </Dialog>
      ) : null}
    </>
  )
}
