import { useState } from 'react'
import {
  LYRIC_ANALYSIS_ASSIST,
  LYRIC_TEXT_MAX,
  applyLyricOp,
  lyricTime,
  parseLrc,
  sortedLyricEvents,
  type LyricEvent,
  type LyricOp,
} from '../../../shared/montage/lyrics'
import { Button, IconButton } from '../ui/Button'
import { TextArea, TextField } from '../ui/Fields'

export interface LyricsPanelProps {
  events: readonly LyricEvent[]
  /** When false, list is read-only (protected / locked project). */
  editable: boolean
  playheadSeconds: number
  onChange: (next: LyricEvent[], label: string) => void
  onClose: () => void
  onNote?: (text: string) => void
}

/**
 * Music Video lyric timing list (R14-lyrics). Manual add/edit/remove + LRC import.
 * Analysis assist stays labelled unfinished until R14-analysis-NF6 clears.
 * Mounted from Combined timeline via LyricsHost (Edit › Timeline › Lyrics timing… / Ctrl K).
 */
export function LyricsPanel({
  events,
  editable,
  playheadSeconds,
  onChange,
  onClose,
  onNote,
}: LyricsPanelProps): React.JSX.Element {
  const list = sortedLyricEvents(events)
  const [draft, setDraft] = useState('')
  const [importText, setImportText] = useState('')
  const [showImport, setShowImport] = useState(false)

  const run = (op: LyricOp): void => {
    const r = applyLyricOp(events, op)
    if (!r.ok) {
      onNote?.(r.reason)
      return
    }
    onChange(r.next, r.label)
  }

  return (
    <div
      role="dialog"
      aria-label="Lyrics timing"
      data-testid="lyrics-panel"
      style={{
        position: 'fixed',
        right: 16,
        bottom: 16,
        width: 400,
        maxHeight: '60vh',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--panel)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-lg)',
        boxShadow: 'var(--shadow-3)',
        zIndex: 60,
        color: 'var(--text)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '8px 10px',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <strong style={{ flex: 1 }}>Lyrics ({list.length})</strong>
        <span
          title={LYRIC_ANALYSIS_ASSIST.reason}
          style={{
            fontSize: 'var(--font-xs)',
            opacity: 0.75,
            border: '1px dashed var(--border)',
            borderRadius: 'var(--radius-sm, 4px)',
            padding: '1px 6px',
          }}
        >
          {LYRIC_ANALYSIS_ASSIST.label}
        </span>
        <IconButton label="Close lyrics" kind="ghost" onClick={onClose}>
          ✕
        </IconButton>
      </div>

      {editable && (
        <div style={{ display: 'flex', gap: 6, padding: '8px 10px', borderBottom: '1px solid var(--border)', alignItems: 'flex-end' }}>
          <TextField
            label="New lyric text"
            value={draft}
            maxLength={LYRIC_TEXT_MAX}
            placeholder="Line at playhead"
            onChange={setDraft}
            className="lyrics-draft"
            style={{ flex: 1, minWidth: 0 }}
          />
          <Button
            kind="secondary"
            title="Add lyric at the playhead"
            onClick={() => {
              run({ type: 'add', t: playheadSeconds, text: draft })
              setDraft('')
            }}
          >
            + At playhead
          </Button>
          <Button kind="ghost" onClick={() => setShowImport((v) => !v)}>
            Import LRC
          </Button>
        </div>
      )}

      {showImport && editable && (
        <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <TextArea
            label="Paste LRC"
            hint="Manual import. Analysis-assisted align is unfinished."
            value={importText}
            rows={4}
            onChange={setImportText}
          />
          <div style={{ display: 'flex', gap: 6 }}>
            <Button
              kind="secondary"
              onClick={() => {
                const { events: parsed } = parseLrc(importText)
                const withIds: LyricEvent[] = parsed.map((e, i) => ({
                  ...e,
                  id: `imp${i + 1}`,
                }))
                run({ type: 'importReplace', events: withIds })
                setImportText('')
                setShowImport(false)
              }}
            >
              Replace all
            </Button>
            <Button
              kind="ghost"
              onClick={() => {
                const { events: parsed } = parseLrc(importText)
                const withIds: LyricEvent[] = parsed.map((e, i) => ({
                  ...e,
                  id: `imp${i + 1}`,
                }))
                run({ type: 'importAppend', events: withIds })
                setImportText('')
                setShowImport(false)
              }}
            >
              Append
            </Button>
          </div>
        </div>
      )}

      <ul
        style={{
          listStyle: 'none',
          margin: 0,
          padding: '6px 0',
          overflow: 'auto',
          flex: 1,
        }}
      >
        {list.length === 0 && (
          <li style={{ padding: '8px 12px', opacity: 0.7, fontSize: 'var(--font-md)' }}>
            No lyric events yet. Add lines manually or import an LRC file.
          </li>
        )}
        {list.map((e) => (
          <li
            key={e.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '4px 12px',
              borderBottom: '1px solid var(--border)',
            }}
          >
            <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 'var(--font-sm)', opacity: 0.85, minWidth: 72 }}>
              {lyricTime(e.t)}
              {e.end !== undefined ? `–${lyricTime(e.end)}` : ''}
            </span>
            {editable ? (
              <TextField
                label={`Lyric ${e.id}`}
                value={e.text}
                maxLength={LYRIC_TEXT_MAX}
                onChange={(text) => run({ type: 'set', id: e.id, text })}
                className="lyrics-row"
                style={{ flex: 1, minWidth: 0 }}
              />
            ) : (
              <span style={{ flex: 1 }}>{e.text}</span>
            )}
            <span style={{ fontSize: 'var(--font-xs)', opacity: 0.55 }}>{e.source}</span>
            {editable && (
              <Button kind="ghost" aria-label={`Remove ${e.id}`} onClick={() => run({ type: 'remove', id: e.id })}>
                Remove
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
