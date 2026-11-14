import { useMemo, useState } from 'react'
import {
  CROSSFADE_EDITOR_LABS_ID,
  DEFAULT_CROSSFADE_SETTINGS,
  auditionCurves,
  planCrossfadeCommand,
  planCrossfadeForPair,
  sanitizeCrossfadeSettings,
  type CrossfadePairInput,
  type CrossfadeSettings,
  type CrossfadeShape,
  type CrossfadeSymmetry
} from '../../../../shared/music/crossfadeEditor'
import type { MusicCommand } from '../../../../shared/music/model'
import { Button, Dialog, SegmentedControl, Slider, Switch } from '../../ui'
import { labsFlagEnabled } from '../LabsSettingsSection'

export { CROSSFADE_EDITOR_LABS_ID }

export interface CrossfadeEditorProps {
  /** Outgoing + incoming clips (optional PCM for zero-crossing / click-free checks). */
  pair: CrossfadePairInput | null
  onClose: () => void
  /** One undo step: the batch from planCrossfadeCommand. */
  onApply: (command: MusicCommand) => void
  /**
   * Optional audition hook (wire task). Receives shape curves for the planned
   * window — no audio is played here.
   */
  onAudition?: (info: {
    settings: CrossfadeSettings
    out: Float64Array
    inn: Float64Array
    windowSamples: number
  }) => void
  /** Test / harness override; production uses Labs localStorage. */
  labsEnabled?: boolean
}

function formatMs(samples: number, sampleRate: number): string {
  const ms = sampleRate > 0 ? (samples * 1000) / sampleRate : 0
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s`
  return `${Math.round(ms)} ms`
}

/**
 * Labs Crossfade editor dialog: shape, length, symmetric/asymmetric, equal
 * power/gain (linear), zero-crossing snap option, audition callback.
 * Shared ui/ only. Returns null when Labs is off.
 * Arrangement opens this from the clip context menu and Ctrl K (`labs.crossfadeEditor`).
 */
export function CrossfadeEditor({
  pair,
  onClose,
  onApply,
  onAudition,
  labsEnabled
}: CrossfadeEditorProps): React.JSX.Element | null {
  const enabled = labsEnabled ?? labsFlagEnabled(CROSSFADE_EDITOR_LABS_ID)
  const [settings, setSettings] = useState<CrossfadeSettings>(() => ({ ...DEFAULT_CROSSFADE_SETTINGS }))

  const sampleRate = 48000
  const plan = useMemo(() => (pair ? planCrossfadeForPair(pair, settings) : null), [pair, settings])
  const command = useMemo(() => (pair ? planCrossfadeCommand(pair, settings) : null), [pair, settings])
  const curves = useMemo(() => {
    const win = plan && plan.ok ? plan.windowSamples : settings.lengthSamples
    return auditionCurves(settings.shape, win)
  }, [plan, settings.lengthSamples, settings.shape])

  if (!enabled) return null

  const canApply = !!command && !!plan && plan.ok
  const set = (patch: Partial<CrossfadeSettings>): void => {
    setSettings((prev) => sanitizeCrossfadeSettings({ ...prev, ...patch }))
  }

  return (
    <Dialog
      title="Crossfade"
      onClose={onClose}
      size="M"
      className="crossfade-editor-dialog"
      actions={
        <>
          <Button onClick={onClose} data-testid="crossfade-cancel">
            Cancel
          </Button>
          <Button
            data-testid="crossfade-audition"
            disabled={!onAudition || !(plan && plan.ok)}
            title={onAudition ? 'Preview the crossfade curve' : 'Audition not available'}
            onClick={() => {
              if (!onAudition || !plan || !plan.ok) return
              onAudition({
                settings,
                out: curves.out,
                inn: curves.inn,
                windowSamples: plan.windowSamples
              })
            }}
          >
            Audition
          </Button>
          <Button
            kind="primary"
            disabled={!canApply}
            data-testid="crossfade-apply"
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
        data-testid="crossfade-editor-body"
        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2, 8px)' }}
      >
        <p className="hint" style={{ margin: 0 }}>
          Edit the crossfade between two audio clips. One undo step. Source files stay unchanged.
        </p>

        <SegmentedControl
          showLabel
          label="Shape"
          value={settings.shape}
          onChange={(id: CrossfadeShape) => set({ shape: id })}
          items={[
            { id: 'linear', label: 'Equal gain', testId: 'crossfade-shape-linear' },
            { id: 'equalPower', label: 'Equal power', testId: 'crossfade-shape-equal-power' }
          ]}
        />

        <SegmentedControl
          showLabel
          label="Lengths"
          value={settings.symmetry}
          onChange={(id: CrossfadeSymmetry) => set({ symmetry: id })}
          items={[
            { id: 'symmetric', label: 'Symmetric', testId: 'crossfade-sym-symmetric' },
            { id: 'asymmetric', label: 'Asymmetric', testId: 'crossfade-sym-asymmetric' }
          ]}
        />

        {settings.symmetry === 'symmetric' ? (
          <Slider
            label="Length"
            value={settings.lengthSamples}
            min={0}
            max={sampleRate * 2}
            step={sampleRate / 200}
            reset={DEFAULT_CROSSFADE_SETTINGS.lengthSamples}
            format={(v) => formatMs(v, sampleRate)}
            onChange={(v) => set({ lengthSamples: Math.round(v) })}
          />
        ) : (
          <>
            <Slider
              label="Fade out"
              value={settings.fadeOutSamples}
              min={0}
              max={sampleRate * 2}
              step={sampleRate / 200}
              reset={DEFAULT_CROSSFADE_SETTINGS.fadeOutSamples}
              format={(v) => formatMs(v, sampleRate)}
              onChange={(v) => set({ fadeOutSamples: Math.round(v) })}
            />
            <Slider
              label="Fade in"
              value={settings.fadeInSamples}
              min={0}
              max={sampleRate * 2}
              step={sampleRate / 200}
              reset={DEFAULT_CROSSFADE_SETTINGS.fadeInSamples}
              format={(v) => formatMs(v, sampleRate)}
              onChange={(v) => set({ fadeInSamples: Math.round(v) })}
            />
          </>
        )}

        <Switch
          label="Snap cuts to zero crossings"
          checked={settings.snapToZeroCrossing}
          onChange={(on) => set({ snapToZeroCrossing: on })}
          testId="crossfade-snap-zc"
        />

        {settings.snapToZeroCrossing && (
          <Slider
            label="Snap search"
            value={settings.zeroCrossRadius}
            min={0}
            max={sampleRate / 10}
            step={sampleRate / 1000}
            reset={DEFAULT_CROSSFADE_SETTINGS.zeroCrossRadius}
            format={(v) => formatMs(v, sampleRate)}
            onChange={(v) => set({ zeroCrossRadius: Math.round(v) })}
          />
        )}

        <div data-testid="crossfade-preview" role="status" style={{ font: 'var(--font-ui-small, 0.75rem/1.35 system-ui, sans-serif)' }}>
          {!pair ? (
            <p style={{ margin: 0 }}>Select two abutting or overlapping audio clips.</p>
          ) : plan && !plan.ok ? (
            <p style={{ margin: 0 }} role="alert">
              {plan.reason}
            </p>
          ) : plan && plan.ok ? (
            <p style={{ margin: 0 }}>
              {settings.shape === 'equalPower' ? 'Equal power' : 'Equal gain'} ·{' '}
              {formatMs(plan.windowSamples, sampleRate)}
              {plan.overlapSamples > 0
                ? ` · overlap ${formatMs(plan.overlapSamples, sampleRate)}`
                : ' · abutting (butt fades)'}
              {settings.snapToZeroCrossing
                ? plan.snapped
                  ? ' · zero-crossing found'
                  : ' · no zero-crossing in range (need PCM)'
                : ''}
              {!canApply ? ' (nothing to change)' : ''}
            </p>
          ) : null}
        </div>
      </div>
    </Dialog>
  )
}
