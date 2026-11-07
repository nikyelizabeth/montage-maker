import { useState } from 'react'
import { sectionRefs } from '../../../../shared/audioPlayback'
import { MAX_TAIL_SECONDS, validateRenderRequest, type RenderBitDepth, type RenderRange } from '../../../../shared/audioRender'
import { readMusic } from '../../../../shared/music/model'
import { musicRenderRefusal } from '../../../../shared/music/availability'
import { audioOnlySection } from '../../../../shared/music/instrumentScore'
import * as store from '../../store/project'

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
    const request = { range: r, bitDepth: bits, dither: bits === 16 && dither ? 'tpdf' : 'none' }
    const v = validateRenderRequest(request)
    if (!v.ok) return setError(v.error === 'bad tail length' ? `The tail must be between 0 and ${MAX_TAIL_SECONDS} seconds.` : v.error)
    setBusy(true)
    setError('')
    const reply = (await window.api.audio.render.start(section, sectionRefs(section), request)) as Reply | undefined
    setBusy(false)
    if (reply?.cancelled) return
    if (!reply || reply.ok === false) return setError(reply?.error ?? 'The audio engine did not answer.')
    onNotice('Rendering the mix. Follow it in the Jobs list; you can keep working.')
    onClose()
  }

  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Mix as WAV" data-testid="render-mix-dialog">
        <h2>Mix as WAV</h2>
        {limitation && <p className="warn" role="alert" data-testid="render-feature-notice">{limitation}</p>}
        <p className="muted">The mix is made by the audio engine, the same way it plays, and saved as a WAV file. It runs as a job; video exports are not affected.</p>
        <p className="muted small">For protected projects or encrypted profiles, the WAV is saved encrypted with a .mmenc extension. No unencrypted audio copy is written.</p>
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
          <select id="rm-bits" value={bits} onChange={(e) => setBits(Number(e.target.value) as RenderBitDepth)} data-testid="render-bits">
            <option value={16}>WAV, 16-bit</option>
            <option value={24}>WAV, 24-bit</option>
            <option value={32}>WAV, 32-bit float</option>
          </select>
        </div>
        {bits === 16 && (
          <label className="row">
            <input type="checkbox" checked={dither} onChange={(e) => setDither(e.target.checked)} data-testid="render-dither" /> Add dither (TPDF, ±1 step) when reducing to 16-bit
          </label>
        )}
        <p className="muted">Sample rate: {section ? `${section.sampleRate / 1000} kHz (the project’s)` : '—'}. FLAC, MP3 and stems come in a later update.</p>
        {error && (
          <div className="transport-error" role="alert" data-testid="render-error">
            {error}
          </div>
        )}
        <div className="modal-actions row">
          <button autoFocus disabled={busy || !section || !!limitation} onClick={() => void start()} data-testid="render-start">
            Choose file and render…
          </button>
          <button disabled={busy} onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
