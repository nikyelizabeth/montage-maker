import { useEffect } from 'react'
import { isProtectedPath } from '../../../shared/library'
import { playerQueueOf, queueFrom } from '../../../shared/player'
import {
  closePlayer,
  dropProtectedFromPlayer,
  forgetPlayerRecents,
  openPlayer,
  setPlayerIndex,
  setPlayerQueue,
  usePlayerLauncher,
  usePlayerQueue,
  usePlayerRecents
} from '../store/player'
import { runPlayerAction, setPlayerHost, type PlayerHost } from '../store/playerActions'
import { MediaPlayer } from './MediaPlayer'

/**
 * The docked media player (MP-1): a floating panel over the workspace that stays open while the user works. It closes, and
 * forgets its queue, when the app locks or a protected folder locks. It is also where the editor answers the player's editing
 * actions (MP-2), whether they come from this docked player or from the detached window.
 */
export function PlayerDock({
  unlocked,
  host,
  exportBusy,
  onFromLibrary
}: {
  unlocked: boolean
  host: PlayerHost
  exportBusy?: boolean
  /** Opens the Library picker; the App answers it with openPlayer. */
  onFromLibrary?: () => void
}): React.JSX.Element | null {
  const q = usePlayerQueue()
  const launcher = usePlayerLauncher()
  const recents = usePlayerRecents()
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
  if (!q && launcher && unlocked) {
    return (
      <div className="player-dock player-launcher" role="dialog" aria-label="Media Player" onKeyDown={(e) => e.key === 'Escape' && closePlayer()}>
        <div className="player">
          <div className="player-head">
            <span className="player-title">Media Player</span>
            <button type="button" title="Close the player" aria-label="Close the player" onClick={closePlayer}>
              ✕
            </button>
          </div>
          <div className="player-launch-body">
            <div className="player-launch-actions">
              <button
                type="button"
                className="primary"
                autoFocus
                data-player="open-files"
                title="Choose videos, sounds, GIFs or pictures to play. No project is created."
                onClick={() => void window.api.pickFiles('media').then((paths) => openPlayer(playerQueueOf(paths)))}
              >
                Open file(s)…
              </button>
              {onFromLibrary && (
                <button type="button" data-player="open-library" title="Pick items from the Library to play" onClick={onFromLibrary}>
                  Open from Library…
                </button>
              )}
            </div>
            <h3>Recent</h3>
            {recents.length === 0 ? (
              <p className="muted small">Nothing played yet in this session.</p>
            ) : (
              <ul className="player-recents">
                {recents.map((x) => (
                  <li key={x.path}>
                    <button type="button" data-player="recent" title={x.path} onClick={() => openPlayer(queueFrom(recents, x.path))}>
                      {x.title}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    )
  }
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
