interface Props {
  name: string
  /** What happens next, e.g. "opening another project". */
  action: string
  onSave: () => void
  onDiscard: () => void
  onCancel: () => void
}

export function UnsavedDialog({ name, action, onSave, onDiscard, onCancel }: Props): React.JSX.Element {
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && onCancel()}>
      <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="unsaved-title">
        <h2 id="unsaved-title">Save changes to {name}?</h2>
        <p className="muted">Your changes will be lost if you continue {action} without saving.</p>
        <div className="modal-actions row">
          <button className="primary" title={`Save ${name}, then continue ${action}.`} onClick={onSave} autoFocus>
            Save
          </button>
          <button title={`Continue ${action} and discard every change made since ${name} was last saved. This cannot be undone.`} onClick={onDiscard}>
            Don't save
          </button>
          <button title={`Stay here without saving; nothing is lost and ${action} does not happen.`} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
