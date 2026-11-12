import { useEffect, useRef, useState } from 'react'
import { Button, Dialog, ListRow } from '../ui'
import { NO_TIMELINE_APPS_TEXT, timelineAppDetail, timelineApps, type TimelineApp } from '../store/timelineInterchange'

/**
 * File › Export › Send timeline to… (FEATURE-timeline-interchange): the editors found on this computer.
 * Picking one saves the timeline in that editor's format, starts it and shows the file.
 */
export function SendTimelineDialog({ onPick, onClose }: { onPick: (app: TimelineApp) => void; onClose: () => void }): React.JSX.Element {
  const [apps, setApps] = useState<TimelineApp[] | null>(null)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let live = true
    void timelineApps().then((a) => live && setApps(a))
    return () => {
      live = false
    }
  }, [])
  // The editors arrive after the dialog opened (focus on Cancel then): move focus to the first one, the primary choice.
  useEffect(() => {
    if (apps?.length) list.current?.querySelector<HTMLButtonElement>('button.ui-list-row')?.focus()
  }, [apps])
  return (
    <Dialog title="Send timeline to" onClose={onClose} actions={<Button onClick={onClose} data-testid="send-timeline-cancel">Cancel</Button>}>
      {apps === null && <p role="status">Looking for editors…</p>}
      {apps?.length === 0 && (
        <p role="status" data-testid="send-timeline-none">
          {NO_TIMELINE_APPS_TEXT}
        </p>
      )}
      {!!apps?.length && (
        <div role="list" data-testid="send-timeline-apps" ref={list}>
          {apps.map((a) => (
            <div role="listitem" key={a.id}>
              <ListRow onClick={() => onPick(a)} title={a.importHint ? `Then in ${a.name}: ${a.importHint}` : undefined}>
                <span>{a.name}</span>
                <span className="muted small" data-testid="send-timeline-app-detail">
                  {timelineAppDetail(a)}
                </span>
              </ListRow>
            </div>
          ))}
        </div>
      )}
    </Dialog>
  )
}
