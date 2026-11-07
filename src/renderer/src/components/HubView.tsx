import { commandById } from '../../../shared/commands'
import { RECENT_EMPTY } from '../../../shared/emptyStates'
import { EmptyState } from './EmptyState'
import { FLAGS, hubRecents, hubTiles, type HubTile } from '../../../shared/startup'

interface Props {
  /** Runs a command from the registry (the same handler the menu uses). */
  onCommand: (id: string) => void
  /** Profile's recent project files (after unlock only; the same list as File → Open recent). */
  recent: readonly string[]
  /** Cover pictures of unprotected recents. */
  covers: Readonly<Record<string, string>>
  onOpenRecent: (file: string) => void
  /** A project is open in the workspace: offers Continue. */
  continueName: string | null
  onContinue: () => void
}

const baseName = (f: string): string => f.split(/[\\/]/).pop() ?? f

/** Home / Project Hub: new and recent projects and the tools that need no project. Light: no media, no thumbnails but saved covers. */
export function HubView({ onCommand, recent, covers, onOpenRecent, continueName, onContinue }: Props): React.JSX.Element {
  // A tile whose command is not in the registry yet is not shown (no inert buttons).
  const tiles = hubTiles(FLAGS).filter((t) => commandById(t.command))
  const group = (g: HubTile['group']): React.JSX.Element[] =>
    tiles
      .filter((t) => t.group === g)
      .map((t) => (
        <button key={t.id} className="hub-tile" data-hub={t.id} title={t.hint} onClick={() => onCommand(t.command)}>
          <span className="hub-tile-label">{t.label}</span>
          <span className="muted small">{t.hint}</span>
        </button>
      ))
  const files = hubRecents(recent)
  return (
    <main className="hub-view" aria-label="Home">
      <h1 className="hub-title">Home</h1>
      {continueName !== null && (
        <section className="hub-section">
          <h2>Continue</h2>
          <button className="hub-tile hub-continue" data-hub="continue" title="Go back to the project that is open" onClick={onContinue}>
            <span className="hub-tile-label">{continueName}</span>
            <span className="muted small">Continue the open project</span>
          </button>
        </section>
      )}
      <section className="hub-section">
        <h2>Start</h2>
        <div className="hub-tiles">{group('start')}</div>
      </section>
      <section className="hub-section">
        <h2>Recent</h2>
        {files.length === 0 ? (
          <EmptyState model={RECENT_EMPTY} compact handlers={{ new: () => onCommand('file.new'), open: () => onCommand('file.open') }} />
        ) : (
          <ul className="hub-recent">
            {files.map((f) => (
              <li key={f}>
                <button className="hub-recent-item" data-hub="recent" title={f} onClick={() => onOpenRecent(f)}>
                  {covers[f] ? <img src={covers[f]} alt="" width={64} height={36} /> : <span className="hub-recent-blank" aria-hidden />}
                  <span>{baseName(f)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="hub-section">
        <h2>Tools</h2>
        <p className="muted small">These work without a project.</p>
        <div className="hub-tiles">{group('tools')}</div>
      </section>
    </main>
  )
}
