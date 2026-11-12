import { Button, Dialog } from '../ui'
import { WHATS_NEW_ITEMS, WHATS_NEW_RELEASE } from '../../../shared/whatsNew'

/**
 * Help > What's new (PQ-7): the release's features and the demo project that shows them. The demo opens as a new,
 * unsaved copy through `onDemo`; nothing in the user's files changes.
 */
export function WhatsNewDialog({ onClose, onDemo }: { onClose: () => void; onDemo: () => void }): React.JSX.Element {
  return (
    <Dialog
      title={`What's new in ${WHATS_NEW_RELEASE}`}
      onClose={onClose}
      actions={
        <>
          <Button onClick={onClose}>Close</Button>
          <Button className="primary" onClick={onDemo} data-testid="whats-new-demo">
            Open demo project
          </Button>
        </>
      }
    >
      <ul className="whats-new-list" data-testid="whats-new-list">
        {WHATS_NEW_ITEMS.map((item) => (
          <li key={item.title}>
            <strong>{item.title}</strong>
            <span> — {item.detail}</span>
          </li>
        ))}
      </ul>
      <p>The demo project is a new, unsaved copy made from generated sample music. Your own projects are not changed.</p>
    </Dialog>
  )
}
