import type { WorkspaceView } from '../../../shared/workspaceMode'
import { runCommand } from '../store/commands'

/**
 * What a studio shows when it has nothing to show yet (SH-2): an honest notice, never a mock screen. `unavailable`
 * is a plain message without controls; `empty` offers the add-actions that put content into THIS project. Count-free and
 * name-free on purpose: nothing from the project appears here.
 */
export function StudioNotice({ view }: { view: Exclude<WorkspaceView, { state: 'ready' }> }): React.JSX.Element {
  return (
    <div className="studio-notice" role="status" data-testid="studio-notice" data-state={view.state}>
      <h2>{view.title}</h2>
      <p>{view.message}</p>
      {view.state === 'empty' && view.actions.length > 0 && (
        <div className="studio-actions">
          {view.actions.map((a) => (
            <button key={a.id} onClick={() => void runCommand(a.command)}>
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
