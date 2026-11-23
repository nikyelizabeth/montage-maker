/**
 * MIX-v3-stereo-focus (Mixer V3.2 Top-30 items 20, 21; boards MixerV3.png, MixerV3-live.png).
 * - Stereo-field chip on the monitoring bar: the master's phase correlation + balance from the engine's loudness scopes (read
 *   only; "—" when there is no reading). Clicking opens the mixer Tools where the full scopes live.
 * - Bass mono: shown on the monitoring bar but disabled with the reason; the audio engine has no bass-mono DSP yet.
 * - Fullscreen mixer: the Mix page fills the app window below the menu row (view state, memory only). The window is never put
 *   into OS fullscreen, so it stays inside the display's work area. Esc leaves fullscreen first, then mix focus.
 * Nothing here changes the project, a level, a route or the sound.
 */
import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { sanitizeLoudness } from '../../../../shared/audioProtocol'
import { Button } from '../../ui'
import { registerCommands } from '../../store/commands'
import { onAudioMeters } from '../../store/viewUi'
import { BASS_MONO_REASON, fillTopPx, stereoFieldChip } from './stereoFocusModel'

let fill = false
const subs = new Set<() => void>()
function setFill(next: boolean): void {
  if (next === fill) return
  fill = next
  for (const l of subs) l()
}

/** Non-reactive read (command handlers, tests). */
export const mixerFillState = (): boolean => fill
export const useMixerFill = (): boolean => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => fill, () => false)
export const setMixerFill = (on: boolean): void => setFill(on)
export const toggleMixerFill = (): void => setFill(!fill)

/**
 * Registers music.mixerFullscreen (Ctrl K) and Esc for fullscreen while the Mix page console is shown. Esc is taken in the capture
 * phase and marked handled, so one Esc leaves fullscreen and the next one leaves mix focus. Leaving the Mix page ends fullscreen.
 */
export function useMixerFillCommands(active: boolean): void {
  useEffect(() => {
    if (!active) return undefined
    const off = registerCommands({ 'music.mixerFullscreen': { run: toggleMixerFill } })
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented || !fill) return
      const t = e.target as HTMLElement | null
      if (t && typeof t.closest === 'function' && t.closest('input, textarea, select, [contenteditable="true"], details[open], [role="dialog"]')) return
      e.preventDefault()
      setFill(false)
    }
    window.addEventListener('keydown', onKey, true)
    return () => { off(); window.removeEventListener('keydown', onKey, true); setFill(false) }
  }, [active])
}

/** Top edge (px) of the fullscreen mixer: just under the header row that holds the menus; follows window resizes. */
export function useMixerFillTop(on: boolean): number {
  const [top, setTop] = useState(0)
  useLayoutEffect(() => {
    if (!on) return undefined
    const measure = (): void => {
      const row = document.querySelector('.header-row1') ?? document.querySelector('.menubar')
      setTop(fillTopPx(row ? row.getBoundingClientRect().bottom : null, window.innerHeight))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [on])
  return top
}

/** Banner button (MixerV3-live.png "Fullscreen mixer"); also used to leave fullscreen. */
export function FullscreenMixerButton(): React.JSX.Element {
  const on = useMixerFill()
  return (
    <Button kind="ghost" data-testid="mixer-fullscreen" selected={on}
      title={on ? 'Leave the fullscreen mixer (Esc)' : 'Mixer fills the window below the menu row (Esc exits; the window stays inside your screen, audio unchanged)'}
      onClick={toggleMixerFill}>
      {on ? 'Exit fullscreen' : 'Fullscreen mixer'}
    </Button>
  )
}

function useMasterField(): { correlation: number | null; balance: number | null } {
  const [v, setV] = useState<{ correlation: number | null; balance: number | null }>({ correlation: null, balance: null })
  useEffect(() => {
    const take = (m: unknown): void => {
      const o = typeof m === 'object' && m !== null ? (m as Record<string, unknown>) : {}
      const s = sanitizeLoudness(o['loudness'])?.scopes
      const correlation = s?.correlation ?? null
      const balance = s?.balance ?? null
      setV((p) => (p.correlation === correlation && p.balance === balance ? p : { correlation, balance }))
    }
    // No meter bridge (partial preload stubs): the chip simply stays at "—"; the monitoring bar must still draw.
    try {
      return onAudioMeters(take)
    } catch {
      return undefined
    }
  }, [])
  return v
}

/** Monitoring-bar stereo-field chip (read only). */
export function StereoFieldChip(): React.JSX.Element {
  const f = useMasterField()
  const chip = stereoFieldChip(f.correlation, f.balance)
  return (
    <Button kind="ghost" className="mx-field-chip" data-testid="mixer-monbar-field" data-state={chip.state} title={chip.title}
      onClick={() => window.dispatchEvent(new Event('mm-open-mixer-tools'))}>
      {chip.text}
    </Button>
  )
}

/** Bass mono: chrome only, disabled with the truthful reason on the wrapper (a disabled button shows no tooltip). */
export function BassMonoButton(): React.JSX.Element {
  return (
    <span className="monitor-tip" data-testid="mixer-monbar-bass-mono-tip" title={BASS_MONO_REASON}>
      <Button data-testid="mixer-monbar-bass-mono" disabled>Bass mono</Button>
    </span>
  )
}
