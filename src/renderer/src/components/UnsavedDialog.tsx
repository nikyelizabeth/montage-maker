import { Button, Dialog } from '../ui'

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
    <Dialog
      title={`Save changes to ${name}?`}
      icon="warn"
      onClose={onCancel}
      width={460}
      actions={
        <>
          <Button autoFocus title={`Stay here without saving; nothing is lost and ${action} does not happen.`} onClick={onCancel}>
            Cancel
          </Button>
          <Button title={`Continue ${action} and discard every change made since ${name} was last saved. This cannot be undone.`} onClick={onDiscard}>
            Don&apos;t save
          </Button>
          <Button kind="primary" title={`Save ${name}, then continue ${action}.`} onClick={onSave}>
            Save
          </Button>
        </>
      }
    >
      <p className="muted">Your changes will be lost if you continue {action} without saving.</p>
    </Dialog>
  )
}
