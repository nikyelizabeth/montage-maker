import type { Easing } from '../../../shared/montage/keyframes'

/** Shared easing presets for the popover and the value/speed graph (SF-2). */
export const EASING_PRESETS: { label: string; e: Easing; tip: string }[] = [
  { label: 'Linear', e: { k: 'linear' }, tip: 'Steady change to the next keyframe' },
  { label: 'Ease in', e: { k: 'in' }, tip: 'Starts slowly, speeds up' },
  { label: 'Ease out', e: { k: 'out' }, tip: 'Starts fast, slows down at the next keyframe' },
  { label: 'Ease in-out', e: { k: 'inOut' }, tip: 'Slow at both ends' },
  { label: 'Hold', e: { k: 'hold' }, tip: 'Keeps this value until the next keyframe, then jumps' }
]

export const easingName = (e: Easing): string =>
  e.k === 'bezier' ? 'Custom curve' : (EASING_PRESETS.find((p) => p.e.k === e.k)?.label ?? 'Linear')
