import { useSyncExternalStore } from 'react'
import { locate, type ClipRef } from '../../../shared/montage/edit'
import type { Arrangement } from '../../../shared/montage/model'
import { OPS_VERSION } from '../../../shared/oplayer/types'
import { applyProjectOps } from './ops'
import { selectedRefs, setSelection } from './selection'
import * as store from './project'

/**
 * Trim mode (1.6.18 CE-trim-ui): the selected clip's end is the edit point (outgoing = the selected clip,
 * incoming = the next clip on the same lane). Keys and J/K/L run the trim.* operations from CE-trim-core.
 * Session only; nothing here is saved. One gesture (a dynamic J/K/L run, or one key press) is one undo step: every
 * operation of a gesture shares one `group` so the editor merges them; Esc takes an open gesture back.
 */
export type TrimTool = 'ripple' | 'roll' | 'slip' | 'slide'
/** Which side of the edit a ripple trims. Roll, slip and slide ignore it. */
export type TrimSide = 'out' | 'in'

export interface TrimGesture {
  group: string
  /** Operations applied in this gesture that changed something. */
  steps: number
  /** Net applied change in seconds, in the tool's own direction (positive = later / longer, see `measure`). */
  applied: number
}

export interface TrimState {
  on: boolean
  tool: TrimTool
  side: TrimSide
  gesture: TrimGesture | null
  /** Dynamic trim: -1 J (backwards), 1 L (forwards), 0 stopped. */
  dir: -1 | 0 | 1
  /** Speed multiplier of the dynamic run (1, 2, 4). */
  rate: number
  /** Last refusal or limit text, shown in the readout. */
  note: string
  /** The readout: net applied change of the last gesture (stays after the gesture ends, 0 after a tool change or Esc). */
  shown: number
}

let st: TrimState = { on: false, tool: 'roll', side: 'out', gesture: null, dir: 0, rate: 1, note: '', shown: 0 }
let counter = 0
const subs = new Set<() => void>()
const emit = (next: Partial<TrimState>): void => {
  st = { ...st, ...next }
  subs.forEach((fn) => fn())
}

export const getTrimState = (): TrimState => st
export function useTrimState(): TrimState {
  return useSyncExternalStore(
    (fn) => {
      subs.add(fn)
      return () => void subs.delete(fn)
    },
    getTrimState,
    getTrimState
  )
}

export interface EditPoint {
  /** The selected clip (outgoing side of the cut). */
  out: ClipRef
  /** The next clip on the same lane, if any. */
  in: ClipRef | null
}

/** The edit point of a clip: its end and the start of the clip after it. Null when the clip is gone. */
export function editPointOf(a: Arrangement, ref: ClipRef | null | undefined): EditPoint | null {
  if (!ref) return null
  const at = locate(a, ref)
  if (!at) return null
  const next = at.panel.clips[at.index + 1]
  return { out: { scene: at.scene.id, panel: at.panel.id, clip: at.clip.id }, in: next ? { scene: at.scene.id, panel: at.panel.id, clip: next.id } : null }
}

export const currentEditPoint = (): EditPoint | null => editPointOf(store.getState().project.arrangement, selectedRefs()[0])

/** The value a tool changes, read before and after an operation so the readout shows what really applied. */
export function measure(a: Arrangement, ep: EditPoint, tool: TrimTool, side: TrimSide): number | null {
  const o = locate(a, ep.out)
  if (!o) return null
  if (tool === 'ripple') {
    if (side === 'in') {
      const n = ep.in ? locate(a, ep.in) : null
      return n ? -n.clip.duration : null
    }
    return o.clip.duration
  }
  if (tool === 'roll') return o.clip.duration
  if (tool === 'slip') return -((o.clip.in ?? 0) / (o.clip.speed || 1))
  return o.clip.start
}

const LABEL: Record<TrimTool, string> = { ripple: 'Ripple trim', roll: 'Roll trim', slip: 'Slip', slide: 'Slide' }
export const trimToolLabel = (t: TrimTool): string => LABEL[t]

/** The operation call for a tool at an edit point, or null when the tool does not apply (no incoming clip for roll, ...). */
export function trimCall(ep: EditPoint, tool: TrimTool, side: TrimSide, delta: number): { op: string; args: Record<string, unknown> } | null {
  if (tool === 'ripple') return side === 'in' ? (ep.in ? { op: 'trim.ripple', args: { ref: ep.in, edge: 'start', delta } } : null) : { op: 'trim.ripple', args: { ref: ep.out, edge: 'end', delta } }
  if (tool === 'roll') return ep.in ? { op: 'trim.roll', args: { ref: ep.out, delta } } : null
  return { op: tool === 'slip' ? 'trim.slip' : 'trim.slide', args: { ref: ep.out, delta } }
}

/** "+1:03" = one second and three frames; "−0:02"; "±0:00" for nothing. */
export function deltaLabel(seconds: number, fps: number): string {
  const f = Math.round(Math.abs(seconds) * fps)
  if (f === 0) return '±0:00'
  const s = Math.floor(f / fps)
  const r = f - s * fps
  return `${seconds < 0 ? '−' : '+'}${s}:${String(r).padStart(2, '0')}`
}

export function enterTrimMode(tool?: TrimTool): string | null {
  const ep = currentEditPoint()
  if (!ep) return 'Select a clip first: its end is the edit point.'
  emit({ on: true, tool: tool ?? st.tool, note: '', shown: 0 })
  return null
}

export function setTrimTool(tool: TrimTool, side?: TrimSide): void {
  endGesture()
  emit({ tool, side: side ?? st.side, note: '', shown: 0 })
}

export function toggleTrimSide(): void {
  endGesture()
  emit({ side: st.side === 'out' ? 'in' : 'out', note: '', shown: 0 })
}

/** Leaves the gesture open until `endGesture`: used by the dynamic run so J...K is one undo step. */
function beginGesture(): TrimGesture {
  if (!st.gesture) emit({ gesture: { group: `trim-${++counter}`, steps: 0, applied: 0 } })
  return st.gesture as TrimGesture
}

/** Ends the gesture; whatever was applied stays as ONE undo step. */
export function endGesture(): void {
  if (st.gesture || st.dir !== 0) emit({ gesture: null, dir: 0, rate: 1 })
}

export function exitTrimMode(): void {
  endGesture()
  emit({ on: false, note: '' })
}

/** Esc: an open gesture is taken back (one undo); with none open the mode is left. Returns what happened. */
export function cancelTrim(): 'restored' | 'left' | 'off' {
  if (!st.on) return 'off'
  const g = st.gesture
  if (g && g.steps > 0) {
    store.undo()
    emit({ gesture: null, dir: 0, rate: 1, note: 'Trim taken back', shown: 0 })
    return 'restored'
  }
  if (g || st.dir !== 0) {
    endGesture()
    return 'restored'
  }
  exitTrimMode()
  return 'left'
}

/**
 * Applies `frames` (signed) with the current tool inside the open gesture (or a new one). Returns the applied change in
 * seconds (0 when blocked, with the reason in `note`).
 */
export function trimFrames(frames: number): number {
  const p = store.getState().project
  const fps = p.render.fps
  const ep = currentEditPoint()
  if (!ep) {
    emit({ note: 'Select a clip first: its end is the edit point.' })
    return 0
  }
  const call = trimCall(ep, st.tool, st.side, frames / fps)
  if (!call) {
    emit({ note: st.tool === 'roll' ? 'Roll needs a clip right after this one.' : 'No clip after this edit.' })
    return 0
  }
  const g = beginGesture()
  const before = measure(p.arrangement, ep, st.tool, st.side)
  const r = applyProjectOps({ v: OPS_VERSION, label: LABEL[st.tool], ops: [{ id: 'o1', ...call }] }, 'user', undefined, g.group)
  if (!r.ok) {
    emit({ note: r.error || 'Could not trim.' })
    return 0
  }
  const after = measure(store.getState().project.arrangement, ep, st.tool, st.side)
  const applied = before === null || after === null ? 0 : after - before
  if (Math.abs(applied) < 1e-9) {
    emit({ note: 'Limit reached: nothing more to trim there.', dir: 0 })
    return 0
  }
  const sign = st.tool === 'slip' || st.tool === 'slide' || st.tool === 'roll' || st.side === 'out' ? 1 : -1
  const total = g.applied + applied * sign
  emit({ gesture: { ...g, steps: g.steps + 1, applied: total }, shown: total, note: '' })
  return applied
}

/** One key press (`,` `.` and the Shift versions): one undo step. */
export function trimKeyStep(frames: number): void {
  endGesture()
  trimFrames(frames)
  endGesture()
}

// ---- Dynamic trim: J / L run the edit point, K stops and commits ------------------------------------------------

let raf: number | null = null
let sinceT = 0
let doneFrames = 0
const RATES = [1, 2, 4]

const tick = (now: number): void => {
  raf = null
  if (!st.on || st.dir === 0) return
  const fps = store.getState().project.render.fps
  const want = Math.trunc(((now - sinceT) / 1000) * fps * st.rate * st.dir)
  const step = want - doneFrames
  if (step !== 0) {
    doneFrames = want
    if (trimFrames(step) === 0) {
      stopDynamic(false)
      return
    }
  }
  raf = requestAnimationFrame(tick)
}

/** J (-1) or L (1): starts the run at 1x; the same key again doubles (2x, 4x); the opposite key slows, then reverses. */
export function dynamicTrim(dir: -1 | 1): void {
  if (!st.on) return
  if (st.dir === dir) {
    emit({ rate: RATES[Math.min(RATES.indexOf(st.rate) + 1, RATES.length - 1)] })
  } else if (st.dir === 0) {
    emit({ dir, rate: 1 })
  } else {
    const ix = RATES.indexOf(st.rate)
    if (ix > 0) emit({ rate: RATES[ix - 1] })
    else emit({ dir, rate: 1 })
  }
  sinceT = performance.now()
  doneFrames = 0
  if (raf === null) raf = requestAnimationFrame(tick)
}

/** K: stops the run and commits (the gesture ends, so it stays one undo step). */
export function stopDynamic(_commit = true): void {
  if (raf !== null) cancelAnimationFrame(raf)
  raf = null
  endGesture()
}

/** In-app check hook (same pattern as `__mmOps`): select clips by ref key and read the session state. */
if (typeof window !== 'undefined') {
  ;(window as unknown as { __mmTrim?: unknown }).__mmTrim = {
    select: (keys: string[]) => setSelection(keys),
    state: () => st,
    edit: () => currentEditPoint(),
    undo: () => store.undo()
  }
}

export function resetTrimModeForTests(): void {
  if (raf !== null) cancelAnimationFrame(raf)
  raf = null
  counter = 0
  st = { on: false, tool: 'roll', side: 'out', gesture: null, dir: 0, rate: 1, note: '', shown: 0 }
  subs.forEach((fn) => fn())
}
