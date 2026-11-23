/**
 * Branches manager (BRANCH-UI): list (click = show that branch), new branch, rename, delete (confirmed), compare, selective
 * merge with the SAME conflict wording/model as variations, and the history. Every change goes through store/branches.ts
 * (one undo step each, BRANCH-core ops); nothing here touches media or files. Help text stays behind the "?" tip.
 */
import { useEffect, useMemo, useState } from 'react'
import { Badge, Button, Checkbox, Dialog, ListRow, Notice, TextField } from '../ui'
import { InfoTip } from './InfoTip'
import { CONFLICT_TEXT } from './VariationsDialog'
import './BranchesDialog.css'
import type { Resolution } from '../../../shared/branches/merge'
import { activeBranchId } from '../../../shared/branches/model'
import {
  KIND_TEXT, MAX_BRANCHES, canDelete, createNewBranch, historyOf, itemLabel, mergeFrom, planMergeFrom, removeBranch, renameBranchTo, setBranchesDialog,
  switchToBranch, useBranches, useBranchesDialog
} from '../store/branches'

type Mode = 'list' | 'create' | 'delete' | 'compare' | 'merge' | 'history'

const OP_TEXT: Record<string, string> = { create: 'Created', switch: 'Switched to', rename: 'Renamed', delete: 'Deleted', merge: 'Merged into' }
const when = (t: number): string => (t ? new Date(t).toLocaleString() : '')

export function BranchesDialog(): React.JSX.Element | null {
  const intent = useBranchesDialog()
  const { project, infos, active } = useBranches()
  const [mode, setMode] = useState<Mode>('list')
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
        <div data-testid="branch-create">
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
          <Button autoFocus onClick={() => setMode('list')}>Cancel</Button>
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
        <div data-testid="branch-history" role="list" className="branch-list">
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
        headExtra={<InfoTip topic="Merging">Merging brings the changes you tick from the other branch into the branch you are viewing, as one undo step. Items changed in both branches are never merged unless you choose "Take theirs".</InfoTip>}
        actions={<>
          <Button onClick={() => setMode('list')}>Back</Button>
          {merging
            ? <Button kind="primary" disabled={!from || (!picked.size && !Object.values(resolutions).includes('take-theirs'))} data-testid="branch-merge-confirm" onClick={doMerge}>Merge {picked.size || ''} selected</Button>
            : <Button kind="primary" disabled={!from} data-testid="branch-compare-merge" onClick={() => setMode('merge')}>Merge…</Button>}
        </>}>
        <div data-testid={merging ? 'branch-merge' : 'branch-compare'}>
          {!others.length ? <p>Create a branch first.</p> : (
            <div role="group" aria-label="Other branch" className="branch-pick">
              {others.map((b) => <Button key={b.id} kind={b.id === from ? 'primary' : undefined} onClick={() => setTarget(b.id)}>{b.name}</Button>)}
            </div>
          )}
          {from ? <p className="muted small">Changes in <strong>{nameOf(from)}</strong> compared with where it started, to bring into <strong>{active.name}</strong>.</p> : null}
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
                      <div className="branch-actions">
                        <Button kind={resolutions[it.conflict.id] === 'keep-ours' ? 'primary' : undefined} data-testid="branch-keep-mine" onClick={() => setResolutions((r) => ({ ...r, [it.conflict!.id]: 'keep-ours' }))}>Keep mine</Button>
                        <Button kind={resolutions[it.conflict.id] === 'take-theirs' ? 'primary' : undefined} data-testid="branch-take-theirs" onClick={() => setResolutions((r) => ({ ...r, [it.conflict!.id]: 'take-theirs' }))}>Take theirs</Button>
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
  return (
    <Dialog title="Branches" size="M" className="branch-dialog" onClose={close}
      headExtra={<InfoTip topic="Branches">A branch is a safe copy of your cut to try something different. Media is never copied. Switch to show another branch, compare to see what differs, and merge only the changes you pick. Everything is one undo step.</InfoTip>}
      actions={<>
        <Button data-testid="branch-new" onClick={() => setMode('create')}>New branch…</Button>
        <Button data-testid="branch-history-open" disabled={infos.length < 2} onClick={() => setMode('history')}>History</Button>
        <Button kind="primary" onClick={close}>Close</Button>
      </>}>
      {notes.map((n) => <Notice key={n} tone="neutral">{n}</Notice>)}
      <div data-testid="branch-list" role="list" className="branch-list">
        {infos.map((b) => (
          <ListRow key={b.id} current={b.active} selected={b.id === selected.id} onClick={() => { setTarget(b.id); setError(null) }}>
            <span data-testid="branch-row">{b.name}</span> {b.active ? <Badge tone="accent">Showing</Badge> : null} {b.parent ? <span className="muted small">from {nameOf(b.parent) || 'a deleted branch'}</span> : null}
          </ListRow>
        ))}
        {infos.length < 2 ? <p>No other branches yet. Make one to try a different cut.</p> : null}
      </div>
      <div className="branch-detail" data-testid="branch-detail">
        <TextField label="Name" value={rename} onChange={setRename} data-testid="branch-rename" />
        <div className="branch-actions">
          <Button disabled={selected.active} data-testid="branch-switch" onClick={() => run(() => switchToBranch(selected.id))}>Show this branch</Button>
          <Button disabled={selected.id === activeBranchId(project) && infos.length < 2} onClick={() => run(() => renameBranchTo(selected.id, rename))}>Rename</Button>
          <Button disabled={!canDelete(project, selected.id)} data-testid="branch-delete-open" title={selected.id === 'main' ? 'The main branch cannot be deleted' : undefined} onClick={() => { setTarget(selected.id); setMode('delete') }}>Delete…</Button>
          <Button disabled={infos.length < 2} data-testid="branch-compare-open" onClick={() => { setTarget(selected.active ? null : selected.id); setMode('compare') }}>Compare…</Button>
          <Button disabled={infos.length < 2} data-testid="branch-merge-open" onClick={() => { setTarget(selected.active ? null : selected.id); setMode('merge') }}>Merge…</Button>
        </div>
      </div>
      {error ? <Notice tone="warn">{error}</Notice> : null}
    </Dialog>
  )
}
