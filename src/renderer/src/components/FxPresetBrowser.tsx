/**
 * FX-preset-browser (1.6.21): categorized searchable browser for effect / transition / look presets.
 * Shared Dialog + SearchField + SegmentedControl + ListRow. Apply uses store/fxPresetBrowser only.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import type { FxImportConflict, FxPreset } from '../../../shared/montage/fxPresets'
import {
  applyFxBrowserItem,
  deleteFxBrowserItem,
  exportFxBrowserItem,
  filterFxBrowserItems,
  fxKindLabel,
  fxPresetPreviewText,
  importFxBrowserFile,
  listFxBrowserItems,
  setFxPresetFavourite,
  setFxPresetTags,
  type FxBrowserCategory,
  type FxBrowserItem
} from '../store/fxPresetBrowser'
import { Button, Dialog, ListRow, Notice, SearchField, SegmentedControl, TextField } from '../ui'
import { InfoTip } from './InfoTip'

const CATEGORIES: { id: FxBrowserCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'effectStack', label: 'Effects' },
  { id: 'transitionSet', label: 'Transitions' },
  { id: 'look', label: 'Looks' },
  { id: 'favourites', label: 'Favourites' }
]

/**
 * Portalled dialog: Tools › Preset browser… / Ctrl K `fx.openPresetBrowser`.
 * Particles and brand-kit presets are intentionally not listed.
 */
export function FxPresetBrowser(props: { onClose: () => void }): React.JSX.Element {
  return createPortal(<FxPresetBrowserBody {...props} />, document.body)
}

function FxPresetBrowserBody({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [items, setItems] = useState<FxBrowserItem[]>([])
  const [state, setState] = useState('new')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<FxBrowserCategory>('all')
  const [picked, setPicked] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [why, setWhy] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [tagEdit, setTagEdit] = useState('')
  const [conflict, setConflict] = useState<{ preset: FxPreset; conflicts: FxImportConflict[] } | null>(null)

  const reload = useCallback(() => {
    void listFxBrowserItems().then((r) => {
      setItems(r.items)
      setState(r.state)
    })
  }, [])

  useEffect(reload, [reload])

  const filtered = useMemo(() => filterFxBrowserItems(items, { query, category }), [items, query, category])
  const chosen = filtered.find((p) => p.id === picked) ?? items.find((p) => p.id === picked)

  const allTags = useMemo(() => [...new Set(items.flatMap((i) => i.tags))].sort(), [items])
  const tagKey = chosen?.tags.join(',') ?? ''

  const apply = (): void => {
    if (!chosen) return
    const msg = applyFxBrowserItem(chosen, 'selected')
    if (msg.startsWith('Select') || msg.startsWith('Nothing') || msg.startsWith('That')) {
      setWhy(msg)
      setNote(null)
      return
    }
    setWhy(null)
    setNote(msg)
  }

  const toggleFav = (): void => {
    if (!chosen) return
    setFxPresetFavourite(chosen.id, !chosen.favourite)
    reload()
  }

  const saveTags = (): void => {
    if (!chosen) return
    const tags = tagEdit
      .split(/[,;\s]+/)
      .map((t) => t.trim())
      .filter(Boolean)
    setFxPresetTags(chosen.id, tags)
    reload()
    setNote(tags.length ? `Tags updated for “${chosen.name}”.` : `Tags cleared on “${chosen.name}”.`)
  }

  const doImport = async (confirm?: boolean, replaceId?: string): Promise<void> => {
    setWhy(null)
    const r = await importFxBrowserFile(
      confirm && conflict?.preset ? { confirm: true, replaceId, preset: conflict.preset } : undefined
    )
    if (r.ok) {
      setConflict(null)
      reload()
      setNote('Preset imported.')
      return
    }
    if (r.canceled) return
    if (r.needsConfirm && r.preset && r.conflicts) {
      setConflict({ preset: r.preset, conflicts: r.conflicts as FxImportConflict[] })
      setWhy('A preset with the same id or name already exists. Replace it, or keep both?')
      return
    }
    setWhy(r.reason)
  }

  useEffect(() => {
    if (chosen) setTagEdit(chosen.tags.join(', '))
    else setTagEdit('')
  }, [chosen?.id, tagKey])

  return (
    <Dialog
      title="Preset browser"
      onClose={onClose}
      size="L"
      className="fx-preset-browser-dialog"
      actions={
        <>
          <Button onClick={onClose}>Close</Button>
          <Button data-testid="fx-preset-import" onClick={() => void doImport()}>
            Import…
          </Button>
          {chosen ? (
            <Button
              data-testid="fx-preset-export"
              onClick={() => void exportFxBrowserItem(chosen.id).then((e) => (e ? setWhy(e) : setNote(`Exported “${chosen.name}”.`)))}
            >
              Export…
            </Button>
          ) : null}
          {chosen && !confirmDelete ? (
            <Button data-testid="fx-preset-delete" onClick={() => setConfirmDelete(true)}>
              Delete…
            </Button>
          ) : null}
          {chosen && confirmDelete ? (
            <Button
              kind="danger"
              data-testid="fx-preset-delete-confirm"
              onClick={() =>
                void deleteFxBrowserItem(chosen.id).then((e) => {
                  setConfirmDelete(false)
                  setPicked(null)
                  if (e) setWhy(e)
                  else {
                    reload()
                    setNote(`Deleted “${chosen.name}”.`)
                  }
                })
              }
            >
              Delete “{chosen.name}”
            </Button>
          ) : null}
          <Button kind="primary" data-testid="fx-preset-apply" disabled={!chosen} onClick={apply}>
            Apply to selection
          </Button>
        </>
      }
    >
      <div data-testid="fx-preset-browser">
        <div className="row gap" style={{ alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
          <div className="grow">
            <SearchField
              label="Search presets"
              value={query}
              onChange={setQuery}
              placeholder="Search name, kind, tags…"
              testId="fx-preset-search"
            />
          </div>
          <InfoTip topic="Preset browser">
            Effect stacks, transition sets and looks from your profile store. Apply uses the same clip paths as Effects and
            Colour. Image and Live register later — they are not listed yet. Particles and brand kits stay out of this
            browser.
          </InfoTip>
        </div>

        <SegmentedControl
          label="Preset category"
          value={category}
          onChange={setCategory}
          items={CATEGORIES.map((c) => ({ id: c.id, label: c.label, testId: `fx-preset-cat-${c.id}` }))}
        />

        {state === 'locked' ? <Notice tone="warn">Unlock Montage Mirage to see your presets.</Notice> : null}
        {state === 'damaged' ? <Notice tone="warn">The preset file could not be read. It was kept unchanged.</Notice> : null}
        {filtered.length === 0 && state !== 'locked' ? (
          <Notice tone="neutral">No presets yet. Save looks from Colour, or Import a preset file.</Notice>
        ) : null}

        <div className="row gap" style={{ alignItems: 'stretch', marginTop: 8, minHeight: 220 }}>
          <div role="list" aria-label="Presets" data-testid="fx-preset-list" style={{ flex: 1, minWidth: 0, maxHeight: 280, overflow: 'auto' }}>
            {filtered.map((p) => (
              <ListRow
                key={p.id}
                selected={p.id === picked}
                onClick={() => {
                  setPicked(p.id)
                  setConfirmDelete(false)
                  setNote(null)
                  setWhy(null)
                }}
                className={`fx-preset-row${p.id === picked ? ' is-picked' : ''}`}
                title={`${p.name} (${fxKindLabel(p.kind)})`}
              >
                <span data-testid={`fx-preset-row-${p.id}`}>
                  {p.favourite ? '★ ' : ''}
                  {p.name} · {fxKindLabel(p.kind)}
                  {p.tags.length ? ` · ${p.tags.join(', ')}` : ''}
                </span>
              </ListRow>
            ))}
          </div>

          <div data-testid="fx-preset-preview" style={{ flex: '0 0 240px', minWidth: 200 }}>
            {chosen ? (
              <>
                <p className="muted small" style={{ marginTop: 0 }}>
                  Preview
                </p>
                <p data-testid="fx-preset-preview-text" style={{ margin: '0 0 8px' }}>
                  {fxPresetPreviewText(chosen.preset)}
                </p>
                <Button data-testid="fx-preset-favourite" onClick={toggleFav}>
                  {chosen.favourite ? '★ Favourited' : '☆ Favourite'}
                </Button>
                <div style={{ marginTop: 8 }}>
                  <TextField
                    label="Tags"
                    value={tagEdit}
                    onChange={setTagEdit}
                    placeholder="soft, film, warm"
                    data-testid="fx-preset-tags"
                  />
                  <Button data-testid="fx-preset-tags-save" onClick={saveTags}>
                    Save tags
                  </Button>
                </div>
                {allTags.length > 0 ? (
                  <p className="muted small" data-testid="fx-preset-tag-cloud">
                    Used tags: {allTags.join(', ')}
                  </p>
                ) : null}
              </>
            ) : (
              <p className="muted small">Select a preset to preview and apply.</p>
            )}
          </div>
        </div>

        {conflict ? (
          <Notice tone="warn">
            Conflict with “{conflict.conflicts[0]?.existingName ?? 'existing'}”.{' '}
            <Button data-testid="fx-preset-import-replace" onClick={() => void doImport(true, conflict.conflicts[0]?.existingId)}>
              Replace
            </Button>{' '}
            <Button data-testid="fx-preset-import-keep" onClick={() => void doImport(true)}>
              Keep both
            </Button>{' '}
            <Button
              onClick={() => {
                setConflict(null)
                setWhy(null)
              }}
            >
              Cancel
            </Button>
          </Notice>
        ) : null}
        {note ? <Notice tone="neutral">{note}</Notice> : null}
        {why ? <Notice tone="warn">{why}</Notice> : null}
      </div>
    </Dialog>
  )
}
