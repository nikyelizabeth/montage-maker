import { useEffect, useMemo, useState } from 'react'
import { parseRef, locate } from '../../../shared/montage/edit'
import * as project from '../store/project'
import { getCopied, offered, planFor, rememberedGroups, rememberGroups, runPaste, selectedTargets, setPasteDialog } from '../store/pasteAttributes'

/** Paste Attributes (ED-PA): choose which of the copied clip's attributes go onto the selected clips; incompatible clips are listed and left alone. */
export function PasteAttributesDialog({ onNote }: { onNote: (text: string) => void }): React.JSX.Element | null {
  const state = project.useProjectState()
  const copied = getCopied()
  const p = state.project
  const list = useMemo(() => (copied ? offered(p, copied) : []), [p, copied])
  const [targets] = useState(() => selectedTargets())
  const [checked, setChecked] = useState<string[]>(() => (rememberedGroups() ?? []).filter((id) => list.some((g) => g.id === id)))
  const [error, setError] = useState<string | null>(null)
  const close = (): void => setPasteDialog(false)
  useEffect(() => {
    const k = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])
  if (!copied) return null
  const plan = planFor(p, copied, targets, checked)
  const count = 'error' in plan ? 0 : plan.targets.length
  const ok = count > 0
  const name = (key: string): string => {
    const l = locate(p.arrangement as never, parseRef(key))
    return l ? `Panel ${l.panel.index + 1}, clip ${l.index + 1}` : 'Missing clip'
  }
  const toggle = (id: string): void => setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  const apply = (): void => {
    const bad = runPaste(copied, targets, checked)
    if (bad) {
      setError(bad)
      return
    }
    rememberGroups(checked)
    const n = 'error' in plan ? 0 : plan.targets.length
    const skipped = 'error' in plan ? 0 : plan.skipped.length
    onNote(`Pasted attributes onto ${n} clip${n === 1 ? '' : 's'}${skipped ? `, skipped ${skipped}` : ''}. Undo reverts all at once.`)
    close()
  }
  return (
    <div className="modal-backdrop" onClick={close}>
      <div className="modal" role="dialog" aria-label="Paste Attributes" onClick={(e) => e.stopPropagation()}>
        <h2>Paste Attributes</h2>
        <p className="muted">Choose what to copy onto {targets.length.toLocaleString()} selected clip{targets.length === 1 ? '' : 's'}. Only what the copied clip has is listed.</p>
        <div style={{ display: 'grid', gap: 6, margin: '8px 0' }}>
          {list.map((g) => (
            <label key={g.id} className="check" title={g.hint}>
              <input type="checkbox" checked={checked.includes(g.id)} onChange={() => toggle(g.id)} /> {g.label}
              <span className="muted small"> · {g.hint}</span>
            </label>
          ))}
        </div>
        {!('error' in plan) && plan.skipped.length > 0 && (
          <div className="small" role="note" style={{ margin: '6px 0' }}>
            <strong>Skipped (not changed):</strong>
            {plan.skipped.slice(0, 6).map((s) => (
              <div key={s.key} className="muted">
                {name(s.key)}: {s.why}
              </div>
            ))}
            {plan.skipped.length > 6 && <div className="muted">…and {plan.skipped.length - 6} more</div>}
          </div>
        )}
        {error && <div role="alert" className="small">{error}</div>}
        <div className="modal-actions">
          <button onClick={close}>Cancel</button>
          <button className="primary" disabled={!ok} title={ok ? 'Paste the chosen attributes in one step (Undo reverts all of them)' : 'Choose at least one attribute that the selected clips can take'} onClick={apply}>
            Paste onto {count} clip{count === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </div>
  )
}
