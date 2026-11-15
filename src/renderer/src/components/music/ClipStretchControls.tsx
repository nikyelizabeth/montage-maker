import { useEffect, useMemo, useRef, useState } from 'react'
import type { MusicClip } from '../../../../shared/music/model'
import { addWarpMarker, removeWarpMarker, setWarpTarget, settingsOf, settingsProblem, warpEditableProblem, type ClipStretch, type StretchSettings, type WarpMarker } from '../../../../shared/music/clipStretch'
import { MAX_RATIO, MAX_SEMITONES, MIN_RATIO, QUALITY_INFO, STRETCH_QUALITIES, type StretchQuality } from '../../../../shared/music/stretchDsp'
import { applyClipStretch, musicSampleRate } from '../../store/clipStretch'
import { useMusicPlayhead } from '../../store/musicTransport'
import { Button } from '../../ui/Button'
import { Select, TextField } from '../../ui/Fields'
import { InspectorGroup } from '../InspectorGroup'

const QUALITY_OPTIONS = STRETCH_QUALITIES.map((q) => ({ value: q, label: `${QUALITY_INFO[q].label} · ${QUALITY_INFO[q].cost}` }))
/** Seconds for a marker time: at most 3 decimals, trailing zeros trimmed (the same for Original and Plays at). */
const secs = (samples: number, rate: number): string => String(Number((samples / rate).toFixed(3)))
const sameWarp =(a?: WarpMarker[], b?: WarpMarker[]): boolean => JSON.stringify(a ?? []) === JSON.stringify(b ?? [])

/** One warp marker: its base moment (read-only, in the field's label line), its target time in the stretched clip, Remove marker. */
function WarpRow({ index, marker, rate, disabled, reveal, edited, onTarget, onRemove }: { index: number; marker: WarpMarker; rate: number; disabled: boolean; reveal: boolean; edited: boolean; onTarget: (seconds: number | null) => string | null; onRemove: () => void }): React.JSX.Element {
  const [text, setText] = useState<string | null>(null)
  const [error, setError] = useState<string | undefined>(undefined)
  const rowRef = useRef<HTMLDivElement>(null)
  const n = index + 1
  // FIX-DAW-E9b-review #4 / POLISH N2: scroll the new row into view; prefer start so the Stretch & pitch heading stays visible when both fit.
  useEffect(() => {
    if (!reveal) return
    const row = rowRef.current
    if (!row) return
    const group = row.closest('.ui-section, [data-testid="clip-stretch"]') as HTMLElement | null
    const parent = row.offsetParent as HTMLElement | null
    const fits = !!(group && parent && group.offsetHeight <= parent.clientHeight)
    row.scrollIntoView({ block: fits ? 'start' : 'nearest' })
    row.querySelector('input')?.focus({ preventScroll: true })
  }, [reveal])
  // Once the edit is applied (or dropped) the field shows the stored time again, in the same format as Original.
  useEffect(() => { if (!edited) { setText(null); setError(undefined) } }, [edited])
  // FIX-DAW-E9b-review #1/#3/#5/#6: the marker text is the field's own label line (one baseline with the main row), names are
  // unique per marker, and both times use the same format via secs() (typed text is normalised on blur once it is valid).
  return (
    <div className="ui-inspector-row" data-testid={`insp-clip-warp-row-${index}`} ref={rowRef}>
      <TextField
        label={`Marker ${n} · Original ${secs(marker.src, rate)} s · Plays at (s)`}
        type="number"
        step={0.001}
        min={0}
        data-testid={`insp-clip-warp-target-${index}`}
        value={text ?? secs(marker.dst, rate)}
        disabled={disabled}
        error={error}
        onChange={(t) => {
          setText(t)
          const v = Number(t)
          setError(onTarget(t.trim() === '' || !Number.isFinite(v) ? null : v) ?? undefined)
        }}
        onBlur={() => { if (error === undefined) setText(null) }}
      />
      <Button data-testid={`insp-clip-warp-remove-${index}`} aria-label={`Remove marker ${n}`} disabled={disabled} title="Remove this warp marker (Apply stretch renders the change)" onClick={onRemove}>
        Remove marker
      </Button>
    </div>
  )
}

/** DAW-E9: Stretch & pitch for one audio clip (the work and the one-undo command are in store/clipStretch.ts). */
export function ClipStretchControls({ clip }: { clip: MusicClip }): React.JSX.Element {
  const now = settingsOf(clip)
  const rate = useMemo(musicSampleRate, [])
  const playhead = useMusicPlayhead()
  const [ratio, setRatio] = useState<string | null>(null)
  const [semis, setSemis] = useState<string | null>(null)
  const [quality, setQuality] = useState<StretchQuality | null>(null)
  const [warp, setWarp] = useState<WarpMarker[] | null>(null)
  const [warpNote, setWarpNote] = useState('')
  // Base sample of the marker Add marker just created (its row is revealed once).
  const [added, setAdded] = useState<number | null>(null)
  // Marker rows whose typed target is not usable (keyed by the marker's base sample): Apply waits until they are fixed.
  const [badRows, setBadRows] = useState<ReadonlySet<number>>(new Set())
  const markRow = (src: number, bad: boolean): void => setBadRows((s) => { const n = new Set(s); if (bad) n.add(src); else n.delete(src); return n })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const running = useRef(false)
  const markers = warp ?? now.warp ?? []
  const want: StretchSettings = { ratio: ratio === null ? now.ratio : Number(ratio), semitones: semis === null ? now.semitones : Number(semis), quality: quality ?? now.quality, ...(markers.length > 0 ? { warp: markers } : {}), ...(now.tune ? { tune: now.tune } : {}) }
  const ratioOk = Number.isFinite(want.ratio) && want.ratio >= MIN_RATIO && want.ratio <= MAX_RATIO
  const semisOk = Number.isFinite(want.semitones) && Math.abs(want.semitones) <= MAX_SEMITONES
  const changed = want.ratio !== now.ratio || want.semitones !== now.semitones || want.quality !== now.quality || !sameWarp(want.warp, now.warp)
  // DAW-E9b: warp markers, stored against the whole base range of the applied stretch.
  const baseLength = (clip.stretch as ClipStretch | undefined)?.base?.length ?? clip.length
  const warpBlocked = warpEditableProblem(clip)
  const warpProblem = ratioOk && semisOk && markers.length > 0 ? settingsProblem(want, baseLength) : null
  const rowsBad = markers.some((m) => badRows.has(m.src))
  const atPlayhead = playhead - clip.start + clip.sourceStart

  const run = async (settings: StretchSettings): Promise<void> => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setProblem('')
    setMessage('')
    setWarpNote('')
    const r = await applyClipStretch(clip.id, settings)
    running.current = false
    setBusy(false)
    if (!r.ok) { setProblem(r.problem); return }
    setRatio(null)
    setSemis(null)
    setQuality(null)
    setWarp(null)
    setMessage(r.message)
  }

  const addMarker = (): void => {
    const r = addWarpMarker({ ...want, warp: markers }, baseLength, atPlayhead)
    if (!r.ok) { setWarpNote(r.reason); return }
    setWarpNote('')
    setAdded(r.warp.find((m) => !markers.some((o) => o.src === m.src))?.src ?? null)
    setWarp(r.warp)
  }

  // FIX-DAW-E9-review M1/M2: one titled group (shared InspectorGroup heading) with Stretch, Pitch, Quality and the two actions on
  // ONE wrapping row, so the input and Apply are visible together in the short lower panel at 1366x768.
  return (
    <InspectorGroup title="Stretch & pitch" hint="Change the length and pitch of this clip's audio" openFor={['audioClip']}>
      <div className="inspector-fields" data-testid="clip-stretch">
        <div className="ui-inspector-row" data-testid="clip-stretch-row">
          <TextField label="Stretch (× length)" type="number" data-testid="insp-clip-stretch-ratio" value={ratio ?? String(now.ratio)} min={MIN_RATIO} max={MAX_RATIO} step={0.01} disabled={busy} error={ratioOk ? undefined : `${MIN_RATIO} to ${MAX_RATIO}`} onChange={setRatio} />
          <TextField label="Pitch (semitones)" type="number" data-testid="insp-clip-stretch-pitch" value={semis ?? String(now.semitones)} min={-MAX_SEMITONES} max={MAX_SEMITONES} step={0.1} disabled={busy} error={semisOk ? undefined : `−${MAX_SEMITONES} to +${MAX_SEMITONES}`} onChange={setSemis} />
          <Select label="Quality" value={want.quality} options={QUALITY_OPTIONS} disabled={busy} testId="insp-clip-stretch-quality" title="Draft is fastest; High suits chords and full mixes (no formant preservation)" onChange={(q) => setQuality(q)} />
          <div className="inspector-actions">
            <Button data-testid="insp-clip-stretch-apply" disabled={busy || !ratioOk || !semisOk || !changed || warpProblem !== null || rowsBad} title="Render the original audio of this clip with these settings as new audio; the original file is kept and undo brings the clip back" onClick={() => void run(want)}>
              Apply stretch
            </Button>
            <Button data-testid="insp-clip-stretch-reset" disabled={busy || clip.stretch === undefined} title="Remove the stretch and pitch change: play the original audio again (no render)" onClick={() => void run({ ratio: 1, semitones: 0, quality: now.quality, ...(now.tune ? { tune: now.tune } : {}) })}>
              Remove stretch
            </Button>
            <Button data-testid="insp-clip-warp-add" disabled={busy || warpBlocked !== null} title={warpBlocked ?? 'Add a warp marker where the playhead is; then set when that moment should play and Apply stretch'} onClick={addMarker}>
              Add marker
            </Button>
          </div>
        </div>
        {/* Status lines right under the row (FIX-DAW-E9-review: input, Apply and summary visible together), markers below them. */}
        {busy && <span role="status" className="muted small">Stretching… (Activity shows progress and Cancel)</span>}
        {message && <span role="status" className="muted small" data-testid="insp-clip-stretch-summary">{message}</span>}
        {problem && <p role="alert" className="ui-hint ui-tone-error" data-testid="insp-clip-stretch-problem">{problem}</p>}
        {warpNote && <span role="status" className="muted small" data-testid="insp-clip-warp-note">{warpNote}</span>}
        {warpProblem && <p role="alert" className="ui-hint ui-tone-error" data-testid="insp-clip-warp-problem">{warpProblem.charAt(0).toUpperCase() + warpProblem.slice(1)}.</p>}
        {markers.length > 0 && (
          <div data-testid="insp-clip-warp-list">
            {markers.map((m, i) => (
              <WarpRow
                key={`${m.src}`}
                index={i}
                marker={m}
                rate={rate}
                disabled={busy}
                reveal={m.src === added}
                edited={warp !== null}
                onTarget={(seconds) => {
                  const r = seconds === null ? null : setWarpTarget({ ...want, warp: markers }, baseLength, i, seconds * rate)
                  markRow(m.src, !r?.ok)
                  if (!r) return 'Enter seconds'
                  if (!r.ok) return r.reason
                  setWarp(r.warp)
                  return null
                }}
                onRemove={() => { markRow(m.src, false); setAdded(null); setWarp(removeWarpMarker({ ...want, warp: markers }, i)) }}
              />
            ))}
          </div>
        )}
      </div>
    </InspectorGroup>
  )
}
