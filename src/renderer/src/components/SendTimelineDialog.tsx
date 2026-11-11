import { useEffect, useState } from 'react'
import { Button, Dialog, ListRow } from '../ui'
import { timelineApps, type TimelineApp } from '../store/timelineInterchange'

/**
 * File › Export › Send timeline to… (FEATURE-timeline-interchange): the editors found on this computer.
 * Picking one saves the timeline in that editor's format, starts it and shows the file.
 */
export function SendTimelineDialog({ onPick, onClose }: { onPick: (app: TimelineApp) => void; onClose: () => void }): React.JSX.Element {
  const [apps, setApps] = useState<TimelineApp[] | null>(null)
  useEffect(() => {
    let live = true
    void timelineApps().then((a) => live && setApps(a))
    return () => {
      live = false
    }
  }, [])
  return (
    <Dialog title="Send timeline to" onClose={onClose} actions={<Button onClick={onClose} data-testid="send-timeline-cancel">Cancel</Button>}>
      {apps === null && <p role="status">Looking for editors…</p>}
      {apps?.length === 0 && (
        <p role="status" data-testid="send-timeline-none">
          No supported editor was found (DaVinci Resolve or Adobe Premiere Pro). Use Export › Timeline for other editors to save a file for any editor.
        </p>
      )}
      {!!apps?.length && (
        <div role="list" data-testid="send-timeline-apps">
          {apps.map((a) => (
            <div role="listitem" key={a.id}>
              <ListRow onClick={() => onPick(a)} title={a.importHint ? `Then in ${a.name}: ${a.importHint}` : undefined}>
                {a.name}
              </ListRow>
            </div>
          ))}
        </div>
      )}
    </Dialog>
  )
}
