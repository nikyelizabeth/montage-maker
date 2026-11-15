import { useEffect, useRef, useState } from 'react'
import { cleanAudio, type AudioQuality } from '../../../shared/audioQuality'
import type { MediaDialogRequest } from '../../../shared/browserMenu'
import {
  choiceUses,
  DEFAULT_BROWSER_DOWNLOAD,
  downloadPrefsFromTarget,
  formatsFor,
  mergeFormatMemory,
  parseClock,
  rangeProblem,
  readMemory,
  safeBase,
  targetFromDownloadPrefs,
  type BrowserDownloadPrefs,
  type FormatMemory
} from '../../../shared/extract'
import { QUALITY_LABELS, type OutputQuality } from '../../../shared/perf'
import { loadBrowserDownloadPrefs, saveBrowserDownloadPrefs } from '../store/browserDownloadPrefs'
import { armBrowserSendToProject } from '../store/browserSendToProject'
import { AudioQualityPicker } from './AudioQualityPicker'
import { OutputDestination, targetProblem, type OutputTarget } from './OutputDestination'
import { useLibrary } from '../store/library'

type Act = (a: string, p?: Record<string, unknown>) => Promise<{ ok: boolean; error?: string; [k: string]: unknown }>

const TITLES = {
  download: 'Download media',
  library: 'Download to Library',
  project: 'Send to project',
  convert: 'Extract & Convert'
} as const
/** Longest side the result may have (the picture is scaled to fit inside a square this size). */
const SIZES: (number | null)[] = [null, 2160, 1440, 1080, 720, 480, 360]

/**
 * Media chosen from the Browser's right-click menu, or "Extract & Convert selected" in the media sidebar: the first-use notice,
 * then (for Library / Convert) the destination and, for Convert, the format with its quality, size, name and range. The download
 * itself is `mediaPick`. It is a sheet inside the Browser area only (not an app-wide modal): the rest of the app stays usable while it is open, and the page is hidden only inside the Browser.
 *
 * Destination / Downloads / format choices are remembered per profile (UiPrefs.browserDownload): Library on and Downloads off
 * until the user changes them.
 */
export function BrowserMediaDialog({ ev, act, onClose }: { ev: MediaDialogRequest; act: Act; onClose: () => void }): React.JSX.Element {
  const lib = useLibrary()
  const choices = formatsFor(ev.kinds)
  const [notice, setNotice] = useState(ev.needsNotice)
  const [prefs, setPrefs] = useState<BrowserDownloadPrefs>(DEFAULT_BROWSER_DOWNLOAD)
  const [target, setTarget] = useState<OutputTarget>(() => targetFromDownloadPrefs(DEFAULT_BROWSER_DOWNLOAD))
  const [mem, setMem] = useState<FormatMemory>(() => readMemory(DEFAULT_BROWSER_DOWNLOAD, choices))
  const [formatTouched, setFormatTouched] = useState(false)
  const [aq, setAq] = useState<AudioQuality | null>(null)
  const [name, setName] = useState('')
  const [fromText, setFromText] = useState('')
  const [toText, setToText] = useState('')
  const [precise, setPrecise] = useState(true)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const first = useRef<HTMLElement | null>(null)
  const mode = ev.mode === 'convert' ? 'convert' : 'download'
  const choice = choices.find((c) => c.id === mem.format) ?? choices[0]!
  const uses = choiceUses(choice)
  const single = ev.ids.length === 1
  const audioFormat = choice.audio ?? 'm4a'
  const q = cleanAudio(audioFormat, aq)

  useEffect(() => {
    void loadBrowserDownloadPrefs().then((p) => {
      // Send to project always files through the Library first (then addAssets when delivery lands).
      const next = ev.mode === 'project' ? { ...p, library: true } : p
      setPrefs(next)
      setTarget(targetFromDownloadPrefs(next))
      setMem(readMemory(next, choices))
      if (ev.mode === 'project') void saveBrowserDownloadPrefs(next)
    })
    // choices identity follows ev.kinds for this dialog instance (keyed by mode+ids in the parent).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setFirst = (e: HTMLElement | null): void => {
    first.current = e
  }
  // Open in front and focused, so Esc closes it and the keyboard works at once.
  useEffect(() => first.current?.focus(), [notice])

  const persistTarget = (t: OutputTarget): void => {
    setTarget(t)
    const next = downloadPrefsFromTarget(t, prefs)
    setPrefs(next)
    void saveBrowserDownloadPrefs(next)
  }

  const start = (): void => {
    const dest = ev.mode === 'project' ? { ...target, library: true } : target
    const problem = ev.mode === 'download' ? null : targetProblem(dest, lib, false)
    if (problem) return setMsg(problem)
    const from = parseClock(fromText)
    const to = parseClock(toText)
    if (from === 'bad' || to === 'bad') return setMsg('Enter From and To as seconds (90) or minutes and seconds (1:30).')
    const rp = rangeProblem({ from, to })
    if (rp) return setMsg(rp)
    if (name.trim() && !safeBase(name).trim()) return setMsg('Enter a file name.')
    const withDest = downloadPrefsFromTarget(dest, prefs)
    const next = ev.mode === 'convert' ? mergeFormatMemory(withDest, mem, formatTouched, choices) : withDest
    setPrefs(next)
    void saveBrowserDownloadPrefs(next)
    const options = {
      from,
      to,
      precise,
      keepFile: dest.keepFile,
      library: dest.library ? { folderId: dest.folderId } : null,
      convert: choice.target ?? 'keep',
      audio: audioFormat,
      videoQuality: mem.quality,
      maxSize: uses.size ? mem.maxSize : null,
      audioQuality: uses.quality === 'audio' ? q : null,
      name: single ? name.trim() : ''
    }
    setBusy(true)
    void act('mediaPick', { id: ev.tabId, ids: ev.ids, mode, options }).then((r) => {
      setBusy(false)
      if (r.ok) {
        if (ev.mode === 'project') armBrowserSendToProject(ev.ids.length)
        onClose()
      } else if (r['notice'] === true) setNotice(true)
      else setMsg(r.error ?? 'The download could not be started.')
    })
  }
  const accept = (): void => {
    setBusy(true)
    void act('prefs', { prefs: { extractNotice: true } }).then(() => {
      setBusy(false)
      setNotice(false)
      if (ev.mode === 'download') start()
    })
  }
  // Single-item line matches the media list (`describeMedia`); multi-item opens leave detail empty.
  const detail = ev.detail

  return (
    <div className="browser-sheet" onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}>
      <div className="modal" role="dialog" aria-modal="false" aria-labelledby="bmd-title" data-testid="media-dialog">
        <h2 id="bmd-title">{TITLES[ev.mode]}</h2>
        <p className="muted small" title={ev.title} data-testid="media-dialog-source">
          {ev.title.length > 80 ? `${ev.title.slice(0, 80)}…` : ev.title}
          {detail ? ` (${detail})` : ''}
        </p>
        {notice ? (
          <>
            <p className="small">Only download media you have the right to save. Montage Mirage saves files and standard streams a page itself offers; it does not bypass copy protection (DRM), paywalls or &quot;no download&quot; protections.</p>
            <div className="row">
              <button ref={setFirst} className="primary" disabled={busy} onClick={accept}>
                I understand
              </button>
              <button disabled={busy} onClick={onClose}>
                Cancel
              </button>
            </div>
          </>
        ) : (
          <>
            {ev.mode === 'convert' && (
              <>
                <label className="field">
                  <span>Save as</span>
                  <select
                    ref={setFirst}
                    aria-label="Format"
                    value={choice.id}
                    onChange={(e) => {
                      setFormatTouched(true)
                      setMem({ ...mem, format: e.target.value })
                      setAq(null)
                    }}
                  >
                    {choices.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
                {(uses.quality === 'video' || uses.quality === 'picture') && (
                  <label className="field" title="Mapped to matching settings for each encoder; the same levels as the Convert tab.">
                    <span>Quality</span>
                    <select aria-label="Quality" value={mem.quality} onChange={(e) => setMem({ ...mem, quality: e.target.value as OutputQuality })}>
                      {(Object.keys(QUALITY_LABELS) as OutputQuality[]).map((k) => (
                        <option key={k} value={k}>
                          {QUALITY_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {uses.quality === 'audio' && <AudioQualityPicker container={audioFormat} value={q} quick source="files" onChange={setAq} />}
                {uses.size && (
                  <label className="field" title="Results larger than this are scaled down to fit, keeping their shape. Smaller ones are not enlarged.">
                    <span>Size</span>
                    <select aria-label="Size" value={mem.maxSize ?? ''} onChange={(e) => setMem({ ...mem, maxSize: e.target.value ? Number(e.target.value) : null })}>
                      {SIZES.map((s) => (
                        <option key={s ?? 'orig'} value={s ?? ''}>
                          {s ? `Fit inside ${s} px` : 'Original size'}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            )}
            {ev.mode !== 'download' && (
              <OutputDestination
                value={ev.mode === 'project' ? { ...target, library: true } : target}
                onChange={(t) => persistTarget(ev.mode === 'project' ? { ...t, library: true } : t)}
                fileLabel="the Downloads folder"
              />
            )}
            {ev.mode === 'project' && (
              <p className="muted small">Saves to the Library first, then adds it to the open project when the download finishes (one undo step).</p>
            )}
            {ev.mode === 'convert' && (
              <>
                {single && (
                  <label className="field" title="Leave blank to use the name the page gives the file. The extension follows the format.">
                    <span>File name</span>
                    <input aria-label="File name" value={name} placeholder="same as the page's file" maxLength={100} onChange={(e) => setName(e.target.value)} />
                  </label>
                )}
                {choice.target !== 'png' && choice.target !== 'jpeg' && choice.target !== 'webp' && (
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
                )}
              </>
            )}
            {msg && (
              <p className="error small" role="alert">
                {msg}
              </p>
            )}
            <div className="row">
              <button ref={ev.mode === 'convert' ? undefined : setFirst} className="primary" disabled={busy} onClick={start}>
                Start
              </button>
              <button disabled={busy} onClick={onClose}>
                Cancel
              </button>
            </div>
            <p className="muted small">{ev.mode === 'project' ? 'Progress is in Jobs and Downloads. Captures lists Library results.' : 'Progress is in the Jobs tab.'}</p>
          </>
        )}
      </div>
    </div>
  )
}
