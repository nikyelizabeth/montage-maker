import { useEffect, useState } from 'react'
import type { WindowInfo } from '../../../shared/chrome'
import { CAPTION_RESERVE_PX } from '../../../shared/headerLayout'

type Wco = { visible?: boolean; getTitlebarAreaRect?: () => DOMRect; addEventListener?: (type: string, fn: () => void) => void; removeEventListener?: (type: string, fn: () => void) => void }

/**
 * Prefer the Window Controls Overlay geometry; fall back to the known Windows caption strip width.
 * Writes `--caption-reserve` so every integrated title row (Home menu row, header-row1, view-head) pads the same way
 * even when `env(titlebar-area-*)` is unavailable.
 */
export function applyCaptionReserve(integrated: boolean): number {
  const root = document.documentElement
  if (!integrated) {
    delete root.dataset['chrome']
    root.style.removeProperty('--caption-reserve')
    return 0
  }
  root.dataset['chrome'] = 'integrated'
  let px = CAPTION_RESERVE_PX
  const o = (navigator as Navigator & { windowControlsOverlay?: Wco }).windowControlsOverlay
  if (o && typeof o.getTitlebarAreaRect === 'function') {
    try {
      const t = o.getTitlebarAreaRect()
      if (t && t.width > 0) {
        const fromOverlay = Math.max(0, window.innerWidth - (t.x + t.width))
        // Keep a few px of breathing room past the overlay content edge.
        if (fromOverlay > 0) px = Math.max(fromOverlay + 8, 12)
      }
    } catch {
      /* keep CAPTION_RESERVE_PX */
    }
  }
  root.style.setProperty('--caption-reserve', `${Math.round(px)}px`)
  return px
}

/**
 * The editor window's chrome facts for the header: build channel (DEV badge), whether the title bar is integrated, and
 * fullscreen/maximized state pushed by the main process. Marks `<html data-chrome="integrated">` for the CSS that makes the
 * header a drag region and reserves room for the native caption buttons.
 */
export function useWindowChrome(): WindowInfo | null {
  const [info, setInfo] = useState<WindowInfo | null>(null)
  useEffect(() => {
    let live = true
    window.api.window
      .info()
      .then((i) => {
        if (!live) return
        setInfo(i)
        applyCaptionReserve(i.integrated)
      })
      .catch(() => {})
    const off = window.api.window.onState((s) => setInfo((cur) => (cur ? { ...cur, ...s } : cur)))
    const onResize = (): void => {
      setInfo((cur) => {
        if (cur?.integrated) applyCaptionReserve(true)
        return cur
      })
    }
    window.addEventListener('resize', onResize)
    const o = (navigator as Navigator & { windowControlsOverlay?: Wco }).windowControlsOverlay
    const onGeometry = (): void => {
      setInfo((cur) => {
        if (cur?.integrated) applyCaptionReserve(true)
        return cur
      })
    }
    o?.addEventListener?.('geometrychange', onGeometry)
    return () => {
      live = false
      off()
      window.removeEventListener('resize', onResize)
      o?.removeEventListener?.('geometrychange', onGeometry)
    }
  }, [])
  return info
}
