/** Pure keyboard helpers shared by the ui components (roving focus for Tabs / SegmentedControl / Radio groups, Escape handling). */

export type NavKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'Home' | 'End'

/** Next enabled index for a roving-focus group; wraps around; returns the current index when nothing is enabled. */
export function rovingIndex(key: string, current: number, disabled: boolean[], vertical = false): number {
  const n = disabled.length
  if (n === 0) return current
  const fwd = vertical ? 'ArrowDown' : 'ArrowRight'
  const back = vertical ? 'ArrowUp' : 'ArrowLeft'
  const step = (from: number, dir: 1 | -1): number => {
    for (let i = 1; i <= n; i++) {
      const j = (from + dir * i + n * i) % n
      if (!disabled[j]) return j
    }
    return current
  }
  if (key === fwd) return step(current, 1)
  if (key === back) return step(current, -1)
  if (key === 'Home') return disabled.findIndex((d) => !d) < 0 ? current : disabled.findIndex((d) => !d)
  if (key === 'End') {
    for (let i = n - 1; i >= 0; i--) if (!disabled[i]) return i
    return current
  }
  return current
}

/** Text for a tooltip: label plus the shortcut hint in brackets, when there is one. */
export function tipText(label: string, shortcut?: string): string {
  return shortcut ? `${label} (${shortcut})` : label
}

/** Clamp and snap a slider value; `fine` (Shift held) uses a tenth of the step. */
export function stepValue(value: number, delta: number, min: number, max: number, step: number, fine = false): number {
  const s = fine ? step / 10 : step
  const next = Math.min(max, Math.max(min, value + delta * s))
  const digits = Math.max(0, (String(s).split('.')[1] ?? '').length)
  return Number(next.toFixed(digits))
}
