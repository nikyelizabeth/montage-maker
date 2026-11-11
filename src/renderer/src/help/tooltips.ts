/**
 * App-wide hover and focus help. Every control's `title` is shown as a styled tooltip instead of the
 * browser's own: after a configurable delay, on keyboard focus as well as hover, never over the control
 * itself, and never while a mouse button is held (so it can't get in the way of drags). The text stays
 * available to screen readers as the element's description.
 *
 * Titles are taken over lazily (when the pointer or focus reaches an element) and again whenever React
 * changes one, so components keep using plain `title` props.
 */

import { DEFAULT_TOOLTIPS, type TooltipPrefs } from '../../../shared/help'
import { placeTip } from '../../../shared/placement'
import { browserPageLive, browserPageRect, hideBrowserOverlayBubble, rectsOverlap, showBrowserOverlayBubble } from '../store/browserChromeOverlay'

const ATTR = 'data-tip'
let prefs: TooltipPrefs = DEFAULT_TOOLTIPS
let pop: HTMLDivElement | null = null
let current: Element | null = null
let timer: number | undefined
/** After a press, nothing shows again until the pointer leaves that element. */
let suppressed: Element | null = null
let installed = false

/** The visible name of an element, to avoid repeating it as its description. */
function nameOf(el: Element): string {
  return (el.getAttribute('aria-label') ?? (el as HTMLElement).innerText ?? '').trim().toLowerCase()
}

/** Moves `title` into data-tip (so the browser's tooltip never appears) and keeps it for screen readers. */
function adopt(el: Element): string | null {
  const t = el.getAttribute('title')
  if (t !== null) {
    el.removeAttribute('title')
    if (t.trim()) {
      el.setAttribute(ATTR, t)
      if (t.trim().toLowerCase() !== nameOf(el)) el.setAttribute('aria-description', t)
      else el.removeAttribute('aria-description')
    } else {
      el.removeAttribute(ATTR)
      el.removeAttribute('aria-description')
    }
  }
  return el.getAttribute(ATTR)
}

/** The nearest element (from the target outwards) that has help text. */
function helpTarget(start: EventTarget | null): Element | null {
  let el = start instanceof Element ? start : null
  while (el && el !== document.body) {
    if (el instanceof SVGElement && !(el instanceof SVGSVGElement)) {
      el = el.parentElement
      continue
    }
    if (el.hasAttribute('title') || el.hasAttribute(ATTR)) {
      const text = adopt(el)
      if (text) return el
    }
    // A tooltip inside a dialog or menu never belongs to what's behind it.
    if (el.matches('[role=dialog], [role=menu], .modal')) return null
    el = el.parentElement
  }
  return null
}

function ensurePop(): HTMLDivElement {
  if (pop && pop.isConnected) return pop
  pop = document.createElement('div')
  pop.className = 'tip-pop'
  pop.setAttribute('aria-hidden', 'true') // the element's own description is what screen readers use
  document.body.appendChild(pop)
  return pop
}

function hide(): void {
  window.clearTimeout(timer)
  timer = undefined
  current = null
  if (pop) pop.classList.remove('open')
  void hideBrowserOverlayBubble()
}

function show(el: Element): void {
  const text = el.getAttribute(ATTR)
  if (!text || !el.isConnected) return
  const p = ensurePop()
  p.textContent = text
  p.style.left = '0px'
  p.style.top = '0px'
  p.classList.add('open')
  const r = el.getBoundingClientRect()
  const t = p.getBoundingClientRect()
  const pos = placeTip(r, t, { width: window.innerWidth, height: window.innerHeight })
  p.style.left = `${Math.round(pos.left)}px`
  p.style.top = `${Math.round(pos.top)}px`
  const tipBox = p.getBoundingClientRect()
  const page = browserPageRect()
  if (browserPageLive() && page && rectsOverlap(tipBox, page)) {
    p.classList.remove('open')
    void showBrowserOverlayBubble({
      kind: 'tooltip',
      x: tipBox.left,
      y: tipBox.top,
      width: Math.ceil(tipBox.width) + 8,
      height: Math.ceil(tipBox.height) + 8,
      text
    })
  }
}

function schedule(el: Element, delay: number): void {
  if (el === current && pop?.classList.contains('open')) return
  hide()
  current = el
  if (!prefs.show) return
  // A control whose menu is open (aria-expanded) shows no tip: the tip would hang over the menu it opened.
  if (el.getAttribute('aria-expanded') === 'true') return
  timer = window.setTimeout(() => current === el && el.getAttribute('aria-expanded') !== 'true' && show(el), delay)
}

export function setTooltipPrefs(p: TooltipPrefs): void {
  prefs = p
  if (!p.show) hide()
}

export function installTooltips(): void {
  if (installed) return
  installed = true
  document.addEventListener(
    'pointerover',
    (e) => {
      if (e.pointerType === 'touch') return
      const el = helpTarget(e.target)
      if (!el) return hide()
      if (el === suppressed) return
      suppressed = null
      if (e.buttons) return // dragging over things shows nothing
      schedule(el, prefs.delayMs)
    },
    true
  )
  document.addEventListener(
    'pointerout',
    (e) => {
      const to = e.relatedTarget as Node | null
      if (current && to && current.contains(to)) return
      if (suppressed && !(to && suppressed.contains(to))) suppressed = null
      if (current && !(to && current.contains(to))) hide()
    },
    true
  )
  document.addEventListener(
    'pointerdown',
    () => {
      suppressed = current
      hide()
    },
    true
  )
  document.addEventListener(
    'focusin',
    (e) => {
      const target = e.target as Element
      // Only keyboard focus: a click already has the pointer's tooltip (or was meant to dismiss it).
      if (!target.matches?.(':focus-visible')) return
      const el = helpTarget(target)
      if (el) schedule(el, Math.min(prefs.delayMs, 500))
      else hide()
    },
    true
  )
  document.addEventListener('focusout', () => current && !current.contains(document.activeElement) && hide(), true)
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && pop?.classList.contains('open')) hide() // leaves Escape to dialogs as well
    },
    true
  )
  window.addEventListener('wheel', hide, { capture: true, passive: true })
  window.addEventListener('scroll', hide, true)
  window.addEventListener('blur', hide)
  // A component changing its title after it was taken over: take the new one over too.
  new MutationObserver((records) => {
    for (const r of records) {
      const el = r.target as Element
      if (!el.hasAttribute('title')) continue
      if (el.hasAttribute(ATTR) || el === current) {
        adopt(el)
        if (el === current && pop?.classList.contains('open')) show(el)
      }
    }
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['title'] })
  // A control removed while its tooltip shows.
  new MutationObserver(() => current && !current.isConnected && hide()).observe(document.body, { childList: true, subtree: true })
}
