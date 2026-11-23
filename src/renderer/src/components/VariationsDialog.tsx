/**
 * Variations manager (VAR-UI-manager): list (master + variations, click = show in the preview), new variation, rename,
 * duplicate, delete (confirmed) and the conflict view "master vs mine". Every change goes through store/variations.ts
 * (one undo step each, VAR-core ops); nothing here touches media or files. Help text stays behind the "?" tip.
 */
import { useEffect, useState } from 'react'
import { Badge, Button, Dialog, ListRow, Notice, Select, TextField } from '../ui'
import { InfoTip } from './InfoTip'
import './VariationsDialog.css'
import type { ConflictRecord } from '../../../shared/conflicts/model'
import { collectItems } from '../../../shared/variations/model'
import * as projectStore from '../store/project'
import {
  VARIATION_KINDS, VARIATION_KIND_LABEL, checkConflicts, createNewVariation, duplicateVariation, removeVariation, renameVariation, resolveVariationConflict,
  setVariationsDialog, switchVariation, useVariations, useVariationsDialog, type VariationKind
} from '../store/variations'

export const CONFLICT_TEXT: Record<ConflictRecord['kind'], string> = {
  'both-changed': 'Changed in the master and in this variation',
  'removed-in-master': 'Removed from the master, but this variation still has its own version',
  'removed-in-overlay': 'Changed in the master, but left out of this variation'
}

/** A readable name for an override key ("clip:ab.1" -> the clip's title or "Clip ab.1"). */
export function itemLabel(key: string): string {
  const item = collectItems(projectStore.getState().project.arrangement).get(key)
  const title = item && typeof item.value.title === 'string' ? item.value.title : ''
  const id = key.slice(key.indexOf(':') + 1)
  const kind = key.startsWith('text:') ? 'Text' : key.startsWith('layer:') ? 'Layer' : 'Clip'
  return title || `${kind} ${id}`
}

export function VariationsDialog(): React.JSX.Element | null {
  const intent = useVariationsDialog()
  const { block, active } = useVariations()
  const [mode, setMode] = useState<'list' | 'create' | 'delete'>('list')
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

  const conflicts = active?.conflicts ?? []
  return (
    <Dialog title="Variations" size="M" onClose={close} headExtra={<InfoTip topic="Variations">A variation follows the master and stores only your own changes. Pick a row to show it in the preview. Edits you make in the master reach every variation unless that clip is overridden; then a conflict is listed and you choose.</InfoTip>}
      actions={<>
        <Button data-testid="variation-new" onClick={() => setMode('create')}>New variation…</Button>
        <Button kind="primary" onClick={close}>Close</Button>
      </>}>
      <div data-testid="variation-list" role="list" className="variation-list">
        <ListRow current={!active} onClick={() => run(() => switchVariation(null))}>
          <span>Master</span> {!active ? <Badge tone="accent">Showing</Badge> : null} <Badge>{overlays.length} variation{overlays.length === 1 ? '' : 's'}</Badge>
        </ListRow>
        {overlays.map((o) => (
          <ListRow key={o.id} current={active?.id === o.id} onClick={() => run(() => switchVariation(o.id))}>
            <span data-testid="variation-row">{o.name}</span> <Badge>{VARIATION_KIND_LABEL[o.kind]}</Badge>
            {active?.id === o.id ? <Badge tone="accent">Showing</Badge> : null}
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
            {conflicts.map((c) => (
              <div key={c.id} className="variation-conflict" data-testid="variation-conflict">
                <div><strong>{itemLabel(c.itemId)}</strong> — {CONFLICT_TEXT[c.kind]}</div>
                <div className="variation-actions">
                  <Button data-testid="variation-keep-mine" onClick={() => run(() => resolveVariationConflict(c.id, 'keep-overlay'))}>Keep mine</Button>
                  <Button data-testid="variation-take-master" onClick={() => run(() => resolveVariationConflict(c.id, 'take-master'))}>Take master</Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      {error ? <Notice tone="warn">{error}</Notice> : null}
    </Dialog>
  )
}
