import { useEffect, useRef, useState } from 'react'
import {
  CLIP_GAIN_LANE_LABS_ID,
  clipSupportsGainEnvelope,
  planSetClipEnvelope,
  readEnvelope,
  type EnvPoint
} from '../../../../shared/music/clipGain'
import type { MusicClip, MusicCommand } from '../../../../shared/music/model'
import { Button } from '../../ui'
import { labsFlagEnabled } from '../LabsSettingsSection'
import { addPoint, createEnvelope, deletePoint, envelopeOk, movePoint } from './envelopeEdit'
import { envelopeLine, pointToPixel, xToSample, yToDb } from './envelopeView'

export { CLIP_GAIN_LANE_LABS_ID }

export interface ClipGainLaneProps {
  clip: MusicClip
  /** Pixel width of the clip on the timeline (caller measures). */
  width: number
  /** Lane height in CSS pixels; default 48. */
  height?: number
  /**
   * Commits one envelope gesture as one undo step (null = remove).
   * Prefer wrapping with `onEnvelopeCommand` when the host applies MusicCommands.
   */
  onEnvelope?: (points: EnvPoint[] | null) => void
  /** Convenience: receives `setClipEnvelope` (one undo). */
  onEnvelopeCommand?: (command: MusicCommand) => void
  /** Snap clip-local sample to arrangement grid (0 = round to integer sample). */
  snapSample?: (clipLocalSample: number) => number
  /** Test / harness override; production uses Labs localStorage. */
  labsEnabled?: boolean
}

/**
 * Labs Clip Gain Lane: draw a pre-insert volume curve on one audio clip (points,
 * linear segments). Gestures: Alt+click creates a flat envelope; click the line
 * to add a point; drag to move; Delete removes the focused point; double-click
 * clears. Each gesture is one undo step. Returns null when Labs is off.
 *
 * Shared ui/ Button only for Clear. Reuses MX-3b envelopeEdit / envelopeView so
 * the drawn line matches live + offline gain. Mounted under the selected clip in Arrangement.
 */
export function ClipGainLane({
  clip,
  width,
  height = 48,
  onEnvelope,
  onEnvelopeCommand,
  snapSample,
  labsEnabled
}: ClipGainLaneProps): React.JSX.Element | null {
  const [labsOn, setLabsOn] = useState(() => labsFlagEnabled(CLIP_GAIN_LANE_LABS_ID))
  useEffect(() => {
    if (labsEnabled !== undefined) return
    const sync = (): void => setLabsOn(labsFlagEnabled(CLIP_GAIN_LANE_LABS_ID))
    window.addEventListener('montage-labs-changed', sync)
    return () => window.removeEventListener('montage-labs-changed', sync)
  }, [labsEnabled])
  const enabled = labsEnabled ?? labsOn
  const box = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState<EnvPoint[] | null>(null)
  const [sel, setSel] = useState<number | null>(null)

  if (!enabled) return null
  if (!clipSupportsGainEnvelope(clip) || width < 1 || height < 8) return null

  const commit = (points: EnvPoint[] | null): void => {
    if (onEnvelope) onEnvelope(points)
    if (onEnvelopeCommand) onEnvelopeCommand(planSetClipEnvelope(clip.id, points))
  }

  const env = readEnvelope(clip.gainEnv, clip.length)
  const shown = draft ?? env
  const size = { width, height }

  const relPos = (e: { clientX: number; clientY: number }): { at: number; db: number } | null => {
    const el = box.current
    if (!el || width < 1) return null
    const rect = el.getBoundingClientRect()
    const raw = xToSample(e.clientX - rect.left, clip.length, width)
    const at = snapSample ? snapSample(raw) : raw
    return { at, db: yToDb(e.clientY - rect.top, height) }
  }

  const startDrag = (e: React.PointerEvent, base: EnvPoint[], index: number): void => {
    const target = e.currentTarget as Element
    target.setPointerCapture?.(e.pointerId)
    let latest = base
    setDraft(base)
    const move = (ev: PointerEvent): void => {
      const r = relPos(ev)
      if (!r) return
      latest = movePoint(base, index, r.at, r.db, clip.length, 0)
      setDraft(latest)
    }
    const up = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      setDraft(null)
      if (envelopeOk(latest, clip.length)) commit(latest)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  return (
    <div
      ref={box}
      className="clip-gain-lane"
      data-testid="clip-gain-lane"
      role="group"
      aria-label="Clip gain envelope"
      style={{
        position: 'relative',
        width,
        height,
        minHeight: 'var(--hit-target-min)',
        background: 'var(--panel-2)',
        borderRadius: 'var(--radius-sm)',
        border: 'var(--border-thin) solid var(--border)'
      }}
      onPointerDownCapture={(e) => {
        if (!e.altKey || env || e.button !== 0) return
        e.stopPropagation()
        const r = relPos(e)
        if (r) commit(createEnvelope(clip.length, r.db))
      }}
    >
      {shown ? (
        <svg
          className="clip-env editable"
          data-testid="clip-gain-lane-envelope"
          data-points={shown.length}
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
        >
          <polyline
            className="clip-env-line"
            points={envelopeLine(shown, clip.length, size)
              .map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`)
              .join(' ')}
          />
          <polyline
            className="clip-env-hit"
            data-testid="clip-gain-lane-hit"
            points={envelopeLine(shown, clip.length, size)
              .map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`)
              .join(' ')}
            onPointerDown={(e) => {
              e.stopPropagation()
              const r = relPos(e)
              const added = r && env ? addPoint(env, r.at, r.db, clip.length, 0) : null
              if (added) {
                setSel(added.index)
                startDrag(e, added.points, added.index)
              }
            }}
            onDoubleClick={(e) => {
              e.stopPropagation()
              commit(null)
            }}
          />
          {shown.map((p, i) => {
            const q = pointToPixel(p, clip.length, size)
            return (
              <circle
                key={i}
                className={`clip-env-point${sel === i ? ' selected' : ''}`}
                data-testid="clip-gain-lane-point"
                cx={q.x}
                cy={q.y}
                r={4}
                tabIndex={0}
                onPointerDown={(e) => {
                  if (!env) return
                  e.stopPropagation()
                  setSel(i)
                  startDrag(e, env, i)
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation()
                  commit(null)
                }}
                onKeyDown={(e) => {
                  if (!env) return
                  if (e.key === 'Delete' || e.key === 'Backspace') {
                    e.preventDefault()
                    e.stopPropagation()
                    setSel(null)
                    commit(deletePoint(env, i))
                  }
                }}
              />
            )
          })}
        </svg>
      ) : (
        <div data-testid="clip-gain-lane-empty" aria-hidden="true" />
      )}
      {shown && (
        <div
          style={{
            position: 'absolute',
            top: 'var(--space-2)',
            right: 'var(--space-2)',
            zIndex: 1
          }}
        >
          <Button
            kind="ghost"
            data-testid="clip-gain-lane-clear"
            title="Remove the gain envelope from this clip"
            onClick={() => commit(null)}
          >
            Clear
          </Button>
        </div>
      )}
    </div>
  )
}
