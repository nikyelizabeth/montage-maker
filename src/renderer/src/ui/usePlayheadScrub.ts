import React from 'react'
import { bubbleText, loopAround, nudgeTime, rulerSeek, snapTime } from './timelineLogic'

/**
 * Drag + keyboard behaviour for the shared <Playhead> head and its ruler (TimelineElementsV1). Pure maths lives in timelineLogic.ts.
 * Pointer move/up are tracked on `window` while dragging (same effect as pointer capture, also works when the pointer leaves the ruler).
 */
export interface PlayheadScrubOptions {
  /** The ruler/track element; x offsets are measured from its left edge. */
  trackRef: React.RefObject<HTMLElement | null>
  pps: number
  duration: number
  bpm: number
  beatsPerBar?: number
  /** Extra x offset (scroll) added to the pointer offset. */
  scrollLeft?: number
  beats?: number[]
  markers?: number[]
  edges?: number[]
  sections?: Array<{ start: number; end: number }>
  /** Seconds per arrow-key step (one frame for video, one beat for music). */
  stepSeconds: number
  onSeek: (t: number) => void
  /** Current playhead time in seconds (for keyboard nudging). */
  getTime: () => number
  onLoop?: (range: { start: number; end: number }) => void
}

export interface PlayheadScrub {
  dragging: boolean
  bubble: string | undefined
  snapTag: string | undefined
  onScrubStart: (e: React.PointerEvent<HTMLDivElement>) => void
  onRulerPointerDown: (e: React.PointerEvent<HTMLElement>) => void
  onRulerDoubleClick: (e: React.MouseEvent<HTMLElement>) => void
  onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => void
}

export function usePlayheadScrub(o: PlayheadScrubOptions): PlayheadScrub {
  const [state, setState] = React.useState<{ dragging: boolean; bubble?: string; snapTag?: string }>({ dragging: false })
  const opts = React.useRef(o)
  opts.current = o
  const cleanup = React.useRef<(() => void) | null>(null)
  React.useEffect(() => () => cleanup.current?.(), [])

  const timeAt = (clientX: number, alt: boolean): { t: number; tag?: string } => {
    const c = opts.current
    const left = c.trackRef.current?.getBoundingClientRect().left ?? 0
    const raw = rulerSeek(clientX - left + (c.scrollLeft ?? 0), c.pps, c.duration)
    const s = snapTime(raw, c.pps, { beats: c.beats, markers: c.markers, edges: c.edges, alt })
    return { t: s.time, tag: s.snapped ? `snap · ${s.kind}` : undefined }
  }

  const begin = (clientX: number, alt: boolean): void => {
    const move = (clientX2: number, alt2: boolean): void => {
      const { t, tag } = timeAt(clientX2, alt2)
      opts.current.onSeek(t)
      setState({ dragging: true, bubble: bubbleText(t, opts.current.bpm, opts.current.beatsPerBar), snapTag: tag })
    }
    const onMove = (ev: PointerEvent): void => move(ev.clientX, ev.altKey)
    const end = (): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      cleanup.current = null
      setState({ dragging: false })
    }
    cleanup.current?.()
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    cleanup.current = end
    move(clientX, alt)
  }

  return {
    ...state,
    bubble: state.bubble,
    snapTag: state.snapTag,
    onScrubStart: (e) => { e.preventDefault(); e.stopPropagation(); begin(e.clientX, e.altKey) },
    onRulerPointerDown: (e) => { if (e.button === 0) begin(e.clientX, e.altKey) },
    onRulerDoubleClick: (e) => {
      const c = opts.current
      if (!c.onLoop) return
      const { t } = timeAt(e.clientX, true)
      c.onLoop(loopAround(t, c.sections ?? [], (60 / c.bpm) * (c.beatsPerBar ?? 4)))
    },
    onKeyDown: (e) => {
      const c = opts.current
      const t = nudgeTime(e.key, e.shiftKey, c.getTime(), c.stepSeconds, (60 / c.bpm) * (c.beatsPerBar ?? 4), c.duration)
      if (t === null) return
      e.preventDefault()
      c.onSeek(t)
    }
  }
}
