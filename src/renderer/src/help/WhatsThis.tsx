import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { placeTip } from '../../../shared/placement'
import { isWhatsThisKey, whatsThisFromAttrs, type WhatsThisInfo } from '../../../shared/whatsThis'
import { IconButton } from '../ui/Button'
import { useMenuDismiss } from '../ui/useMenuDismiss'

type HoverTarget = { el: HTMLElement; info: WhatsThisInfo }

function infoFromEl(el: HTMLElement | null): WhatsThisInfo | null {
  if (!el || el.closest('.tutorial-panel, .tour-card, .whats-this, .modal-backdrop, .first-use-tip')) return null
  let cur: HTMLElement | null = el
  while (cur && cur !== document.body) {
    const info = whatsThisFromAttrs({
      helpTitle: cur.getAttribute('data-help-title'),
      helpBody: cur.getAttribute('data-help') ?? cur.getAttribute('data-help-body'),
      ariaLabel: cur.getAttribute('aria-label'),
      title: cur.getAttribute('title'),
      tag: cur.tagName
    })
    if (info) return info
    cur = cur.parentElement
  }
  return null
}

function pickTarget(): HoverTarget | null {
  const active = document.activeElement as HTMLElement | null
  const hover = document.querySelectorAll(':hover')
  const lastHover = hover.length ? (hover[hover.length - 1] as HTMLElement) : null
  for (const el of [lastHover, active]) {
    const info = infoFromEl(el)
    if (el && info) return { el, info }
  }
  return null
}

/**
 * UQ-5 hover "what's this?": F1 or ? on a titled/labelled control opens a taskbar-safe card.
 * Without a target, F1 is left for the Help command; ? opens Help on the Shortcuts tab via onOpenShortcuts.
 */
export function useWhatsThis(opts: {
  unlocked: boolean
  onOpenShortcuts: () => void
}): { card: React.ReactNode } {
  const [open, setOpen] = useState<{ info: WhatsThisInfo; left: number; top: number } | null>(null)
  const tip = useRef<HTMLDivElement>(null)
  const anchor = useRef<DOMRect | null>(null)

  const hide = (): void => setOpen(null)

  const { surfaceProps } = useMenuDismiss({
    open: !!open,
    onClose: hide,
    refs: [tip]
  })

  useEffect(() => {
    if (!opts.unlocked) {
      hide()
      return
    }
    const onKey = (e: KeyboardEvent): void => {
      if (!isWhatsThisKey(e)) return
      const typing = e.target instanceof HTMLElement && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable)
      if (typing) return
      if (document.querySelector('.modal-backdrop, .ui-scrim, .tour-card')) return
      const hit = pickTarget()
      if (hit) {
        e.preventDefault()
        e.stopPropagation()
        const r = hit.el.getBoundingClientRect()
        anchor.current = r
        setOpen({ info: hit.info, left: r.left, top: r.bottom + 6 })
        return
      }
      if (e.key === '?' || e.key === '/') {
        e.preventDefault()
        e.stopPropagation()
        opts.onOpenShortcuts()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [opts.unlocked, opts.onOpenShortcuts])

  useLayoutEffect(() => {
    if (!open || !tip.current || !anchor.current) return
    const t = tip.current.getBoundingClientRect()
    const a = anchor.current
    const pos = placeTip(
      { left: a.left, top: a.top, bottom: a.bottom, width: a.width },
      { width: t.width, height: t.height },
      { width: window.innerWidth, height: window.innerHeight }
    )
    tip.current.style.left = `${pos.left}px`
    tip.current.style.top = `${pos.top}px`
  }, [open])

  const card = open ? (
    <div
      ref={tip}
      className="whats-this"
      role="dialog"
      aria-label={`What's this: ${open.info.title}`}
      style={{ left: open.left, top: open.top }}
      {...surfaceProps}
    >
      <header className="whats-this-head">
        <strong>What&apos;s this?</strong>
        <IconButton label="Close" title="Close (Esc)" onClick={hide}>
          ✕
        </IconButton>
      </header>
      <h3>{open.info.title}</h3>
      <p>{open.info.body}</p>
    </div>
  ) : null

  return { card }
}
