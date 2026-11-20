import { useEffect, useRef, useState } from 'react'
import {
  filterMarkersByColor,
  markersClientNotes,
  markersCsv,
  markersText,
  markerTime,
  MARKER_COLORS,
  MARKER_COLOR_NAMES,
  MARKER_NAME_MAX,
  sortedMarkers,
  youtubeChapterText,
  type Marker,
  type MarkerExportOptions
} from '../../../shared/montage/markers'
import { addMarkerAt, markersOf, playheadNow, removeMarker, setMarker } from '../store/markerEdits'
import { activePreview } from '../preview/active'
import { registerCommands, runCommand } from '../store/commands'
import { useProjectState } from '../store/project'
import { Button } from '../ui/Button'
import { InfoTip } from './InfoTip'

interface Props {
  markers: Marker[]
  editable: boolean
  onClose: () => void
  onNote: (text: string) => void
}

/** Session program In/Out for building a range marker (not saved; I/O here means these two times). */
type ProgramIO = { in: number | null; out: number | null }

type ExportKind = 'csv' | 'txt' | 'client' | 'youtube'

const ioLabel = (t: number | null): string => (t === null ? 'not set' : markerTime(t))

/** The marker list (K10): jump to a marker, rename, recolour, set a note, remove, add at the playhead, export the list. */
export function MarkersPanel({ markers, editable, onClose, onNote }: Props): React.JSX.Element {
  const { project, protection } = useProjectState()
  const [open, setOpen] = useState<string | null>(null)
  const [io, setIo] = useState<ProgramIO>({ in: null, out: null })
  const [colorFilter, setColorFilter] = useState<string | null>(null)
  const list = colorFilter ? filterMarkersByColor(markers, colorFilter) : sortedMarkers(markers)
  const ioReady = io.in !== null && io.out !== null && io.out > io.in
  const exportOpts = (): MarkerExportOptions => {
    const rational = project.render.fpsRational
    return {
      fps: project.render.fps,
      ...(rational ? { fpsRational: rational } : {}),
      ...(colorFilter ? { color: colorFilter } : {})
    }
  }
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
  const exportText = (kind: ExportKind): string => {
    const opts = exportOpts()
    const src = markersOf()
    if (kind === 'csv') return markersCsv(src, opts)
    if (kind === 'client') return markersClientNotes(src, opts)
    if (kind === 'youtube') return youtubeChapterText(src).text
    return markersText(src, opts)
  }
  const save = async (kind: ExportKind): Promise<void> => {
    if (protection !== null && !window.confirm('This project is protected. A marker list file is NOT encrypted. Save it anyway?')) return
    const yt = kind === 'youtube' ? youtubeChapterText(markersOf()) : null
    const text = kind === 'youtube' ? yt!.text : exportText(kind)
    if (kind === 'youtube' && !text.trim()) {
      onNote(yt!.warnings[0] ?? 'No markers to export.')
      return
    }
    if ((kind === 'csv' || kind === 'txt' || kind === 'client') && !list.length) {
      onNote('No markers to export.')
      return
    }
    const fileKind = kind === 'csv' ? 'csv' : 'txt'
    const file = await window.api.saveMarkerList(fileKind, text).catch(() => null)
    if (file) {
      onNote(
        kind === 'youtube' && yt && !yt.ok
          ? `Chapter list saved: ${file} (${yt.warnings.join(' ')})`
          : kind === 'youtube'
            ? `Chapter list saved: ${file}`
            : kind === 'client'
              ? `Client notes saved: ${file}`
              : `Marker list saved: ${file}`
      )
    }
  }
  const copyText = async (kind: ExportKind): Promise<void> => {
    if (kind === 'youtube') {
      const yt = youtubeChapterText(markersOf())
      if (!yt.text.trim()) {
        onNote(yt.warnings[0] ?? 'No markers to copy.')
        return
      }
      try {
        await navigator.clipboard.writeText(yt.text)
        onNote(yt.ok ? 'Chapter list copied.' : `Chapter list copied. ${yt.warnings.join(' ')}`)
      } catch {
        onNote('Could not copy to the clipboard.')
      }
      return
    }
    if (!list.length) {
      onNote('No markers to copy.')
      return
    }
    const text = exportText(kind)
    try {
      await navigator.clipboard.writeText(text)
      onNote(kind === 'csv' ? 'Marker CSV copied.' : kind === 'client' ? 'Client notes copied.' : 'Marker list copied.')
    } catch {
      onNote('Could not copy to the clipboard.')
    }
  }
  const clearIo = (): void => setIo({ in: null, out: null })
  const live = useRef({ io, onNote, copyYoutube: (): void => {} })
  live.current.io = io
  live.current.onNote = onNote
  live.current.copyYoutube = () => {
    void copyText('youtube')
  }
  useEffect(() => {
    if (!editable) return
    return registerCommands({
      'timeline.setProgramMarkerIn': { run: () => setIo((s) => ({ ...s, in: playheadNow() })) },
      'timeline.setProgramMarkerOut': { run: () => setIo((s) => ({ ...s, out: playheadNow() })) },
      'timeline.rangeFromProgramIO': {
        run: () => {
          const cur = live.current.io
          if (cur.in === null || cur.out === null || !(cur.out > cur.in)) {
            live.current.onNote('Set In and Out first (buttons above), with Out after In.')
            return
          }
          const bad = addMarkerAt(cur.in, { end: cur.out, name: 'Range' })
          if (bad) live.current.onNote(bad)
        }
      },
      'timeline.copyYoutubeChapters': { run: () => live.current.copyYoutube() }
    })
  }, [editable])
  const btn: React.CSSProperties = { padding: '2px 8px' }
  return (
    <div
      role="dialog"
      aria-label="Markers"
      style={{ position: 'fixed', right: 16, bottom: 16, width: 380, maxHeight: '60vh', display: 'flex', flexDirection: 'column', background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-3)', zIndex: 60, color: 'var(--text)' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 10px', borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }}>
        <strong style={{ flex: 1 }}>Markers ({list.length}{colorFilter ? ` / ${markers.length}` : ''})</strong>
        {editable && (
          <>
            <Button title="Add a marker at the playhead (M)" shortcut="M" onClick={() => say(addMarkerAt(playheadNow()))}>
              + At playhead
            </Button>
            <Button title="Remember the program playhead as In" onClick={() => void runCommand('timeline.setProgramMarkerIn')}>
              Set In
            </Button>
            <Button title="Remember the program playhead as Out" onClick={() => void runCommand('timeline.setProgramMarkerOut')}>
              Set Out
            </Button>
            <Button
              title={ioReady ? 'Add a range marker from the remembered In and Out' : 'Set both program In and Out first (Out must be after In)'}
              disabled={!ioReady}
              onClick={() => void runCommand('timeline.rangeFromProgramIO')}
            >
              Range from I/O
            </Button>
            <Button kind="ghost" title="Clear In/Out" aria-label="Clear In/Out" onClick={clearIo}>
              Clear In/Out
            </Button>
          </>
        )}
        <Button kind="ghost" aria-label="Close the marker list" onClick={onClose}>
          ✕
        </Button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }} role="group" aria-label="Filter by colour">
        <span style={{ fontSize: 'var(--font-xs)', color: 'var(--muted)' }}>Colour</span>
        <button
          style={{ ...btn, border: colorFilter === null ? '2px solid var(--text)' : '1px solid var(--border)' }}
          aria-pressed={colorFilter === null}
          title="Show every colour"
          onClick={() => setColorFilter(null)}
        >
          All
        </button>
        {MARKER_COLORS.map((c) => (
          <button
            key={c}
            aria-label={`Filter ${MARKER_COLOR_NAMES[c] ?? c}`}
            aria-pressed={colorFilter === c}
            title={`Show ${MARKER_COLOR_NAMES[c] ?? c} only`}
            onClick={() => setColorFilter(colorFilter === c ? null : c)}
            style={{ width: 18, height: 18, borderRadius: 4, background: c, border: colorFilter === c ? '2px solid var(--text)' : '1px solid var(--border)', padding: 0 }}
          />
        ))}
      </div>
      {editable && (
        <div
          data-testid="markers-program-io"
          style={{ padding: '4px 10px', fontSize: 'var(--font-xs)', color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}
          aria-live="polite"
        >
          Program In: <strong style={{ color: 'var(--text)' }}>{ioLabel(io.in)}</strong>
          {' · '}
          Out: <strong style={{ color: 'var(--text)' }}>{ioLabel(io.out)}</strong>
        </div>
      )}
      <div style={{ overflowY: 'auto', padding: 6 }}>
        {!list.length && (
          <p style={{ color: 'var(--muted)', margin: 8 }}>
            {colorFilter ? 'No markers of that colour.' : 'No markers yet. Press M on the timeline to add one at the playhead.'}
          </p>
        )}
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
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '8px 10px', borderTop: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <Button kind="ghost" disabled={!list.length} onClick={() => void save('csv')}>
            Export CSV…
          </Button>
          <Button kind="ghost" disabled={!list.length} onClick={() => void save('txt')}>
            Export text…
          </Button>
          <Button kind="ghost" disabled={!list.length} title="Client notes layout with project timecode" onClick={() => void save('client')}>
            Client notes…
          </Button>
          <Button kind="ghost" disabled={!list.length} title="Copy the CSV cue list" onClick={() => void copyText('csv')}>
            Copy CSV
          </Button>
          <Button kind="ghost" disabled={!list.length} title="Copy the plain cue list" onClick={() => void copyText('txt')}>
            Copy text
          </Button>
          <Button kind="ghost" disabled={!list.length} title="Copy client notes for review" onClick={() => void copyText('client')}>
            Copy notes
          </Button>
          <InfoTip topic="chapters on export">Also written as chapters when you export a video (MP4/MKV).</InfoTip>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <Button kind="ghost" disabled={!markers.length} title="Description chapter lines like 0:00 Title for video platforms (first at 0:00, ≥3 chapters, ≥10 s apart)" onClick={() => void runCommand('timeline.copyYoutubeChapters')}>
            Copy chapter list…
          </Button>
          <Button kind="ghost" disabled={!markers.length} title="Save description chapter lines as a text file for video platforms" onClick={() => void save('youtube')}>
            Chapter list file…
          </Button>
        </div>
      </div>
    </div>
  )
}
