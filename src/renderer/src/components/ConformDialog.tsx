import { useState } from 'react'
import { Button, Dialog } from '../ui'
import type { LibraryConformPreview } from '../../../shared/ingest/conform'
import { libraryConformApply } from '../store/library'

interface Props {
  preview: LibraryConformPreview
  onApplied: (changed: number) => void
  onClose: () => void
}

const SHOWN = 200
const LABEL = { matched: 'matched', missing: 'missing', ambiguous: 'ambiguous', mismatch: 'mismatch' } as const
const HOW = { hash: 'same content', 'reel-tc': 'reel + timecode', name: 'name' } as const

/** Offline-to-online conform: shows what a folder of originals matches and why anything was refused, before the Library changes. */
export function ConformDialog({ preview, onApplied, onClose }: Props): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { counts, rows } = preview

  async function apply(): Promise<void> {
    setBusy(true)
    setError('')
    try {
      const r = await libraryConformApply(preview.token)
      onApplied(r.changed)
    } catch (e) {
      setError((e instanceof Error ? e.message : String(e)).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''))
      setBusy(false)
    }
  }

  return (
    <Dialog
      title="Conform to originals"
      size="L"
      onClose={onClose}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            kind="primary"
            disabled={!counts.matched || busy}
            title={
              counts.matched
                ? 'Point the matched items at the originals (can be undone). Only saved locations change; no files are moved, copied or deleted.'
                : 'Nothing matched safely, so nothing can be applied.'
            }
            onClick={() => void apply()}
          >
            Conform {counts.matched.toLocaleString()} {counts.matched === 1 ? 'item' : 'items'}
          </Button>
        </>
      }
    >
      <p className="muted" data-testid="conform-counts">
        {counts.matched.toLocaleString()} matched · {counts.ambiguous.toLocaleString()} ambiguous · {counts.mismatch.toLocaleString()} mismatched ·{' '}
        {counts.missing.toLocaleString()} missing
      </p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="relink-list" data-testid="conform-rows">
        {rows.slice(0, SHOWN).map((r) => (
          <div key={r.id} className={`relink-row ${r.status === 'matched' ? '' : 'none'}`} title={r.detail}>
            <span>{r.name}</span>
            <span className="muted">→</span>
            <span>{r.status === 'matched' ? (r.to ?? '') : r.detail}</span>
            <span className="chip-mini">{r.status === 'matched' && r.method ? HOW[r.method] : LABEL[r.status]}</span>
          </div>
        ))}
        {rows.length > SHOWN && <div className="muted small">…and {(rows.length - SHOWN).toLocaleString()} more</div>}
      </div>
    </Dialog>
  )
}
