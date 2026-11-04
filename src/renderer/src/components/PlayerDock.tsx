import { useEffect } from 'react'
import { isProtectedPath } from '../../../shared/library'
import { closePlayer, dropProtectedFromPlayer, setPlayerIndex, usePlayerQueue } from '../store/player'
import { MediaPlayer } from './MediaPlayer'

/**
 * The docked media player (MP-1): a floating panel over the workspace that stays open while the user works. It closes, and
 * forgets its queue, when the app locks or a protected folder locks.
 */
export function PlayerDock({ unlocked }: { unlocked: boolean }): React.JSX.Element | null {
  const q = usePlayerQueue()
  useEffect(() => {
    if (!unlocked) closePlayer()
  }, [unlocked])
  useEffect(() => window.api.library.onLocked(() => dropProtectedFromPlayer(isProtectedPath)), [])
  if (!q || !unlocked) return null
  return (
    <div className="player-dock">
      <MediaPlayer
        items={q.items}
        index={q.index}
        onIndex={setPlayerIndex}
        onClose={closePlayer}
        onDetach={() =>
          void window.api.player.detach(q).then((ok) => {
            if (ok) closePlayer()
          })
        }
      />
    </div>
  )
}
