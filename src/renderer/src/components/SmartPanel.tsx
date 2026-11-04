import { useEffect, useMemo, useState } from 'react'
import { assetTitle, type LibrarySnapshot } from '../../../shared/library'
import { QUALITY_LABEL, type SmartCollection } from '../../../shared/smart'
import { Menu } from './Menu'

type Suggestions = Awaited<ReturnType<typeof window.api.library.suggestList>>

/** Folder and title suggestions (AI plan S2). Nothing changes until a row is accepted; one Undo covers the whole batch. */
export function SuggestionsDialog({ lib, onClose, onDone }: { lib: LibrarySnapshot; onClose: () => void; onDone: (msg: string) => void }): React.JSX.Element {
  const [data, setData] = useState<Suggestions | null>(null)
  const [moves, setMoves] = useState<Set<string>>(new Set())
  const [titles, setTitles] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let stale = false
    window.api.library
      .suggestList()
      .then((d) => {
        if (stale) return
        setData(d)
        setMoves(new Set(d.folders.map((f) => f.folderId)))
        setTitles(new Set(d.titles.map((t) => t.id)))
      })
      .catch(() => !stale && setData({ folders: [], titles: [] }))
    return () => {
      stale = true
    }
  }, [])
  const byId = useMemo(() => new Map(lib.assets.map((a) => [a.id, a])), [lib.assets])
  const nothing = data && !data.folders.length && !data.titles.length

  const accept = async (all: boolean): Promise<void> => {
    if (!data) return
    setBusy(true)
    const r = await window.api.library
      .suggestAccept({
        moves: data.folders.filter((f) => all || moves.has(f.folderId)).map((f) => ({ folderId: f.folderId, ids: f.ids })),
        titles: data.titles.filter((t) => all || titles.has(t.id))
      })
      .catch((e: unknown) => ({ moved: 0, titled: 0, error: e instanceof Error ? e.message : String(e) }))
    setBusy(false)
    const parts = [r.moved ? `Filed ${r.moved}` : '', r.titled ? `renamed ${r.titled}` : ''].filter(Boolean)
    onDone(parts.length ? `${parts.join(', ')}. Undo is in the bar above the list.${r.error ? ` ${r.error}` : ''}` : (r.error ?? 'Nothing was changed.'))
  }

  const flip = (set: Set<string>, id: string, put: (s: Set<string>) => void): void => {
    const n = new Set(set)
    if (!n.delete(id)) n.add(id)
    put(n)
  }

  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="modal wide" role="dialog" aria-modal="true" aria-labelledby="sug-title">
        <h2 id="sug-title">Suggestions</h2>
        <p className="muted small">
          Worked out from what the search model found, only for items in open folders, and never across a protection boundary. Nothing changes until you accept.
        </p>
        {!data && <p>Looking…</p>}
        {nothing && <p>No suggestions right now. They appear once items have been indexed with the search model and a folder already holds a few similar items.</p>}
        {data && data.folders.length > 0 && (
          <>
            <h3>Put in a folder</h3>
            <ul className="plain-list">
              {data.folders.map((f) => (
                <li key={f.folderId}>
                  <label>
                    <input type="checkbox" checked={moves.has(f.folderId)} onChange={() => flip(moves, f.folderId, setMoves)} /> File {f.ids.length} item{f.ids.length === 1 ? '' : 's'} in “{f.folderName}”
                  </label>
                  <div className="muted small">{f.ids.slice(0, 4).map((id) => (byId.get(id) ? assetTitle(byId.get(id)!) : 'item')).join(', ')}{f.ids.length > 4 ? ', …' : ''}</div>
                </li>
              ))}
            </ul>
          </>
        )}
        {data && data.titles.length > 0 && (
          <>
            <h3>Give a title</h3>
            <ul className="plain-list">
              {data.titles.slice(0, 50).map((t) => (
                <li key={t.id}>
                  <label>
                    <input type="checkbox" checked={titles.has(t.id)} onChange={() => flip(titles, t.id, setTitles)} /> {byId.get(t.id) ? assetTitle(byId.get(t.id)!) : 'item'} → “{t.title}”
                  </label>
                </li>
              ))}
            </ul>
            {data.titles.length > 50 && <p className="muted small">{data.titles.length - 50} more titles are included in “Accept all”.</p>}
          </>
        )}
        <div className="modal-actions row">
          <button className="primary" disabled={busy || !data || (!moves.size && !titles.size)} onClick={() => void accept(false)} title="Apply the ticked rows only">
            Accept ticked
          </button>
          <button disabled={busy || !!nothing || !data} onClick={() => void accept(true)} title="Apply every row shown, ticked or not">
            Accept all
          </button>
          <button onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}

/** Sidebar block: saved smart collections, and the starter set (one click each, never created automatically). */
export function SmartSection({
  lib,
  renderItem,
  askText,
  onNotice
}: {
  lib: LibrarySnapshot
  renderItem: (id: string, label: string, tip: string) => React.JSX.Element
  askText: (title: string, initial?: string) => Promise<string | null>
  onNotice: (msg: string) => void
}): React.JSX.Element {
  const [starters, setStarters] = useState<Awaited<ReturnType<typeof window.api.library.smartStarters>>>([])
  const open = useMemo(() => lib.assets.length, [lib.assets.length])
  useEffect(() => {
    let stale = false
    window.api.library
      .smartStarters()
      .then((s) => !stale && setStarters(Array.isArray(s) ? s : []))
      .catch(() => {})
    return () => {
      stale = true
    }
  }, [lib.smartCollections, open])
  const save = async (def: Parameters<typeof window.api.library.smartSave>[0]): Promise<void> => {
    const r = await window.api.library.smartSave(def)
    if (r.error) onNotice(r.error) // a saved change refreshes the window by itself
  }
  const describe = (c: SmartCollection): string => [c.quality ? QUALITY_LABEL[c.quality] : '', c.text ? `“${c.text}”` : '', c.tags?.length ? `tagged ${c.tags.join(', ')}` : ''].filter(Boolean).join(' · ')
  return (
    <>
      <div className="lib-side-head">
        <span>Smart collections</span>
        <Menu
          label="+ Add"
          ariaLabel="Add a smart collection"
          title="Smart collections are searches saved under a name. Their members are worked out when you look; nothing is copied."
          className="link small"
          items={[
            ...starters.map((s) => ({ label: s.name, onSelect: () => void save(s) })),
            {
              label: 'From search words…',
              onSelect: async () => {
                const text = await askText('Words to look for (matched as words and by meaning)')
                if (!text) return
                const name = await askText('Name of the smart collection', text)
                if (name) void save({ name, text })
              }
            }
          ]}
        />
      </div>
      {lib.smartCollections.map((c) => (
        <div key={c.id} className="lib-folder-row">
          {renderItem(c.id, c.name, `${describe(c)}. Worked out live; protected items appear only while their folder is unlocked.`)}
          <Menu
            label="⋯"
            ariaLabel={`Smart collection ${c.name}`}
            title="Remove this smart collection"
            className="lib-folder-menu"
            items={[{ label: 'Remove smart collection (no items are affected)', onSelect: () => void window.api.library.smartDelete(c.id).catch(() => {}) }]}
          />
        </div>
      ))}
    </>
  )
}
