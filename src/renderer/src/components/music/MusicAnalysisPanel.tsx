/**
 * "Detect tempo" and "Key & chords" (NF-6) for the sample picked in the Sample library: on request only (Analyse button or
 * Ctrl K `library.analyseMusic`), the main process decodes and detects in a worker and keeps the result. The user can correct
 * tempo (Halve / Double / typed bpm), key ("No key" too) and the chord over one segment, and reset to the detected values.
 * Every change sends the whole correction (`correctionOf`), so changing one part keeps the others.
 */
import { useEffect, useRef, useState } from 'react'
import { Button } from '../../ui/Button'
import { InfoTip } from '../InfoTip'
import { Badge } from '../../ui/Display'
import { Select, TextField } from '../../ui/Fields'
import { registerCommands } from '../../store/commands'
import { BeatOverlay } from './BeatOverlay'
import { correctMusic, detectMusic, storedMusic } from '../../store/musicAnalysis'
import { CHORD_QUALITIES, PITCH_NAMES, chordName, keyName, type ChordQuality, type KeyMode } from '../../../../shared/music/musicDetect'
import {
  MAX_CORRECTED_BPM, MIN_CORRECTED_BPM, TEMPO_LOCKED_BY_BEATS, UNCERTAIN_CONFIDENCE, correctionOf, tempoCorrection, withChord,
  type EffectiveMusic, type MusicCorrection
} from '../../../../shared/music/musicAnalysisStore'

/** Chord segments listed; the rest is summarised as a count (long files have hundreds). */
export const CHORDS_SHOWN = 16

const KEY_OPTIONS = [
  ...(['major', 'minor'] as const).flatMap((mode) => PITCH_NAMES.map((_, tonic) => ({ value: `${tonic}:${mode}`, label: keyName({ tonic, mode }) }))),
  { value: 'none', label: 'No key' }
]
const CHORD_OPTIONS = [
  { value: 'none', label: 'No chord' },
  ...PITCH_NAMES.flatMap((_, root) => CHORD_QUALITIES.map((quality) => ({ value: `${root}:${quality}`, label: chordName({ root, quality }) })))
]

const pct = (c: number): string => `${Math.round(c * 100)} %`
const chordLabel = (c: Parameters<typeof chordName>[0]): string => (c.root === null || c.quality === null ? 'No chord' : chordName(c))
const bpmText =(b: number): string => (Number.isInteger(b) ? String(b) : b.toFixed(2).replace(/0$/, ''))

function Confidence({ value, corrected, fromBeats, testId }: { value: number; corrected: boolean; fromBeats?: boolean; testId: string }): React.JSX.Element {
  if (fromBeats) return <span data-testid={testId} data-from-beats="true" title="Tempo set by your beat edits"><Badge tone="accent">from beats</Badge></span>
  if (corrected) return <span data-testid={testId} title="Set by you"><Badge tone="accent">corrected</Badge></span>
  const low = value < UNCERTAIN_CONFIDENCE
  return (
    <span data-testid={testId} data-uncertain={low ? 'true' : 'false'} title={`Confidence ${pct(value)}`}>
      <Badge tone={low ? 'neutral' : 'ok'}>{low ? `uncertain ${pct(value)}` : pct(value)}</Badge>
    </span>
  )
}

/** `onResult`: the shown result (null = not analysed) each time it changes, e.g. for the Sample library row's BPM/Key text. */
export function MusicAnalysisPanel({ id, onResult }: { id: string; onResult?: (m: EffectiveMusic | null) => void }): React.JSX.Element {
  const [music, setMusic] = useState<EffectiveMusic | null>(null)
  const report = useRef(onResult)
  report.current = onResult
  useEffect(() => { report.current?.(music) }, [music])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [bpmDraft, setBpmDraft] = useState('')
  const [picked, setPicked] = useState<number | null>(null)

  useEffect(() => {
    let live = true
    setMusic(null); setError(''); setPicked(null)
    storedMusic(id).then((m) => { if (live) setMusic(m) }, () => {})
    return () => { live = false }
  }, [id])
  useEffect(() => { setBpmDraft(music?.bpm != null ? bpmText(music.bpm) : '') }, [music?.bpm])

  const analyse = async (): Promise<void> => {
    setBusy(true); setError('')
    try {
      const r = await detectMusic(id)
      if (r.ok) setMusic(r.music)
      else setError(r.error)
    } catch {
      setError('The audio could not be analysed.')
    } finally { setBusy(false) }
  }
  const correct = async (c: MusicCorrection | null): Promise<boolean> => {
    setError('')
    try {
      const r = await correctMusic(id, c)
      if (r.ok) { setMusic(r.music); return true }
      setError(r.error)
    } catch {
      setError('The correction could not be saved.')
    }
    return false
  }
  // Beat edits: one undo step each. The stack holds the correction before each edit (null = the detection alone).
  const [beatHistory, setBeatHistory] = useState<(MusicCorrection | null)[]>([])
  useEffect(() => { setBeatHistory([]) }, [id])
  const editBeats = async (c: MusicCorrection): Promise<void> => {
    if (!music) return
    const before = correctionOf(music)
    if (await correct(c)) setBeatHistory((h) => [...h.slice(-99), Object.keys(before).length > 0 ? before : null])
  }
  const undoBeats = async (): Promise<void> => {
    const prev = beatHistory[beatHistory.length - 1]
    if (prev === undefined) return
    if (await correct(prev)) setBeatHistory((h) => h.slice(0, -1))
  }

  // Ctrl K: bound while this panel (a picked sample) is on screen.
  const run = useRef(analyse)
  run.current = analyse
  const undoRun = useRef(undoBeats)
  undoRun.current = undoBeats
  useEffect(() => registerCommands({
    'library.analyseMusic': { run: () => void run.current() },
    'library.beatsUndo': { run: () => void undoRun.current() }
  }), [])

  const setBpm = (bpm: number): void => {
    if (!music) return
    const b = Math.round(bpm * 1000) / 1000
    if (!(b >= MIN_CORRECTED_BPM && b <= MAX_CORRECTED_BPM)) return setError(`Tempo must be ${MIN_CORRECTED_BPM} to ${MAX_CORRECTED_BPM} BPM.`)
    const t = tempoCorrection(music, b)
    if (!t.ok) return setError(t.reason)
    void correct(t.correction)
  }
  // M3: hand-edited beats set the tempo; the tempo controls say why they are off.
  const tempoLock = music?.corrected.beats ? TEMPO_LOCKED_BY_BEATS : undefined
  const lockId = `music-tempo-lock-reason-${id}`
  const setKey = (v: string): void => {
    if (!music) return
    const [t, mode] = v.split(':')
    void correct({ ...correctionOf(music), key: v === 'none' ? null : { tonic: Number(t), mode: mode as KeyMode } })
  }
  // The picked segment is kept by its start: an edit can split or merge segments and shift the list's indexes.
  const pickedIndex = music && picked !== null ? music.chords.findIndex((c) => c.startSample === picked) : -1
  const seg = pickedIndex >= 0 ? music?.chords[pickedIndex] : undefined
  const setChord = (v: string): void => {
    if (!music || pickedIndex < 0) return
    const [r, q] = v.split(':')
    void correct(v === 'none' ? withChord(music, pickedIndex, null, null) : withChord(music, pickedIndex, Number(r), q as ChordQuality))
  }

  const sec = (s: number): string => (music ? `${(s / music.sampleRate).toFixed(2)} s` : '')
  const anyCorrected = !!music && (music.corrected.tempo || music.corrected.key || music.corrected.chords || music.corrected.beats || music.corrected.downbeats)

  return (
    <section className="music-analysis" aria-label="Tempo, key and chords" data-testid={`music-analysis-${id}`}>
      <div className="arr-toolbar">
        <span className="ui-label">Tempo, key and chords</span>
        <InfoTip topic="tempo, key and chords">Analyse runs only when you ask. Low confidence is marked "uncertain"; correct tempo, key or a chord, and Reset to detected undoes it. Help: docs/help/music/detect-tempo-key-chords.md.</InfoTip>
        <Button disabled={busy || (!!music && !music.outdated)} title={music?.outdated ? 'Analysed by an older version: Analyse again to find bar starts and onsets (your changes are kept)' : music ? 'Already analysed — Reset to detected undoes your changes' : undefined} data-testid={`music-analyse-${id}`} onClick={() => void analyse()}>Analyse</Button>
        <Button disabled={!anyCorrected} data-testid={`music-reset-${id}`} onClick={() => void correct(null).then((ok) => { if (ok) setBeatHistory([]) })}>Reset to detected</Button>
        {busy && <span role="status" className="muted small">Analysing…</span>}
        {error && <span role="alert" className="ui-hint ui-tone-error" data-testid={`music-error-${id}`}>{error}</span>}
      </div>
      {!music && !busy && <span className="muted small" data-testid={`music-none-${id}`}>Tempo, key and chords: not analysed</span>}
      {music && (
        <>
          <div className="arr-toolbar" data-testid={`music-tempo-${id}`}>
            <span className="ui-label">Detect tempo</span>
            <span className="ui-label">Tempo</span>
            <strong data-testid={`music-bpm-${id}`}>{music.bpm != null ? `${bpmText(music.bpm)} BPM` : 'No tempo'}</strong>
            <Confidence value={music.tempoConfidence} corrected={music.corrected.tempo} fromBeats={!!tempoLock} testId={`music-tempo-conf-${id}`} />
            <Button disabled={music.bpm == null || !!tempoLock} title={tempoLock} aria-describedby={tempoLock ? lockId : undefined} data-testid={`music-halve-${id}`} onClick={() => music.bpm != null && setBpm(music.bpm / 2)}>Halve</Button>
            <Button disabled={music.bpm == null || !!tempoLock} title={tempoLock} aria-describedby={tempoLock ? lockId : undefined} data-testid={`music-double-${id}`} onClick={() => music.bpm != null && setBpm(music.bpm * 2)}>Double</Button>
            {tempoLock && (
              <>
                {/* The reason is reachable without hover: screen readers via aria-describedby, everyone via the "?" tip. */}
                <span id={lockId} className="sr-only" data-testid={`music-tempo-lock-${id}`}>{tempoLock}</span>
                <InfoTip topic="why the tempo is locked">{tempoLock}</InfoTip>
              </>
            )}
          </div>
          <div className="arr-toolbar">
            <TextField label="Tempo (BPM)" value={bpmDraft} inputMode="decimal" data-testid={`music-bpm-input-${id}`} onChange={setBpmDraft}
              disabled={!!tempoLock} title={tempoLock} aria-describedby={tempoLock ? lockId : undefined}
              onKeyDown={(e) => { if (e.key === 'Enter' && !tempoLock) setBpm(Number(bpmDraft)) }} />
            <Button disabled={!bpmDraft.trim() || !!tempoLock} title={tempoLock} aria-describedby={tempoLock ? lockId : undefined} data-testid={`music-bpm-set-${id}`} onClick={() => setBpm(Number(bpmDraft))}>Set tempo</Button>
          </div>
          <BeatOverlay id={id} music={music} onEdit={(c) => void editBeats(c)} canUndo={beatHistory.length > 0} onUndo={() => void undoBeats()} />
          <div data-testid={`music-chords-${id}`}>
            <span className="ui-label">Key & chords</span>
            <div className="arr-toolbar" data-testid={`music-key-${id}`}>
              <Select label="Key" value={music.key ? `${music.key.tonic}:${music.key.mode}` : 'none'} options={KEY_OPTIONS} testId={`music-key-select-${id}`} onChange={setKey} />
              <Confidence value={music.key?.confidence ?? 0} corrected={music.corrected.key} testId={`music-key-conf-${id}`} />
            </div>
            {music.chords.length === 0 && <span className="muted small"> no chords</span>}
            <div className="arr-toolbar" role="group" aria-label="Chord segments">
              {music.chords.slice(0, CHORDS_SHOWN).map((c, i) => (
                <Button key={`${c.startSample}-${i}`} aria-pressed={pickedIndex === i} data-testid={`music-chord-${id}-${i}`}
                  title={`${c.root === null ? 'No chord, ' : ''}${sec(c.startSample)} to ${sec(c.endSample)}${c.corrected ? ', set by you' : `, ${c.confidence < UNCERTAIN_CONFIDENCE ? 'uncertain, ' : ''}confidence ${pct(c.confidence)}`}`}
                  onClick={() => setPicked(pickedIndex === i ? null : c.startSample)}>{chordLabel(c)}{c.corrected ? ' *' : ''}{!c.corrected && c.confidence < UNCERTAIN_CONFIDENCE ? ' ?' : ''}</Button>
              ))}
              {music.chords.length > CHORDS_SHOWN && <span className="muted small">+{music.chords.length - CHORDS_SHOWN} more</span>}
            </div>
            {seg && (
              <div className="arr-toolbar">
                <Select label={`Chord ${sec(seg.startSample)} to ${sec(seg.endSample)}`} value={seg.root !== null && seg.quality !== null ? `${seg.root}:${seg.quality}` : 'none'}
                  options={CHORD_OPTIONS} testId={`music-chord-select-${id}`} onChange={setChord} />
                <Confidence value={seg.confidence} corrected={seg.corrected} testId={`music-chord-conf-${id}`} />
              </div>
            )}
          </div>
        </>
      )}
    </section>
  )
}
