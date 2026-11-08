import { Button, Dialog } from '../../ui'
import type { MidiFileOutcome } from '../../store/midiFiles'

/** DAW-D15b: the result of a MIDI file import or export, with every warning listed (nothing is dropped silently). */
export function MidiFileDialog({ title, outcome, onClose }: { title: string; outcome: MidiFileOutcome; onClose: () => void }): React.JSX.Element {
  return (
    <Dialog title={title} onClose={onClose} actions={<Button autoFocus onClick={onClose} data-testid="midi-file-ok">OK</Button>}>
      <p role={outcome.ok ? 'status' : 'alert'} data-testid="midi-file-message">{outcome.message}</p>
      {outcome.warnings.length > 0 && (
        <>
          <p>Not everything could be kept:</p>
          <ul data-testid="midi-file-warnings">{outcome.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
        </>
      )}
    </Dialog>
  )
}
