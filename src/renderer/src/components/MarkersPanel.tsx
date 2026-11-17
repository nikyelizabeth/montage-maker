import { useEffect, useState } from 'react'
import { markersCsv, markersText, markerTime, MARKER_COLORS, MARKER_NAME_MAX, sortedMarkers, youtubeChapterText, type Marker } from '../../../shared/montage/markers'
import { addMarkerAt, markersOf, playheadNow, removeMarker, setMarker } from '../store/markerEdits'
import { activePreview } from '../preview/active'
import { useProjectState } from '../store/project'
import { Button } from '../ui/Button'

interface Props {
  markers: Marker[]
  editable: boolean
  onClose: () => void
  onNote: (text: string) => void
}

/** Session program In/Out for building a range marker (not saved; I/O here means these two times). */
type ProgramIO = { in: number | null; out: number | null }

/** The marker list (K10): jump to a marker, rename, recolour, set a note, remove, add at the playhead, export the list. */
export function MarkersPanel({ markers, editable, onClose, onNote }: Props): React.JSX.Element {
  const list = sortedMarkers(markers)
  const [open, setOpen] = useState<string | null>(null)
  const [io, setIo] = useState<ProgramIO>({ in: null, out: null })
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
  const save = async (kind: 'csv' | 'txt' | 'youtube'): Promise<void> => {
    if (protection !== null && !window.confirm('This project is protected. A marker list file is NOT encrypted. Save it anyway?')) return
    const yt = kind === 'youtube' ? youtubeChapterText(markersOf()) : null
    const text = kind === 'csv' ? markersCsv(markersOf()) : kind === 'youtube' ? yt!.text : markersText(markersOf())
    if (kind === 'youtube' && !text.trim()) {
      onNote(yt!.warnings[0] ?? 'No markers to export.')
      return
    }
    const file = await window.api.saveMarkerList(kind === 'youtube' ? 'txt' : kind, text).catch(() => null)
    if (file) {
      onNote(kind === 'youtube' && yt && !yt.ok ? `YouTube chapters saved: ${file} (${yt.warnings.join(' ')})` : kind === 'youtube' ? `YouTube chapters saved: ${file}` : `Marker list saved: ${file}`)
    }
  }
  const copyYoutube = async (): Promise<void> => {
    const yt = youtubeChapterText(markersOf())
    if (!yt.text.trim()) {
      onNote(yt.warnings[0] ?? 'No markers to copy.')
      return
    }
    try {
      await navigator.clipboard.writeText(yt.text)
      onNote(yt.ok ? 'YouTube chapters copied.' : `YouTube chapters copied. ${yt.warnings.join(' ')}`)
    } catch {
      onNote('Could not copy to the clipboard.')
    }
  }
  const addRangeFromIo = (): void => {
    if (io.in === null || io.out === null || !(io.out > io.in)) {
      onNote('Set In and Out first (buttons below), with Out after In.')
      return
    }
    say(addMarkerAt(io.in, { end: io.out, name: 'Range' }))
  }
  const btn: React.CSSProperties = { padding: '2px 8px' }
  return (
    <div
      role="dialog"
      aria-label="Markers"
      style={{ position: 'fixed', right: 16, bottom: 16, width: 380, maxHeight: '60vh', display: 'flex', flexDirection: 'column', background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-3)', zIndex: 60, color: 'var(--text)' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 10px', borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }}>
        <strong style={{ flex: 1 }}>Markers ({list.length})</strong>
        {editable && (
          <>
            <button style={btn} title="Add a marker at the playhead (M)" onClick={() => say(addMarkerAt(playheadNow()))}>
              + At playhead
            </button>
            <Button kind="ghost" title="Remember the playhead as program In" onClick={() => setIo((s) => ({ ...s, in: playheadNow() }))}>
              Set In
            </Button>
            <Button kind="ghost" title="Remember the playhead as program Out" onClick={() => setIo((s) => ({ ...s, out: playheadNow() }))}>
              Set Out
            </Button>
            <Button kind="ghost" title="Add a range marker from the remembered In and Out" onClick={addRangeFromIo}>
              Range from I/O
            </Button>
          </>
        )}
        <button style={btn} aria-label="Close the marker list" onClick={onClose}>
          ✕
        </button>
      </div>
      {editable && (io.in !== null || io.out !== null) && (
        <div style={{ padding: '4px 10px', fontSize: 'var(--font-xs)', color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
          Program I/O: {io.in !== null ? markerTime(io.in) : '—'} → {io.out !== null ? markerTime(io.out) : '—'}
          <Button kind="ghost" style={{ marginLeft: 8 }} onClick={() => setIo({ in: null, out: null })}>
            Clear I/O
          </Button>
        </div>
      )}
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
      <div style={{ display: 'flex', gap: 6, padding: '8px 10px', borderTop: '1px solid var(--border)', flexWrap: 'wrap' }}>
        <button style={btn} disabled={!list.length} onClick={() => void save('csv')}>
          Export CSV…
        </button>
        <button style={btn} disabled={!list.length} onClick={() => void save('txt')}>
          Export text…
        </button>
        <Button kind="ghost" disabled={!list.length} title="Description lines like 0:00 Title (first at 0:00, ≥3 chapters, ≥10 s apart)" onClick={() => void copyYoutube()}>
          Copy YouTube…
        </Button>
        <Button kind="ghost" disabled={!list.length} title="Save YouTube description chapter lines as a text file" onClick={() => void save('youtube')}>
          YouTube file…
        </Button>
        <span style={{ flex: 1, color: 'var(--muted)', fontSize: 'var(--font-xs)', alignSelf: 'center', textAlign: 'right' }}>Also written as chapters when you export</span>
      </div>
    </div>
  )
}
