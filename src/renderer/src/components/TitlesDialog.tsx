import { useState } from 'react'
import type { AudioTrack, MediaItem } from '../../../shared/types'

/** At most this many rows; more can be titled later from the library. */
const MAX_ROWS = 200

interface Props {
  media: MediaItem[]
  audio: AudioTrack[]
  onApply: (media: Map<string, string>, audio: Map<string, string>) => void
  onClose: () => void
}

/** Titles for files just added. Empty rows keep showing the file name; files are never renamed. */
export function TitlesDialog({ media, audio, onApply, onClose }: Props): React.JSX.Element {
  const rows = [...audio.map((t) => ({ kind: 'music' as const, item: t })), ...media.map((m) => ({ kind: m.kind === 'image' ? 'photo' : m.kind, item: m }))]
  const shown = rows.slice(0, MAX_ROWS)
  const [text, setText] = useState<Record<string, string>>({})
  const apply = (): void => {
    const m = new Map<string, string>()
    const a = new Map<string, string>()
    for (const r of shown) {
      const t = text[r.item.id]
      if (t === undefined || !t.trim()) continue
      ;(r.kind === 'music' ? a : m).set(r.item.id, t)
    }
    onApply(m, a)
    onClose()
  }
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal titles-dialog" onClick={(e) => e.stopPropagation()}>
        <h2>Titles for the added files</h2>
        <p className="muted">Give any of them a title to show instead of the file name. Leave the rest empty. The files keep their names; titles can be changed later in the library, the music list, or by right-clicking on the timeline.</p>
        <div className="titles-list">
          {shown.map((r) => (
            <label key={r.item.id} className="titles-row">
              <span className={`badge ${r.kind === 'music' ? 'audio' : r.kind === 'photo' ? 'image' : r.kind}`}>{r.kind}</span>
              <input
                type="text"
                value={text[r.item.id] ?? r.item.title ?? ''}
                placeholder={r.item.name}
                title={`${r.item.path}\nLeave empty to keep showing the file name. The file itself is never renamed.`}
                onChange={(e) => setText((t) => ({ ...t, [r.item.id]: e.target.value }))}
                onKeyDown={(e) => e.key === 'Enter' && apply()}
              />
            </label>
          ))}
        </div>
        {rows.length > shown.length && <p className="muted small">And {(rows.length - shown.length).toLocaleString()} more; title them from the library later.</p>}
        <div className="modal-actions">
          <button title="Close without adding titles; the file names keep showing" onClick={onClose}>
            Skip
          </button>
          <button className="primary" title="Show the titles typed above instead of the file names (Enter in a row does the same)" onClick={apply}>
            Save titles
          </button>
        </div>
      </div>
    </div>
  )
}
