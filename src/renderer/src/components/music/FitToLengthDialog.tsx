/**
 * R14 "Fit to length" (PATENT-CHECKLIST section E form): the target is typed (m:ss) or taken from the video length; the
 * main process plans up to 4 variations by its fixed phrase rules (`fitMusic`); the user picks one, can move a join by
 * whole beats (◀ beat / beat ▶), mark parts to keep on a bar strip (click-drag over bars, never an edge drag of the
 * clip), preview it and apply it as one undo step. The dialog is shared; the caller supplies the apply (Music Studio
 * clip batch or Quick montage soundtrack) and the preview.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Dialog } from '../../ui/Dialog'
import { Button } from '../../ui/Button'
import { ChoiceCards } from '../../ui/ChoiceCards'
import { TextField } from '../../ui/Fields'
import { SegmentedControl } from '../../ui/Tabs'
import { InfoTip } from '../InfoTip'
import { fitMusic, storedMusic } from '../../store/musicAnalysis'
import {
  applyClipFit, applySoundtrackFit, fitClipTarget, fitEndingText, fitPlanSeconds, fitSoundtrackTarget, formatFitLength, parseFitLength,
  playClipFit, playSoundtrackFit, stopFitPreview
} from '../../store/fitToLength'
import * as projectStore from '../../store/project'
import { nudgeSeam, type FitPlan } from '../../../../shared/music/fitToLength'
import type { EffectiveMusic } from '../../../../shared/music/musicAnalysisStore'
import './FitToLengthDialog.css'

export interface FitToLengthDialogProps {
  /** Library item whose analysis is used. */
  libraryId: string
  /** Name shown under the title (clip or song name). */
  subject: string
  /** Part of the item to fit, seconds of the item's audio; absent = the whole item. */
  from?: number
  to?: number
  /** Video length in seconds, when there is one ("End of the video" target). */
  videoSeconds?: number | null
  /** Quick montage: the target is always the video length (no typed target). */
  videoOnly?: boolean
  /** Initial typed target (seconds). */
  initialTarget?: number
  /** Applies the plan; returns a user-facing reason when it cannot (the dialog stays open), null when done. */
  onApply: (plan: FitPlan) => string | null
  /** Plays the plan from 4 s before its first join; returns a reason when it cannot. null = not available here. */
  onPreview?: ((plan: FitPlan) => string | null) | null
  /** Stops a running preview (called on close, Apply and before another Play). */
  onStopPreview?: () => void
  onClose: () => void
}

type Pin = { start: number; end: number }

/** Shown instead of the dialog when the entry cannot fit (normally the entry is disabled with the same reason). */
function FitRefused({ reason, onClose }: { reason: string; onClose: () => void }): React.JSX.Element {
  return (
    <Dialog title="Fit to length" size="S" icon="info" onClose={onClose} actions={<Button kind="primary" onClick={onClose}>Close</Button>}>
      <p data-testid="fit-refused">{reason}</p>
    </Dialog>
  )
}

/** Music Studio entry: fits audio clip `clipId` (its Library item, within the clip's source range). */
export function MusicClipFitDialog({ clipId, onClose }: { clipId: string; onClose: () => void }): React.JSX.Element {
  const [target] = useState(() => fitClipTarget(projectStore.getState().project, clipId))
  if ('reason' in target) return createPortal(<FitRefused reason={target.reason} onClose={onClose} />, document.body)
  return createPortal(
    <FitToLengthDialog
      libraryId={target.libraryId}
      subject={target.subject}
      from={target.from}
      to={target.to}
      videoSeconds={target.videoSeconds}
      onApply={(plan) => applyClipFit(clipId, plan)}
      onPreview={(plan) => playClipFit(clipId, plan)}
      onStopPreview={stopFitPreview}
      onClose={onClose}
    />,
    document.body
  )
}

/** Quick montage entry: fits the one-song soundtrack to the video length. */
export function SoundtrackFitDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [target] = useState(() => fitSoundtrackTarget(projectStore.getState().project))
  if ('reason' in target) return createPortal(<FitRefused reason={target.reason} onClose={onClose} />, document.body)
  return createPortal(
    <FitToLengthDialog
      libraryId={target.libraryId}
      subject={target.subject}
      from={target.from}
      to={target.to}
      videoSeconds={target.videoSeconds}
      videoOnly
      onApply={(plan) => applySoundtrackFit(target.sourceId, plan)}
      onPreview={(plan) => playSoundtrackFit(target.sourceId, plan)}
      onStopPreview={stopFitPreview}
      onClose={onClose}
    />,
    document.body
  )
}

const MAX_VARIATIONS = 4

export function FitToLengthDialog(p: FitToLengthDialogProps): React.JSX.Element {
  const hasVideo = typeof p.videoSeconds === 'number' && p.videoSeconds > 0
  const [useVideo, setUseVideo] = useState<boolean>(!!p.videoOnly || (hasVideo && p.initialTarget === undefined))
  const [draft, setDraft] = useState(p.initialTarget !== undefined ? formatFitLength(p.initialTarget) : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [plans, setPlans] = useState<FitPlan[] | null>(null)
  const [picked, setPicked] = useState(0)
  const [music, setMusic] = useState<EffectiveMusic | null>(null)
  const [pins, setPins] = useState<Pin[]>([])
  const [drag, setDrag] = useState<{ a: number; b: number } | null>(null)
  const [playing, setPlaying] = useState(false)
  const live = useRef(true)
  const stop = useRef(p.onStopPreview)
  stop.current = p.onStopPreview
  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
      stop.current?.()
    }
  }, [])
  useEffect(() => {
    storedMusic(p.libraryId).then((m) => { if (live.current) setMusic(m) }, () => {})
  }, [p.libraryId])

  const typed = parseFitLength(draft)
  const target = useVideo && hasVideo ? (p.videoSeconds as number) : typed
  const targetError = !useVideo && draft.trim() !== '' && typed === null ? 'Type a length like 2:05 (0.5 s to 6 h).' : undefined

  const from = p.from ?? 0
  const sr = music?.sampleRate ?? 0
  const fromSamples = Math.round(from * sr)
  const toSeconds = p.to ?? (music ? music.lengthSamples / music.sampleRate : 0)
  // Beats and bars of the fitted part, relative to its start (plans are relative to `from`).
  const beats = useMemo(() => (music ? music.beats.filter((b) => b >= fromSamples && b < toSeconds * sr).map((b) => b - fromSamples) : []), [music, fromSamples, toSeconds, sr])
  const bars = useMemo(() => (music ? music.downbeats.filter((b) => b >= fromSamples && b < toSeconds * sr).map((b) => (b - fromSamples) / sr) : []), [music, fromSamples, toSeconds, sr])
  const span = Math.max(0.001, toSeconds - from)

  const find = async (): Promise<void> => {
    if (target === null || busy) return
    p.onStopPreview?.()
    setPlaying(false)
    setBusy(true)
    setError('')
    const r = await fitMusic(p.libraryId, {
      targetSeconds: target,
      ...(p.from !== undefined ? { from: p.from } : {}),
      ...(p.to !== undefined ? { to: p.to } : {}),
      ...(pins.length ? { pins: pins.map((x) => ({ start: x.start + from, end: x.end + from })) } : {}),
      count: MAX_VARIATIONS
    }).catch(() => ({ ok: false as const, error: 'The song could not be fitted.' }))
    if (!live.current) return
    setBusy(false)
    if (!r.ok) {
      setError(r.error)
      setPlans(null)
      return
    }
    setPlans(r.plans)
    setPicked(0)
    if (!music) storedMusic(p.libraryId).then((m) => { if (live.current) setMusic(m) }, () => {})
  }

  const plan = plans?.[picked] ?? null
  const nudge = (i: number, d: number): FitPlan | null => (plan && beats.length ? nudgeSeam(plan, beats, i, d) : null)
  const setPlan = (next: FitPlan): void => {
    if (!plans) return
    p.onStopPreview?.()
    setPlaying(false)
    setPlans(plans.map((x, i) => (i === picked ? next : x)))
  }

  const apply = (): void => {
    if (!plan) return
    p.onStopPreview?.()
    setPlaying(false)
    const reason = p.onApply(plan)
    if (reason) setError(reason)
    else p.onClose()
  }

  const togglePlay = (): void => {
    if (!plan || !p.onPreview) return
    if (playing) {
      p.onStopPreview?.()
      setPlaying(false)
      return
    }
    const why = p.onPreview(plan)
    if (why) {
      setError(why)
      return
    }
    setError('')
    setPlaying(true)
  }

  // Bar strip: click-drag over bars marks a part to keep (snapped to whole bars); click a kept part to remove it.
  const strip = useRef<HTMLDivElement>(null)
  const barAt = (clientX: number): number => {
    const r = strip.current?.getBoundingClientRect()
    const t = r && r.width > 0 ? ((clientX - r.left) / r.width) * span : 0
    let k = 0
    for (let i = 0; i < bars.length; i++) if (bars[i] <= t) k = i
    return k
  }
  const barEnd = (k: number): number => (k + 1 < bars.length ? bars[k + 1] : span)
  const addPin = (a: number, b: number): void => {
    const lo = Math.min(a, b)
    const hi = Math.max(a, b)
    const next: Pin = { start: bars[lo] ?? 0, end: barEnd(hi) }
    setPins((ps) => [...ps.filter((x) => x.end <= next.start || x.start >= next.end), next].sort((x, y) => x.start - y.start))
  }
  const pct = (s: number): string => `${(Math.max(0, Math.min(span, s)) / span) * 100}%`

  return (
    <Dialog
      title="Fit to length"
      size="L"
      onClose={p.onClose}
      className="fit-dialog"
      headExtra={<InfoTip topic="Fit to length">Cuts or repeats whole 4- or 8-bar phrases where the chord and level match. The intro and outro are kept. See Help › Fit to length.</InfoTip>}
      actions={
        <>
          <Button onClick={p.onClose} data-testid="fit-cancel">Cancel</Button>
          <Button kind="primary" onClick={apply} disabled={!plan || busy} data-testid="fit-apply">Apply</Button>
        </>
      }
    >
      <div className="fit-body" data-testid="fit-dialog">
        <div className="fit-subject ui-hint" data-testid="fit-subject">{p.subject}</div>
        <div className="fit-target">
          {hasVideo && !p.videoOnly ? (
            <SegmentedControl
              label="Target"
              items={[{ id: 'typed', label: 'Length', testId: 'fit-target-typed' }, { id: 'video', label: 'End of the video', testId: 'fit-target-video' }]}
              value={useVideo ? 'video' : 'typed'}
              onChange={(v) => setUseVideo(v === 'video')}
            />
          ) : null}
          {useVideo && hasVideo ? (
            <span className="fit-target-video" data-testid="fit-target-value">Video length {formatFitLength(p.videoSeconds as number)}</span>
          ) : (
            <TextField
              label="Target length"
              value={draft}
              onChange={setDraft}
              placeholder="m:ss"
              error={targetError}
              inputMode="decimal"
              spellCheck={false}
              data-testid="fit-target-input"
              autoFocus
              onKeyDown={(e) => { if (e.key === 'Enter') void find() }}
            />
          )}
          <Button kind={plans ? 'secondary' : 'primary'} onClick={() => void find()} disabled={target === null} loading={busy} data-testid="fit-find" autoFocus={useVideo && hasVideo}>
            {plans ? 'Find again' : 'Find variations'}
          </Button>
        </div>

        {error ? <div className="ui-hint ui-tone-error" role="alert" data-testid="fit-error">{error}</div> : null}
        {busy ? <div className="ui-hint" role="status" data-testid="fit-busy">Analysing the song…</div> : null}

        {plans ? (
          <div data-testid="fit-variations">
            <ChoiceCards
              label="Variations"
              className="fit-variations"
              items={plans.map((v, i) => ({ id: String(i), label: v.label, detail: `${formatFitLength(fitPlanSeconds(v))} · ${fitEndingText(v)}`, testId: `fit-variation-${i}` }))}
              value={String(picked)}
              onChange={(id) => { p.onStopPreview?.(); setPlaying(false); setPicked(Number(id)) }}
            />
          </div>
        ) : null}

        {plan ? (
          <div className="fit-detail">
            <div className="fit-row">
              {p.onPreview ? (
                <Button onClick={togglePlay} selected={playing} data-testid="fit-play">{playing ? 'Stop' : 'Play'}</Button>
              ) : null}
              <span className="ui-hint" data-testid="fit-target-note">Target {formatFitLength(plan.targetSamples / plan.sampleRate)}</span>
            </div>
            {plan.seams.length ? (
              <ul className="fit-seams" aria-label="Joins">
                {plan.seams.map((s, i) => {
                  const back = nudge(i, -1)
                  const fwd = nudge(i, 1)
                  return (
                    <li key={i} className="fit-seam" data-testid={`fit-seam-${i}`}>
                      <span>Join {i + 1}: {formatFitLength(s.out / plan.sampleRate)} → {formatFitLength(s.in / plan.sampleRate)}</span>
                      <Button kind="ghost" disabled={!back} onClick={() => back && setPlan(back)} title="Move this join one beat earlier" data-testid={`fit-nudge-back-${i}`}>◀ beat</Button>
                      <Button kind="ghost" disabled={!fwd} onClick={() => fwd && setPlan(fwd)} title="Move this join one beat later" data-testid={`fit-nudge-fwd-${i}`}>beat ▶</Button>
                    </li>
                  )
                })}
              </ul>
            ) : null}
          </div>
        ) : null}

        {bars.length ? (
          <div className="fit-keep">
            <div className="fit-row">
              <span className="ui-label">Keep this part</span>
              {pins.length ? <Button kind="ghost" onClick={() => setPins([])} data-testid="fit-pins-clear">Clear</Button> : null}
            </div>
            <div
              ref={strip}
              className="fit-strip"
              data-testid="fit-strip"
              role="group"
              aria-label="Song bars: drag across bars to keep them"
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest('.fit-pin')) return
                const k = barAt(e.clientX)
                setDrag({ a: k, b: k })
                ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
              }}
              onPointerMove={(e) => { if (drag) setDrag({ a: drag.a, b: barAt(e.clientX) }) }}
              onPointerUp={() => {
                if (drag) addPin(drag.a, drag.b)
                setDrag(null)
              }}
              onPointerCancel={() => setDrag(null)}
            >
              {bars.map((b, i) => <span key={i} className="fit-bar" style={{ left: pct(b) }} aria-hidden="true" />)}
              {plan?.seams.map((s, i) => <span key={`s${i}`} className="fit-seam-mark" style={{ left: pct(s.out / plan.sampleRate) }} aria-hidden="true" />)}
              {pins.map((x, i) => (
                <Button
                  key={`p${i}`}
                  kind="ghost"
                  className="fit-pin"
                  style={{ left: pct(x.start), width: `calc(${pct(x.end)} - ${pct(x.start)})` }}
                  onClick={() => setPins((ps) => ps.filter((_, j) => j !== i))}
                  aria-label={`Kept part ${formatFitLength(x.start)} to ${formatFitLength(x.end)}: remove`}
                  title="Remove this kept part"
                  data-testid={`fit-pin-${i}`}
                />
              ))}
              {drag ? <span className="fit-pin-draft" style={{ left: pct(bars[Math.min(drag.a, drag.b)] ?? 0), width: `calc(${pct(barEnd(Math.max(drag.a, drag.b)))} - ${pct(bars[Math.min(drag.a, drag.b)] ?? 0)})` }} aria-hidden="true" /> : null}
            </div>
            {pins.length && plans ? <span className="ui-hint" data-testid="fit-pins-note">Press Find again to use the kept parts.</span> : null}
          </div>
        ) : null}
      </div>
    </Dialog>
  )
}
