/** Pure logic for the shared timeline elements (Playhead, ruler, loop). No DOM. Board: planning/designs/concept/TimelineElementsV1.png */

export interface SnapResult { time: number; snapped: boolean; kind: 'beat' | 'marker' | 'edge' | null }

/** Snaps `t` to the nearest candidate within `tolPx` pixels. `alt` (Alt held) disables snapping. Markers and clip edges win over beats on a tie. */
export function snapTime(t: number, pps: number, opts: { beats?: number[]; markers?: number[]; edges?: number[]; tolPx?: number; alt?: boolean }): SnapResult {
  if (opts.alt || pps <= 0) return { time: t, snapped: false, kind: null }
  const tol = (opts.tolPx ?? 8) / pps
  let best: SnapResult = { time: t, snapped: false, kind: null }
  let bestD = tol + 1e-12
  const groups: Array<['marker' | 'edge' | 'beat', number[] | undefined]> = [['marker', opts.markers], ['edge', opts.edges], ['beat', opts.beats]]
  for (const [kind, list] of groups) {
    for (const c of list ?? []) {
      const d = Math.abs(c - t)
      if (d < bestD - 1e-12) { bestD = d; best = { time: c, snapped: true, kind } }
    }
  }
  return best
}

/** Ruler click or drag x (px from the ruler's left edge, plus scroll) to a time in seconds, clamped to [0, duration]. */
export function rulerSeek(x: number, pps: number, duration: number): number {
  if (pps <= 0) return 0
  return Math.min(Math.max(0, x / pps), Math.max(0, duration))
}

/** Double-click on the ruler: a loop around the section containing `t` (sections sorted by start), else one bar around t. */
export function loopAround(t: number, sections: Array<{ start: number; end: number }>, barSeconds: number): { start: number; end: number } {
  const s = sections.find((x) => t >= x.start && t < x.end)
  if (s) return { start: s.start, end: s.end }
  const start = Math.floor(t / barSeconds) * barSeconds
  return { start, end: start + barSeconds }
}

/** Keyboard nudge: Left/Right = one step (frame or beat), Shift = one bar, Home/End = ends. Returns null for other keys. */
export function nudgeTime(key: string, shift: boolean, t: number, stepSeconds: number, barSeconds: number, duration: number): number | null {
  const clamp = (v: number): number => Math.min(Math.max(0, v), duration)
  if (key === 'Home') return 0
  if (key === 'End') return Math.max(0, duration)
  if (key === 'ArrowLeft') return clamp(t - (shift ? barSeconds : stepSeconds))
  if (key === 'ArrowRight') return clamp(t + (shift ? barSeconds : stepSeconds))
  return null
}

/** The drag bubble text: `043 | 3 | 346 · 01:40.211` (bar | beat | tick · time). Bars and beats count from 1, 480 ticks per beat. */
export function bubbleText(t: number, bpm: number, beatsPerBar = 4): string {
  const beatLen = 60 / bpm
  const totalBeats = Math.max(0, t) / beatLen
  const beatIdx = Math.floor(totalBeats + 1e-9)
  const tick = Math.min(479, Math.floor((totalBeats - beatIdx) * 480))
  const bar = Math.floor(beatIdx / beatsPerBar) + 1
  const beat = (beatIdx % beatsPerBar) + 1
  const m = Math.floor(t / 60)
  const s = t - m * 60
  const p2 = (n: number): string => String(n).padStart(2, '0')
  return `${String(bar).padStart(3, '0')} | ${beat} | ${String(tick).padStart(3, '0')} · ${p2(m)}:${s.toFixed(3).padStart(6, '0')}`
}
