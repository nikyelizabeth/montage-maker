import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { LyricsPanel } from './lyricsPanel'
import { replaceLyrics } from '../store/lyricEdits'
import { registerCommands } from '../store/commands'
import * as store from '../store/project'
import { usePreviewState } from '../preview/active'
import { markerSnapPoints } from '../../../shared/montage/markers'

/**
 * Mounts LyricsPanel on Music Video (Combined): Edit › Timeline › Lyrics timing… and Ctrl K
 * (`timeline.lyrics`). Persists to `arrangement.lyrics` with undo. Analysis assist stays unfinished.
 * Word split may snap to arrangement marker times (caller-supplied; no audio align).
 */
export function LyricsHost(): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const project = useSyncExternalStore(store.subscribe, () => store.getState().project)
  const preview = usePreviewState()
  const events = project.arrangement.lyrics ?? []
  const playhead = preview?.time ?? 0
  const snapBeats = useMemo(
    () => markerSnapPoints(project.arrangement.markers),
    [project.arrangement.markers],
  )
  useEffect(
    () =>
      registerCommands({
        'timeline.lyrics': { run: () => setOpen(true) }
      }),
    []
  )

  useEffect(() => {
    if (!note) return
    const id = window.setTimeout(() => setNote(null), 4000)
    return () => window.clearTimeout(id)
  }, [note])

  if (!open) return null

  return (
    <>
      <LyricsPanel
        events={events}
        editable
        playheadSeconds={playhead}
        snapBeats={snapBeats}
        onChange={(next, label) => replaceLyrics(next, label)}
        onClose={() => setOpen(false)}
        onNote={setNote}
      />
      {note && (
        <div
          role="status"
          data-testid="lyrics-note"
          style={{
            position: 'fixed',
            right: 16,
            bottom: 16,
            marginBottom: '62vh',
            zIndex: 61,
            padding: '6px 10px',
            background: 'var(--panel)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm, 4px)',
            color: 'var(--text)',
            fontSize: 'var(--font-sm)',
            maxWidth: 360
          }}
        >
          {note}
        </div>
      )}
    </>
  )
}
