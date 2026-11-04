import { useEffect } from 'react'
import { isProtectedPath } from '../../../shared/library'
import { closePlayer, dropProtectedFromPlayer, setPlayerIndex, setPlayerQueue, usePlayerQueue } from '../store/player'
import { runPlayerAction, setPlayerHost, type PlayerHost } from '../store/playerActions'
import { MediaPlayer } from './MediaPlayer'

/**
 * The docked media player (MP-1): a floating panel over the workspace that stays open while the user works. It closes, and
 * forgets its queue, when the app locks or a protected folder locks. It is also where the editor answers the player's editing
 * actions (MP-2), whether they come from this docked player or from the detached window.
 */
export function PlayerDock({ unlocked, host, exportBusy }: { unlocked: boolean; host: PlayerHost; exportBusy?: boolean }): React.JSX.Element | null {
  const q = usePlayerQueue()
  useEffect(() => {
    if (!unlocked) closePlayer()
  }, [unlocked])
  useEffect(() => window.api.library.onLocked(() => dropProtectedFromPlayer(isProtectedPath)), [])
  useEffect(() => {
    setPlayerHost(host)
    return () => setPlayerHost(null)
  }, [host])
  // Actions asked for by the detached player window.
  useEffect(
    () =>
      window.api.player.onAct(({ id, req }) => {
        void runPlayerAction(req)
          .catch((err) => ({ ok: false, message: (err as Error).message || 'That did not work.' }))
          .then((r) => window.api.player.actDone(id, r))
      }),
    []
  )
  if (!q || !unlocked) return null
  return (
    <div className="player-dock">
      <MediaPlayer
        items={q.items}
        index={q.index}
        onIndex={setPlayerIndex}
        onQueue={setPlayerQueue}
        onClose={closePlayer}
        onAction={runPlayerAction}
        exportBusy={exportBusy}
        onDetach={() =>
          void window.api.player.detach(q).then((ok) => {
            if (ok) closePlayer()
          })
        }
      />
    </div>
  )
}
