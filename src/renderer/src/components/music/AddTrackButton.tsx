import { useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { Button } from '../../ui/Button'
import { ContextMenu } from '../ContextMenu'
import { DAW_ADD_TRACK_CHOICES, runDawAddTrack } from '../../store/musicAddTrack'
import { isViewWindow } from '../../store/project'

/**
 * Green (primary/accent) "+ Add track" control shared by Music and Music Video.
 * Opens Audio / MIDI / Drum / Bus / Return and runs existing musicCommand ops.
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
          items={DAW_ADD_TRACK_CHOICES.map((c) => ({
            label: c.label,
            title: c.title,
            onSelect: () => {
              runDawAddTrack(section, c.id)
            }
          }))}
        />
      )}
    </>
  )
}
