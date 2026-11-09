import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { TabView } from '../../../shared/browser'
import type { MediaDialogRequest } from '../../../shared/browserMenu'
import { OutputDestination, NO_LIBRARY, targetProblem, type OutputTarget } from './OutputDestination'
import { useLibrary } from '../store/library'
import { parseClock, rangeProblem } from '../../../shared/extract'
import { describeMedia, filterMedia, groupMedia, previewNote, type MediaFilter, type MediaItem } from '../../../shared/pageMedia'
import { InfoTip } from './InfoTip'
import { Button } from '../ui/Button'

type Act = (a: string, p?: Record<string, unknown>) => Promise<{ ok: boolean; error?: string; [k: string]: unknown }>

const FILTERS: { id: MediaFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'video', label: 'Video' },
  { id: 'audio', label: 'Audio' },
  { id: 'image', label: 'Images' }
]

const iconOf = (m: MediaItem): string => (m.kind === 'audio' ? '♪' : m.kind === 'image' || m.kind === 'gif' ? '▣' : '▶')

/** "Media on this page" (D6): lists what was found on the current tab and lets the user pick items; D7 downloads them. */
export function PageMedia({ tab, act, onDialog }: { tab: TabView | undefined; act: Act; onDialog: (r: MediaDialogRequest) => void }): React.JSX.Element {
  const [items, setItems] = useState<MediaItem[]>([])
  const [kind, setKind] = useState<MediaFilter>('all')
  const [hideSmall, setHideSmall] = useState(true)
  const [chosen, setChosen] = useState<string[]>([])
  const [msg, setMsg] = useState('')
  const [target, setTarget] = useState<OutputTarget>(NO_LIBRARY)
  const [fromText, setFromText] = useState('')
  const [toText, setToText] = useState('')
  const [precise, setPrecise] = useState(true)
  const [notice, setNotice] = useState<string | null>(null)
  /** Ids waiting for the "Before you download" notice; a row's Download button may send one item only. */
  const pending = useRef<string[]>([])
  const lib = useLibrary()
  const id = tab?.id
  const rev = tab?.media.rev ?? 0

  // Pages are only scanned while this sidebar is open.
  useEffect(() => {
    void window.api.browser.do('mediaOpen', { open: true })
    return () => void window.api.browser.do('mediaOpen', { open: false }).catch(() => {})
  }, [])
  const load = useCallback(() => {
    if (id === undefined) return setItems([])
    void window.api.browser.do('mediaList', { id }).then((r) => setItems(Array.isArray(r['items']) ? (r['items'] as MediaItem[]) : []))
  }, [id])
  useEffect(load, [load, rev])
  useEffect(() => {
    setChosen([])
    setMsg('')
  }, [id, tab?.url])

  const shown = useMemo(() => filterMedia(items, { kind, hideSmall }), [items, kind, hideSmall])
  const hidden = items.length - shown.length
  const groups = useMemo(() => groupMedia(shown), [shown])
  const pickable = shown.filter((m) => m.certainty !== 'unsupported')
  const live = chosen.filter((c) => items.some((m) => m.id === c))
  const toggle = (m: MediaItem): void => setChosen((c) => (c.includes(m.id) ? c.filter((x) => x !== m.id) : [...c, m.id]))
  /** Extract & Convert asks for the format in the same dialog as the right-click menu. */
  const extract = (): void => {
    const sel = items.filter((m) => live.includes(m.id))
    if (!sel.length || id === undefined) return
    onDialog({
      mode: 'convert',
      tabId: id,
      ids: sel.map((m) => m.id),
      title: sel.length === 1 ? sel[0]!.title : `${sel.length} items`,
      needsNotice: false,
      kinds: [...new Set(sel.map((m) => m.kind))],
      size: sel.length === 1 ? sel[0]!.size : null,
      duration: sel.length === 1 ? sel[0]!.duration : null
    })
  }
  const send = (ids: string[] = live): void => {
    const problem = targetProblem(target, lib, false)
    if (problem) return setMsg(problem)
    const from = parseClock(fromText)
    const to = parseClock(toText)
    if (from === 'bad' || to === 'bad') return setMsg('Enter From and To as seconds (90) or minutes and seconds (1:30).')
    const rp = rangeProblem({ from, to })
    if (rp) return setMsg(rp)
    const options = { from, to, precise, keepFile: target.keepFile, library: target.library ? { folderId: target.folderId } : null }
    pending.current = ids
    void act('mediaPick', { id, ids, mode: 'download', options }).then((r) => {
      if (r['notice'] === true) return setNotice(r.error ?? '')
      setMsg(r.ok ? 'Started. Progress is in the Jobs tab.' : (r.error ?? ''))
      if (r.ok) setChosen((c) => c.filter((x) => !ids.includes(x)))
    })
  }
  const accept = (): void => {
    setNotice(null)
    void act('prefs', { prefs: { extractNotice: true } }).then(() => send(pending.current))
  }

  return (
    <aside className="browser-side browser-media" aria-label="Media on this page">
      <h3 className="browser-media-head">
        Media on this page
        <InfoTip topic="Media on this page">
          <p className="small">Only download media you have the right to save. DRM-protected media is refused.</p>
          <p className="small">Items are found by reading the page and noting media it loads. Nothing is downloaded to make this list, and appearing here does not mean an item can be downloaded.</p>
          <p className="small">Play a video or scroll the page, then press Scan again for media that loads later.</p>
        </InfoTip>
      </h3>
      {!tab?.url ? (
        <p className="muted small">Open a page to look for media on it.</p>
      ) : (
        <>
          <div className="row wrap">
            <button disabled={tab.media.scanning} onClick={() => void act('mediaScan', { id })} title="Look at the page again (for pages that load media later)">
              {tab.media.scanning ? 'Scanning…' : 'Scan again'}
            </button>
            {FILTERS.map((f) => (
              <button key={f.id} className={kind === f.id ? 'active' : ''} aria-pressed={kind === f.id} onClick={() => setKind(f.id)}>
                {f.label}
              </button>
            ))}
          </div>
          <label className="check">
            <input type="checkbox" checked={hideSmall} onChange={(e) => setHideSmall(e.target.checked)} /> Hide small images (icons, spacers, tracking pixels)
          </label>
          <div className="row wrap">
            <button disabled={!pickable.length} onClick={() => setChosen(pickable.map((m) => m.id))}>
              Select all shown
            </button>
            <button disabled={!live.length} onClick={() => setChosen([])}>
              Clear selection
            </button>
            <span className="muted small">{live.length} selected</span>
          </div>
          <div className="row wrap">
            <button className="primary" disabled={!live.length} title="Download the selected items" onClick={() => send()}>
              Download selected
            </button>
            <button disabled={!live.length} title="Choose a format, then download the selected items and convert them" onClick={extract}>
              Extract &amp; Convert selected
            </button>
          </div>
          <details>
            <summary>Where the files go, range{live.length ? '' : ' and conversion'}</summary>
            <OutputDestination value={target} onChange={setTarget} fileLabel="the Downloads folder" />
            <p className="muted small">Extract &amp; Convert asks for the format, quality and file name in its own window.</p>
            <fieldset className="media-range">
              <legend className="muted small">Only part of the video or sound (optional)</legend>
              <div className="row wrap">
                <label className="muted small">
                  From <input aria-label="From" size={7} placeholder="0:00" value={fromText} onChange={(e) => setFromText(e.target.value)} />
                </label>
                <label className="muted small">
                  To <input aria-label="To" size={7} placeholder="end" value={toText} onChange={(e) => setToText(e.target.value)} />
                </label>
                <select aria-label="Cut mode" value={precise ? 'precise' : 'fast'} onChange={(e) => setPrecise(e.target.value === 'precise')}>
                  <option value="precise">Precise (re-encodes the cut)</option>
                  <option value="fast">Fast (no re-encoding, may start a little early)</option>
                </select>
              </div>
              <p className="muted small">Seconds (90) or minutes:seconds (1:30). Applies to every selected video or sound; photos and GIFs are kept whole. For streams only the needed parts are downloaded when the stream says how long they are.</p>
            </fieldset>
            <p className="muted small">While a result is converted or added to an encrypted Library folder, the downloaded original sits as an ordinary file in a private temporary folder and is removed afterwards.</p>
          </details>
          {notice && (
            <div role="alertdialog" aria-label="Before you download" className="notice">
              <p className="small">{notice}</p>
              <div className="row">
                <button className="primary" onClick={accept}>
                  I understand
                </button>
                <button onClick={() => setNotice(null)}>Cancel</button>
              </div>
            </div>
          )}
          {msg && (
            <p className="muted small" role="status">
              {msg}
            </p>
          )}
          {groups.length === 0 && <p className="muted small">{tab.media.scanning ? 'Looking…' : items.length ? 'Nothing matches this filter.' : 'No media found yet.'}</p>}
          {hidden > 0 && <p className="muted small">{hidden} hidden by the filter.</p>}
          <ul className="media-list">
            {groups.map((g) => (
              <li key={g.key} className="media-group">
                {g.items.length > 1 && <div className="muted small">{g.items.length} versions of the same media</div>}
                {g.items.map((m) => (
                  <label key={m.id} className={`media-item${live.includes(m.id) ? ' on' : ''}`}>
                    <input type="checkbox" checked={live.includes(m.id)} disabled={m.certainty === 'unsupported'} onChange={() => toggle(m)} aria-label={`Select ${m.title}`} />
                    {m.thumb ? (
                      <img src={m.thumb} alt="" width={48} height={48} className="media-thumb" />
                    ) : (
                      <span className={`media-thumb icon${m.noThumb === 'loading' ? ' loading' : ''}`} role="img" aria-label={previewNote(m)} title={previewNote(m)} data-testid="media-placeholder">
                        {iconOf(m)}
                      </span>
                    )}
                    <span className="media-text">
                      <strong title={`${m.title}\n${m.url}`}>{m.title.length > 60 ? `${m.title.slice(0, 60)}…` : m.title}</strong>
                      <span className="muted small">{describeMedia(m)}</span>
                      {m.certainty !== 'likely' && (
                        <span className="muted small">
                          {m.certainty === 'unsupported' ? 'Cannot be fetched: ' : 'Uncertain: '}
                          {m.note}
                        </span>
                      )}
                      {m.certainty === 'likely' && m.note && <span className="muted small">{m.note}</span>}
                    </span>
                    {m.certainty !== 'unsupported' && (
                      <span className="media-row-actions">
                        <Button
                          kind="secondary"
                          title="Download this item only"
                          onClick={(e) => {
                            e.preventDefault()
                            send([m.id])
                          }}
                        >
                          Download
                        </Button>
                        <button
                          className="link small"
                          type="button"
                          title="Open this address in the tab to play or look at it"
                          onClick={(e) => {
                            e.preventDefault()
                            void act('go', { id, text: m.url })
                          }}
                        >
                          Open
                        </button>
                      </span>
                    )}
                  </label>
                ))}
              </li>
            ))}
          </ul>
        </>
      )}
    </aside>
  )
}
