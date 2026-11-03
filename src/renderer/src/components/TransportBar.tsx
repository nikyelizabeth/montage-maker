import { useLayoutEffect, useRef, useState } from 'react'
import { PLAY_RATES, rateButtons, rateLabel, stepRate } from '../../../shared/transport'

/** What the bar needs from a preview: the editor's engine, or the pop-out's remote that sends commands to it. */
export interface TransportTarget {
  toggle(): void
  stop(): void
  step(frames: number): void
  setRate(r: number): void
}

interface Props {
  engine: TransportTarget | null
  playing: boolean
  rate: number
  /** No media: Play is off. */
  disabled?: boolean
}

/** Below this toolbar width the speed buttons fold into one list. */
const NARROW_PX = 560

/**
 * Play / Pause, Stop, previous and next frame, Slower / Faster / Reset with a speed readout (C3). Shared by the Preview and
 * Timeline toolbars; in a pop-out the target is a remote that sends commands, so both windows act on the same clock.
 * Reverse is not offered (C2: not shipped).
 */
export function TransportBar({ engine, playing, rate, disabled }: Props): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = useState(false)
  useLayoutEffect(() => {
    // The bar itself is only as wide as its buttons, so the toolbar around it is what is measured.
    const el = ref.current?.parentElement
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setNarrow(el.clientWidth < NARROW_PX))
    ro.observe(el)
    setNarrow(el.clientWidth < NARROW_PX)
    return () => ro.disconnect()
  }, [])
  const b = rateButtons(rate)
  return (
    <div className={'transport-bar' + (narrow ? ' narrow' : '')} role="group" aria-label="Transport" ref={ref}>
      <button
        className="icon-btn"
        aria-label={playing ? 'Pause' : 'Play'}
        title={disabled ? 'Add media first' : playing ? 'Pause (Space)' : 'Play the montage with its music (Space)'}
        disabled={disabled}
        onClick={() => engine?.toggle()}
      >
        {playing ? '❚❚' : '▶'}
      </button>
      <button className="icon-btn" aria-label="Stop" title="Stop: pause, back to the start, normal speed" disabled={disabled} onClick={() => engine?.stop()}>
        ■
      </button>
      <button className="icon-btn" aria-label="Previous frame" title="Step back one frame (,)" onClick={() => engine?.step(-1)}>
        ⏮
      </button>
      <button className="icon-btn" aria-label="Next frame" title="Step forward one frame (.)" onClick={() => engine?.step(1)}>
        ⏭
      </button>
      {narrow ? (
        <select aria-label="Playback speed" title="Playback speed of the preview (not the export)" value={String(rate)} onChange={(e) => engine?.setRate(Number(e.target.value))}>
          {PLAY_RATES.map((r) => (
            <option key={r} value={String(r)}>
              {rateLabel(r)}
            </option>
          ))}
        </select>
      ) : (
        <>
          <button className="icon-btn" aria-label="Slower" title="Slower preview (not the export)" disabled={!b.slower} onClick={() => engine?.setRate(stepRate(rate, -1))}>
            «
          </button>
          <button className="icon-btn" aria-label="Normal speed" title="Back to normal speed" disabled={!b.reset} onClick={() => engine?.setRate(1)}>
            1x
          </button>
          <button className="icon-btn" aria-label="Faster" title="Faster preview (not the export)" disabled={!b.faster} onClick={() => engine?.setRate(stepRate(rate, 1))}>
            »
          </button>
          <span className="rate-readout" role="status" aria-label="Playback speed">
            {rateLabel(rate)}
          </span>
        </>
      )}
    </div>
  )
}
