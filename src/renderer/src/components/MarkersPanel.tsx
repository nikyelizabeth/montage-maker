import { useEffect, useState } from 'react'
import { markersCsv, markersText, markerTime, MARKER_COLORS, MARKER_NAME_MAX, sortedMarkers, type Marker } from '../../../shared/montage/markers'
import { addMarkerAt, markersOf, playheadNow, removeMarker, setMarker } from '../store/markerEdits'
import { activePreview } from '../preview/active'
import { useProjectState } from '../store/project'

interface Props {
  markers: Marker[]
  editable: boolean
  onClose: () => void
  onNote: (text: string) => void
}

/** The marker list (K10): jump to a marker, rename, recolour, set a note, remove, add at the playhead, export the list. */
export function MarkersPanel({ markers, editable, onClose, onNote }: Props): React.JSX.Element {
  const list = sortedMarkers(markers)
  const [open, setOpen] = useState<string | null>(null)
  useEffect(() => {
    const k = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  const say = (bad: string | null): void => {
    if (bad) onNote(bad)
  }
  const { protection } = useProjectState()
  const save = async (kind: 'csv' | 'txt'): Promise<void> => {
    if (protection !== null && !window.confirm('This project is protected. A marker list file is NOT encrypted. Save it anyway?')) return
    const text = kind === 'csv' ? markersCsv(markersOf()) : markersText(markersOf())
    const file = await window.api.saveMarkerList(kind, text).catch(() => null)
    if (file) onNote(`Marker list saved: ${file}`)
  }
  const btn: React.CSSProperties = { padding: '2px 8px' }
  return (
    <div
      role="dialog"
      aria-label="Markers"
      style={{ position: 'fixed', right: 16, bottom: 16, width: 380, maxHeight: '60vh', display: 'flex', flexDirection: 'column', background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-3)', zIndex: 60, color: 'var(--text)' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 10px', borderBottom: '1px solid var(--border)' }}>
        <strong style={{ flex: 1 }}>Markers ({list.length})</strong>
        {editable && (
          <button style={btn} title="Add a marker at the playhead (M)" onClick={() => say(addMarkerAt(playheadNow()))}>
            + At playhead
          </button>
        )}
        <button style={btn} aria-label="Close the marker list" onClick={onClose}>
          ✕
        </button>
      </div>
      <div style={{ overflowY: 'auto', padding: 6 }}>
        {!list.length && <p style={{ color: 'var(--muted)', margin: 8 }}>No markers yet. Press M on the timeline to add one at the playhead.</p>}
        {list.map((m) => (
          <div key={m.id} style={{ borderBottom: '1px solid var(--border)', padding: '4px 2px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span aria-hidden style={{ width: 10, height: 10, borderRadius: 2, background: m.color, flex: 'none' }} />
              <button style={{ ...btn, flex: 'none' }} title="Move the playhead here" onClick={() => activePreview()?.seek(m.t)}>
                {markerTime(m.t)}
                {m.end !== undefined ? ` → ${markerTime(m.end)}` : ''}
              </button>
              <input
                aria-label="Marker name"
                value={m.name}
                maxLength={MARKER_NAME_MAX}
                placeholder="Marker"
                disabled={!editable}
                style={{ flex: 1, minWidth: 0 }}
                onChange={(e) => say(setMarker(m.id, { name: e.target.value }, 'Rename marker', `mk-name-${m.id}`))}
              />
              <button style={btn} aria-label="Details" title="Colour, note, range" onClick={() => setOpen(open === m.id ? null : m.id)}>
                {open === m.id ? '▾' : '▸'}
              </button>
              {editable && (
                <button style={btn} aria-label="Remove this marker" title="Remove" onClick={() => say(removeMarker(m.id))}>
                  🗑
                </button>
              )}
            </div>
            {open === m.id && (
              <div style={{ display: 'grid', gap: 4, padding: '6px 0 2px 16px' }}>
                <div style={{ display: 'flex', gap: 4 }} role="group" aria-label="Colour">
                  {MARKER_COLORS.map((c) => (
                    <button
                      key={c}
                      aria-label={`Colour ${c}`}
                      aria-pressed={m.color === c}
                      disabled={!editable}
                      onClick={() => say(setMarker(m.id, { color: c }, 'Marker colour'))}
                      style={{ width: 18, height: 18, borderRadius: 4, background: c, border: m.color === c ? '2px solid var(--text)' : '1px solid var(--border)', padding: 0 }}
                    />
                  ))}
                </div>
                <textarea aria-label="Marker note" rows={2} placeholder="Note" disabled={!editable} value={m.note ?? ''} onChange={(e) => say(setMarker(m.id, { note: e.target.value }, 'Marker note', `mk-note-${m.id}`))} />
                {editable && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button style={btn} title="Make this a range that ends at the playhead" onClick={() => say(setMarker(m.id, { end: playheadNow() }, 'Marker range'))}>
                      Range to playhead
                    </button>
                    {m.end !== undefined && (
                      <button style={btn} onClick={() => say(setMarker(m.id, { clearEnd: true }, 'Marker range'))}>
                        Make a point
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 6, padding: '8px 10px', borderTop: '1px solid var(--border)' }}>
        <button style={btn} disabled={!list.length} onClick={() => void save('csv')}>
          Export CSV…
        </button>
        <button style={btn} disabled={!list.length} onClick={() => void save('txt')}>
          Export text…
        </button>
        <span style={{ flex: 1, color: 'var(--muted)', fontSize: 'var(--font-xs)', alignSelf: 'center', textAlign: 'right' }}>Also written as chapters when you export</span>
      </div>
    </div>
  )
}
