import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { placeCard } from '../../../shared/placement'
import { nextTipFor, type FirstUsePrefs, type FirstUseTip as Tip } from '../../../shared/firstUseTips'
import { Button, IconButton } from '../ui/Button'
import { reducedMotion } from './TourOverlay'

function findTipTarget(tip: Tip): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(tip.target)) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0 && !el.closest('.tutorial-panel, .tour-card, .whats-this')) return el
  }
  return null
}

/**
 * First-use tip card (UQ-5): one undismissed tip per tool, taskbar-safe, Esc or Got it dismisses.
 */
export function FirstUseTipCard(props: {
  where: Tip['where']
  prefs: FirstUsePrefs | undefined
  onDismiss: (id: string) => void
}): React.JSX.Element | null {
  const [tip, setTip] = useState<Tip | null>(null)
  const [spot, setSpot] = useState<{ left: number; top: number; width: number; height: number } | null>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const card = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const candidate = nextTipFor(props.where, props.prefs)
    if (!candidate) {
      setTip(null)
      return
    }
    let tries = 0
    const tick = (): void => {
      const el = findTipTarget(candidate)
      if (el) {
        setTip(candidate)
        return
      }
      if (++tries < 8) window.setTimeout(tick, 400)
      else setTip(null)
    }
    tick()
  }, [props.where, props.prefs])

  useEffect(() => {
    if (!tip) return
    let raf = 0
    const follow = (): void => {
      const el = findTipTarget(tip)
      if (!el) {
        setTip(null)
        return
      }
      const r = el.getBoundingClientRect()
      const pad = 4
      const box = { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 }
      setSpot(box)
      const c = card.current?.getBoundingClientRect()
      if (c) setPos(placeCard(box, c, { width: window.innerWidth, height: window.innerHeight }))
      raf = requestAnimationFrame(follow)
    }
    raf = requestAnimationFrame(follow)
    return () => cancelAnimationFrame(raf)
  }, [tip])

  useLayoutEffect(() => {
    if (tip && pos) card.current?.querySelector<HTMLButtonElement>('button.primary, .ui-btn-primary')?.focus({ preventScroll: true })
  }, [tip, pos])

  useEffect(() => {
    if (!tip) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      props.onDismiss(tip.id)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [tip, props])

  if (!tip) return null

  return (
    <>
      {spot && (
        <div
          className="tour-spot first-use-spot"
          style={{
            ...spot,
            transition: reducedMotion() ? undefined : undefined
          }}
          aria-hidden
        />
      )}
      <div
        ref={card}
        className="first-use-tip tour-card"
        role="dialog"
        aria-label={tip.title}
        style={pos ?? { visibility: 'hidden', left: 0, top: 0 }}
      >
        <div className="tour-head">
          <span className="muted small">First use</span>
          <IconButton label="Dismiss tip" title="Dismiss (Esc)" onClick={() => props.onDismiss(tip.id)}>
            ✕
          </IconButton>
        </div>
        <h3>{tip.title}</h3>
        <p>{tip.body}</p>
        <div className="row tour-actions">
          <Button kind="primary" className="primary" onClick={() => props.onDismiss(tip.id)}>
            Got it
          </Button>
        </div>
      </div>
    </>
  )
}
