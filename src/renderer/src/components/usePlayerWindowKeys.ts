import { useEffect, useRef, type MutableRefObject } from 'react'
import { matchesEvent, type Accelerator } from '../../../shared/accelerator'

type KeyBinding = { acc: Accelerator; id: string }

/** Global keydown routing while the media player is open (see MediaPlayer). */
export function usePlayerWindowKeys(
  detached: boolean,
  live: { current: Record<string, () => void> },
  media: MutableRefObject<HTMLVideoElement | HTMLAudioElement | null>,
  keys: KeyBinding[]
): void {
  const lastStep = useRef(0)
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const t = e.target as HTMLElement | null
      const typing = !!t && (t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable || (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range'))
      if (typing) return
      if (t?.closest?.('[role=dialog],[aria-modal=true]') && !t.closest('.player')) return
      if (t?.dataset?.wipe && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return
      const hit = keys.find((k) => matchesEvent(k.acc, e, 'win32'))
      if (!hit) return
      if (hit.id === 'player.detach' && detached) return
      if (hit.id === 'player.stepBack' || hit.id === 'player.stepForward') {
        const now = performance.now()
        if (e.repeat && (now - lastStep.current < 60 || media.current?.seeking)) {
          e.preventDefault()
          e.stopPropagation()
          return
        }
        lastStep.current = now
      }
      e.preventDefault()
      e.stopPropagation()
      live.current[hit.id.slice('player.'.length)]?.()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [detached, live, media, keys])
}
