import { useEffect, useState } from 'react'
import { readMusic } from '../../../../shared/music/model'
import { saveExchangePackage, type ExchangeSaveChoice } from '../../store/exchangeImport'
import type { MidiFileOutcome } from '../../store/midiFiles'
import { engineSectionNow } from '../../store/automationControl'
import * as store from '../../store/project'
import { Button, Checkbox, Dialog, ProgressBar, SegmentedControl } from '../../ui'

/**
 * R14-exchange-ui: File > Export > Save exchange package…. A few choices, then main asks for the folder, renders one stem per
 * track through the normal stem render (each shows in Jobs) and writes the package; this dialog shows progress and can cancel.
 * Protected projects always get WAV stems (the whole package is encrypted). The result goes to the shared result dialog.
 */
type Phase = { kind: 'choose' } | { kind: 'saving'; done: number; total: number; name: string }

export function ExchangeSaveDialog({ onClose, onDone }: { onClose: () => void; onDone: (o: MidiFileOutcome) => void }): React.JSX.Element {
  const [choice, setChoice] = useState<ExchangeSaveChoice>({ format: 'wav', bitDepth: 24, midi: true })
  const [phase, setPhase] = useState<Phase>({ kind: 'choose' })
  const read = readMusic(store.getState().project.music)
  const section = read.status === 'ok' ? read.section : null
  const isProtected = !!store.getState().protection
  const empty = !section || (section.tracks.length === 0 && !section.midi?.clips.length)

  useEffect(() => window.api.audio.exchange.onProgress((p) => setPhase((cur) => (cur.kind === 'saving' ? { kind: 'saving', ...p } : cur))), [])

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
      <Dialog title="Save exchange package" onClose={() => void window.api.audio.exchange.cancel()} dismissible={false}
        actions={<Button onClick={() => void window.api.audio.exchange.cancel()} data-testid="exchange-cancel">Cancel</Button>}>
        <p role="status" data-testid="exchange-progress">{phase.total ? `Writing ${Math.min(phase.done + 1, phase.total)} of ${phase.total}${phase.name ? `: ${phase.name}` : ''}` : 'Choose where to save the package…'}</p>
        <ProgressBar label="Exchange package progress" value={value} />
      </Dialog>
    )
  }

  return (
    <Dialog title="Save exchange package" onClose={onClose}
      actions={<>
        <Button onClick={onClose}>Cancel</Button>
        <Button kind="primary" disabled={empty} onClick={() => void save()} data-testid="exchange-save">Save package…</Button>
      </>}>
      <div data-testid="exchange-save-dialog" style={{ display: 'grid', gap: 'var(--space-4)', justifyItems: 'start' }}>
        <SegmentedControl label="Stem format" showLabel value={isProtected ? 'wav' : choice.format}
          items={[{ id: 'wav', label: 'WAV' }, { id: 'flac', label: 'FLAC', disabled: isProtected, title: isProtected ? 'Protected projects are exchanged as WAV' : undefined }]}
          onChange={(format) => setChoice({ ...choice, format })} />
        <SegmentedControl label="Bit depth" showLabel value={String(choice.bitDepth) as '16' | '24'}
          items={[{ id: '16', label: '16-bit' }, { id: '24', label: '24-bit' }]}
          onChange={(b) => setChoice({ ...choice, bitDepth: b === '16' ? 16 : 24 })} />
        <Checkbox label="MIDI files for MIDI tracks" checked={choice.midi} onChange={(midi) => setChoice({ ...choice, midi })} testId="exchange-midi" />
        {isProtected && <p className="ui-hint">This project is protected: the package is encrypted and opens only in Montage Mirage with this project unlocked.</p>}
        {empty && <p className="ui-hint" role="status">This song has no tracks yet.</p>}
      </div>
    </Dialog>
  )
}
