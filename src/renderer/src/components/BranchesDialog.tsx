/**
 * Branches manager (BRANCH-UI): list (click = show that branch), new branch, rename, delete (confirmed), compare, selective
 * merge with the SAME conflict wording/model as variations, and the history. Every change goes through store/branches.ts
 * (one undo step each, BRANCH-core ops); nothing here touches media or files. Help text stays behind the "?" tip.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Badge, Button, Checkbox, Dialog, ListRow, Notice, RadioGroup, TextField } from '../ui'
import { InfoTip } from './InfoTip'
import { CONFLICT_TEXT } from './VariationsDialog'
import './BranchesDialog.css'
import type { Resolution } from '../../../shared/branches/merge'
import {
  KIND_TEXT, MAIN_BRANCH, MAX_BRANCHES, canDelete, createNewBranch, historyOf, itemLabel, mergeFrom, planMergeFrom, removeBranch, renameBranchTo, setBranchesDialog,
  switchToBranch, useBranches, useBranchesDialog
} from '../store/branches'

type Mode = 'list' | 'create' | 'delete' | 'compare' | 'merge' | 'history'

const OP_TEXT: Record<string, string> = { create: 'Created', switch: 'Switched to', rename: 'Renamed', delete: 'Deleted', merge: 'Merged into' }
const when = (t: number): string => (t ? new Date(t).toLocaleString() : '')

/** Visible reason next to a disabled Delete (D9): disabled buttons show no tooltip, so the reason is text. */
export function branchDeleteReason(isMain: boolean, viewing: boolean): string {
  if (isMain) return 'The main branch cannot be deleted.'
  if (viewing) return 'Show another branch first to delete this one.'
  return 'This branch cannot be deleted.'
}

/** Which other branch to compare/merge with: a radio choice (checked state), never styled like the dialog's actions (D2). */
export function BranchPicker({ label, value, branches, onChange }: { label: string; value: string | null; branches: { id: string; name: string }[]; onChange: (id: string) => void }): React.JSX.Element {
  return <RadioGroup<string> label={label} value={value ?? ''} options={branches.map((b) => ({ value: b.id, label: b.name }))} onChange={onChange} />
}

/** Keep mine / Take theirs for one conflict: a radio pair; nothing is chosen for the user (D4). */
export function ConflictChoice({ item, value, onChange }: { item: string; value: Resolution | undefined; onChange: (v: Resolution) => void }): React.JSX.Element {
  return (
    <RadioGroup<Resolution | ''> label={`Which version of ${item}`} value={value ?? ''}
      options={[{ value: 'keep-ours', label: 'Keep mine' }, { value: 'take-theirs', label: 'Take theirs' }]}
      onChange={(v) => { if (v) onChange(v) }} />
  )
}

export function BranchesDialog(): React.JSX.Element | null {
  const intent = useBranchesDialog()
  const { project, infos, active } = useBranches()
  const [mode, setMode] = useState<Mode>(() => intent ?? 'list')
  const [name, setName] = useState('')
  const [rename, setRename] = useState('')
  const [target, setTarget] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [resolutions, setResolutions] = useState<Record<string, Resolution>>({})
  const [notes, setNotes] = useState<string[]>([])

  useEffect(() => {
    if (!intent) return
    setError(null)
    setNotes([])
    setMode(intent)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent])
  const others = infos.filter((b) => !b.active)
  const from = target && others.some((b) => b.id === target) ? target : (others[0]?.id ?? null)
  useEffect(() => setRename(infos.find((b) => b.id === target)?.name ?? active.name), [target, active.name, infos])
  const plan = useMemo(() => (from && (mode === 'compare' || mode === 'merge') ? planMergeFrom(project, from) : null), [project, from, mode])
  // Default selection = every change the plan says can apply; conflicts are never ticked for the user.
  useEffect(() => {
    setPicked(new Set(plan?.items.filter((i) => i.action === 'apply').map((i) => i.key) ?? []))
    setResolutions({})
  }, [plan])
  // Focus starts on the first choice in the body (checked branch / list row / field), never on the "?" tip in the head, so
  // the tip stays closed and does not cover the content. Runs after Dialog's own focus effect (parent effects run last).
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!intent) return
    // The Dialog element is reused between modes, so its own open-focus does not run again: a delete confirmation starts on Cancel.
    if (mode === 'delete') return void document.querySelector<HTMLElement>('[data-testid="branch-delete-cancel"]')?.focus()
    const b = body.current
    const el = b?.querySelector<HTMLElement>('.branch-pick input:checked') ?? b?.querySelector<HTMLElement>('input:not(:disabled), button:not(:disabled), [tabindex="0"]')
    el?.focus()
  }, [intent, mode])
  if (!intent) return null

  const close = (): void => setBranchesDialog(null)
  const run = (fn: () => string | null, then?: () => void): void => {
    const why = fn()
    setError(why)
    if (!why) then?.()
  }
  const nameOf = (id: string | null): string => infos.find((b) => b.id === id)?.name ?? ''

  if (mode === 'create') {
    return (
      <Dialog title="New branch" size="S" onClose={close}
        actions={<>
          <Button onClick={() => (infos.length > 1 ? setMode('list') : close())}>Cancel</Button>
          <Button kind="primary" data-testid="branch-create-confirm" onClick={() => run(() => createNewBranch(name), () => { setName(''); setMode('list') })}>Create</Button>
        </>}>
        <div data-testid="branch-create" ref={body}>
          <TextField label="Name" value={name} onChange={setName} hint={`Up to ${MAX_BRANCHES} branches`} data-testid="branch-name" />
          {error ? <Notice tone="warn">{error}</Notice> : null}
        </div>
      </Dialog>
    )
  }

  if (mode === 'delete') {
    const del = infos.find((b) => b.id === target)
    return (
      <Dialog title="Delete branch" size="S" danger={{ object: del?.name ?? 'branch' }} onClose={close}
        actions={<>
          <Button autoFocus data-testid="branch-delete-cancel" onClick={() => setMode('list')}>Cancel</Button>
          <Button kind="danger" disabled={!del || !canDelete(project, del.id)} data-testid="branch-delete-confirm" onClick={() => del && run(() => removeBranch(del.id), () => { setTarget(null); setMode('list') })}>Delete branch</Button>
        </>}>
        <p data-testid="branch-delete">Only this branch is deleted. The main branch, the branch you are viewing and all media stay exactly as they are. You can undo.</p>
        {error ? <Notice tone="warn">{error}</Notice> : null}
      </Dialog>
    )
  }

  if (mode === 'history') {
    const events = historyOf(project)
    return (
      <Dialog title="Branch history" size="M" onClose={close} actions={<><Button onClick={() => setMode('list')}>Back</Button><Button kind="primary" onClick={close}>Close</Button></>}>
        <div data-testid="branch-history" role="list" className="branch-list" ref={body}>
          {events.map((e, i) => (
            <ListRow key={`${e.t}-${i}`}><span>{OP_TEXT[e.op] ?? e.op} {nameOf(e.branch) || 'a deleted branch'}{e.op === 'merge' && e.note ? ` from ${nameOf(e.note) || 'a deleted branch'}` : ''}</span> <span className="muted small">{when(e.t)}</span></ListRow>
          ))}
          {!events.length ? <p>No history yet.</p> : null}
        </div>
      </Dialog>
    )
  }

  if (mode === 'compare' || mode === 'merge') {
    const merging = mode === 'merge'
    const conflicts = plan?.items.filter((i) => i.action === 'conflict') ?? []
    // Ticked changes plus conflicts set to "Take theirs": what the button will really merge.
    const mergeCount = picked.size + conflicts.filter((c) => resolutions[c.conflict?.id ?? ''] === 'take-theirs').length
    const toggle = (key: string): void => setPicked((c) => { const n = new Set(c); if (n.has(key)) n.delete(key); else n.add(key); return n })
    const doMerge = (): void => {
      if (!from) return
      const keys = [...picked, ...conflicts.filter((c) => resolutions[c.conflict?.id ?? ''] === 'take-theirs').map((c) => c.key)]
      const out = mergeFrom(from, { keys, resolutions })
      if (out.error) return setError(out.error)
      setError(null)
      const r = out.result
      const lines = [`Merged ${r?.applied.length ?? 0} change${r?.applied.length === 1 ? '' : 's'} from ${nameOf(from)}.`]
      if (r?.unresolved.length) lines.push(`${r.unresolved.length} conflict${r.unresolved.length === 1 ? '' : 's'} left as they are in this branch.`)
      if (r?.variationConflicts) lines.push(`${r.variationConflicts} variation conflict${r.variationConflicts === 1 ? '' : 's'} to check in Variations.`)
      setNotes(lines)
      setMode('list')
    }
    return (
      <Dialog title={merging ? 'Merge branch' : 'Compare branches'} size="L" className="branch-dialog" onClose={close}
        headExtra={merging
          ? <InfoTip topic="Merging">Merging brings the changes you tick from the other branch into the branch you are viewing, as one undo step. Items changed in both branches are never merged unless you choose "Take theirs".</InfoTip>
          : <InfoTip topic="Comparing">Comparing lists what changed in the other branch since it started. Nothing changes until you merge. Use "Show this branch" to see it in the preview; switch back the same way.</InfoTip>}
        actions={<>
          <Button onClick={() => setMode('list')}>Back</Button>
          {merging ? null : <Button disabled={!from} data-testid="branch-compare-show" onClick={() => from && run(() => switchToBranch(from), () => { setTarget(null); setMode('list') })}>Show this branch</Button>}
          {merging
            ? <Button kind="primary" disabled={!from || !mergeCount} data-testid="branch-merge-confirm" onClick={doMerge}>Merge {mergeCount || ''} selected</Button>
            : <Button kind="primary" disabled={!from} data-testid="branch-compare-merge" onClick={() => setMode('merge')}>Merge…</Button>}
        </>}>
        <div data-testid={merging ? 'branch-merge' : 'branch-compare'} ref={body}>
          {!others.length ? <p>Create a branch first.</p> : (
            <div className="branch-pick" data-testid="branch-pick">
              <BranchPicker label={merging ? 'Merge from branch' : 'Compare with branch'} value={from} branches={others} onChange={setTarget} />
            </div>
          )}
          {from ? <p className="muted small">{merging
            ? <>Changes in <strong>{nameOf(from)}</strong> since it started, to bring into <strong>{active.name}</strong>.</>
            : <>Changes in <strong>{nameOf(from)}</strong> since it started. You are viewing <strong>{active.name}</strong>.</>}</p> : null}
          {plan && !plan.items.length ? <p data-testid="branch-no-changes">No differences: nothing to merge.</p> : null}
          <div role="list" className="branch-items">
            {plan?.items.map((it) => (
              <div key={it.key} role="listitem" className={`branch-item is-${it.action}`} data-testid="branch-item">
                {it.action === 'apply' && merging
                  ? <Checkbox label={`${KIND_TEXT[it.kind] ?? it.kind}: ${itemLabel(project, it, from!)}`} checked={picked.has(it.key)} onChange={() => toggle(it.key)} />
                  : <strong>{KIND_TEXT[it.kind] ?? it.kind}: {itemLabel(project, it, from!)}</strong>}
                {it.action === 'apply' && !merging ? <Badge>Can merge</Badge> : null}
                {it.action === 'refuse' ? <><Badge tone="warn">Cannot merge</Badge><div className="muted small">{it.reason}</div></> : null}
                {it.action === 'conflict' && it.conflict ? (
                  <div data-testid="branch-conflict">
                    <div className="muted small">{CONFLICT_TEXT[it.conflict.kind]}</div>
                    {merging ? (
                      <div className="branch-choice" data-testid="branch-conflict-choice">
                        <ConflictChoice item={itemLabel(project, it, from!)} value={resolutions[it.conflict.id]}
                          onChange={(v) => setResolutions((r) => ({ ...r, [it.conflict!.id]: v }))} />
                      </div>
                    ) : <Badge tone="warn">Conflict</Badge>}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
          {error ? <Notice tone="warn">{error}</Notice> : null}
        </div>
      </Dialog>
    )
  }

  const selected = infos.find((b) => b.id === target) ?? active
  const deleteBlocked = canDelete(project, selected.id) ? null : branchDeleteReason(selected.id === MAIN_BRANCH, selected.active)
  return (
    <Dialog title="Branches" size="M" className="branch-dialog" onClose={close}
      headExtra={<InfoTip topic="Branches">A branch is a safe copy of your cut to try something different. Media is never copied. Switch to show another branch, compare to see what differs, and merge only the changes you pick. Everything is one undo step.</InfoTip>}
      actions={<>
        <Button data-testid="branch-new" onClick={() => setMode('create')}>New branch…</Button>
        <Button data-testid="branch-history-open" disabled={infos.length < 2} onClick={() => setMode('history')}>History</Button>
        <Button kind="primary" onClick={close}>Close</Button>
      </>}>
      {notes.map((n) => <Notice key={n} tone="neutral">{n}</Notice>)}
      <div data-testid="branch-list" role="list" className="branch-list" ref={body}>
        {infos.map((b) => (
          <ListRow key={b.id} current={b.active} selected={b.id === selected.id} onClick={() => { setTarget(b.id); setError(null) }}>
            <span data-testid="branch-row">{b.name}</span> {b.active ? <Badge tone="accent">Showing</Badge> : null} {b.parent ? <span className="muted small">from {nameOf(b.parent) || 'a deleted branch'}</span> : null}
          </ListRow>
        ))}
        {infos.length < 2 ? <p>No other branches yet. Make one to try a different cut.</p> : null}
      </div>
      <div className="branch-detail" data-testid="branch-detail">
        <div className="branch-actions">
          <Button disabled={selected.active} data-testid="branch-switch" onClick={() => run(() => switchToBranch(selected.id))}>Show this branch</Button>
          <Button disabled={infos.length < 2} data-testid="branch-compare-open" onClick={() => { setTarget(selected.active ? null : selected.id); setMode('compare') }}>Compare…</Button>
          <Button disabled={infos.length < 2} data-testid="branch-merge-open" onClick={() => { setTarget(selected.active ? null : selected.id); setMode('merge') }}>Merge…</Button>
        </div>
        <div className="branch-rename" role="group" aria-label={`Rename ${selected.name}`} data-testid="branch-rename-group">
          <TextField label={`Rename “${selected.name}”`} value={rename} onChange={setRename} data-testid="branch-rename" />
          <Button disabled={!rename.trim() || rename.trim() === selected.name} data-testid="branch-rename-apply" onClick={() => run(() => renameBranchTo(selected.id, rename))}>Rename</Button>
        </div>
        <div className="branch-danger">
          <Button kind="danger" disabled={!canDelete(project, selected.id)} data-testid="branch-delete-open" onClick={() => { setTarget(selected.id); setMode('delete') }}>Delete branch…</Button>
          {deleteBlocked ? <span className="muted small" data-testid="branch-delete-reason">{deleteBlocked}</span> : null}
        </div>
      </div>
      {error ? <Notice tone="warn">{error}</Notice> : null}
    </Dialog>
  )
}
