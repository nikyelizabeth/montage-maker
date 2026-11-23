import { useRef, useState } from 'react'
import { attachTake, cueWindow, estimateAlignment, setAlignment, type AdrCue, type AdrSection } from '../../../../shared/music/adrCues'
import { readMusic, type MusicSection } from '../../../../shared/music/model'
import * as store from '../../store/project'
import { musicCommand } from '../../store/musicEdits'
import { startRecording, stopRecording } from '../../store/musicRecord'
import { locateMusic, setMusicLoop } from '../../store/musicTransport'
import { useRecStrips } from '../../store/recStrips'
import { Button } from '../../ui'

/**
 * POST-ADR picture-locked loop + sync-to-original for one cue (docs/spec/audio-post-adr.md).
 *
 * This component never records by itself: it sets the project's loop and punch to the cue window (ordinary `setLoop` / `setPunch` steps)
 * and then calls the same `startRecording` / `stopRecording` the Music recorder uses, so takes land in the existing recorder store,
 * sealed for protected projects. The "Recording" indicator reads the recorder's own status (`useRecStrips`), not a second flag.
 * Start is always an explicit click; Stop is one click. No hardware setting (device, gain, input) is touched here.
 */
const PRE_ROLL_SECONDS = 2
/** Largest files compared for sync (decoded audio lives in memory only, never on disk). */
const MAX_SYNC_BYTES = 200 * 1024 * 1024
const MAX_SYNC_SECONDS = 600

const currentSection = (): MusicSection | null => {
  const r = readMusic(store.getState().project.music)
  return r.status === 'ok' ? r.section : null
}

async function decodeMono(file: File, rate: number): Promise<Float32Array> {
  if (file.size > MAX_SYNC_BYTES) throw new Error('That file is too large to compare.')
  const ctx = new OfflineAudioContext(1, 1, rate)
  const buf = await ctx.decodeAudioData(await file.arrayBuffer())
  const n = Math.min(buf.length, Math.floor(MAX_SYNC_SECONDS * buf.sampleRate))
  const out = new Float32Array(n)
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const ch = buf.getChannelData(c)
    for (let i = 0; i < n; i++) out[i] += ch[i] / buf.numberOfChannels
  }
  if (buf.sampleRate !== rate) throw new Error(`Both files must be ${rate} Hz (this one is ${buf.sampleRate} Hz).`)
  return out
}

/** `onAdr` takes a builder so that a refusal thrown while building (unknown take, bad value) becomes a message, not a crash. */
export function AdrLoopControls({ cue, adr, section, onAdr: apply }: { cue: AdrCue; adr: AdrSection; section: MusicSection; onAdr: (build: () => AdrSection) => string | null }): React.JSX.Element {
  const onAdr = (next: AdrSection | (() => AdrSection)): string | null => apply(typeof next === 'function' ? next : () => next)
  const { status } = useRecStrips()
  const recording = status?.recording === true
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const origFile = useRef<File | null>(null)
  const takeFile = useRef<File | null>(null)
  const [syncBusy, setSyncBusy] = useState(false)

  const setWindow = async (): Promise<boolean> => {
    const w = cueWindow(cue, Math.round(PRE_ROLL_SECONDS * section.sampleRate))
    setMusicLoop({ start: w.loopStart, end: w.punchOut, enabled: true })
    const a = musicCommand({ op: 'setLoop', range: { start: w.loopStart, end: w.punchOut, enabled: true } })
    const b = a ?? musicCommand({ op: 'setPunch', range: { start: w.punchIn, end: w.punchOut, enabled: true } })
    if (b) { setNote(`Could not set the picture window: ${b}`); return false }
    const err = await locateMusic(w.loopStart)
    if (err) { setNote(err); return false }
    return true
  }

  const start = async (): Promise<void> => {
    setBusy(true)
    setNote('')
    try {
      if (!(await setWindow())) return
      const reply = await startRecording()
      setNote(reply.ok ? '' : reply.error ?? 'Recording could not start. Check Music > Device setup and arm a track.')
    } finally {
      setBusy(false)
    }
  }

  const stop = async (): Promise<void> => {
    setBusy(true)
    try {
      const before = new Set((currentSection()?.takes ?? []).map((t) => t.id))
      const { reply, message } = await stopRecording()
      if (!reply.ok) { setNote(reply.error ?? 'Stop failed.'); return }
      // Bind every take this recording made to the cue (never to another cue; attachTake refuses that).
      let next = adr
      for (const t of currentSection()?.takes ?? []) {
        if (before.has(t.id)) continue
        try { next = attachTake(next, cue.id, t.id) } catch (e) { setNote((e as Error).message) }
      }
      const why = next === adr ? null : onAdr(next)
      setNote(why ? `The takes are saved but could not be attached to the cue: ${why}` : message)
    } finally {
      setBusy(false)
    }
  }

  const sync = async (): Promise<void> => {
    const a = origFile.current
    const b = takeFile.current
    if (!a || !b || !cue.takeIds?.length) return
    setSyncBusy(true)
    setNote('')
    try {
      const rate = section.sampleRate
      const [orig, take] = await Promise.all([decodeMono(a, rate), decodeMono(b, rate)])
      const r = estimateAlignment(orig, take, Math.round(rate * 2))
      if (!r || r.score < 0.2) { setNote('Could not find a clear match. Check that both files hold the same line.'); return }
      const takeId = cue.alignment?.takeId && cue.takeIds.includes(cue.alignment.takeId) ? cue.alignment.takeId : cue.takeIds[cue.takeIds.length - 1]
      const why = onAdr(() => setAlignment(adr, cue.id, { takeId, offsetSamples: r.offsetSamples, score: Math.round(r.score * 1000) / 1000 }))
      setNote(why ? `Not applied: ${why}` : `Placement offset ${r.offsetSamples} samples saved (match ${Math.round(r.score * 100)}%). Undo takes it back. Your files were not changed.`)
    } catch (e) {
      setNote((e as Error).message || 'The files could not be read.')
    } finally {
      setSyncBusy(false)
    }
  }

  return (
    <div className="adr-loop" role="group" aria-label={`Record and sync ${cue.character}`} data-testid="adr-loop">
      <div className="adr-loop-row">
        {recording ? (
          <>
            <span className="ui-tone-error adr-rec" role="status" data-testid="adr-recording">● Recording</span>
            <Button kind="danger" onClick={() => void stop()} loading={busy} data-testid="adr-stop" title="Stop recording and keep the takes">Stop</Button>
          </>
        ) : (
          <Button kind="primary" onClick={() => void start()} loading={busy} data-testid="adr-start" title="Loop the picture window of this cue (2 s lead-in) and record on the armed track">Record this cue</Button>
        )}
        <Button onClick={() => void setWindow()} disabled={recording || busy} data-testid="adr-window" title="Set loop and punch to this cue without recording">Set loop to cue</Button>
      </div>
      <div className="adr-loop-row">
        <label className="ui-label" htmlFor="adr-orig">Original dialogue</label>
        <input /* qa-ui-allow: native file picker, no shared file control exists */ id="adr-orig" type="file" accept="audio/*" data-testid="adr-orig-file" onChange={(e) => { origFile.current = e.target.files?.[0] ?? null }} />
        <label className="ui-label" htmlFor="adr-take">Replacement take</label>
        <input /* qa-ui-allow: native file picker, no shared file control exists */ id="adr-take" type="file" accept="audio/*" data-testid="adr-take-file" onChange={(e) => { takeFile.current = e.target.files?.[0] ?? null }} />
        <Button onClick={() => void sync()} loading={syncBusy} disabled={!cue.takeIds?.length || recording} data-testid="adr-sync" title={cue.takeIds?.length ? 'Compare the two files and save a placement offset for the take' : 'Record a take for this cue first'}>Sync to original</Button>
        {cue.alignment ? <Button kind="ghost" onClick={() => { const why = onAdr(() => setAlignment(adr, cue.id, null)); if (why) setNote(why) }} data-testid="adr-sync-clear" title="Remove the saved offset">Clear sync</Button> : null}
      </div>
      {note ? <p className="ui-hint" role="status" data-testid="adr-note">{note}</p> : null}
    </div>
  )
}
