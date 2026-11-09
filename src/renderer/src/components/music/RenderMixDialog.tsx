import { useState } from 'react'
import { sectionRefs } from '../../../../shared/audioPlayback'
import { DEFAULT_MP3_KBPS, MAX_RENDER_TITLE, MAX_TAIL_SECONDS, MP3_KBPS, planStems, validateRenderRequest, type RenderBitDepth, type RenderContainer, type RenderRange } from '../../../../shared/audioRender'
import { readMusic } from '../../../../shared/music/model'
import { musicRenderRefusal } from '../../../../shared/music/availability'
import { audioOnlySection } from '../../../../shared/music/instrumentScore'
import * as store from '../../store/project'
import { Button, Checkbox, Dialog, Popover, Select, TextField } from '../../ui'

/**
 * File > Export > Mix as audio file… (DAW-B8, behind the `musicStudio` flag). The choices become a render request; main asks for the file
 * (save dialog), queues a job in the Jobs list and the mix is made by the audio engine. Closing this dialog never
 * affects a render that is already running. Explanations live behind the "?" popover and in docs/help/music/export-wav.md.
 */
type Reply = { ok?: boolean; error?: string; cancelled?: boolean; id?: string; file?: string }

const FORMATS = [
  { value: 'wav16', label: 'WAV, 16-bit' },
  { value: 'wav24', label: 'WAV, 24-bit' },
  { value: 'wav32', label: 'WAV, 32-bit float' },
  { value: 'aiff16', label: 'AIFF, 16-bit' },
  { value: 'aiff24', label: 'AIFF, 24-bit' },
  { value: 'flac16', label: 'FLAC, 16-bit' },
  { value: 'flac24', label: 'FLAC, 24-bit' },
  { value: 'mp324', label: 'MP3' }
]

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
  // Same plan main uses for the stem files (read-only): tracks or groups, + 1 for the full mix when ticked.
  const stemCount = section && stems !== 'mix' ? planStems(section, 'Mix', 'wav', { mode: stems, includeMaster: withMaster }).length : null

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
          <Button kind="primary" autoFocus disabled={busy || !section || !!limitation} onClick={() => void start()} data-testid="render-start">
            {stems === 'mix' ? 'Choose file and render…' : 'Choose folder and render…'}
          </Button>
          <Button disabled={busy} onClick={onClose}>
            Cancel
          </Button>
        </>
      }
    >
      <div data-testid="render-mix-dialog" className="render-mix-form">
        {limitation && <p className="warn" role="alert" data-testid="render-feature-notice">{limitation}</p>}
        <div className="render-mix-row">
          <Select
            label="Export as"
            value={stems}
            onChange={setStems}
            testId="render-stems"
            options={[
              { value: 'mix', label: 'One mix file' },
              { value: 'tracks', label: 'Stems: one file per track' },
              { value: 'groups', label: 'Stems: one file per folder or group' }
            ]}
          />
          {stemCount !== null && (
            <span className="render-mix-count" data-testid="render-stem-count" title="Muted, empty and (when some tracks are soloed) unsoloed tracks are skipped">
              {stemCount === 0 ? 'Nothing audible' : `${stemCount} ${stemCount === 1 ? 'file' : 'files'}`}
            </span>
          )}
        </div>
        <Select label="Format" value={`${container}${bits}`} onChange={pick} testId="render-bits" options={FORMATS} />
        {container === 'mp3' && (
          <Select label="MP3 quality" value={String(kbps)} onChange={(v) => setKbps(Number(v))} testId="render-kbps" options={MP3_KBPS.map((k) => ({ value: String(k), label: `${k} kbps` }))} />
        )}
        <Select
          label="What to render"
          value={range}
          onChange={setRange}
          testId="render-range"
          options={[
            { value: 'all', label: 'The whole arrangement' },
            { value: 'loop', label: `The loop range${hasLoop ? '' : ' (set one first)'}`, disabled: !hasLoop }
          ]}
        />
        {range === 'all' && (
          <TextField label="Tail after the last clip (seconds)" type="number" min={0} max={MAX_TAIL_SECONDS} step={0.5} value={tail} onChange={setTail} data-testid="render-tail" />
        )}
        <TextField
          label={stems === 'mix' ? 'Title tag (optional)' : 'Title tag (optional, same for every stem)'}
          type="text"
          maxLength={MAX_RENDER_TITLE}
          value={title}
          onChange={setTitle}
          data-testid="render-title"
        />
        {stems !== 'mix' && <Checkbox label="Also save the full mix (Master)" checked={withMaster} onChange={setWithMaster} testId="render-stems-master" />}
        {bits === 16 && container !== 'mp3' && (
          <Checkbox label="Add dither (TPDF, ±1 step) when reducing to 16-bit" checked={dither} onChange={setDither} testId="render-dither" />
        )}
        <div className="render-mix-rate-row">
          <span className="ui-hint" data-testid="render-rate">Sample rate: {section ? `${section.sampleRate / 1000} kHz (project)` : '—'}</span>
          {/* The shared Dialog has no header slot, so the "?" sits on the same line as the read-only info it belongs to. */}
          <Popover label="About Mix as audio file" trigger={<span aria-hidden="true">?</span>}>
            <div className="render-mix-help" data-testid="render-help">
              <p>The mix is made by the audio engine, the same way it plays. FLAC and MP3 are encoded by the bundled FFmpeg. It runs as a job; video exports are not affected.</p>
              <p>Protected projects and encrypted profiles save the file encrypted (.mmenc). No unencrypted audio copy is written.</p>
              <p>Stems keep each track’s sends and effects. Muted, empty and (when some tracks are soloed) unsoloed tracks are skipped. The project’s sample rate is always used.</p>
            </div>
          </Popover>
        </div>
        <span className="sr-only" aria-live="polite" data-testid="render-start-live">
          {stems === 'mix' ? 'Render button: Choose file and render' : 'Render button: Choose folder and render'}
        </span>
        {error && (
          <div className="transport-error" role="alert" data-testid="render-error">
            {error}
          </div>
        )}
      </div>
    </Dialog>
  )
}
