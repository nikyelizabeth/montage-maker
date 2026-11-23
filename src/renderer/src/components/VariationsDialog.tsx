/**
 * Variations manager (VAR-UI-manager): list (master + variations, click = show in the preview), new variation, rename,
 * duplicate, delete (confirmed) and the conflict view "master vs mine". Every change goes through store/variations.ts
 * (one undo step each, VAR-core ops); nothing here touches media or files. Help text stays behind the "?" tip.
 */
import { useEffect, useState } from 'react'
import { Badge, Button, Dialog, ListRow, Notice, Select, TextField } from '../ui'
import { defaultAfter } from '../store/afterExport'
import { enqueueVariationBatch } from '../store/variationExportEnqueue'
import { planVariationBatch } from '../../../shared/variations/exportPreset'
import { VIDEO_GOALS } from '../../../shared/exportGoals'
import { defaultTarget } from '../../../shared/outputTarget'
import { useLibrary } from '../store/library'
import * as projectStore from '../store/project'
import { InfoTip } from './InfoTip'
import './VariationsDialog.css'
import type { ConflictRecord } from '../../../shared/conflicts/model'
import {
  VARIATION_KINDS, VARIATION_KIND_LABEL, checkConflicts, conflictSides, createNewVariation, duplicateVariation, itemLabelFor, removeVariation, renameVariation,
  resolveVariationConflict, setVariationsDialog, switchVariation, useVariations, useVariationsDialog, variationFrame, type VariationKind
} from '../store/variations'

export const CONFLICT_TEXT: Record<ConflictRecord['kind'], string> = {
  'both-changed': 'Changed in the master and in this variation',
  'removed-in-master': 'Removed from the master, kept here',
  'removed-in-overlay': 'Changed in the master, left out here'
}

export function VariationsDialog(): React.JSX.Element | null {
  const intent = useVariationsDialog()
  const { block, active, project } = useVariations()
  const [mode, setMode] = useState<'list' | 'create' | 'delete' | 'export'>('list')
  const [picked, setPicked] = useState<string[]>([])
  const [notes, setNotes] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const lib = useLibrary()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<VariationKind>('vertical-9x16')
  const [rename, setRename] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!intent) return
    setError(null)
    setMode(intent === 'create' ? 'create' : intent === 'delete' && active ? 'delete' : 'list')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent])
  useEffect(() => setRename(active?.name ?? ''), [active?.id, active?.name])
  if (!intent) return null

  const close = (): void => setVariationsDialog(null)
  const run = (fn: () => string | null, then?: () => void): void => {
    const why = fn()
    setError(why)
    if (!why) then?.()
  }
  const overlays = block?.overlays ?? []

  if (mode === 'create') {
    return (
      <Dialog title="New variation" size="S" onClose={close}
        actions={<>
          <Button onClick={() => (overlays.length ? setMode('list') : close())}>Cancel</Button>
          <Button kind="primary" data-testid="variation-create-confirm" onClick={() => run(() => createNewVariation(name, kind), () => { setName(''); setMode('list') })}>Create</Button>
        </>}>
        <div data-testid="variation-create">
          <TextField label="Name" value={name} onChange={setName} hint="Optional" data-testid="variation-name" />
          <Select label="Kind" value={kind} onChange={setKind} testId="variation-kind" options={VARIATION_KINDS.map((k) => ({ value: k, label: VARIATION_KIND_LABEL[k] }))} />
          {error ? <Notice tone="warn">{error}</Notice> : null}
        </div>
      </Dialog>
    )
  }

  if (mode === 'delete' && active) {
    return (
      <Dialog title="Delete variation" size="S" danger={{ object: active.name }} onClose={close}
        actions={<>
          <Button autoFocus onClick={() => setMode('list')}>Cancel</Button>
          <Button kind="danger" data-testid="variation-delete-confirm" onClick={() => run(() => removeVariation(active.id), () => setMode('list'))}>Delete variation</Button>
        </>}>
        <p data-testid="variation-delete">Only this variation is deleted. The master project and all media stay exactly as they are. You can undo.</p>
        {error ? <Notice tone="warn">{error}</Notice> : null}
      </Dialog>
    )
  }

  if (mode === 'export') {
    const doExport = async (): Promise<void> => {
      const st = projectStore.getState()
      const base = (st.filePath ?? '').split(/[\\/]/).pop()?.replace(/\.[^.]*$/, '') || 'Montage'
      const plan = planVariationBatch(project, overlays, picked, { goalIds: Object.keys(VIDEO_GOALS), base })
      if (!plan.ok) return setError(plan.error)
      setBusy(true)
      const res = await enqueueVariationBatch(plan.jobs, [], null, defaultTarget(lib, true, !!st.protection), defaultAfter())
      setBusy(false)
      const lines = [...plan.notices, ...res.failed.map((f) => `${f.variationId}: ${f.message}`)]
      setError(null)
      if (!lines.length) setMode('list')
      else setNotes([`${res.queued.length} export${res.queued.length === 1 ? '' : 's'} added to Jobs.`, ...lines])
    }
    return (
      <Dialog title="Export variations" size="S" onClose={close}
        actions={<>
          <Button onClick={() => setMode('list')}>Back</Button>
          <Button kind="primary" disabled={!picked.length || busy} data-testid="variation-export-confirm" onClick={() => void doExport()}>Export {picked.length || ''} selected</Button>
        </>}>
        <div data-testid="variation-export" role="group" aria-label="Variations to export">
          {overlays.map((o) => (
            <ListRow key={o.id} selected={picked.includes(o.id)} onClick={() => setPicked((c) => (c.includes(o.id) ? c.filter((x) => x !== o.id) : [...c, o.id]))}>
              <span>{o.name}</span> <Badge>{VARIATION_KIND_LABEL[o.kind]}</Badge>
            </ListRow>
          ))}
          {error ? <Notice tone="warn">{error}</Notice> : null}
          {notes.map((n) => <Notice key={n} tone="neutral">{n}</Notice>)}
        </div>
      </Dialog>
    )
  }

  const conflicts = active?.conflicts ?? []
  return (
    <Dialog title="Variations" size="M" className="variation-dialog" onClose={close} headExtra={<InfoTip topic="Variations">A variation follows the master and stores only your own changes. Pick a row to show it in the preview. Edits you make in the master reach every variation unless that clip is overridden; then a conflict is listed and you choose.</InfoTip>}
      actions={<>
        <Button data-testid="variation-new" onClick={() => setMode('create')}>New variation…</Button>
        <Button data-testid="variation-export-open" disabled={!overlays.length} onClick={() => { setPicked(overlays.map((o) => o.id)); setNotes([]); setError(null); setMode('export') }}>Export variations…</Button>
        <Button kind="primary" onClick={close}>Close</Button>
      </>}>
      <div data-testid="variation-list" role="list" className="variation-list">
        <ListRow current={!active} selected={!active} onClick={() => run(() => switchVariation(null))}>
          <span>Master</span> {!active ? <Badge tone="accent">Showing</Badge> : null} <Badge>{overlays.length} variation{overlays.length === 1 ? '' : 's'}</Badge>
        </ListRow>
        {overlays.map((o) => (
          <ListRow key={o.id} current={active?.id === o.id} selected={active?.id === o.id} onClick={() => run(() => switchVariation(o.id))}>
            <span data-testid="variation-row">{o.name}</span> {o.name !== VARIATION_KIND_LABEL[o.kind] ? <Badge>{VARIATION_KIND_LABEL[o.kind]}</Badge> : null}
            {active?.id === o.id ? <Badge tone="accent">Showing</Badge> : null}
            {(() => { const f = variationFrame(project, o); return f && !f.inPreview ? <span data-testid="variation-row-frame" title="The preview still shows the master frame"><Badge>{f.label} · preview shows master</Badge></span> : null })()}
            {o.conflicts.length ? <Badge tone="warn">{o.conflicts.length} conflict{o.conflicts.length === 1 ? '' : 's'}</Badge> : null}
            {Object.keys(o.overrides).length ? <Badge>{Object.keys(o.overrides).length} changed</Badge> : null}
          </ListRow>
        ))}
        {!overlays.length ? <p>No variations yet. Make one to adapt this project for another format.</p> : null}
      </div>
      {active ? (
        <div className="variation-detail" data-testid="variation-detail">
          <TextField label="Name" value={rename} onChange={setRename} data-testid="variation-rename" />
          <div className="variation-actions">
            <Button onClick={() => run(() => renameVariation(active.id, rename))}>Rename</Button>
            <Button onClick={() => run(() => duplicateVariation(active.id))}>Duplicate</Button>
            <Button onClick={() => setMode('delete')}>Delete…</Button>
            <Button data-testid="variation-check" onClick={() => run(() => checkConflicts())}>Check against master</Button>
          </div>
          <div data-testid="variation-conflicts" aria-label="Conflicts with the master">
            {conflicts.length ? <strong>Master vs mine</strong> : <p>No conflicts: this variation follows the master.</p>}
            {conflicts.map((c) => {
              const sides = conflictSides(project, active, c)
              return (
              <div key={c.id} className="variation-conflict" data-testid="variation-conflict">
                <div><strong data-testid="variation-conflict-item">{itemLabelFor(project, active, c.itemId)}</strong></div>
                <div className="muted small">{CONFLICT_TEXT[c.kind]}</div>
                <dl className="variation-sides">
                  <dt>Master</dt><dd data-testid="variation-conflict-master">{sides.master}</dd>
                  <dt>Mine</dt><dd data-testid="variation-conflict-mine">{sides.mine}</dd>
                </dl>
                <div className="variation-actions">
                  <Button data-testid="variation-keep-mine" onClick={() => run(() => resolveVariationConflict(c.id, 'keep-overlay'))}>Keep mine</Button>
                  <Button data-testid="variation-take-master" onClick={() => run(() => resolveVariationConflict(c.id, 'take-master'))}>Take master</Button>
                </div>
              </div>
              )
            })}
          </div>
        </div>
      ) : null}
      {error ? <Notice tone="warn">{error}</Notice> : null}
    </Dialog>
  )
}
