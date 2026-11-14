import { useMemo, useState } from 'react'
import {
  DEFAULT_STRIP_SETTINGS,
  STRIP_SILENCE_LABS_ID,
  planStripSilenceCommand,
  previewStripSilence,
  sanitizeStripSettings,
  type ClipPeaksInput,
  type StripSilenceSettings
} from '../../../../shared/music/stripSilence'
import type { MusicCommand } from '../../../../shared/music/model'
import { Button, Dialog, Slider } from '../../ui'
import { labsFlagEnabled } from '../LabsSettingsSection'

export { STRIP_SILENCE_LABS_ID }

export interface StripSilenceDialogProps {
  /** Selected clips with already-decoded peaks (or analysis). */
  inputs: readonly ClipPeaksInput[]
  onClose: () => void
  /** One undo step: the batch from planStripSilenceCommand. */
  onApply: (command: MusicCommand) => void
  /** Test / harness override; production uses Labs localStorage. */
  labsEnabled?: boolean
  newId?: () => string
}

function formatDb(v: number): string {
  return `${v} dB`
}

function formatMs(samples: number, sampleRate: number): string {
  const ms = sampleRate > 0 ? (samples * 1000) / sampleRate : 0
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s`
  return `${Math.round(ms)} ms`
}

let idSeq = 0
function defaultNewId(): string {
  idSeq += 1
  return `ss-${Date.now().toString(36)}-${idSeq}`
}

/**
 * Labs Strip silence dialog: threshold / min length / pad / fade with a live
 * preview of kept regions. Shared ui/ only. Returns null when Labs is off.
 * Arrangement opens this from the clip context menu and Ctrl K (`labs.stripSilence`).
 */
export function StripSilenceDialog({
  inputs,
  onClose,
  onApply,
  labsEnabled,
  newId = defaultNewId
}: StripSilenceDialogProps): React.JSX.Element | null {
  const enabled = labsEnabled ?? labsFlagEnabled(STRIP_SILENCE_LABS_ID)
  const [settings, setSettings] = useState<StripSilenceSettings>(() => ({ ...DEFAULT_STRIP_SETTINGS }))

  const sampleRate = 48000
  const preview = useMemo(() => previewStripSilence(inputs, settings), [inputs, settings])
  const command = useMemo(() => planStripSilenceCommand(inputs, settings, newId), [inputs, settings, newId])

  if (!enabled) return null

  const totalRegions = preview.reduce((n, r) => n + r.regionCount, 0)
  const totalRemoved = preview.reduce((n, r) => n + r.removedSamples, 0)
  const blocked = preview.find((r) => r.reason)
  const canApply = !!command && !blocked

  const set = (patch: Partial<StripSilenceSettings>): void => {
    setSettings((prev) => sanitizeStripSettings({ ...prev, ...patch }))
  }

  return (
    <Dialog
      title="Strip silence"
      onClose={onClose}
      size="M"
      className="strip-silence-dialog"
      actions={
        <>
          <Button onClick={onClose} data-testid="strip-silence-cancel">
            Cancel
          </Button>
          <Button
            kind="primary"
            disabled={!canApply}
            data-testid="strip-silence-apply"
            onClick={() => {
              if (!command) return
              onApply(command)
              onClose()
            }}
          >
            Apply
          </Button>
        </>
      }
    >
      <div
        data-testid="strip-silence-body"
        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2, 8px)' }}
      >
        <p className="hint" style={{ margin: 0 }}>
          Split selected audio clips at silent regions. One undo step. Source files stay unchanged.
        </p>
        <Slider
          label="Threshold"
          value={settings.thresholdDb}
          min={-96}
          max={0}
          step={1}
          reset={DEFAULT_STRIP_SETTINGS.thresholdDb}
          format={formatDb}
          onChange={(v) => set({ thresholdDb: v })}
        />
        <Slider
          label="Min silence"
          value={settings.minSilenceSamples}
          min={sampleRate / 100}
          max={sampleRate * 5}
          step={sampleRate / 100}
          reset={DEFAULT_STRIP_SETTINGS.minSilenceSamples}
          format={(v) => formatMs(v, sampleRate)}
          onChange={(v) => set({ minSilenceSamples: Math.round(v) })}
        />
        <Slider
          label="Pre-roll"
          value={settings.prePadSamples}
          min={0}
          max={sampleRate}
          step={sampleRate / 200}
          reset={DEFAULT_STRIP_SETTINGS.prePadSamples}
          format={(v) => formatMs(v, sampleRate)}
          onChange={(v) => set({ prePadSamples: Math.round(v) })}
        />
        <Slider
          label="Post-roll"
          value={settings.postPadSamples}
          min={0}
          max={sampleRate}
          step={sampleRate / 200}
          reset={DEFAULT_STRIP_SETTINGS.postPadSamples}
          format={(v) => formatMs(v, sampleRate)}
          onChange={(v) => set({ postPadSamples: Math.round(v) })}
        />
        <Slider
          label="Fade"
          value={settings.fadeSamples}
          min={0}
          max={sampleRate / 2}
          step={sampleRate / 500}
          reset={DEFAULT_STRIP_SETTINGS.fadeSamples}
          format={(v) => formatMs(v, sampleRate)}
          onChange={(v) => set({ fadeSamples: Math.round(v) })}
        />
        <div data-testid="strip-silence-preview" role="status" style={{ font: 'var(--font-ui-small, 0.75rem/1.35 system-ui, sans-serif)' }}>
          {inputs.length === 0 ? (
            <p style={{ margin: 0 }}>Select one or more audio clips.</p>
          ) : blocked ? (
            <p style={{ margin: 0 }} role="alert">
              {blocked.clipId}: {blocked.reason}
            </p>
          ) : (
            <p style={{ margin: 0 }}>
              {inputs.length} clip{inputs.length === 1 ? '' : 's'} → {totalRegions} kept region
              {totalRegions === 1 ? '' : 's'}; remove {formatMs(totalRemoved, sampleRate)}
              {!canApply ? ' (nothing to change)' : ''}
            </p>
          )}
          {preview.length > 1 && (
            <ul style={{ margin: 'var(--space-1, 4px) 0 0', paddingLeft: '1.25rem' }}>
              {preview.map((row) => (
                <li key={row.clipId}>
                  {row.clipId}: {row.reason ?? `${row.regionCount} regions, −${formatMs(row.removedSamples, sampleRate)}`}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Dialog>
  )
}
