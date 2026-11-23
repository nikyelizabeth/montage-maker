/**
 * MIX-v3-stereo-focus (Mixer V3.2 Top-30 items 20, 21; MixerV3.png mon-bar, MixerV3-live.png focus banner). Pure helpers:
 * the stereo-field chip text from the engine's master scopes (correlation + balance; nothing invented when there is no
 * reading), the honest Bass mono reason, and the "Fullscreen mixer" geometry + Esc order. No React, no storage.
 */
import { correlationLabel } from '../../../../shared/meterScopes'

export interface StereoField { text: string; title: string; state: 'none' | 'ok' | 'wide' | 'phase' }

/** Stereo-field chip of the monitoring bar: master phase correlation and balance from loudness.scopes, or "—". */
export function stereoFieldChip(correlation: number | null, balance: number | null): StereoField {
  const c = typeof correlation === 'number' && Number.isFinite(correlation) ? Math.max(-1, Math.min(1, correlation)) : null
  if (c === null) {
    return {
      text: 'Field: none',
      title: 'Stereo field of the master: no reading yet. It shows while music plays and Loudness and scopes is on (Tools › Mastering).',
      state: 'none',
    }
  }
  const b = typeof balance === 'number' && Number.isFinite(balance) ? Math.max(-1, Math.min(1, balance)) : null
  const side = b === null ? '—' : Math.abs(b) < 0.005 ? 'C' : `${Math.round(Math.abs(b) * 100)}${b < 0 ? 'L' : 'R'}`
  const label = correlationLabel(c)
  const sign = c > 0 ? '+' : c < 0 ? '−' : ''
  return {
    text: `Field ${sign}${Math.abs(c).toFixed(2)} · ${side}`,
    title: `Stereo field of the master: phase ${c.toFixed(2)} (${label}), balance ${side === 'C' ? 'centre' : side}. Read from the audio engine; opens Tools for the full scopes.`,
    state: label === 'out of phase' ? 'phase' : label === 'wide' ? 'wide' : 'ok',
  }
}

/** Bass mono needs a crossover + mid/side DSP in the audio engine, which does not exist yet: the control is shown disabled. */
export const BASS_MONO_REASON =
  'Bass mono (low end summed to mono below a crossover) is not built in the audio engine yet. Use Mono to check mono compatibility.'

/**
 * Fullscreen mixer fills the app window below the menu row (the menu row stays, owner rule); the window itself is never put
 * into OS fullscreen, so it stays inside the display's work area and never covers the taskbar. `rowBottom` = bottom edge of the
 * header row with the menus (null = not found → top 0). Clamped so at least 200 px of mixer remain.
 */
export function fillTopPx(rowBottom: number | null, viewportHeight: number): number {
  if (rowBottom === null || !Number.isFinite(rowBottom) || rowBottom < 0) return 0
  const max = Math.max(0, viewportHeight - 200)
  return Math.round(Math.min(rowBottom, max))
}

/** What one Esc leaves on the Mix page: fullscreen first, then mix focus, then nothing. */
export function escTarget(fill: boolean, focus: boolean): 'fill' | 'focus' | null {
  if (fill) return 'fill'
  if (focus) return 'focus'
  return null
}
