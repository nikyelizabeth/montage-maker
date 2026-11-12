import { useEffect } from 'react'
import { isProtectedPath } from '../../../shared/library'
import { floatShown } from '../../../shared/playerFloat'
import {
  closePlayer,
  dropProtectedFromPlayer,
  forgetPlayerRecents,
  setPlayerIndex,
  setPlayerQueue,
  usePlayerFloat,
  usePlayerQueue,
  type PlayerQueue
} from '../store/player'
import { runPlayerAction, setPlayerHost, type PlayerHost } from '../store/playerActions'
import { runCommand } from '../store/commands'
import { MediaPlayer } from './MediaPlayer'

/** The media player for a queue, as shown on the Player page and in the floating player. */
export function QueuePlayer({ q, exportBusy, variant }: { q: PlayerQueue; exportBusy?: boolean; variant: 'page' | 'float' }): React.JSX.Element {
  return (
    <MediaPlayer
      variant={variant}
      onOpenPage={variant === 'float' ? () => void runCommand('player.open') : undefined}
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
  )
}

/**
 * The floating media player (MP-1, scope narrowed by OP-2): only for "Play next" / "Add to queue" asked on another page. It
 * shows on that page, closes with ✕, and never follows the user to another page (shared/playerFloat). Playing anything else
 * opens the Player page (PlayerPage). Always mounted: it closes the player and forgets its queue and recents when the app
 * locks or a protected folder locks, and it is where the editor answers the player's editing actions (MP-2), whether they
 * come from the Player page, this float or the detached window.
 */
export function PlayerDock({ unlocked, view, host, exportBusy }: { unlocked: boolean; view: string; host: PlayerHost; exportBusy?: boolean }): React.JSX.Element | null {
  const q = usePlayerQueue()
  const float = usePlayerFloat()
  useEffect(() => {
    if (!unlocked) {
      closePlayer()
      forgetPlayerRecents()
    }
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
  if (!q || !unlocked || !floatShown(float, view, true)) return null
  return (
    <div className="player-dock player-float" data-testid="player-float">
      <QueuePlayer q={q} exportBusy={exportBusy} variant="float" />
    </div>
  )
}
