import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { Tour, TourStep } from '../../../shared/tours'
import { ensureSectionShown } from '../inspectorBus'
import { placeCard, type Box } from '../../../shared/placement'

interface Props {
  tour: Tour
  onClose: () => void
}


const visible = (e: Element): boolean => {
  const r = e.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}

/** The control a step points at: the first visible match (and with the step's text, when it names one). */
export function findTarget(step: TourStep): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(step.target)) {
    if (el.closest('.tour-card, .tutorial-panel')) continue
    if (step.text && !(el.textContent ?? '').trim().startsWith(step.text)) continue
    if (visible(el)) return el
  }
  return null
}

export const reducedMotion = (): boolean => {
  const m = document.documentElement.dataset.motion
  if (m === 'reduce') return true
  if (m === 'full') return false
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

const nextFrame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()))

/**
 * A short guided walk over the real controls of the page. It never blocks the app (clicks go through
 * around the card), only opens collapsed sections when a step needs them, and closes them again at the end.
 */
export function TourOverlay({ tour, onClose }: Props): React.JSX.Element {
  const [index, setIndex] = useState(-1)
  const [missing, setMissing] = useState(false)
  const [spot, setSpot] = useState<Box | null>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const target = useRef<HTMLElement | null>(null)
  const card = useRef<HTMLDivElement>(null)
  const primary = useRef<HTMLButtonElement>(null)
  const revealed = useRef(new Set<string>())
  const busy = useRef(false)
  const shownIndex = useRef(-1)
  const titleId = useId()
  const bodyId = useId()
  const steps = tour.steps
  const step = index >= 0 ? steps[index] : null

  /** Opens a step's section if it is collapsed (remembered so it can be closed again). */
  const reveal = async (s: TourStep): Promise<void> => {
    if (!s.reveal) return
    // Quick Mode shows one step at a time: switch to the step that holds the section.
    window.dispatchEvent(new CustomEvent('mm:quick-reveal', { detail: s.reveal }))
    await nextFrame()
    await ensureSectionShown(s.reveal)
    const sec = document.querySelector<HTMLElement>(`[data-section="${s.reveal}"].closed`)
    const toggle = sec?.querySelector<HTMLButtonElement>('.section-toggle')
    if (!toggle) return
    toggle.click()
    revealed.current.add(s.reveal)
    await nextFrame()
    await nextFrame()
  }

  /** Moves to the next usable step in a direction, skipping optional steps whose control isn't shown. */
  const go = useCallback(
    async (from: number, dir: 1 | -1) => {
      if (busy.current) return
      busy.current = true
      try {
        for (let i = from; i >= 0 && i < steps.length; i += dir) {
          await reveal(steps[i])
          const el = findTarget(steps[i])
          if (!el && steps[i].optional) continue
          target.current = el
          setMissing(!el)
          if (el) el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' })
          shownIndex.current = i
          setIndex(i)
          return
        }
        // Nothing further in that direction: stay where we are, or end when nothing could be shown at all.
        if (shownIndex.current < 0) onClose()
      } finally {
        busy.current = false
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [steps]
  )

  const restore = useCallback(() => {
    for (const id of revealed.current) {
      const sec = document.querySelector<HTMLElement>(`[data-section="${id}"].open`)
      sec?.querySelector<HTMLButtonElement>('.section-toggle')?.click()
    }
    revealed.current.clear()
  }, [])

  const close = useCallback(() => {
    restore()
    onClose()
  }, [restore, onClose])

  useEffect(() => {
    // After the workspace the tour switched to has drawn.
    void nextFrame().then(() => nextFrame()).then(() => go(0, 1))
    return restore
  }, [go, restore])

  // Follow the control while panels resize, scroll or re-render.
  useEffect(() => {
    if (!step) return
    let raf = 0
    let last = ''
    const tick = (): void => {
      if (target.current && !target.current.isConnected) target.current = findTarget(step)
      const el = target.current
      const r = el && visible(el) ? el.getBoundingClientRect() : null
      const c = card.current?.getBoundingClientRect()
      const key = r ? `${r.left},${r.top},${r.width},${r.height}` : 'none'
      const ck = c ? `${c.width},${c.height},${window.innerWidth},${window.innerHeight}` : ''
      if (key + ck !== last) {
        last = key + ck
        const pad = 4
        const box = r ? { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 } : null
        setSpot(box)
        if (c) setPos(placeCard(box, c, { width: window.innerWidth, height: window.innerHeight }))
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [step])

  // Focus moves to the card once it is placed (a hidden card can't take focus).
  const placed = pos !== null
  useLayoutEffect(() => {
    if (step && placed) primary.current?.focus({ preventScroll: true })
  }, [step, placed])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      // Dialogs opened meanwhile keep their own keys.
      if (document.querySelector('.modal-backdrop, .ui-scrim')) return
      if (e.key === 'Escape') {
        // First in line while a tour runs (the workspace has its own Escape handlers).
        e.preventDefault()
        e.stopPropagation()
        close()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [close])

  const last = (() => {
    for (let i = index + 1; i < steps.length; i++) if (!steps[i].optional || findTarget(steps[i]) || steps[i].reveal) return false
    return true
  })()
  const shown = index + 1

  return (
    <>
      {spot && !missing && <div className="tour-spot" style={spot} aria-hidden />}
      {step && (
        <div
          ref={card}
          className="tour-card"
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          aria-describedby={bodyId}
          style={pos ?? { visibility: 'hidden', left: 0, top: 0 }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') {
              e.preventDefault()
              if (last) close()
              else void go(index + 1, 1)
            } else if (e.key === 'ArrowLeft' && index > 0) {
              e.preventDefault()
              void go(index - 1, -1)
            }
          }}
        >
          <div className="tour-head">
            <span className="muted small tour-show-me" data-testid="tour-show-me">
              SHOW ME · STEP {shown} OF {steps.length}
            </span>
            <button type="button" className="icon-btn" aria-label="Close the tour" title="Close the tour (Esc)" onClick={close}>
              ✕
            </button>
          </div>
          <h3 id={titleId}>{step.title}</h3>
          <p id={bodyId} aria-live="polite">
            {step.body}
          </p>
          {missing && <p className="muted small">This control isn't shown right now (for example while a panel is hidden), so there is nothing to point at.</p>}
          <div className="row tour-actions">
            <button disabled={index <= 0} title="Previous step (←)" onClick={() => void go(index - 1, -1)}>
              Back
            </button>
            <button ref={primary} className="primary" title={last ? 'End the tour' : 'Next step (→)'} onClick={() => (last ? close() : void go(index + 1, 1))}>
              {last ? 'Finish' : 'Next'}
            </button>
            <span className="spacer" />
            {index > 0 && (
              <button className="link small" title="Start this tour again from the first step" onClick={() => void go(0, 1)}>
                Restart
              </button>
            )}
            {!last && (
              <button className="link small" title="End the tour now; it is always in the Tutorial" onClick={close}>
                Skip tour
              </button>
            )}
          </div>
        </div>
      )}
    </>
  )
}
