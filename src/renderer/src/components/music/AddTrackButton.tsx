import { useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { Button } from '../../ui/Button'
import { ContextMenu } from '../ContextMenu'
import { DAW_ADD_TRACK_CHOICES, runDawAddTrack } from '../../store/musicAddTrack'
import { isViewWindow } from '../../store/project'
import { runCommand } from '../../store/commands'
import { TrackPresetDialog } from './TrackPresetDialog'

/**
 * Green (primary/accent) "+ Add track" control shared by Music and Music Video.
 * Opens Audio / MIDI / Drum / Bus / Return; Audio / Instrument also run the registry commands.
 */
export function AddTrackButton({
  section,
  compact = false
}: {
  section: MusicSection
  /** Icon-only "+" for the Combined bar slot. */
  compact?: boolean
}): React.JSX.Element | null {
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const [presets, setPresets] = useState(false)
  if (isViewWindow()) return null
  return (
    <>
      <Button
        kind="primary"
        data-testid="arr-add-track"
        title="Add a track (Audio, MIDI / Instrument, Drum / Pads, Bus or Return)"
        aria-haspopup="menu"
        aria-expanded={!!menu}
        onClick={(e) => {
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
          setMenu({ x: r.left, y: r.bottom + 4 })
        }}
      >
        {compact ? '+' : '+ Add track'}
      </Button>
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={[
            ...DAW_ADD_TRACK_CHOICES.map((c) => ({
              label: c.label,
              title: c.title,
              onSelect: () => {
                if (c.id === 'audio') void runCommand('music.addAudioTrack')
                else if (c.id === 'midiInstrument') void runCommand('music.addInstrumentTrack')
                else runDawAddTrack(section, c.id)
              }
            })),
            { label: 'From preset…', title: 'Add a track from a saved track or strip preset', onSelect: () => setPresets(true) }
          ]}
        />
      )}
      {presets && <TrackPresetDialog mode="apply" onClose={() => setPresets(false)} />}
    </>
  )
}

/** Empty-arrangement primary pair (registry commands). */
export function EmptyAddTrackPrimaries(): React.JSX.Element | null {
  if (isViewWindow()) return null
  return (
    <span className="arr-empty-add" data-testid="arr-empty-add">
      <Button kind="primary" data-testid="arr-add-audio-track" onClick={() => void runCommand('music.addAudioTrack')}>
        Add audio track
      </Button>
      <Button kind="primary" data-testid="arr-add-instrument-track" onClick={() => void runCommand('music.addInstrumentTrack')}>
        Add instrument track
      </Button>
    </span>
  )
}
