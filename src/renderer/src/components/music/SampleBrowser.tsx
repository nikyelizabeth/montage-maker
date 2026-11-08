import { useEffect, useState } from 'react'
import { PACK_REFUSAL_TEXT, type PackRefusal } from '../../../../shared/music/packText'
import { DEFAULT_QUERY, assetTitle, groupAssets, isProtectedPath, queryAssets, type LibraryOp, type LibraryQuery } from '../../../../shared/library'
import { useLibrary } from '../../store/library'
import { endDrag, startDrag } from '../../store/dragPayload'
import { KEY_NOT_ANALYSED, bpmLabel, tempoFromAnalysis } from '../../../../shared/music/sampleSlices'

/**
 * DAW-D13c cp1: the sample browser for the music studio. It lists the audio items of the Library (the same data and query code as
 * the Library view), with search, a tag filter, a favourites filter and categories (the tag groups). Tags and favourites are the
 * Library's own fields, changed through the same `library.op` calls; nothing new is stored. Protected items show a lock label.
 * BPM and key come in later checkpoints; nothing is guessed here.
 */
const humanBytes = (n: number): string => (n < 1024 ? `${n} B` : n < 1024 ** 2 ? `${(n / 1024).toFixed(1)} KB` : n < 1024 ** 3 ? `${(n / 1024 ** 2).toFixed(1)} MB` : `${(n / 1024 ** 3).toFixed(2)} GB`)

/** DAW-D13c2 cp3: index a sample pack folder by reading only its pack.json. The result lives in this component only. */
function PackIndexPanel(): React.JSX.Element {
  const [job, setJob] = useState<number | null>(null)
  const [msg, setMsg] = useState('')
  const [info, setInfo] = useState<{ name: string; fileCount: number; totalBytes: number; licence: string | null } | null>(null)
  useEffect(
    () =>
      window.api.library.onPackIndexDone((d) => {
        setJob(null)
        if (d.state === 'done' && d.index) { setInfo(d.index); setMsg('') }
        else { setInfo(null); setMsg(d.state === 'cancelled' ? 'Pack indexing cancelled.' : PACK_REFUSAL_TEXT[(d.reason ?? 'unreadable') as PackRefusal] ?? PACK_REFUSAL_TEXT.unreadable) }
      }),
    []
  )
  const start = async (): Promise<void> => {
    setMsg('')
    const r = await window.api.library.packIndexStart()
    if ('jobId' in r) { setInfo(null); setJob(r.jobId) }
    else if ('busy' in r) setMsg('A pack is already being indexed.')
  }
  return (
    <div className="pack-index" data-testid="pack-index">
      <div className="arr-toolbar">
        {job === null
          ? <button type="button" data-testid="pack-index-start" onClick={() => void start()}>Index pack...</button>
          : <button type="button" data-testid="pack-index-cancel" onClick={() => void window.api.library.packIndexCancel(job)}>Cancel indexing</button>}
        {job !== null && <span role="status" className="muted">Indexing...</span>}
      </div>
      {msg && <div role="status" className="muted" data-testid="pack-index-msg">{msg}</div>}
      {info && (
        <div role="status" data-testid="pack-index-result">
          <strong>{info.name}</strong>: {info.fileCount} {info.fileCount === 1 ? 'file' : 'files'}, {humanBytes(info.totalBytes)}. {info.licence ? `Licence: ${info.licence}` : 'Licence not stated'}
        </div>
      )}
    </div>
  )
}

export function SampleBrowser(): React.JSX.Element {
  const lib = useLibrary()
  const [words, setWords] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [favorites, setFavorites] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const [draftTags, setDraftTags] = useState('')
  const [notice, setNotice] = useState('')

  if (!lib) {
    return (
      <details className="sample-browser" data-testid="sample-browser">
        <summary>Sample library</summary>
        <p className="muted">The Library is locked or not open. Its samples show here when it is open.</p>
      </details>
    )
  }

  const samples = lib.assets.filter((a) => a.kind === 'audio')
  const allTags = [...new Set(samples.flatMap((a) => a.tags))].sort((x, y) => x.localeCompare(y))
  const query: LibraryQuery = { ...DEFAULT_QUERY, kinds: ['audio'], words, favorites, tag, sort: 'title', desc: false }
  const list = queryAssets({ assets: samples, folders: lib.folders, collections: lib.collections, recent: lib.recent }, query)
  const groups = groupAssets(list, 'tag', lib.folders)

  const run = async (op: LibraryOp): Promise<void> => {
    const r = await window.api.library.op(op)
    setNotice(r.error ?? '')
  }

  return (
    <details className="sample-browser" data-testid="sample-browser" open>
      <summary>Sample library ({samples.length} {samples.length === 1 ? 'sample' : 'samples'})</summary>
      <div className="arr-toolbar">
        <label>Search <input type="search" value={words} data-testid="sample-search" onChange={(e) => setWords(e.target.value)} /></label>
        <label>Tag{' '}
          <select value={tag ?? ''} data-testid="sample-tag-filter" onChange={(e) => setTag(e.target.value || null)}>
            <option value="">All tags</option>
            {allTags.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label><input type="checkbox" checked={favorites} data-testid="sample-favorites-filter" onChange={(e) => setFavorites(e.target.checked)} /> Favourites only</label>
      </div>
      <PackIndexPanel />
      {notice && <div role="status" className="muted" data-testid="sample-notice">{notice}</div>}
      {samples.length === 0 && <p className="muted">No audio samples in the Library yet. Import audio into the Library to use it here.</p>}
      {samples.length > 0 && list.length === 0 && <p className="muted">No samples match these filters.</p>}
      {groups.map((g) => (
        <section key={g.label} className="sample-browser-group" aria-label={`Category ${g.label}`}>
          <h4 className="small">{g.label} <span className="muted">({g.items.length})</span></h4>
          <ul>
            {g.items.map((a) => (
              <li key={a.id} data-testid={`sample-row-${a.id}`} aria-current={picked === a.id ? 'true' : undefined} draggable
                title="Drag onto a sampler to add this sample"
                onDragStart={(e) => startDrag(e.dataTransfer, 'assets', [a.id])} onDragEnd={endDrag}>
                <button type="button" onClick={() => { setPicked(a.id); setDraftTags('') }} aria-pressed={picked === a.id}>{assetTitle(a)}</button>
                {isProtectedPath(a.src) && <span className="muted small" data-testid={`sample-lock-${a.id}`}> Locked (protected)</span>}
                <span className="muted small"> {a.duration != null ? `${a.duration.toFixed(1)} s` : 'Length not known'}</span>
                {/* The library view carries no analysis yet, so no tempo reaches this row: BPM reads "not analysed" (never a guess). */}
                <span className="muted small" data-testid={`sample-bpm-${a.id}`}> {bpmLabel(tempoFromAnalysis(undefined))}</span>
                <span className="muted small" data-testid={`sample-key-${a.id}`}> {KEY_NOT_ANALYSED}</span>
                <button type="button" aria-pressed={a.favorite} data-testid={`sample-favorite-${a.id}`} aria-label={`${a.favorite ? 'Remove' : 'Add'} favourite ${assetTitle(a)}`}
                  onClick={() => void run({ op: 'setFavorite', ids: [a.id], favorite: !a.favorite })}>{a.favorite ? '★' : '☆'}</button>
                {picked === a.id && (
                  <div className="arr-toolbar" data-testid={`sample-tags-${a.id}`}>
                    {a.tags.map((t) => (
                      <button key={t} type="button" aria-label={`Remove tag ${t} from ${assetTitle(a)}`} onClick={() => void run({ op: 'removeTags', ids: [a.id], tags: [t] })}>{t} ×</button>
                    ))}
                    <input value={draftTags} placeholder="Add tags, comma separated" aria-label="Tags to add" data-testid="sample-tag-input" onChange={(e) => setDraftTags(e.target.value)} />
                    <button type="button" disabled={!draftTags.trim()} onClick={() => { void run({ op: 'addTags', ids: [a.id], tags: draftTags.split(',') }); setDraftTags('') }}>Add tags</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </details>
  )
}
