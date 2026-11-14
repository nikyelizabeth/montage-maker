import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Button, Dialog, TextField } from '../../ui'
import { parseSpotTime, planSpotMove } from '../../../../shared/music/editMode'
import { musicCommand } from '../../store/musicEdits'

/**
 * Spot edit: place the selected clip's timeline start at an entered time.
 * Own Mirage dialog (not a third-party chrome copy). One undo step on Apply.
 */
export function ArrangementSpotDialog({
  clipId,
  sampleRate,
  samplesPerBeat,
  initialSample,
  onClose
}: {
  clipId: string
  sampleRate: number
  samplesPerBeat?: number
  /** Prefill: current playhead or clip start, as samples. */
  initialSample: number
  onClose: () => void
}): React.JSX.Element {
  return createPortal(
    <ArrangementSpotDialogBody
      clipId={clipId}
      sampleRate={sampleRate}
      samplesPerBeat={samplesPerBeat}
      initialSample={initialSample}
      onClose={onClose}
    />,
    document.body
  )
}

function ArrangementSpotDialogBody({
  clipId,
  sampleRate,
  samplesPerBeat,
  initialSample,
  onClose
}: {
  clipId: string
  sampleRate: number
  samplesPerBeat?: number
  initialSample: number
  onClose: () => void
}): React.JSX.Element {
  const [text, setText] = useState(() => formatSpotPrefill(initialSample, sampleRate))
  const [error, setError] = useState<string | null>(null)

  const apply = (): void => {
    const sample = parseSpotTime(text, sampleRate, samplesPerBeat)
    if (sample == null) {
      setError('Enter seconds (1.5s), mm:ss, bar.beat, or a sample count.')
      return
    }
    const err = musicCommand(planSpotMove(clipId, sample))
    if (err) {
      setError(err)
      return
    }
    onClose()
  }

  return (
    <Dialog
      title="Spot clip"
      onClose={onClose}
      size="S"
      actions={
        <>
          <Button data-testid="arr-spot-cancel" onClick={onClose}>
            Cancel
          </Button>
          <Button kind="primary" data-testid="arr-spot-apply" onClick={apply}>
            Spot
          </Button>
        </>
      }
    >
      <div data-testid="arr-spot-dialog">
        <p className="arr-hint">Place the clip start at this time. Formats: seconds, mm:ss, bar.beat, or samples.</p>
        <TextField
          label="Start time"
          value={text}
          onChange={(v) => {
            setText(v)
            setError(null)
          }}
          data-testid="arr-spot-time"
          error={error ?? undefined}
          autoFocus
        />
      </div>
    </Dialog>
  )
}

function formatSpotPrefill(sample: number, sr: number): string {
  const sec = Math.max(0, sample) / sr
  if (sec >= 60) {
    const m = Math.floor(sec / 60)
    const s = sec - m * 60
    return `${m}:${s.toFixed(s % 1 ? 2 : 0).padStart(2, '0')}`
  }
  return `${sec % 1 ? sec.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') : sec}s`
}
