import { useEffect, useState } from 'react'
import { deleteSummary, formatBytes, type DeletePlan, type DeleteResult } from '../../../shared/jobCleanup'

const SHOWN = 40
const base = (p: string): string => p.split(/[\\/]/).pop() ?? p

/** A plain yes / no question for bulk list actions (no files are touched by these). */
export function ConfirmDialog({ title, body, ok, danger, onOk, onClose }: { title: string; body: string; ok: string; danger?: boolean; onOk: () => void; onClose: () => void }): React.JSX.Element {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal jobs-confirm" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <p>{body}</p>
        <div className="modal-actions">
          <button onClick={onClose}>Cancel</button>
          <button
            className={danger ? 'danger' : 'primary'}
            onClick={() => {
              onOk()
              onClose()
            }}
          >
            {ok}
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * Delete output files of one or more jobs: lists what goes (files, total size, Library items), what is
 * skipped and why, then moves the files to the Recycle Bin. If the Recycle Bin doesn't take some, asks
 * again before deleting those for good.
 */
export function DeleteOutputsDialog({ ids, onDone, onClose }: { ids: string[]; onDone: (message: string) => void; onClose: () => void }): React.JSX.Element {
  const [plan, setPlan] = useState<DeletePlan | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [first, setFirst] = useState<DeleteResult | null>(null)
  useEffect(() => {
    window.api.jobs.deletePlan(ids).then(setPlan, (e: Error) => setError(e.message))
  }, [ids])

  const run = async (permanent: boolean): Promise<void> => {
    setBusy(true)
    try {
      const r = await window.api.jobs.deleteOutputs(ids, permanent && first ? first.noRecycleBin : [])
      if (!permanent && r.noRecycleBin.length) {
        setFirst(r)
        return
      }
      // The second try only deletes what was left (what the first moved now counts as gone): report both tries as one.
      const all = first
        ? { ...r, trashed: r.trashed + first.trashed, library: r.library + first.library, missing: first.missing, lockedLibrary: first.lockedLibrary, blocked: first.blocked, errors: [...first.errors, ...r.errors] }
        : r
      onDone(deleteSummary(all))
      onClose()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const n = ids.length
  const nothing = plan && !plan.files.length && !plan.library.length
  return (
    <div className="modal-backdrop" onClick={busy ? undefined : onClose}>
      <div className="modal jobs-delete" role="dialog" aria-label="Delete output files" onClick={(e) => e.stopPropagation()}>
        <h3>Delete output files{n > 1 ? ` of ${n.toLocaleString()} jobs` : ''}</h3>
        {error && <p className="error small">{error}</p>}
        {!plan && !error && <p className="muted">Checking the files…</p>}
        {plan && !first && (
          <>
            {plan.files.length > 0 && (
              <p>
                {plan.files.length.toLocaleString()} file{plan.files.length === 1 ? '' : 's'} ({formatBytes(plan.bytes)}) will be moved to the Recycle Bin, where you can restore {plan.files.length === 1 ? 'it' : 'them'}.
              </p>
            )}
            {plan.files.length > 0 && (
              <ul className="delete-files">
                {plan.files.slice(0, SHOWN).map((f) => (
                  <li key={f.path} title={f.path}>
                    {f.path} <span className="muted">· {formatBytes(f.size)}</span>
                  </li>
                ))}
                {plan.files.length > SHOWN && <li className="muted">and {(plan.files.length - SHOWN).toLocaleString()} more</li>}
              </ul>
            )}
            {plan.library.length > 0 && (
              <p className="small">
                {plan.library.length.toLocaleString()} Library item{plan.library.length === 1 ? '' : 's'} made from these outputs {plan.library.length === 1 ? 'is' : 'are'} removed from the Library first, the
                same way as Remove in the Library (copies kept inside the Library go to its Removed folder).
              </p>
            )}
            {plan.missing.length > 0 && (
              <p className="muted small" title={plan.missing.map((m) => m.path).join('\n')}>
                {plan.missing.length.toLocaleString()} file{plan.missing.length === 1 ? ' is' : 's are'} already gone and will be skipped
                {plan.missing.length <= 3 ? `: ${plan.missing.map((m) => base(m.path)).join(', ')}` : ''}.
              </p>
            )}
            {plan.lockedLibrary.length > 0 && (
              <p className="warn-text small">
                {plan.lockedLibrary.length.toLocaleString()} encrypted Library cop{plan.lockedLibrary.length === 1 ? 'y is' : 'ies are'} in a locked folder and will be left (the files above are separate
                from {plan.lockedLibrary.length === 1 ? 'it' : 'them'}). Unlock the folder in the Library to remove {plan.lockedLibrary.length === 1 ? 'it' : 'them'} too.
              </p>
            )}
            {plan.blocked.length > 0 && (
              <p className="warn-text small">
                {plan.blocked.length.toLocaleString()} job{plan.blocked.length === 1 ? '' : 's'} skipped: {[...new Set(plan.blocked.map((b) => b.reason))].join('; ')}.
              </p>
            )}
            {nothing && <p className="muted">There are no output files to delete.</p>}
            <div className="modal-actions">
              <button onClick={onClose} disabled={busy}>
                Cancel
              </button>
              {!nothing && (
                <button className="danger" disabled={busy} onClick={() => void run(false)} title="Moves the files to the Windows Recycle Bin. The job records stay in the list.">
                  {busy ? 'Deleting…' : plan.files.length ? 'Move to Recycle Bin' : 'Remove from Library'}
                </button>
              )}
            </div>
          </>
        )}
        {first && (
          <>
            <p className="warn-text">
              The Recycle Bin isn’t available for {first.noRecycleBin.length.toLocaleString()} file{first.noRecycleBin.length === 1 ? '' : 's'} (for example on a network or removable drive). Delete{' '}
              {first.noRecycleBin.length === 1 ? 'it' : 'them'} permanently? This can’t be undone.
            </p>
            <ul className="delete-files">
              {first.noRecycleBin.slice(0, SHOWN).map((f) => (
                <li key={f}>{f}</li>
              ))}
              {first.noRecycleBin.length > SHOWN && <li className="muted">and {(first.noRecycleBin.length - SHOWN).toLocaleString()} more</li>}
            </ul>
            <p className="muted small">{deleteSummary({ ...first, noRecycleBin: [] })}</p>
            <div className="modal-actions">
              <button
                disabled={busy}
                onClick={() => {
                  onDone(deleteSummary(first))
                  onClose()
                }}
              >
                Keep them
              </button>
              <button className="danger" disabled={busy} onClick={() => void run(true)}>
                Delete permanently
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
