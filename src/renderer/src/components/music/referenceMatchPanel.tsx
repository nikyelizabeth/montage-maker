import { useEffect, useRef, useState } from 'react'
import type { LoudnessReading } from '../../../../shared/audioProtocol'
import { MAX_GAIN_DB, MIN_GAIN_DB, type MusicSection } from '../../../../shared/music/model'
import { Button, Checkbox, SegmentedControl } from '../../ui'
import { InfoTip } from '../InfoTip'
import { musicCommand } from '../../store/musicEdits'
import { scopedUndoLabel, undoScope } from '../../store/project'
import {
  MATCH_LABEL,
  PcmAnalyser,
  addLiveReading,
  captureProfile,
  compareProfiles,
  emptyCapture,
  matchCommand,
  suggestMoves,
  type LiveCapture,
  type ReferenceMove,
  type ReferenceProfile
} from './referenceMatch'
import { setReferenceProfiles, useReferenceProfiles } from './referenceCompareModel'

/** Files bigger than this are refused before decoding (decoded audio lives in memory only). */
const MAX_FILE_BYTES = 400 * 1024 * 1024
/** Only the first ten minutes are measured: long enough for any song, bounded memory and time. */
const MAX_SECONDS = 600
/** Rate the file is decoded at; the analysis is rate-independent. */
const DECODE_RATE = 48000
const SLICE_FRAMES = 96000

const STRENGTHS = [
  { id: '0.35', label: 'Gentle', title: 'Correct about a third of each difference' },
  { id: '0.7', label: 'Normal', title: 'Correct about two thirds of each difference' },
  { id: '1', label: 'Full', title: 'Correct the whole measured difference (often too much on different material)' }
]

type Busy = { what: 'reference' | 'mix'; progress: number } | null

/** Decodes an audio file in memory and measures it in slices so the window stays responsive. Nothing is written anywhere. */
async function analyseFile(file: File, onProgress: (p: number) => void, cancelled: () => boolean): Promise<ReferenceProfile> {
  if (file.size > MAX_FILE_BYTES) throw new Error('That file is larger than 400 MB.')
  const bytes = await file.arrayBuffer()
  const ctx = new OfflineAudioContext(2, 1, DECODE_RATE)
  const buf = await ctx.decodeAudioData(bytes)
  const frames = Math.min(buf.length, MAX_SECONDS * buf.sampleRate)
  const chans = Array.from({ length: Math.min(2, buf.numberOfChannels) }, (_, c) => buf.getChannelData(c).subarray(0, frames))
  const a = new PcmAnalyser(chans, buf.sampleRate)
  while (!a.done) {
    if (cancelled()) throw new Error('cancelled')
    a.feed(SLICE_FRAMES)
    onProgress(a.progress)
    await new Promise((r) => setTimeout(r, 0))
  }
  return a.result(file.name)
}

const fmt = (v: number | null, unit: string, digits = 1): string => (v === null || !Number.isFinite(v) ? '—' : `${v.toFixed(digits)} ${unit}`)
const signedDb = (v: number | null): string => (v === null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v).toFixed(1)} dB`)

function ProfileLine({ p, testId }: { p: ReferenceProfile | null; testId: string }): React.JSX.Element {
  if (!p) return <span data-testid={testId}>not measured</span>
  const crest = p.peakDb !== null && p.rmsDb !== null ? p.peakDb - p.rmsDb : null
  return (
    <span data-testid={testId}>
      {p.name} · {fmt(p.seconds, 's', 0)} · {fmt(p.lufs, 'LUFS')} · peak {fmt(p.peakDb, 'dBFS')} · crest {fmt(crest, 'dB')}
    </span>
  )
}

/**
 * Reference match (R12b-reference-match): measures a reference recording and the mix (live from the master analysis, or a
 * bounced file), lists the differences and suggested master moves, and applies the chosen ones as ONE undo step
 * ("Reference match"); Undo takes that step back. Profiles stay in this panel's memory only.
 */
export function ReferenceMatchPanel({
  section,
  loudness,
  analysisOn,
  onAnalysis
}: {
  section: MusicSection
  /** Live master loudness + scopes reading (null while the analysis is off). */
  loudness: LoudnessReading | null
  analysisOn: boolean
  onAnalysis: (on: boolean) => void
}): React.JSX.Element {
  // MIX-v3-ref-sidechain: the profiles are shared with the Mastering console's Reference comparison card (memory only, this document).
  const { ref, mix } = useReferenceProfiles()
  const setRef = (p: ReferenceProfile): void => setReferenceProfiles({ ref: p })
  const setMix = (p: ReferenceProfile): void => setReferenceProfiles({ mix: p })
  const [busy, setBusy] = useState<Busy>(null)
  const [error, setError] = useState<string | null>(null)
  const [capture, setCapture] = useState<LiveCapture | null>(null)
  const [strength, setStrength] = useState('0.7')
  const [skip, setSkip] = useState<ReadonlySet<string>>(new Set())
  const [status, setStatus] = useState<string | null>(null)
  const refInput = useRef<HTMLInputElement>(null)
  const mixInput = useRef<HTMLInputElement>(null)
  const alive = useRef(true)
  useEffect(() => () => void (alive.current = false), [])

  // Live capture: every meters event while capturing adds one reading.
  useEffect(() => {
    if (!capture || !loudness) return
    setCapture((c) => (c ? addLiveReading(c, { integrated: loudness.integrated, scopes: loudness.scopes ?? null }, Date.now()) : c))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loudness])

  const load = async (file: File | undefined, what: 'reference' | 'mix'): Promise<void> => {
    if (!file || busy) return
    setError(null)
    setBusy({ what, progress: 0 })
    try {
      const p = await analyseFile(file, (progress) => alive.current && setBusy({ what, progress }), () => !alive.current)
      if (!alive.current) return
      if (p.lufs === null) throw new Error('That file is silent.')
      if (what === 'reference') setRef(p)
      else setMix(p)
      setSkip(new Set())
    } catch (e) {
      if (alive.current && (e as Error).message !== 'cancelled') {
        setError(e instanceof DOMException || !(e instanceof Error) ? 'That file could not be read as audio.' : e.message)
      }
    } finally {
      if (alive.current) setBusy(null)
    }
  }

  const stopCapture = (): void => {
    const p = capture ? captureProfile(capture) : null
    setCapture(null)
    if (!p) {
      setError('Not enough of the mix was heard: play at least a few seconds while capturing.')
      return
    }
    setError(null)
    setMix(p)
    setSkip(new Set())
  }

  const cmp = mix && ref ? compareProfiles(mix, ref) : null
  const moves: ReferenceMove[] = cmp && mix ? suggestMoves(mix, cmp, { strength: Number(strength) }) : []
  const chosen = moves.filter((m) => m.applicable && !skip.has(m.id))
  const canUndo = scopedUndoLabel('music') === MATCH_LABEL

  const preview = (): void => {
    const cmd = matchCommand(section.master, chosen, MIN_GAIN_DB, MAX_GAIN_DB)
    if (!cmd) return
    const refused = musicCommand(cmd)
    setStatus(refused ? `Not applied: ${refused}` : `Applied ${chosen.length} move${chosen.length === 1 ? '' : 's'} as one step. Play to listen; Undo (or Ctrl Z) takes it back.`)
  }
  const undo = (): void => {
    if (undoScope('music')) setStatus('Reference match undone.')
  }

  const capturedReadings = capture?.readings ?? 0
  return (
    <div className="monitor-speakers" data-testid="reference-match" role="group" aria-label="Reference match">
      <h5 className="mx-cap monitor-box-head">
        Reference match
        <InfoTip topic="Reference match">
          Measures a reference recording and your mix the same way (tonal balance in six regions, loudness, stereo width, peak
          to average) and suggests master moves. Preview applies the ticked moves as one undo step: a parametric EQ and a
          Utility on Master, placed before a master limiter, and the master volume. Nothing is saved until you keep it; the
          measured files stay in memory only.
        </InfoTip>
      </h5>

      <input /* qa-ui-allow: native file picker, no shared file control exists */ ref={refInput} type="file" accept="audio/*" hidden data-testid="reference-match-file" onChange={(e) => { void load(e.target.files?.[0], 'reference'); e.target.value = '' }} />
      <input /* qa-ui-allow: native file picker, no shared file control exists */ ref={mixInput} type="file" accept="audio/*" hidden data-testid="reference-match-mix-file" onChange={(e) => { void load(e.target.files?.[0], 'mix'); e.target.value = '' }} />

      <p className="muted small refmatch-profile">
        Reference: <ProfileLine p={ref} testId="reference-match-ref" />
      </p>
      <Button data-testid="reference-match-load" disabled={busy !== null} onClick={() => refInput.current?.click()} title="Measure a reference recording (WAV, FLAC, MP3, AAC, OGG); the first 10 minutes are used">
        Choose reference…
      </Button>

      <p className="muted small refmatch-profile">
        Mix: <ProfileLine p={mix} testId="reference-match-mix" />
      </p>
      {capture ? (
        <Button data-testid="reference-match-capture-stop" onClick={stopCapture} title="Stop listening and use what was measured">
          Stop capture ({capturedReadings} readings)
        </Button>
      ) : (
        <Button
          data-testid="reference-match-capture"
          disabled={busy !== null}
          onClick={() => {
            if (!analysisOn) onAnalysis(true)
            setError(null)
            setCapture(emptyCapture(Date.now()))
          }}
          title="Measure the master output while you play the mix (turns on Loudness and scopes)"
        >
          Capture mix while playing
        </Button>
      )}
      <Button data-testid="reference-match-mix-load" disabled={busy !== null || capture !== null} onClick={() => mixInput.current?.click()} title="Measure a bounced mix file instead of the live master">
        Mix from file…
      </Button>

      {busy && (
        <p className="muted small" role="status" data-testid="reference-match-busy">
          Measuring {busy.what}… {Math.round(busy.progress * 100)} %
        </p>
      )}
      {error && (
        <p className="small" role="alert" data-testid="reference-match-error">
          {error}
        </p>
      )}

      {cmp && (
        <>
          {/* same look as the mixer's snapshot Compare table: header row, left-aligned regular rows */}
          <table className="small mixsnap-diff refmatch-table" data-testid="reference-match-compare">
            <caption className="mx-cap">Reference compared with the mix</caption>
            <thead>
              <tr>
                <th scope="col">Measure</th>
                <th scope="col">Reference vs mix</th>
              </tr>
            </thead>
            <tbody>
              {cmp.regions.map((r) => (
                <tr key={r.id}>
                  <th scope="row">{r.label}</th>
                  <td>{signedDb(r.diffDb)}</td>
                </tr>
              ))}
              <tr>
                <th scope="row">Loudness</th>
                <td>{signedDb(cmp.loudnessDiff)}</td>
              </tr>
              <tr>
                <th scope="row">Width (side)</th>
                <td>{signedDb(cmp.widthDiff)}</td>
              </tr>
              <tr>
                <th scope="row">Mix crest vs reference</th>
                <td>{signedDb(cmp.crestDiff)}</td>
              </tr>
            </tbody>
          </table>

          <SegmentedControl showLabel label="Strength" items={STRENGTHS} value={strength} onChange={(id) => setStrength(id)} />

          {moves.length === 0 ? (
            <p className="muted small" data-testid="reference-match-none">
              The mix is already close to the reference: no move suggested.
            </p>
          ) : (
            <ul className="mx-list refmatch-moves" data-testid="reference-match-moves">
              {/* one short line per move; the explanation sits behind the row's "?" (help text out of the way) */}
              {moves.map((m) => (
                <li key={m.id} className="refmatch-move" data-testid={`reference-match-move-${m.id}`}>
                  {m.applicable ? (
                    <Checkbox
                      label={m.label}
                      checked={!skip.has(m.id)}
                      title={m.detail}
                      onChange={(on) =>
                        setSkip((s) => {
                          const n = new Set(s)
                          if (on) n.delete(m.id)
                          else n.add(m.id)
                          return n
                        })
                      }
                    />
                  ) : (
                    <span>{m.label}</span>
                  )}
                  <InfoTip topic={m.label}>{m.detail}</InfoTip>
                </li>
              ))}
            </ul>
          )}

          <Button data-testid="reference-match-preview" kind="primary" disabled={chosen.length === 0} onClick={preview} title="Apply the ticked moves to Master as one undo step">
            Preview moves
          </Button>
          <Button data-testid="reference-match-undo" disabled={!canUndo} onClick={undo} title="Take back the last Reference match step">
            Undo match
          </Button>
        </>
      )}
      {status && (
        <p className="muted small" role="status" data-testid="reference-match-status">
          {status}
        </p>
      )}
    </div>
  )
}
