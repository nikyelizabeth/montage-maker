import { useState } from 'react'
import type { MusicSection, MusicTrack } from '../../../../shared/music/model'
import { INSTRUMENT_HOST_TRACK_TYPES } from '../../../../shared/music/model'
import { builtinPreset } from '../../../../shared/music/instrumentPresets'
import { samplerFromInstrument } from '../../../../shared/music/instrumentSampler'
import { trackIconGlyph } from '../../../../shared/musicUi'
import { OPEN_LOWER_EVENT } from '../../store/lowerPanel'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { InstrumentPicker } from './InstrumentPicker'
import { SamplerEditor } from './SamplerEditor'
import './trackInstrument.css'

/** Label for the button: the sampler when zones are mapped, otherwise the preset name ("Default voice" when none). */
export function instrumentLabel(track: MusicTrack): string {
  if (track.type === 'drum') return 'Drum Rack'
  const inst = track.instrument
  if (inst && samplerFromInstrument(inst)?.zones?.length) return 'Sampler'
  if (!inst?.preset) return 'Default voice'
  return builtinPreset(inst.preset)?.name ?? inst.preset
}

/**
 * Discoverable instrument control for MIDI/instrument tracks (FIX-instrument-discoverability). Opens the existing
 * InstrumentPicker + SamplerEditor in a dialog (same `setInstrument` commands, so one undo step per change). Drum tracks open
 * the Drum Rack tab of the lower panel instead. Other track types render nothing.
 */
export function TrackInstrumentButton({ track, section, testId = 'track-instrument' }: { track: MusicTrack; section: MusicSection; testId?: string }): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  const [problem, setProblem] = useState('')
  if (!INSTRUMENT_HOST_TRACK_TYPES.includes(track.type)) return null
  const label = instrumentLabel(track)
  const isDrum = track.type === 'drum'
  const title = isDrum ? `Open the Drum Rack for ${track.name}` : `Instrument for ${track.name}: ${label}. Choose a preset or edit sampler zones`
  return <>
    <Button kind="secondary" className="track-instrument-btn" data-testid={testId} aria-label={`Instrument: ${label}. ${title}`} title={`Choose instrument / sampler. ${title}`}
      onClick={() => (isDrum ? window.dispatchEvent(new CustomEvent(OPEN_LOWER_EVENT, { detail: 'drums' })) : setOpen(true))}>
      <span className="track-instrument-icon" aria-hidden="true">{trackIconGlyph(isDrum ? 'drums' : 'keys')}</span>
      <span className="track-instrument-label">{label}</span>
      <span className="track-instrument-caret" aria-hidden="true">{'▾'}</span>
    </Button>
    {open ? <Dialog title={`Instrument: ${track.name}`} onClose={() => setOpen(false)} size="L">
      <div className="track-instrument-dialog" data-testid="track-instrument-dialog">
        <InstrumentPicker track={track} onError={setProblem} />
        <h4>Sampler / zones</h4>
        <SamplerEditor track={track} section={section} onError={setProblem} />
        {problem ? <p className="muted" role="alert" data-testid="track-instrument-problem">{problem}</p> : null}
      </div>
    </Dialog> : null}
  </>
}
