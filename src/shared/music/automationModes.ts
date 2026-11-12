/**
 * Automation modes (DAW-E7): off / read / write / touch / latch / trim. Pure state machine, no UI, no IO.
 *
 * The audio side only ever reads a snapshot of the curves (`automationAtSample`); this module decides which value a lane
 * contributes at one moment and whether the live value is recorded. Recording is returned as a flag so the caller turns it
 * into ONE undoable automation command per gesture (see automationOps.ts); nothing here mutates the project.
 *
 *  - off:   the lane is ignored, the parameter keeps its static value.
 *  - read:  the curve value.
 *  - write: while the transport runs, the live value is applied and recorded.
 *  - touch: while the control is held, live value applied and recorded; on release back to the curve.
 *  - latch: from the first touch, live value applied and recorded (last value held after release) until the transport stops.
 *  - trim:  the curve value plus an offset (the live value is the offset); nothing recorded; result clamped to the range.
 */
import { isFiniteNum } from './check'

export const AUTOMATION_MODES = ['off', 'read', 'write', 'touch', 'latch', 'trim'] as const
export type AutomationMode = (typeof AUTOMATION_MODES)[number]

export interface ModeState {
  mode: AutomationMode
  running: boolean
  touched: boolean
  /** Latch: the last live value once latched; null before the first touch. */
  latched: number | null
  /** Trim: the offset added to the read value. */
  trim: number
  /** Last live value seen (write/touch). */
  live: number | null
}

export type ModeEvent =
  | { t: 'mode'; mode: AutomationMode }
  | { t: 'transport'; running: boolean }
  | { t: 'touch' }
  | { t: 'release' }
  | { t: 'value'; v: number }

export function initialModeState(mode: AutomationMode = 'read'): ModeState {
  return { mode, running: false, touched: false, latched: null, trim: 0, live: null }
}

export function isAutomationMode(x: unknown): x is AutomationMode {
  return typeof x === 'string' && (AUTOMATION_MODES as readonly string[]).includes(x)
}

/** Pure transition. A non-finite live value is ignored (never reaches the engine). */
export function stepMode(s: ModeState, e: ModeEvent): ModeState {
  switch (e.t) {
    case 'mode': return isAutomationMode(e.mode) ? { ...initialModeState(e.mode), running: s.running, trim: s.mode === 'trim' && e.mode === 'trim' ? s.trim : 0 } : s
    case 'transport': return e.running ? { ...s, running: true } : { ...s, running: false, touched: false, latched: null, live: null }
    case 'touch': return { ...s, touched: true, latched: s.mode === 'latch' && s.latched === null ? s.live ?? null : s.latched }
    case 'release': return { ...s, touched: false }
    case 'value': {
      if (!Number.isFinite(e.v)) return s
      if (s.mode === 'trim') return { ...s, trim: e.v }
      return { ...s, live: e.v, latched: s.mode === 'latch' && s.touched ? e.v : s.latched }
    }
  }
}

export interface ModeOutput { value: number; record: boolean }

/** What the lane contributes now. `read` is the curve value (or the static value when the lane has no points). */
export function applyMode(s: ModeState, read: number, min: number, max: number): ModeOutput {
  const clamp = (v: number): number => (!Number.isFinite(v) ? read : Math.min(max, Math.max(min, v)))
  switch (s.mode) {
    case 'off': return { value: read, record: false }
    case 'read': return { value: read, record: false }
    case 'trim': return { value: clamp(read + s.trim), record: false }
    case 'write': return s.running && s.live !== null ? { value: clamp(s.live), record: true } : { value: read, record: false }
    case 'touch': return s.touched && s.live !== null ? { value: clamp(s.live), record: s.running } : { value: read, record: false }
    case 'latch': return s.latched !== null ? { value: clamp(s.latched), record: s.running } : { value: read, record: false }
  }
}

/** A lane in `off` mode must not use its curve at all: the caller passes the static value as `read`. */
export function laneReadsCurve(mode: AutomationMode): boolean {
  return mode !== 'off'
}

/**
 * Sample-accurate render of one block: `out[i]` is the lane value at `start + i` (not one value per block).
 * `valueAt` is the curve evaluation (`automationAtSample` bound to the snapshot). Values are validated (finite, in range).
 */
export function renderLaneBlock(out: Float64Array, start: number, valueAt: (sample: number) => number, min: number, max: number): void {
  for (let i = 0; i < out.length; i++) {
    const v = valueAt(start + i)
    out[i] = isFiniteNum(v, min, max) ? v : Math.min(max, Math.max(min, Number.isFinite(v) ? v : 0))
  }
}
