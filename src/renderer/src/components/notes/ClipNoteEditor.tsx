import { useEffect, useRef, useState } from 'react'
import type { Marker } from '../../../../shared/montage/markers'
import { Button } from '../../ui/Button'
import { TextArea } from '../../ui/Fields'
import { useMenuDismiss } from '../../ui/useMenuDismiss'
import { usePopoverPlace } from '../usePopoverPlace'
import { setClipNoteText } from '../../store/markerEdits'
import './trackNotes.css'

/**
 * FIX-NOTES-timeline-review cp2: a small inline editor for a video clip note (a range marker's `note`, no new project field).
 * Opens right after "Note on clip…" and on double-click of a clip-note tag, so typing fills the tag. Each edit is the same
 * coalesced "Marker note" undo step as the Markers list; "Markers…" opens the full list (colour, range, name).
 */
export function ClipNoteEditor({ marker, left, top, editable, onClose, onOpenMarkers }: { marker: Marker; left: number; top: number; editable: boolean; onClose: () => void; onOpenMarkers: () => void }): React.JSX.Element {
  const { anchor, ref, style } = usePopoverPlace<HTMLSpanElement, HTMLDivElement>(true)
  const [why, setWhy] = useState<string | null>(null)
  const returnTo = useRef<HTMLElement | null>(typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null)
  const close = (): void => {
    onClose()
    returnTo.current?.focus?.()
  }
  const { surfaceProps } = useMenuDismiss({ open: true, onClose: close, refs: [ref], idle: false })
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('textarea')?.focus()
  }, [ref])
  const onKey = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      close()
      return
    }
    if (e.key !== 'Tab' || !ref.current) return
    const items = [...ref.current.querySelectorAll<HTMLElement>('textarea, button:not([disabled])')]
    if (!items.length) return
    const first = items[0], last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }
  return (
    <span ref={anchor} className="tl-note-anchor" style={{ left, top }}>
      <div ref={ref} role="dialog" aria-modal="false" aria-label="Clip note" className="ui-popover tn-popover" data-testid="clip-note-editor" style={style} {...surfaceProps} onKeyDown={onKey}>
        <div className="tn-editor">
          <div className="tn-head">
            <strong className="tn-track">Clip note</strong>
          </div>
          <TextArea
            label="Note"
            className="tn-field"
            rows={3}
            maxLength={2000}
            disabled={!editable}
            value={marker.note ?? ''}
            data-testid="clip-note-text"
            placeholder="Type a note…"
            onChange={(v) => setWhy(setClipNoteText(marker.id, v))}
          />
          {why ? <p className="ui-hint ui-tone-error" role="status" data-testid="clip-note-why">{why}</p> : null}
          <div className="tn-actions">
            <Button kind="ghost" data-testid="clip-note-markers" title="Open the Markers list (name, colour, range)" onClick={() => { onClose(); onOpenMarkers() }}>Markers…</Button>
            <Button kind="primary" data-testid="clip-note-done" onClick={close}>Done</Button>
          </div>
        </div>
      </div>
    </span>
  )
}
