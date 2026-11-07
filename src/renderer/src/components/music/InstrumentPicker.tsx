import { useState } from 'react'
import type { MusicTrack } from '../../../../shared/music/model'
import { INSTRUMENT_PRESETS, builtinPreset } from '../../../../shared/music/instrumentPresets'
import { musicCommand } from '../../store/musicEdits'

/**
 * Searchable built-in instrument list for one MIDI/instrument/drum track (DAW-D9). The choice is one undoable
 * `setInstrument` command; Play and Mix as WAV use the same voice. An unknown stored preset id is shown as-is and kept.
 */
export function InstrumentPicker({ track, onError }: { track: MusicTrack; onError: (message: string) => void }): React.JSX.Element {
  const [query, setQuery] = useState('')
  const current = track.instrument?.preset ?? ''
  const known = builtinPreset(current)
  const q = query.trim().toLowerCase()
  const shown = INSTRUMENT_PRESETS.filter(p => !q || p.name.toLowerCase().includes(q) || p.id === current)
  const choose = (preset: string): void => {
    const error = musicCommand({ op: 'setInstrument', id: track.id, instrument: preset ? { ...track.instrument, preset } : null })
    onError(error ?? '')
  }
  return <span className="instrument-picker" data-testid="instrument-picker">
    <label>Find instrument <input type="search" value={query} data-testid="instrument-search" onChange={e => setQuery(e.target.value)} /></label>
    <label>Instrument <select value={current} data-testid="instrument-select" onChange={e => choose(e.target.value)}>
      <option value="">Default voice</option>
      {current && !known && <option value={current}>{current} (custom, kept)</option>}
      {shown.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select></label>
  </span>
}
