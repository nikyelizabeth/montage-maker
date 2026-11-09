import { useState } from 'react'
import { sectionRefs } from '../../../../shared/audioPlayback'
import { DEFAULT_MP3_KBPS, MAX_RENDER_TITLE, MAX_TAIL_SECONDS, MP3_KBPS, validateRenderRequest, type RenderBitDepth, type RenderContainer, type RenderRange } from '../../../../shared/audioRender'
import { readMusic } from '../../../../shared/music/model'
import { musicRenderRefusal } from '../../../../shared/music/availability'
import { audioOnlySection } from '../../../../shared/music/instrumentScore'
import * as store from '../../store/project'
import { Button, Dialog } from '../../ui'

/**
 * File > Export > Mix as WAV… (DAW-B8, behind the `musicStudio` flag). The choices become a render request; main asks for the file
 * (save dialog), queues a job in the Jobs list and the mix is made by the audio engine (not FFmpeg). Closing this dialog never
 * affects a render that is already running.
 */
type Reply = { ok?: boolean; error?: string; cancelled?: boolean; id?: string; file?: string }

export function RenderMixDialog({ onClose, onNotice }: { onClose: () => void; onNotice: (m: string) => void }): React.JSX.Element {
  const [range, setRange] = useState<'all' | 'loop'>('all')
  const [bits, setBits] = useState<RenderBitDepth>(24)
  const [dither, setDither] = useState(false)
  const [container, setContainer] = useState<RenderContainer>('wav')
  const [kbps, setKbps] = useState<number>(DEFAULT_MP3_KBPS)
  const [title, setTitle] = useState('')
  const pick = (v: string): void => {
    const m = /^(wav|aiff|flac|mp3)_?(\d+)$/.exec(v)
    if (!m) return
    setContainer(m[1] as RenderContainer)
    setBits(Number(m[2]) as RenderBitDepth)
  }
  const [stems, setStems] = useState<'mix' | 'tracks' | 'groups'>('mix')
  const [withMaster, setWithMaster] = useState(false)
  const [tail, setTail] = useState('0')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const read = readMusic(store.getState().project.music)
  const section = read.status === 'ok' ? read.section : null
  // MIDI/instrument tracks are made by the instrument path (Main rebuilds the same audio-only view); only what is still unsupported is refused.
  const limitation = section ? musicRenderRefusal(audioOnlySection(section)) : null
  const hasLoop = !!section?.loop && section.loop.end > section.loop.start

  const start = async (): Promise<void> => {
    if (!section) return setError('This project has no music to render.')
    if (limitation) return setError(limitation)
    const tailSeconds = Number(tail)
    const r: RenderRange = range === 'loop' ? { kind: 'loop' } : { kind: 'all', tailSeconds }
    const request = {
      range: r,
      bitDepth: bits,
      dither: bits === 16 && dither && container !== 'mp3' ? 'tpdf' : 'none',
      ...(container !== 'wav' ? { container } : {}),
      ...(container === 'mp3' ? { kbps } : {}),
      ...(title.trim() ? { title: title.trim() } : {}),
      ...(stems !== 'mix' ? { stems: { mode: stems === 'groups' ? 'groups' : 'tracks', ...(withMaster ? { master: true } : {}) } } : {})
    }
    const v = validateRenderRequest(request)
    if (!v.ok) return setError(v.error === 'bad tail length' ? `The tail must be between 0 and ${MAX_TAIL_SECONDS} seconds.` : v.error)
    setBusy(true)
    setError('')
    const reply = (await window.api.audio.render.start(section, sectionRefs(section), request)) as Reply | undefined
    setBusy(false)
    if (reply?.cancelled) return
    if (!reply || reply.ok === false) return setError(reply?.error ?? 'The audio engine did not answer.')
    onNotice(stems === 'mix' ? 'Rendering the mix. Follow it in the Jobs list; you can keep working.' : 'Rendering the stems one after the other. Follow them in the Jobs list; you can keep working.')
    onClose()
  }

  return (
    <Dialog
      title="Mix as audio file"
      dismissible={!busy}
      onClose={onClose}
      actions={
        <>
          <Button autoFocus disabled={busy || !section || !!limitation} onClick={() => void start()} data-testid="render-start">
            {stems === 'mix' ? 'Choose file and render…' : 'Choose folder and render…'}
          </Button>
          <Button disabled={busy} onClick={onClose}>
            Cancel
          </Button>
        </>
      }
    >
      <div data-testid="render-mix-dialog">
        {limitation && <p className="warn" role="alert" data-testid="render-feature-notice">{limitation}</p>}
        <p className="muted">The mix is made by the audio engine, the same way it plays, and saved as a WAV, AIFF, FLAC or MP3 file. FLAC and MP3 are encoded by the bundled FFmpeg. It runs as a job; video exports are not affected.</p>
        <p className="muted small">For protected projects or encrypted profiles, the file is saved encrypted with a .mmenc extension. No unencrypted audio copy is written.</p>
        <div className="field">
          <label htmlFor="rm-range">What to render</label>
          <select id="rm-range" value={range} onChange={(e) => setRange(e.target.value as 'all' | 'loop')} data-testid="render-range">
            <option value="all">The whole arrangement</option>
            <option value="loop" disabled={!hasLoop}>
              The loop range{hasLoop ? '' : ' (set one first)'}
            </option>
          </select>
        </div>
        {range === 'all' && (
          <div className="field">
            <label htmlFor="rm-tail">Tail after the last clip (seconds)</label>
            <input id="rm-tail" type="number" min={0} max={MAX_TAIL_SECONDS} step={0.5} value={tail} onChange={(e) => setTail(e.target.value)} data-testid="render-tail" />
          </div>
        )}
        <div className="field">
          <label htmlFor="rm-bits">Format</label>
          <select id="rm-bits" value={`${container}${bits}`} onChange={(e) => pick(e.target.value)} data-testid="render-bits">
            <option value="wav16">WAV, 16-bit</option>
            <option value="wav24">WAV, 24-bit</option>
            <option value="wav32">WAV, 32-bit float</option>
            <option value="aiff16">AIFF, 16-bit</option>
            <option value="aiff24">AIFF, 24-bit</option>
            <option value="flac16">FLAC, 16-bit</option>
            <option value="flac24">FLAC, 24-bit</option>
            <option value="mp3_24">MP3</option>
          </select>
        </div>
        {container === 'mp3' && (
          <div className="field">
            <label htmlFor="rm-kbps">MP3 quality</label>
            <select id="rm-kbps" value={kbps} onChange={(e) => setKbps(Number(e.target.value))} data-testid="render-kbps">
              {MP3_KBPS.map((k) => <option key={k} value={k}>{k} kbps</option>)}
            </select>
          </div>
        )}
        <div className="field">
          <label htmlFor="rm-title">Title tag (optional)</label>
          <input id="rm-title" type="text" maxLength={MAX_RENDER_TITLE} value={title} onChange={(e) => setTitle(e.target.value)} data-testid="render-title" />
        </div>
        <div className="field">
          <label htmlFor="rm-stems">Files</label>
          <select id="rm-stems" value={stems} onChange={(e) => setStems(e.target.value as 'mix' | 'tracks' | 'groups')} data-testid="render-stems">
            <option value="mix">One mix file</option>
            <option value="tracks">Stems: one file per track</option>
            <option value="groups">Stems: one file per folder or group</option>
          </select>
        </div>
        {stems !== 'mix' && (
          <label className="row">
            <input type="checkbox" checked={withMaster} onChange={(e) => setWithMaster(e.target.checked)} data-testid="render-stems-master" /> Also save the full mix (Master)
          </label>
        )}
        {bits === 16 && container !== 'mp3' && (
          <label className="row">
            <input type="checkbox" checked={dither} onChange={(e) => setDither(e.target.checked)} data-testid="render-dither" /> Add dither (TPDF, ±1 step) when reducing to 16-bit
          </label>
        )}
        <p className="muted">Sample rate: {section ? `${section.sampleRate / 1000} kHz (the project’s)` : '—'}. Stems keep each track’s sends and effects; the project’s sample rate is always used.</p>
        {error && (
          <div className="transport-error" role="alert" data-testid="render-error">
            {error}
          </div>
        )}
      </div>
    </Dialog>
  )
}
