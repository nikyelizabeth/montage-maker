import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BRAND_NAME } from '../../shared/brand'
import { isProtectedPath } from '../../shared/library'
import type { PlayerItem } from '../../shared/player'
import { MediaPlayer } from './components/MediaPlayer'
import './styles.css'

/**
 * The detached media player window (MP-1). It plays the queue the editor handed over and nothing else: it holds no project,
 * edits nothing and keeps no history. The main process destroys the window when the app locks; a protected-folder lock drops
 * its protected items here (and closes the window if the one playing was protected).
 */
interface Queue {
  items: PlayerItem[]
  index: number
}

function PlayerApp(): React.JSX.Element {
  const [q, setQ] = useState<Queue | null>(null)

  useEffect(() => {
    void window.api.player.take().then((x) => (x ? setQ(x) : window.close()))
    return window.api.player.onQueue(setQ)
  }, [])

  // The main process keeps a copy of the queue (to accept "Add to queue" from the editor and to allow probes of queued files only).
  useEffect(() => {
    if (q) void window.api.player.sync(q).catch(() => {})
  }, [q])

  useEffect(
    () =>
      window.api.library.onLocked(() => {
        setQ((cur) => {
          if (!cur) return cur
          if (isProtectedPath(cur.items[cur.index].path)) {
            window.close()
            return null
          }
          const items = cur.items.filter((x) => !isProtectedPath(x.path))
          const now = cur.items[cur.index].path
          return { items, index: Math.max(0, items.findIndex((x) => x.path === now)) }
        })
      }),
    []
  )

  if (!q) return <div className="player-empty">Loading…</div>
  return (
    <div className="player-window">
      <MediaPlayer
        items={q.items}
        index={q.index}
        onIndex={(i) => setQ((cur) => (cur ? { ...cur, index: i } : cur))}
        onQueue={(nq) => (nq ? setQ(nq) : window.close())}
        onClose={() => window.close()}
        onAction={(req) => window.api.player.act(req).catch(() => ({ ok: false, message: 'The editor could not be reached.' }))}
        detached
      />
    </div>
  )
}

export function mountPlayer(): void {
  document.title = `Player · ${BRAND_NAME}`
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <PlayerApp />
    </StrictMode>
  )
}
