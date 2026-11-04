import { useEffect, useState } from 'react'
import type { WindowInfo } from '../../../shared/chrome'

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
        if (i.integrated) document.documentElement.dataset['chrome'] = 'integrated'
      })
      .catch(() => {})
    const off = window.api.window.onState((s) => setInfo((cur) => (cur ? { ...cur, ...s } : cur)))
    return () => {
      live = false
      off()
    }
  }, [])
  return info
}
