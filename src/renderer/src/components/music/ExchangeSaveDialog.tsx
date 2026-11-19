import { useEffect, useRef, useState } from 'react'
import { readMusic } from '../../../../shared/music/model'
import { cancelExchangeSave, onExchangeProgress, saveExchangePackage, type ExchangeSaveChoice } from '../../store/exchangeImport'
import type { MidiFileOutcome } from '../../store/midiFiles'
import { engineSectionNow } from '../../store/automationControl'
import * as store from '../../store/project'
import { Button, Checkbox, Dialog, ProgressBar, SegmentedControl } from '../../ui'
import { InfoTip } from '../InfoTip'

/**
 * R14-exchange-ui: File > Export > Save exchange package…. A few choices, then main asks for the folder, renders one stem per
 * track through the normal stem render (each shows in Jobs) and writes the package; this dialog shows progress and can cancel.
 * Protected projects always get WAV stems (the whole package is encrypted). The result goes to the shared result dialog.
 * FIX-R14-exchange-ui-review: the progress view takes focus on its Cancel button and Esc there = Cancel (local, the shared
 * Dialog is unchanged); the protected explanation lives in an InfoTip; labels and segments sit in a two-column grid.
 */
type Phase = { kind: 'choose' } | { kind: 'saving'; done: number; total: number; name: string }

/** Text of the dialog's InfoTip (exported for the unit test). */
export function exchangeTipText(isProtected: boolean): string {
  const base = 'Stems are rendered one per track; MIDI tracks can also be saved as .mid files. See Help › Music Video › Stem exchange.'
  return isProtected
    ? 'This project is protected: the package is encrypted and opens only in Montage Mirage with this project unlocked. Stems are saved as WAV. See Help › Music Video › Stem exchange.'
    : base
}

export function ExchangeSaveDialog({ onClose, onDone }: { onClose: () => void; onDone: (o: MidiFileOutcome) => void }): React.JSX.Element {
  const [choice, setChoice] = useState<ExchangeSaveChoice>({ format: 'wav', bitDepth: 24, midi: true })
  const [phase, setPhase] = useState<Phase>({ kind: 'choose' })
  const cancelBtn = useRef<HTMLButtonElement>(null)
  const read = readMusic(store.getState().project.music)
  const section = read.status === 'ok' ? read.section : null
  const isProtected = !!store.getState().protection
  const empty = !section || (section.tracks.length === 0 && !section.midi?.clips.length)

  useEffect(() => onExchangeProgress((p) => setPhase((cur) => (cur.kind === 'saving' ? { kind: 'saving', ...p } : cur))), [])
  // The Save button that had focus is gone once the progress view shows: move focus to its Cancel.
  useEffect(() => { if (phase.kind === 'saving') cancelBtn.current?.focus() }, [phase.kind])

  const save = async (): Promise<void> => {
    if (!section) return
    setPhase({ kind: 'saving', done: 0, total: 0, name: '' })
    const file = store.getState().filePath
    const title = file ? file.replace(/^.*[\\/]/, '').replace(/(\.montage)?\.[^.]+$/i, '') : 'Song'
    const o = await saveExchangePackage(choice, engineSectionNow(section), title)
    if (o) onDone(o)
    else setPhase({ kind: 'choose' }) // cancelled in the folder dialog or with Cancel
  }

  if (phase.kind === 'saving') {
    const value = phase.total ? phase.done / phase.total : undefined
    return (
      // Esc = Cancel. The progress Dialog is not dismissible (no backdrop/X close mid-save), so Escape bubbles here.
      <div style={{ display: 'contents' }} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); cancelExchangeSave() } }}>
        <Dialog title="Save exchange package" onClose={cancelExchangeSave} dismissible={false}
          actions={<Button ref={cancelBtn} onClick={cancelExchangeSave} data-testid="exchange-cancel">Cancel</Button>}>
          <p role="status" data-testid="exchange-progress">{phase.total ? `Writing ${Math.min(phase.done + 1, phase.total)} of ${phase.total}${phase.name ? `: ${phase.name}` : ''}` : 'Choose where to save the package…'}</p>
          <ProgressBar label="Exchange package progress" value={value} />
        </Dialog>
      </div>
    )
  }

  return (
    <Dialog title="Save exchange package" onClose={onClose}
      actions={<>
        <Button onClick={onClose}>Cancel</Button>
        <Button kind="primary" disabled={empty} onClick={() => void save()} data-testid="exchange-save">Save package…</Button>
      </>}>
      <div data-testid="exchange-save-dialog" style={{ display: 'grid', gridTemplateColumns: 'max-content auto', columnGap: 'var(--space-3)', rowGap: 'var(--space-4)', alignItems: 'center', justifyItems: 'start' }}>
        <span className="ui-segmented-label" aria-hidden="true">Stem format</span>
        {/* The InfoTip follows the control (not in the head): the Dialog focuses its first focusable item, and a focused InfoTip opens. */}
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <SegmentedControl label="Stem format" value={isProtected ? 'wav' : choice.format}
            items={[{ id: 'wav', label: 'WAV' }, { id: 'flac', label: 'FLAC', disabled: isProtected, title: isProtected ? 'Protected projects are exchanged as WAV' : undefined }]}
            onChange={(format) => setChoice({ ...choice, format })} />
          <span data-testid="exchange-info"><InfoTip topic="Exchange packages">{exchangeTipText(isProtected)}</InfoTip></span>
        </span>
        <span className="ui-segmented-label" aria-hidden="true">Bit depth</span>
        <SegmentedControl label="Bit depth" value={String(choice.bitDepth) as '16' | '24'}
          items={[{ id: '16', label: '16-bit' }, { id: '24', label: '24-bit' }]}
          onChange={(b) => setChoice({ ...choice, bitDepth: b === '16' ? 16 : 24 })} />
        <div style={{ gridColumn: '1 / -1' }}>
          <Checkbox label="MIDI files for MIDI tracks" checked={choice.midi} onChange={(midi) => setChoice({ ...choice, midi })} testId="exchange-midi" />
        </div>
        {isProtected && <span className="ui-segmented-label" data-testid="exchange-encrypted" style={{ gridColumn: '1 / -1' }}>Encrypted package</span>}
        {empty && <p className="ui-hint" role="status" style={{ gridColumn: '1 / -1' }}>This song has no tracks yet.</p>}
      </div>
    </Dialog>
  )
}
