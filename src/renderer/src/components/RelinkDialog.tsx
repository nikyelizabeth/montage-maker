import { useState } from 'react'
import type { RelinkMatch } from '../../../shared/types'

interface Props {
  matches: RelinkMatch[]
  onApply: (matches: RelinkMatch[]) => void
  onClose: () => void
}

const SHOWN = 200

/** Preview of relink matches before anything in the library changes. */
export function RelinkDialog({ matches, onApply, onClose }: Props): React.JSX.Element {
  const [nameOnly, setNameOnly] = useState(true)
  const exact = matches.filter((m) => m.how === 'name+size')
  const byName = matches.filter((m) => m.how === 'name')
  const none = matches.filter((m) => !m.to)
  const chosen = nameOnly ? [...exact, ...byName] : exact

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal relink" onClick={(e) => e.stopPropagation()}>
        <h2>Relink missing files</h2>
        <p className="muted">
          {exact.length.toLocaleString()} matched by name and size · {byName.length.toLocaleString()} by name only ·{' '}
          {none.length.toLocaleString()} not found
        </p>
        <label className="check">
          <input type="checkbox" checked={nameOnly} onChange={(e) => setNameOnly(e.target.checked)} />
          Also use name-only matches (the file size differs, so it may be an edited copy)
        </label>
        <div className="relink-list">
          {matches.slice(0, SHOWN).map((m) => (
            <div key={m.id} className={`relink-row ${m.to ? '' : 'none'}`}>
              <span title={m.from}>{m.from}</span>
              <span className="muted">→</span>
              <span title={m.to ?? ''}>{m.to ?? 'not found'}</span>
              {m.how === 'name' && <span className="chip-mini">name only</span>}
            </div>
          ))}
          {matches.length > SHOWN && <div className="muted small">…and {(matches.length - SHOWN).toLocaleString()} more</div>}
        </div>
        <div className="modal-actions">
          <button onClick={onClose}>Cancel</button>
          <button className="primary" disabled={!chosen.length} onClick={() => onApply(chosen)}>
            Relink {chosen.length.toLocaleString()} files
          </button>
        </div>
      </div>
    </div>
  )
}
