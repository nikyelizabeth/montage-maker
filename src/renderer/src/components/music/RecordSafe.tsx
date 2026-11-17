/**
 * Record-safe and record-on-signal (1.6.14). Labs-gated track inspector controls.
 * One switch / number commit = one undo. Does not touch the audio thread.
 */
import type { MusicTrack } from '../../../../shared/music/model'
import {
  DEFAULT_RECORD_ON_SIGNAL,
  DEFAULT_SIGNAL_PREROLL_SAMPLES,
  DEFAULT_SIGNAL_THRESHOLD_DB,
  MAX_SIGNAL_PREROLL_SAMPLES,
  MAX_SIGNAL_THRESHOLD_DB,
  MIN_SIGNAL_THRESHOLD_DB,
  sanitizeRecordOnSignal
} from '../../../../shared/music/recordSafe'
import { Button } from '../../ui/Button'
import { TextField } from '../../ui/Fields'
import { Switch } from '../../ui/Toggle'
import { InspectorGroup } from '../InspectorGroup'
import { setTrackRecordOnSignal, setTrackRecordSafe } from '../../store/recordSafe'

const note = (err: string | null): void => {
  if (err) window.dispatchEvent(new CustomEvent('mm-notice', { detail: err }))
}

export function RecordSafeControls({ track }: { track: MusicTrack }): React.JSX.Element {
  const settings = sanitizeRecordOnSignal(track.recordOnSignal)
  const safe = track.recordSafe === true

  return (
    <InspectorGroup title="Record-safe" hint="Lock arming, or wait for input level before keeping audio" openFor={['audioTrack']}>
      <div className="inspector-fields" data-testid="record-safe">
        <Switch
          label="Record-safe"
          checked={safe}
          testId="record-safe-lock"
          title="When on, this track cannot be armed for recording"
          onChange={(on) => note(setTrackRecordSafe(track.id, on))}
        />
        <Switch
          label="Record on signal"
          checked={settings.enabled}
          testId="record-on-signal"
          title="When armed, keep audio only after the input crosses the threshold (with pre-roll)"
          onChange={(on) =>
            note(
              setTrackRecordOnSignal(track.id, {
                ...settings,
                enabled: on,
                thresholdDb: settings.thresholdDb || DEFAULT_SIGNAL_THRESHOLD_DB,
                preRollSamples: settings.preRollSamples || DEFAULT_SIGNAL_PREROLL_SAMPLES
              })
            )
          }
        />
        <TextField
          label="Threshold (dB)"
          type="number"
          step={1}
          min={MIN_SIGNAL_THRESHOLD_DB}
          max={MAX_SIGNAL_THRESHOLD_DB}
          data-testid="record-on-signal-threshold"
          disabled={!settings.enabled}
          value={String(settings.thresholdDb)}
          onChange={(t) => {
            const v = Number(t)
            if (t.trim() === '' || !Number.isFinite(v)) return
            note(setTrackRecordOnSignal(track.id, { ...settings, thresholdDb: v }))
          }}
        />
        <TextField
          label="Pre-roll (samples)"
          type="number"
          step={1}
          min={0}
          max={MAX_SIGNAL_PREROLL_SAMPLES}
          data-testid="record-on-signal-preroll"
          disabled={!settings.enabled}
          value={String(settings.preRollSamples)}
          onChange={(t) => {
            const v = Math.floor(Number(t))
            if (t.trim() === '' || !Number.isFinite(v)) return
            note(setTrackRecordOnSignal(track.id, { ...settings, preRollSamples: v }))
          }}
        />
        {settings.enabled && (
          <p className="muted" data-testid="record-on-signal-hint">
            Armed recording waits for the threshold, then keeps from threshold minus pre-roll.
          </p>
        )}
        {track.recordOnSignal && (
          <div className="inspector-actions">
            <Button
              kind="ghost"
              data-testid="record-on-signal-clear"
              onClick={() => note(setTrackRecordOnSignal(track.id, null))}
            >
              Clear signal settings
            </Button>
          </div>
        )}
        <p className="muted">
          Defaults: {DEFAULT_RECORD_ON_SIGNAL.thresholdDb} dB, {DEFAULT_RECORD_ON_SIGNAL.preRollSamples} samples pre-roll.
        </p>
      </div>
    </InspectorGroup>
  )
}
