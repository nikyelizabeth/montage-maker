import { useMemo, useState } from 'react'
import { Button, Checkbox, Dialog, Select } from '../ui'
import { parseRef, locate } from '../../../shared/montage/edit'
import { SCOPE_LABELS, type Scope } from '../store/clipEdits'
import * as project from '../store/project'
import {
  getCopied,
  offered,
  planFor,
  rememberedGroups,
  rememberedScope,
  rememberGroups,
  rememberScope,
  runPaste,
  targetsForScope,
  setPasteDialog
} from '../store/pasteAttributes'

const PASTE_SCOPES: Scope[] = ['selected', 'scene', 'all']

/** Paste Attributes (ED-PA): choose which of the copied clip's attributes go onto the chosen scope; incompatible clips are listed and left alone. */
export function PasteAttributesDialog({ onNote }: { onNote: (text: string) => void }): React.JSX.Element | null {
  const state = project.useProjectState()
  const copied = getCopied()
  const p = state.project
  const list = useMemo(() => (copied ? offered(p, copied) : []), [p, copied])
  const [scope, setScope] = useState<Scope>(() => rememberedScope())
  const targets = useMemo(() => (copied ? targetsForScope(scope, p, copied.source) : []), [scope, p, copied])
  const [checked, setChecked] = useState<string[]>(() => (rememberedGroups() ?? []).filter((id) => list.some((g) => g.id === id)))
  const [error, setError] = useState<string | null>(null)
  const close = (): void => setPasteDialog(false)
  if (!copied) return null
  const plan = planFor(p, copied, targets, checked)
  const count = 'error' in plan ? 0 : plan.targets.length
  const ok = count > 0
  const name = (key: string): string => {
    const l = locate(p.arrangement as never, parseRef(key))
    return l ? `Panel ${l.panel.index + 1}, clip ${l.index + 1}` : 'Missing clip'
  }
  const toggle = (id: string): void => setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  const onScope = (next: Scope): void => {
    setScope(next)
    rememberScope(next)
  }
  const apply = (): void => {
    const bad = runPaste(copied, targets, checked)
    if (bad) {
      setError(bad)
      return
    }
    rememberGroups(checked)
    rememberScope(scope)
    const n = 'error' in plan ? 0 : plan.targets.length
    const skipped = 'error' in plan ? 0 : plan.skipped.length
    onNote(`Pasted attributes onto ${n} clip${n === 1 ? '' : 's'}${skipped ? `, skipped ${skipped}` : ''}. Undo reverts all at once.`)
    close()
  }
  return (
    <Dialog
      title="Paste Attributes"
      onClose={close}
      actions={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button kind="primary" disabled={!ok} title={ok ? 'Paste the chosen attributes in one step (Undo reverts all of them)' : 'Choose at least one attribute that the target clips can take'} onClick={apply}>
            Paste onto {count} clip{count === 1 ? '' : 's'}
          </Button>
        </>
      }
    >
      <>
        <p className="muted">Choose what to copy. Only what the copied clip has is listed. Colour correction, curves, wheels, LUT and filters appear when present.</p>
        <Select
          label="Paste onto"
          testId="paste-attr-scope"
          value={scope}
          onChange={onScope}
          options={PASTE_SCOPES.map((s) => ({
            value: s,
            label: `${SCOPE_LABELS[s]} (${targetsForScope(s, p, copied.source).length})`
          }))}
        />
        <div style={{ display: 'grid', gap: 6, margin: '8px 0' }} data-testid="paste-attr-groups">
          {list.map((g) => (
            <Checkbox key={g.id} label={`${g.label} · ${g.hint}`} checked={checked.includes(g.id)} onChange={() => toggle(g.id)} testId={`paste-attr-${g.id}`} title={g.hint} />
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
      </>
    </Dialog>
  )
}
