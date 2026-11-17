import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { TabView } from '../../../shared/browser'
import type { MediaDialogRequest } from '../../../shared/browserMenu'
import { OutputDestination, targetProblem, type OutputTarget } from './OutputDestination'
import { useLibrary } from '../store/library'
import {
  DEFAULT_BROWSER_DOWNLOAD,
  downloadPrefsFromTarget,
  parseClock,
  rangeProblem,
  targetFromDownloadPrefs,
  type BrowserDownloadPrefs
} from '../../../shared/extract'
import { describeMedia, filterMedia, groupMedia, previewNote, type MediaFilter, type MediaItem } from '../../../shared/pageMedia'
import { loadBrowserDownloadPrefs, saveBrowserDownloadPrefs } from '../store/browserDownloadPrefs'
import { takeBrowserForceLibrary } from '../store/browserSaveToLibrary'
import { armBrowserSendToProject, takeBrowserForceSendToProject } from '../store/browserSendToProject'
import { InfoTip } from './InfoTip'
import { Button, IconButton } from '../ui/Button'
import { SegmentedControl } from '../ui/Tabs'
import { Icon } from './icons'

type Act = (a: string, p?: Record<string, unknown>) => Promise<{ ok: boolean; error?: string; [k: string]: unknown }>

const FILTERS: { id: MediaFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'video', label: 'Video' },
  { id: 'audio', label: 'Audio' },
  { id: 'image', label: 'Images' }
]

const iconOf = (m: MediaItem): string => (m.kind === 'audio' ? '♪' : m.kind === 'image' || m.kind === 'gif' ? '▣' : '▶')

/** Harness-only: `window.dispatchEvent(new CustomEvent('mm-seed-browser-page-media', { detail: MediaItem[] | null }))`. */
const SEED_EVENT = 'mm-seed-browser-page-media'

/** "Media on this page" (D6): lists what was found on the current tab and lets the user pick items; D7 downloads them. */
export function PageMedia({ tab, act, onDialog }: { tab: TabView | undefined; act: Act; onDialog: (r: MediaDialogRequest) => void }): React.JSX.Element {
  const [liveItems, setLiveItems] = useState<MediaItem[]>([])
  const [seedItems, setSeedItems] = useState<MediaItem[] | null>(null)
  const [kind, setKind] = useState<MediaFilter>('all')
  const [hideSmall, setHideSmall] = useState(true)
  const [chosen, setChosen] = useState<string[]>([])
  const [msg, setMsg] = useState('')
  const [prefs, setPrefs] = useState<BrowserDownloadPrefs>(DEFAULT_BROWSER_DOWNLOAD)
  const [target, setTarget] = useState<OutputTarget>(() => targetFromDownloadPrefs(DEFAULT_BROWSER_DOWNLOAD))
  const [fromText, setFromText] = useState('')
  const [toText, setToText] = useState('')
  const [precise, setPrecise] = useState(true)
  const [notice, setNotice] = useState<string | null>(null)
  /** Ids waiting for the "Before you download" notice; a row's Download button may send one item only. */
  const pending = useRef<string[]>([])
  /** Set when Save to Library / Send to project fires while Media is already mounted (take flag may already be cleared). */
  const pendingForceFromEvent = useRef(false)
  const [sendToProject, setSendToProject] = useState(false)
  const lib = useLibrary()
  const id = tab?.id
  const rev = tab?.media.rev ?? 0
  const items = seedItems ?? liveItems

  // Pages are only scanned while this sidebar is open.
  useEffect(() => {
    void window.api.browser.do('mediaOpen', { open: true })
    return () => void window.api.browser.do('mediaOpen', { open: false }).catch(() => {})
  }, [])
  // Per-profile sticky download options (Library on / Downloads off until the user changes them).
  // REACH-09/10 chrome forces Library on (and Send to project arms the bulk CTA).
  const applyForceLibrary = useCallback((p: BrowserDownloadPrefs): BrowserDownloadPrefs => {
    const forceSend = takeBrowserForceSendToProject()
    if (forceSend) setSendToProject(true)
    const forceLib = takeBrowserForceLibrary() || pendingForceFromEvent.current || forceSend
    if (!forceLib) return p
    pendingForceFromEvent.current = false
    const next = { ...p, library: true }
    void saveBrowserDownloadPrefs(next)
    return next
  }, [])
  useEffect(() => {
    void loadBrowserDownloadPrefs().then((p) => {
      const next = applyForceLibrary(p)
      setPrefs(next)
      setTarget(targetFromDownloadPrefs(next))
    })
  }, [applyForceLibrary])
  useEffect(() => {
    const onForce = (): void => {
      pendingForceFromEvent.current = true
      void loadBrowserDownloadPrefs().then((p) => {
        const next = applyForceLibrary(p)
        setPrefs(next)
        setTarget(targetFromDownloadPrefs(next))
      })
    }
    window.addEventListener('mm-browser-save-to-library', onForce)
    window.addEventListener('mm-browser-send-to-project', onForce)
    return () => {
      window.removeEventListener('mm-browser-save-to-library', onForce)
      window.removeEventListener('mm-browser-send-to-project', onForce)
    }
  }, [applyForceLibrary])
  useEffect(() => {
    const onSeed = (e: Event): void => {
      const detail = (e as CustomEvent<MediaItem[] | null>).detail
      setSeedItems(Array.isArray(detail) ? detail : null)
    }
    window.addEventListener(SEED_EVENT, onSeed)
    return () => window.removeEventListener(SEED_EVENT, onSeed)
  }, [])
  const persistTarget = (t: OutputTarget): void => {
    setTarget(t)
    const next = downloadPrefsFromTarget(t, prefs)
    setPrefs(next)
    void saveBrowserDownloadPrefs(next)
  }
  const load = useCallback(() => {
    if (id === undefined) return setLiveItems([])
    void window.api.browser.do('mediaList', { id }).then((r) => setLiveItems(Array.isArray(r['items']) ? (r['items'] as MediaItem[]) : []))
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
      duration: sel.length === 1 ? sel[0]!.duration : null,
      detail: sel.length === 1 ? describeMedia(sel[0]!) : ''
    })
  }
  const send = (ids: string[] = live): void => {
    const dest = sendToProject ? { ...target, library: true } : target
    const problem = targetProblem(dest, lib, false)
    if (problem) return setMsg(problem)
    const from = parseClock(fromText)
    const to = parseClock(toText)
    if (from === 'bad' || to === 'bad') return setMsg('Enter From and To as seconds (90) or minutes and seconds (1:30).')
    const rp = rangeProblem({ from, to })
    if (rp) return setMsg(rp)
    const next = downloadPrefsFromTarget(dest, prefs)
    setPrefs(next)
    void saveBrowserDownloadPrefs(next)
    const options = { from, to, precise, keepFile: dest.keepFile, library: dest.library ? { folderId: dest.folderId } : null }
    pending.current = ids
    void act('mediaPick', { id, ids, mode: 'download', options }).then((r) => {
      if (r['notice'] === true) return setNotice(r.error ?? '')
      if (r.ok && sendToProject) {
        armBrowserSendToProject(ids.length)
        setMsg('Started. When it finishes, the item is added to the open project.')
      } else {
        setMsg(r.ok ? 'Started. Progress is in the Jobs tab.' : (r.error ?? ''))
      }
      if (r.ok) setChosen((c) => c.filter((x) => !ids.includes(x)))
    })
  }
  const accept = (): void => {
    setNotice(null)
    void act('prefs', { prefs: { extractNotice: true } }).then(() => send(pending.current))
  }

  return (
    <aside className="browser-side browser-media" aria-label="Media on this page" data-testid="browser-media-panel">
      <h3 className="browser-media-head browser-side-head">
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
          {/* One compact tool row: the kind filter and Scan again (3451yi1a: no wrapped filter row). */}
          <div className="browser-media-tools">
            <SegmentedControl label="Show" items={FILTERS} value={kind} onChange={setKind} />
            <IconButton
              kind="secondary"
              label={tab.media.scanning ? 'Scanning…' : 'Scan again: look at the page again (for media that loads later)'}
              loading={tab.media.scanning}
              data-testid="browser-media-rescan"
              onClick={() => void act('mediaScan', { id })}
            >
              <Icon name="refresh" />
            </IconButton>
          </div>
          <label className="check" title="Hides icons, spacers and tracking pixels">
            <input type="checkbox" checked={hideSmall} onChange={(e) => setHideSmall(e.target.checked)} /> Hide small images
          </label>
          {pickable.length > 0 && (
            <div className="browser-media-sel" data-testid="browser-media-sel">
              <span className="small muted">{live.length} selected</span>
              {live.length > 0 && (
                <Button onClick={() => setChosen([])}>
                  Clear
                </Button>
              )}
              <span className="spacer" />
              {/* 3451yi1b1a L3: bordered secondary (visible in hc), not borderless text */}
              <Button onClick={() => setChosen(pickable.map((m) => m.id))}>
                Select all
              </Button>
            </div>
          )}
          {live.length > 0 && (
            <div className="browser-media-bulk" data-testid="browser-media-bulk">
              <Button
                kind="primary"
                data-testid="browser-media-save"
                title={
                  sendToProject
                    ? 'Save the selected items to the Library and add them to the open project'
                    : target.library
                      ? 'Save the selected items to the Library'
                      : 'Download the selected items'
                }
                onClick={() => send()}
              >
                {sendToProject
                  ? `Send to project ${live.length}`
                  : target.library
                    ? `Save to Library ${live.length}`
                    : `Download ${live.length}`}
              </Button>
              <Button title="Choose a format, then download the selected items and convert them" onClick={extract}>
                Extract &amp; Convert…
              </Button>
            </div>
          )}
          <details open={target.library ? true : undefined} data-testid="browser-media-options">
            <summary title="Where the files go, only part of a video or sound, and conversion">Download options</summary>
            <OutputDestination value={target} onChange={persistTarget} fileLabel="the Downloads folder" />
            <fieldset className="media-range">
              <legend className="muted small browser-media-range-legend">
                Only part of the video or sound (optional)
                <InfoTip topic="Only part of the video or sound">
                  <p className="small">Enter From and To as seconds (90) or minutes:seconds (1:30). Applies to every selected video or sound; photos and GIFs are kept whole. For streams only the needed parts are downloaded when the stream says how long they are.</p>
                  <p className="small">Extract &amp; Convert asks for the format, quality and file name in its own window.</p>
                  <p className="small">While a result is converted or added to an encrypted Library folder, the downloaded original sits as an ordinary file in a private temporary folder and is removed afterwards.</p>
                </InfoTip>
              </legend>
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
            </fieldset>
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
                      <strong className="media-title" title={`${m.title}\n${m.url}`}>
                        {m.title}
                      </strong>
                      <span className="muted small media-meta">{describeMedia(m)}</span>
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
                        <IconButton
                          kind="secondary"
                          label={target.library ? 'Save this item to the Library' : 'Download this item only'}
                          data-testid="media-row-download"
                          onClick={(e) => {
                            e.preventDefault()
                            send([m.id])
                          }}
                        >
                          <Icon name="download" />
                        </IconButton>
                        <IconButton
                          label="Open this address in the tab to play or look at it"
                          data-testid="media-row-open"
                          onClick={(e) => {
                            e.preventDefault()
                            void act('go', { id, text: m.url })
                          }}
                        >
                          <Icon name="open" />
                        </IconButton>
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
