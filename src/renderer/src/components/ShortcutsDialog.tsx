import { shortcutGroups } from '../../../shared/commands'
import { platformOf } from '../store/menuItems'
import { Button, Dialog } from '../ui'

/** Help > Keyboard shortcuts: a read-only list generated from the command registry (static descriptors only). */
export function ShortcutsDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const groups = shortcutGroups(platformOf())
  return (
    <Dialog
      title="Keyboard shortcuts"
      onClose={onClose}
      width={640}
      actions={
        <Button kind="primary" onClick={onClose} autoFocus>
          Close
        </Button>
      }
    >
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
    </Dialog>
  )
}
