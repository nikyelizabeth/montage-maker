import { useCallback, useEffect, useState } from 'react'
import { PREP_POLICIES, type LibrarySnapshot } from '../../../shared/library'
import type { StorageInfo, StorageKind } from '../../../shared/types'
import { Switch } from '../ui'
import { useLibrary } from '../store/library'
import { ModelDialog } from './ModelDialog'

interface Props {
  onClose: () => void
}

const CLEAR_TIPS: Partial<Record<StorageKind, string>> = {
  renderCache: 'Deletes the prepared clips. The next export prepares them again, so it takes longer. Projects aren’t changed.',
  proxies: 'Deletes the preview copies. They’re made again when the preview needs them. Your media isn’t changed.',
  thumbnails: 'Deletes the thumbnails. They’re made again when needed. Your media isn’t changed.',
  backups: 'Asks first, then deletes the backups of projects converted from older versions. Current projects aren’t changed.'
}

const ROWS: { kind: StorageKind | 'work'; label: string; help: string; clear?: string }[] = [
  {
    kind: 'renderCache',
    label: 'Prepared clips',
    help: 'Clips already encoded for earlier exports, reused so exporting again is faster. Kept only while encryption is off.',
    clear: 'Clear'
  },
  {
    kind: 'proxies',
    label: 'Preview copies',
    help: 'Small copies of videos, GIFs and some photos that the live preview plays. Made again when needed. With encryption on they are deleted when the app locks or closes.',
    clear: 'Clear'
  },
  {
    kind: 'thumbnails',
    label: 'Thumbnails',
    help: 'Library previews. They are made again when needed. Encrypted while encryption is on.',
    clear: 'Clear'
  },
  {
    kind: 'backups',
    label: 'Project backups',
    help: 'Copies of projects and sessions from older versions, taken before they were saved in the new format. Encrypted while encryption is on.',
    clear: 'Delete…'
  },
  {
    kind: 'work',
    label: 'Temporary work files',
    help: 'Used while jobs run and cleaned up automatically when they finish or the app starts.'
  }
]

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let v = n / 1024
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v >= 100 ? v.toFixed(0) : v.toFixed(1)} ${units[i]}`
}

function LibraryStorage({ lib, onSearchModel, onAssistantModel }: { lib: LibrarySnapshot; onSearchModel: () => void; onAssistantModel: () => void }): React.JSX.Element {
  const c = { queued: 0, processing: 0, ready: 0, attention: 0 }
  for (const a of lib.assets) c[a.prep]++
  const policy = PREP_POLICIES.find((p) => p.id === lib.prep.policy)
  const eligible = lib.assets.filter((a) => !a.missing && (a.kind === 'image' || (a.duration ?? 0) > 0)).length
  const analysed = lib.assets.filter((a) => a.analysed).length
  return (
    <div className="storage-library">
      <h3>Library</h3>
      <p className="hint">
        {formatBytes(lib.stored)} of copies kept inside the Library folder
        {lib.removedCount > 0 ? `; ${lib.removedCount.toLocaleString()} removed cop${lib.removedCount === 1 ? 'y' : 'ies'} waiting in its “removed” folder` : ''}. Files added by
        reference stay where they are and aren't counted.
      </p>
      <p className="hint">
        Background preparation: <strong>{policy?.label}</strong>. {c.ready.toLocaleString()} ready, {(c.queued + c.processing).toLocaleString()} waiting
        {c.attention ? `, ${c.attention.toLocaleString()} need attention` : ''}. Clearing thumbnails or preview copies here puts the items back in the queue; they're made again in
        the background as the preparation setting allows (or when they're needed).
      </p>
      <p className="hint">
        Media analysis: <strong>{lib.prep.indexing ? 'On' : 'Off'}</strong>. {analysed.toLocaleString()} of {eligible.toLocaleString()} items analysed. When on, the app reads each video, photo
        and sound file once in the background (on this PC only, and only while no export is running) to find where the picture changes, how bright and loud it is, and where it is silent, so
        you can search the Library for things like “dark” or “silent”. The results are kept with the item and are protected the same way: encrypted for items in protected folders, and gone
        from view while those are locked.
      </p>
      <p>
        <button onClick={() => void window.api.library.setIndexing(!lib.prep.indexing)} title={lib.prep.indexing ? 'Stops analysing; what is already known stays searchable' : 'Starts analysing items in the background'}>
          {lib.prep.indexing ? 'Turn analysis off' : 'Turn analysis on'}
        </button>{' '}
        <button disabled={!analysed} onClick={() => void window.api.library.clearAnalysis()} title="Forgets everything the analysis found; items are analysed again if analysis is on">
          Clear analysis
        </button>{' '}
        <button onClick={onSearchModel} title="Search by meaning needs a one-time model download">
          Search model…
        </button>{' '}
        <button onClick={onAssistantModel} title="The assistant needs a one-time download of a language model">
          Assistant model…
        </button>
      </p>
      <p>
        <Switch
          label="Also analyse items in protected folders"
          title="Items in protected folders are analysed only while their folder is unlocked, and the result stays in that folder’s own encrypted index. Turn off to skip them."
          checked={lib.prep.indexProtected}
          disabled={!lib.prep.indexing}
          onChange={(on) => void window.api.library.setIndexProtected(on)}
        />
      </p>
      <p>
        <Switch
          label="Search by meaning (smart analysis, uses the search model)"
          title="Needs the search model (Search model…). The model reads each item on this PC to find what it shows; used for search by meaning, suggestions and smart collections."
          checked={lib.prep.smart}
          onChange={(on) => void window.api.library.setSmart(on)}
        />
      </p>
      <SortNew />
    </div>
  )
}

/** "Sort new items automatically" (AI plan S2): off by default; only items imported after it is switched on are ever moved. */
function SortNew(): React.JSX.Element {
  const [on, setOn] = useState(false)
  useEffect(() => {
    window.api.library
      .sortNewGet()
      .then((v) => setOn(!!v))
      .catch(() => {})
  }, [])
  return (
    <p>
      <Switch
        label="Sort new items into matching folders automatically"
        title="When the search model has looked at a new item and one of your folders matches it very closely (same protection area only), the item is filed there. It is announced with an Undo. Items already in the Library are never moved by this."
        checked={on}
        onChange={(v) => void window.api.library.sortNewSet(v).then((r) => setOn(r))}
      />
    </p>
  )
}

/** Sizes of what the app keeps on disk, with the existing clear actions. */
export function StorageDialog({ onClose }: Props): React.JSX.Element {
  const [info, setInfo] = useState<StorageInfo | null>(null)
  const [busy, setBusy] = useState<StorageKind | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [confirmBackups, setConfirmBackups] = useState(false)
  const [showModel, setShowModel] = useState<false | 'search' | 'assistant'>(false)
  const lib = useLibrary()

  const refresh = useCallback(() => void window.api.storage.info().then(setInfo), [])
  useEffect(refresh, [refresh])

  const clear = async (kind: StorageKind): Promise<void> => {
    setBusy(kind)
    setMessage(null)
    const res = await window.api.storage.clear(kind)
    setBusy(null)
    setConfirmBackups(false)
    if (!res.ok) setMessage(res.error ?? 'Could not clear it.')
    refresh()
  }

  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="modal storage-dialog" role="dialog" aria-modal="true" aria-labelledby="storage-title">
        <h2 id="storage-title">Storage and cache</h2>
        {!info ? (
          <p className="muted">Measuring…</p>
        ) : (
          <table className="storage-table">
            <tbody>
              {ROWS.map((r) => {
                const u = info.usage[r.kind]
                return (
                  <tr key={r.kind}>
                    <td>
                      <strong>{r.label}</strong>
                      <div className="hint">{r.help}</div>
                    </td>
                    <td className="num">
                      {formatBytes(u.bytes)}
                      <div className="hint">
                        {u.files.toLocaleString()} file{u.files === 1 ? '' : 's'}
                      </div>
                    </td>
                    <td>
                      {r.clear && r.kind !== 'work' && (
                        <button
                          disabled={!u.files || busy !== null}
                          title={busy !== null ? 'Wait until the current clearing finishes' : !u.files ? 'Nothing to clear' : CLEAR_TIPS[r.kind as StorageKind]}
                          onClick={() => (r.kind === 'backups' ? setConfirmBackups(true) : void clear(r.kind as StorageKind))}
                        >
                          {busy === r.kind ? 'Clearing…' : r.clear}
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
        {lib?.exists && <LibraryStorage lib={lib} onSearchModel={() => setShowModel('search')} onAssistantModel={() => setShowModel('assistant')} />}
        {showModel && <ModelDialog kind={showModel} onClose={() => setShowModel(false)} />}
        {confirmBackups && (
          <div className="danger-box" role="alertdialog" aria-label="Delete backups">
            Delete all project backups? They are the only copies of projects as they were before this version converted them.
            <div className="row" style={{ marginTop: 8 }}>
              <button className="danger" title="Deletes every project backup copy. This can’t be undone; your current projects aren’t changed." onClick={() => void clear('backups')}>
                Delete backups
              </button>
              <button onClick={() => setConfirmBackups(false)} autoFocus>
                Keep them
              </button>
            </div>
          </div>
        )}
        {message && <p className="error">{message}</p>}
        <div className="modal-actions">
          <button onClick={onClose} autoFocus={!confirmBackups}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
