import { shortcutGroups } from '../../../shared/commands'
import { platformOf } from '../store/menuItems'

/** Help > Keyboard shortcuts: a read-only list generated from the command registry (static descriptors only). */
export function ShortcutsDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const groups = shortcutGroups(platformOf())
  return (
    <div className="modal-backdrop" onClick={onClose} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="shortcuts-title">Keyboard shortcuts</h2>
        <div style={{ maxHeight: '60vh', overflow: 'auto' }} data-testid="shortcuts-list">
          {groups.map((g) => (
            <section key={g.category}>
              <h3>{g.category}</h3>
              <table style={{ width: '100%', tableLayout: 'fixed' }}>
                <tbody>
                  {g.rows.map((r) => (
                    <tr key={r.id}>
                      <td>{r.label}</td>
                      <td>
                        {r.keys.map((k) => (
                          <kbd key={k} style={{ marginRight: 6 }}>
                            {k}
                          </kbd>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
        <div className="modal-actions">
          <button className="primary" onClick={onClose} autoFocus>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
