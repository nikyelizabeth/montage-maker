import { useEffect, useMemo, useRef, useState } from 'react'
import { readMusic } from '../../../../shared/music/model'
import { applyRegions, regionFromSelection, spectrogram, SpectralRepairError, parseSpectral, type Spectrogram, type SpectralMode, type SpectralRecipe, type SpectralRegion } from '../../../../shared/music/spectralRepair'
import { registerCommands } from '../../store/commands'
import { musicCommand } from '../../store/musicEdits'
import { getDocumentSerial, getState, useProjectState } from '../../store/project'
import { sectionRefs } from '../../../../shared/audioPlayback'
import { spectralRenderCommands, type RepairedAudio } from '../../../../shared/music/spectralCommands'
import { Button, Dialog, Select, TextField } from '../../ui'
import { InfoTip } from '../InfoTip'
import { labsFlagEnabled } from '../LabsSettingsSection'

/**
 * POST-spectral spectral repair (Ctrl K › Spectral repair…, Labs: Spectral repair). Pick an audio clip, load its source file for
 * analysis, see the spectrogram, mark time/frequency regions (drag, or type the numbers), choose Reduce or Fill, and save the recipe on
 * the clip (one undo step). The source file is never modified. The decoded audio and the spectrogram live in this panel's memory only and
 * are dropped when it closes; nothing is written to disk here. "Render repaired copy" is an offline main-process job (audio:spectral:render) that re-reads the real source, checks its hash and writes a new file (encrypted for a protected project).
 */
export const SPECTRAL_LABS_ID = 'labs.spectralRepair'
const MAX_SECONDS = 120
const MAX_FILE_BYTES = 400 * 1024 * 1024
const FFT = 2048
const MODE_OPTIONS: Array<{ value: SpectralMode; label: string }> = [{ value: 'attenuate', label: 'Reduce (hum, tone)' }, { value: 'fill', label: 'Fill (click, short noise)' }]

interface Loaded { samples: Float32Array; rate: number; hash: string; name: string; sg: Spectrogram }

const toHex = (b: ArrayBuffer): string => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')

async function loadSource(file: File, rate: number): Promise<Loaded> {
  if (file.size > MAX_FILE_BYTES) throw new Error('That file is larger than 400 MB.')
  const bytes = await file.arrayBuffer()
  const hash = toHex(await crypto.subtle.digest('SHA-256', bytes.slice(0)))
  const buf = await new OfflineAudioContext(1, 1, rate).decodeAudioData(bytes)
  const frames = Math.min(buf.length, MAX_SECONDS * buf.sampleRate)
  const mono = new Float32Array(frames)
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const ch = buf.getChannelData(c)
    for (let i = 0; i < frames; i++) mono[i] += ch[i] / buf.numberOfChannels
  }
  return { samples: mono, rate: buf.sampleRate, hash, name: file.name, sg: spectrogram(mono, FFT) }
}

export function SpectralRepairHost(): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  useEffect(
    () =>
      registerCommands({
        'music.spectralRepair': {
          run: () => {
            if (!labsFlagEnabled(SPECTRAL_LABS_ID)) {
              window.dispatchEvent(new CustomEvent('mm-notice', { detail: 'Enable Spectral repair in Settings → Labs first.' }))
              return
            }
            setOpen(true)
          }
        }
      }),
    []
  )
  return open ? <SpectralRepairPanel onClose={() => setOpen(false)} /> : null
}

const num = (s: string): number | null => { const n = Number(s.replace(',', '.')); return s.trim() !== '' && Number.isFinite(n) ? n : null }

export function SpectralRepairPanel({ onClose }: { onClose: () => void }): React.JSX.Element {
  const project = useProjectState().project
  const read = readMusic(project.music)
  const section = read.status === 'ok' ? read.section : null
  const clips = useMemo(() => (section?.tracks ?? []).filter((t) => t.type === 'audio').flatMap((t) => (t.clips ?? []).map((c) => ({ trackId: t.id, clipId: c.id, label: `${t.name} · ${c.id}` }))), [section])
  const [clipKey, setClipKey] = useState('')
  const key = clipKey || (clips[0] ? `${clips[0].trackId}/${clips[0].clipId}` : '')
  const [trackId, clipId] = key.split('/')
  const existing: SpectralRecipe | undefined = section?.spectral?.recipes.find((r) => r.trackId === trackId && r.clipId === clipId)
  const [regions, setRegions] = useState<SpectralRegion[] | null>(null)
  const list: SpectralRegion[] = regions ?? existing?.regions ?? []
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [mode, setMode] = useState<SpectralMode>('attenuate')
  const [f, setF] = useState({ t0: '0', t1: '0.5', f0: '50', f1: '120', amt: '24' })
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const rate = section?.sampleRate ?? 48000
  const stale = !!(existing && loaded && existing.sourceHash !== loaded.hash)

  useEffect(() => () => { setLoaded(null) }, []) // RAM only: dropped on close

  useEffect(() => {
    const cv = canvas.current
    if (!cv || !loaded) return
    const g = cv.getContext('2d')
    if (!g) return
    const { sg } = loaded
    const w = cv.width
    const h = cv.height
    const img = g.createImageData(w, h)
    for (let x = 0; x < w; x++) {
      const fr = Math.min(sg.frames - 1, Math.floor((x / w) * sg.frames))
      for (let y = 0; y < h; y++) {
        const bin = Math.min(sg.bins - 1, Math.floor(((h - 1 - y) / h) * sg.bins))
        const v = Math.max(0, Math.min(1, (sg.db[fr * sg.bins + bin] + 100) / 100))
        const o = (y * w + x) * 4
        img.data[o] = 255 * v ** 1.5; img.data[o + 1] = 200 * v ** 2.5; img.data[o + 2] = 40 + 180 * (1 - v) * v * 2; img.data[o + 3] = 255
      }
    }
    g.putImageData(img, 0, 0)
    g.lineWidth = 2
    for (const r of list) {
      g.strokeStyle = r.mode === 'fill' ? '#4fd1c5' : '#ffffff'
      const x0 = (r.t0 / loaded.samples.length) * w
      const x1 = (r.t1 / loaded.samples.length) * w
      const y0 = h - (r.f1 / (loaded.rate / 2)) * h
      const y1 = h - (r.f0 / (loaded.rate / 2)) * h
      g.strokeRect(x0, y0, Math.max(2, x1 - x0), Math.max(2, y1 - y0))
    }
  }, [loaded, list])

  const pickFile = async (file: File | undefined): Promise<void> => {
    if (!file) return
    setBusy(true); setNote('')
    try { setLoaded(await loadSource(file, rate)) } catch (e) { setLoaded(null); setNote(e instanceof Error ? e.message : 'That file could not be read.') } finally { setBusy(false) }
  }

  const fromFields = (): SpectralRegion | null => {
    const t0 = num(f.t0); const t1 = num(f.t1); const f0 = num(f.f0); const f1 = num(f.f1); const amt = num(f.amt)
    if (t0 === null || t1 === null || f0 === null || f1 === null || amt === null) { setNote('Type numbers for the start, end, low and high frequency, and amount.'); return null }
    if (t1 === t0 || f1 === f0) { setNote('The end must differ from the start, and the high frequency from the low one.'); return null }
    return regionFromSelection(`r-${crypto.randomUUID().slice(0, 8)}`, t0, t1, f0, f1, loaded?.rate ?? rate, mode, Math.max(0, Math.min(96, amt)))
  }
  const addRegion = (): void => {
    const r = fromFields()
    if (!r) return
    setRegions([...list, r]); setNote('')
  }
  const onCanvasUp = (e: React.MouseEvent<HTMLCanvasElement>): void => {
    if (!drag || !loaded) return
    const b = e.currentTarget.getBoundingClientRect()
    const fx = (x: number): number => Math.max(0, Math.min(1, (x - b.left) / b.width))
    const fy = (y: number): number => Math.max(0, Math.min(1, 1 - (y - b.top) / b.height))
    const dur = loaded.samples.length / loaded.rate
    const a = { x: fx(drag.x), y: fy(drag.y) }; const c = { x: fx(e.clientX), y: fy(e.clientY) }
    setDrag(null)
    if (Math.abs(a.x - c.x) < 0.004 && Math.abs(a.y - c.y) < 0.004) return
    setF({ ...f, t0: (Math.min(a.x, c.x) * dur).toFixed(3), t1: (Math.max(a.x, c.x) * dur).toFixed(3), f0: String(Math.round(Math.min(a.y, c.y) * (loaded.rate / 2))), f1: String(Math.round(Math.max(a.y, c.y) * (loaded.rate / 2))) })
  }

  const save = (): void => {
    if (!loaded || !trackId || !clipId) return
    const others = (section?.spectral?.recipes ?? []).filter((r) => !(r.trackId === trackId && r.clipId === clipId))
    const recipes = list.length === 0 ? others : [...others, { ...(existing ?? {}), id: existing?.id ?? `sr-${crypto.randomUUID().slice(0, 8)}`, trackId, clipId, sourceHash: loaded.hash, engine: 1 as const, regions: list }]
    try { parseSpectral({ recipes }) } catch (e) { setNote(e instanceof SpectralRepairError ? e.message : 'The repair is invalid.'); return }
    const why = musicCommand({ op: 'setSpectral', spectral: { ...(section?.spectral ?? {}), recipes } })
    setNote(why ?? 'Saved on the clip. Undo takes it back.')
    if (!why) setRegions(null)
  }
  const listen = (): void => {
    if (!loaded || list.length === 0) return
    try {
      const out = applyRegions(loaded.samples.subarray(0, Math.min(loaded.samples.length, loaded.rate * 20)), loaded.rate, list, FFT)
      const ctx = new AudioContext()
      const b = ctx.createBuffer(1, out.length, loaded.rate)
      b.copyToChannel(Float32Array.from(out), 0)
      const src = ctx.createBufferSource()
      src.buffer = b; src.connect(ctx.destination); src.onended = () => { void ctx.close() }; src.start()
      setNote('Playing the first 20 seconds with the repair applied (nothing is saved or written).')
    } catch (e) { setNote(e instanceof Error ? e.message : 'Could not play the preview.') }
  }

  /** Offline job in main: decodes the clip's real source, checks its hash against the saved recipe, writes a repaired COPY and swaps the clip to it (one undo). */
  const renderCopy = async (): Promise<void> => {
    if (!section || !existing || regions !== null) return
    setBusy(true); setNote('Making the repaired copy…')
    try {
      const serial = getDocumentSerial()
      const reply = (await window.api.audio.spectralRender(section, trackId!, clipId!, sectionRefs(section))) as { ok?: boolean; error?: string; stale?: boolean; made?: RepairedAudio } | undefined
      if (!reply?.ok || !reply.made) { setNote(reply?.error ?? 'The repaired copy could not be made.'); return }
      const after = readMusic(getState().project.music)
      if (serial !== getDocumentSerial() || after.status !== 'ok') { setNote('The project changed while the copy was being made. Nothing was changed.'); return }
      const cmd = spectralRenderCommands(after.section, trackId!, clipId!, reply.made)
      if ('reason' in cmd) { setNote(cmd.reason); return }
      const why = musicCommand(cmd)
      setNote(why ?? 'The clip now plays the repaired copy. Your original file is untouched; Undo switches back.')
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'The repaired copy could not be made.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog title="Spectral repair" size="L" onClose={onClose} className="spectral-dialog" actions={<Button data-testid="spectral-close" onClick={onClose}>Close</Button>}>
      <div className="spectral-head">
        <InfoTip topic="Spectral repair">Mark a time and frequency box on the spectrogram, then Reduce it (hum, a tone) or Fill it (a click). The repair is saved as a recipe on the clip; your source file is never changed. If the source file changes later, the recipe is flagged and not applied.</InfoTip>
      </div>
      {!section ? (
        <p className="ui-hint">Open or create a Music project first.</p>
      ) : clips.length === 0 ? (
        <p className="ui-hint" data-testid="spectral-empty">No audio clips yet. Add audio to a track, then choose Spectral repair again.</p>
      ) : (
        <div className="spectral-body">
          <div className="spectral-toolbar">
            <Select label="Clip" value={key} options={clips.map((c) => ({ value: `${c.trackId}/${c.clipId}`, label: c.label }))} onChange={(v) => { setClipKey(v); setRegions(null); setLoaded(null) }} testId="spectral-clip" />
            <Button onClick={() => fileInput.current?.click()} disabled={busy} data-testid="spectral-load" title="Choose the audio file this clip plays, to analyse it (read in memory only)">{busy ? 'Reading…' : loaded ? `Source: ${loaded.name}` : 'Choose source audio…'}</Button>
            <input /* qa-ui-allow: native file picker, no shared file control exists */ ref={fileInput} type="file" accept="audio/*" hidden data-testid="spectral-file" onChange={(e) => { void pickFile(e.target.files?.[0]); e.target.value = '' }} />
          </div>
          {stale ? <p className="ui-hint ui-tone-error" role="alert" data-testid="spectral-stale">This file is not the one the saved repair was made for, so the repair will not be applied to it. Save to replace the recipe.</p> : null}
          {loaded ? (
            <canvas ref={canvas} width={640} height={240} className="spectral-canvas" role="img" aria-label="Spectrogram: time runs left to right, frequency bottom to top. Drag to mark a box, or type the numbers below." data-testid="spectral-canvas" onMouseDown={(e) => setDrag({ x: e.clientX, y: e.clientY })} onMouseUp={onCanvasUp} />
          ) : (
            <p className="ui-hint" data-testid="spectral-nosource">Choose the clip's source audio to see its spectrogram. Nothing is uploaded or written.</p>
          )}
          <div className="spectral-fields">
            <Select label="Repair" value={mode} options={MODE_OPTIONS} onChange={setMode} testId="spectral-mode" />
            <TextField label="Start (s)" value={f.t0} onChange={(v) => setF({ ...f, t0: v })} inputMode="decimal" data-testid="spectral-t0" />
            <TextField label="End (s)" value={f.t1} onChange={(v) => setF({ ...f, t1: v })} inputMode="decimal" data-testid="spectral-t1" />
            <TextField label="Low (Hz)" value={f.f0} onChange={(v) => setF({ ...f, f0: v })} inputMode="decimal" data-testid="spectral-f0" />
            <TextField label="High (Hz)" value={f.f1} onChange={(v) => setF({ ...f, f1: v })} inputMode="decimal" data-testid="spectral-f1" />
            {mode === 'attenuate' ? <TextField label="Reduce by (dB)" value={f.amt} onChange={(v) => setF({ ...f, amt: v })} inputMode="decimal" data-testid="spectral-amt" /> : null}
            <Button onClick={addRegion} data-testid="spectral-add" title="Add the box described by these numbers">Add region</Button>
          </div>
          {list.length === 0 ? (
            <p className="ui-hint" data-testid="spectral-regions-empty">No regions yet. Drag on the spectrogram or type a box, then choose Add region.</p>
          ) : (
            <ul className="spectral-list" aria-label="Regions" data-testid="spectral-regions">
              {list.map((r) => (
                <li key={r.id} className="spectral-row">
                  <span>{r.mode === 'fill' ? 'Fill' : `Reduce ${r.amountDb} dB`} · {(r.t0 / (loaded?.rate ?? rate)).toFixed(3)}–{(r.t1 / (loaded?.rate ?? rate)).toFixed(3)} s · {Math.round(r.f0)}–{Math.round(r.f1)} Hz</span>
                  <Button kind="danger" onClick={() => setRegions(list.filter((x) => x.id !== r.id))} title="Remove this region" data-testid={`spectral-remove-${r.id}`}>Remove</Button>
                </li>
              ))}
            </ul>
          )}
          <div className="spectral-actions">
            <Button onClick={listen} disabled={!loaded || list.length === 0} data-testid="spectral-listen" title="Hear the first 20 seconds with the repair applied; nothing is saved">Listen to repair</Button>
            <Button onClick={() => void renderCopy()} disabled={busy || !existing || regions !== null} data-testid="spectral-render" title={existing ? (regions !== null ? 'Save the repair on the clip first' : 'Make a new audio file with the saved repair applied and play it on this clip (one undo step); the original file is not changed') : 'Save a repair on the clip first'}>Render repaired copy</Button>
            <Button kind="primary" onClick={save} disabled={!loaded} data-testid="spectral-save" title="Save the regions as a recipe on the clip (one undo step)">Save repair on clip</Button>
          </div>
          {note ? <p className="ui-hint" role="status" aria-live="polite" data-testid="spectral-note">{note}</p> : null}
        </div>
      )}
    </Dialog>
  )
}
