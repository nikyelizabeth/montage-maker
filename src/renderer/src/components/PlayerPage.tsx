import { queueFrom } from '../../../shared/player'
import { openPlayer, pickAndPlay, usePlayerQueue, usePlayerRecents } from '../store/player'
import { Button } from '../ui/Button'
import { QueuePlayer } from './PlayerDock'

/**
 * The Player page (OP-2, owner 2026-11-09; UX audit F12): opened from the page selector, Home's Player tab, Ctrl K or any
 * "Play" action. With a queue it is the full player (PlayerV3: viewer left, playlist right, transport below); with nothing
 * queued it is the page's own empty state: Open file…, From Library, Recent. No project is needed or changed.
 */
export function PlayerPage({ exportBusy, onFromLibrary }: { exportBusy?: boolean; onFromLibrary?: () => void }): React.JSX.Element {
  const q = usePlayerQueue()
  const recents = usePlayerRecents()
  if (q)
    return (
      <main className="player-page" data-testid="player-page" data-state="playing">
        <QueuePlayer q={q} exportBusy={exportBusy} variant="page" />
      </main>
    )
  return (
    <main className="player-page" data-testid="player-page" data-state="empty" aria-label="Media Player">
      <section className="player-page-empty">
        <h2>Media Player</h2>
        <p className="muted">Play videos, sounds, GIFs and pictures. No project is created.</p>
        <div className="player-launch-actions">
          <Button
            kind="primary"
            data-player="open-files"
            title="Choose videos, sounds, GIFs or pictures to play. No project is created."
            onClick={() => void pickAndPlay()}
          >
            Open file…
          </Button>
          {onFromLibrary && (
            <Button data-player="open-library" title="Pick items from the Library to play" onClick={onFromLibrary}>
              From Library…
            </Button>
          )}
        </div>
        <h3>Recent</h3>
        {recents.length === 0 ? (
          <p className="muted small">Nothing played yet in this session.</p>
        ) : (
          <ul className="player-recents">
            {recents.map((x) => (
              <li key={x.path}>
                <Button kind="ghost" data-player="recent" title={x.path} onClick={() => openPlayer(queueFrom(recents, x.path))}>
                  {x.title}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
