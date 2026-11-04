import { useState } from 'react'
import type { BrowserMenuEvent } from '../../../shared/browserMenu'
import { parseClock, rangeProblem } from '../../../shared/extract'
import { OutputDestination, defaultTarget, targetProblem, type OutputTarget } from './OutputDestination'
import { useLibrary } from '../store/library'

type Act = (a: string, p?: Record<string, unknown>) => Promise<{ ok: boolean; error?: string; [k: string]: unknown }>
type MediaEvent = Extract<BrowserMenuEvent, { type: 'media' }>

const TITLES = { download: 'Download media', library: 'Download to Library', convert: 'Extract & Convert' } as const

/**
 * One media item chosen from the Browser's right-click menu: the first-use notice, then (for Library / Convert) the same
 * destination, format and range choices as the media sidebar. The download itself is the sidebar's `mediaPick`.
 */
export function BrowserMediaDialog({ ev, act, onClose }: { ev: MediaEvent; act: Act; onClose: () => void }): React.JSX.Element {
  const lib = useLibrary()
  const [notice, setNotice] = useState(ev.needsNotice)
  const [target, setTarget] = useState<OutputTarget>(() => (ev.mode === 'library' ? { keepFile: true, library: true, folderId: null } : defaultTarget(null, false, false)))
  const [convert, setConvert] = useState<'mp4' | 'gif' | 'audio'>('mp4')
  const [audio, setAudio] = useState<'m4a' | 'mp3' | 'wav' | 'flac'>('m4a')
  const [fromText, setFromText] = useState('')
  const [toText, setToText] = useState('')
  const [precise, setPrecise] = useState(true)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const mode = ev.mode === 'convert' ? 'convert' : 'download'

  const start = (): void => {
    const problem = ev.mode === 'download' ? null : targetProblem(target, lib, false)
    if (problem) return setMsg(problem)
    const from = parseClock(fromText)
    const to = parseClock(toText)
    if (from === 'bad' || to === 'bad') return setMsg('Enter From and To as seconds (90) or minutes and seconds (1:30).')
    const rp = rangeProblem({ from, to })
    if (rp) return setMsg(rp)
    const options = { from, to, precise, keepFile: target.keepFile, library: target.library ? { folderId: target.folderId } : null, convert, audio }
    setBusy(true)
    void act('mediaPick', { id: ev.tabId, ids: [ev.itemId], mode, options }).then((r) => {
      setBusy(false)
      if (r.ok) onClose()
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

  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="bmd-title">
        <h2 id="bmd-title">{TITLES[ev.mode]}</h2>
        <p className="muted small" title={ev.title}>
          {ev.title.length > 80 ? `${ev.title.slice(0, 80)}…` : ev.title}
        </p>
        {notice ? (
          <>
            <p className="small">Only download media you have the right to save. Montage Maker saves files and standard streams a page itself offers; it does not bypass copy protection (DRM), paywalls or &quot;no download&quot; protections.</p>
            <div className="row">
              <button className="primary" disabled={busy} onClick={accept}>
                I understand
              </button>
              <button disabled={busy} onClick={onClose}>
                Cancel
              </button>
            </div>
          </>
        ) : (
          <>
            {ev.mode !== 'download' && <OutputDestination value={target} onChange={setTarget} fileLabel="the Downloads folder" />}
            {ev.mode === 'convert' && (
              <>
                <label className="muted small">
                  Make{' '}
                  <select aria-label="Convert to" value={convert} onChange={(e) => setConvert(e.target.value as typeof convert)}>
                    <option value="mp4">MP4 video (GIFs become MP4)</option>
                    <option value="gif">Animated GIF (no sound)</option>
                    <option value="audio">Sound only</option>
                  </select>
                  {convert === 'audio' && (
                    <select aria-label="Sound format" value={audio} onChange={(e) => setAudio(e.target.value as typeof audio)}>
                      <option value="m4a">M4A</option>
                      <option value="mp3">MP3</option>
                      <option value="wav">WAV</option>
                      <option value="flac">FLAC</option>
                    </select>
                  )}
                </label>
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
              </>
            )}
            {msg && (
              <p className="error small" role="alert">
                {msg}
              </p>
            )}
            <div className="row">
              <button className="primary" disabled={busy} onClick={start}>
                Start
              </button>
              <button disabled={busy} onClick={onClose}>
                Cancel
              </button>
            </div>
            <p className="muted small">Progress is in the Jobs tab.</p>
          </>
        )}
      </div>
    </div>
  )
}
