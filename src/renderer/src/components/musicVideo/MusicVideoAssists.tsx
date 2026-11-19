import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { readMusic, type MusicSection } from '../../../../shared/music/model'
import { TempoMap } from '../../../../shared/music/timebase'
import { beatsToSamples } from '../../../../shared/music/transportContract'
import { sectionBands } from '../../../../shared/timelineVisuals'
import { combinedLabelW } from '../../../../shared/timelineView'
import { formatTime } from '../../../../shared/timeline'
import { peaksOf } from '../music/ArrangementLanes'
import { combinedTimeAxis, useCombinedAxis } from '../../store/combinedAxis'
import { scrubCombined } from '../../store/combinedPlayheadLink'
import { splitAt } from '../../store/clipEdits'
import { useProjectState } from '../../store/project'
import { useTimelineView } from '../../store/timelineView'
import { dismissSuggestion, restoreSuggestions, setAssists, useAssists } from '../../store/musicVideo/assistState'
import {
  CUT_DENSITIES,
  ENERGY_BIN_SEC,
  energyCurve,
  existingCuts,
  footageSpans,
  sectionCoverage,
  suggestCuts,
  totalCoverage,
  type CutDensity,
  type EnergyClip,
  type PeakData,
  type SongSection,
  type SuggestedCut,
  nextSuggestion
} from '../../store/musicVideo/cmWave1'
import { HIT_BIN_SEC } from '../../store/musicVideo/cmWave2'
import { setHits, useHits } from '../../store/musicVideo/hitState'
import { useMvCommands } from './useMvCommands'
import { Button, Dialog, Select } from '../../ui'
import { useTakes } from '../../store/musicVideo/takeState'
import { DEFAULT_CUT_TO_BEAT, NO_BEATS_REASON, runCutToBeat, type CutToBeatSettings } from '../../store/musicVideo/cutToBeatRun'
import { HitsControls, HitsLane, HitsToggle, useHitsModel } from './MusicVideoHits'
import { TakesControls, TakesToggle } from './MusicVideoTakes'
import './musicVideoAssists.css'

const DENSITY_LABEL: Record<CutDensity, string> = { low: 'Few', medium: 'Some', high: 'Many' }
/** Height of the energy band at the bottom of the video part (px). */
const ENERGY_H = 36

/** Song length in seconds: the end of the last clip (0 without a song). */
function songSeconds(sec: MusicSection): number {
  let end = 0
  for (const t of sec.tracks) for (const c of t.clips ?? []) end = Math.max(end, c.start + c.length)
  return end / sec.sampleRate
}

/** Beat times (seconds) through the tempo map, plus beats per bar from the first time signature. Empty on a bad map. */
export function songBeats(sec: MusicSection, duration: number): { beats: number[]; perBar: number } {
  try {
    const map = new TempoMap({ tempo: sec.tempoMap, sig: sec.timeSigMap }, sec.sampleRate)
    const beats: number[] = []
    for (let k = 0; k < 20_000; k++) {
      const t = beatsToSamples(map, k) / sec.sampleRate
      if (t >= duration) break
      beats.push(t)
    }
    return { beats, perBar: Math.max(1, sec.timeSigMap[0]?.num ?? 4) }
  } catch {
    return { beats: [], perBar: 4 }
  }
}

/** Song sections: the project's named range markers; else the named music markers as section starts; else the whole song. */
function songSections(markers: Parameters<typeof sectionBands>[0], music: MusicSection | null, duration: number): SongSection[] {
  const bands = sectionBands(markers, duration)
  if (bands.length) return bands.map((b) => ({ name: b.name, from: b.from, to: b.to }))
  const sr = music?.sampleRate || 48000
  const starts = (music?.markers ?? [])
    .filter((m) => m.kind !== 'memory' && m.name.trim() !== '')
    .map((m) => ({ name: m.name.trim(), t: m.sample / sr }))
    .filter((m) => m.t >= 0 && m.t < duration)
    .sort((a, b) => a.t - b.t)
  if (starts.length) {
    const out: SongSection[] = []
    if (starts[0]!.t > 0.5) out.push({ name: 'Start', from: 0, to: starts[0]!.t })
    starts.forEach((s, i) => out.push({ name: s.name, from: s.t, to: starts[i + 1]?.t ?? duration }))
    return out.filter((s) => s.to > s.from)
  }
  return duration > 0 ? [{ name: 'Whole song', from: 0, to: duration }] : []
}

const audible = (t: MusicSection['tracks'][number]): boolean => t.type === 'audio' && !t.mute && !t.inactive

/** Peaks of every audible song clip, from the same cache the song lanes use (one fetch per source, no extra IPC). */
function useEnergyClips(sec: MusicSection | null, enabled: boolean, onFail: (sourceId: string) => void): EnergyClip[] {
  const [loaded, setLoaded] = useState<ReadonlyMap<string, PeakData | null>>(new Map())
  const sources = useMemo(() => new Map((sec?.sources ?? []).map((s) => [s.id, s])), [sec])
  const wanted = useMemo(() => {
    const ids = new Set<string>()
    if (sec) for (const t of sec.tracks) if (audible(t)) for (const c of t.clips ?? []) if (c.media.kind === 'music' && sources.has(c.media.id)) ids.add(c.media.id)
    return [...ids]
  }, [sec, sources])
  useEffect(() => {
    if (!enabled || !sec) return
    let alive = true
    for (const id of wanted) {
      if (loaded.has(id)) continue
      const s = sources.get(id)!
      // A failed peaks read leaves that clip out of the energy curve with a short note, never an unhandled rejection (L8).
      // Not cached as loaded, so the next song change retries it.
      peaksOf(s.ref, id, s.channels, sec.sampleRate).then(
        (p) => {
          if (alive) setLoaded((m) => new Map(m).set(id, p))
        },
        () => {
          if (alive) onFail(id)
        }
      )
    }
    return () => {
      alive = false
    }
  }, [enabled, sec, wanted, sources]) // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => {
    const out: EnergyClip[] = []
    if (!sec) return out
    for (const t of sec.tracks) {
      if (!audible(t)) continue
      for (const c of t.clips ?? []) {
        const p = c.media.kind === 'music' ? loaded.get(c.media.id) : null
        if (p) out.push({ start: c.start, length: c.length, sourceStart: c.sourceStart, gainDb: (c.gainDb ?? 0) + (t.gainDb ?? 0), peaks: p })
      }
    }
    return out
  }, [sec, loaded])
}

/**
 * Where the overlays go: the video track area of the Combined timeline (its `.tl-scroll`), never the timeline toolbar
 * above it nor the song lanes below. `top`/`h` are relative to the Combined timeline; `w` is its width.
 */
function useFrameBox(frame: React.RefObject<HTMLDivElement | null>): { w: number; top: number; h: number } {
  const [box, setBox] = useState({ w: 0, top: 0, h: 0 })
  useLayoutEffect(() => {
    const host = frame.current?.parentElement
    const video = host?.querySelector<HTMLElement>('.combined-video')
    if (!host || !video) return
    const read = (): void => {
      const tracks = video.querySelector<HTMLElement>('.tl-scroll') ?? video
      const hr = host.getBoundingClientRect()
      const tr = tracks.getBoundingClientRect()
      const vr = video.getBoundingClientRect()
      const next = { w: Math.round(hr.width), top: Math.round(tr.top - hr.top), h: Math.max(0, Math.round(Math.min(tr.bottom, vr.bottom) - tr.top)) }
      setBox((b) => (b.w === next.w && b.top === next.top && b.h === next.h ? b : next))
    }
    const ro = new ResizeObserver(read)
    ro.observe(host)
    ro.observe(video)
    const tracks = video.querySelector<HTMLElement>('.tl-scroll')
    if (tracks) ro.observe(tracks)
    read()
    return () => ro.disconnect()
  }, [frame])
  return box
}

/**
 * Music Video studio assists (CM-1 song energy, CM-2 suggested cuts, CM-4 hits lane, CM-7 shot coverage), drawn on the
 * shared Combined axis over the video part of the timeline, with their toggles and summary docked in the mixer summary
 * bar. Reads the project and the waveform peaks the song lanes already load; the only project changes are Accept (the
 * ordinary Split) and hits Apply (splits + short transitions), each one undo step. Mounted only inside the Combined timeline.
 */
export function MusicVideoAssists(): React.JSX.Element | null {
  const { project } = useProjectState()
  const st = useAssists()
  const axisState = useCombinedAxis()
  const axis = combinedTimeAxis(axisState)
  const labelW = combinedLabelW(useTimelineView().labelW)
  const frame = useRef<HTMLDivElement>(null)
  const size = useFrameBox(frame)
  const sec = useMemo(() => {
    const r = readMusic(project.music)
    return r.status === 'ok' ? r.section : null
  }, [project.music])
  const a = project.arrangement
  const duration = Math.max(a.duration || 0, sec ? songSeconds(sec) : 0)

  const hitsOn = useHits().show
  const takesOn = useTakes().show
  const [note, setNote] = useState('')
  // The note floats just above the bar (no room in the strip), so it clears itself instead of covering the timeline.
  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(''), NOTE_MS)
    return () => clearTimeout(t)
  }, [note])
  const clips = useEnergyClips(sec, st.energy || st.cuts || hitsOn || takesOn, (id) => {
    const name = sec?.sources?.find((s) => s.id === id)?.name
    setNote(`Could not read the levels of ${name ? `"${name}"` : 'a song clip'}; the energy curve leaves it out.`)
  })
  const energy = useMemo(() => (sec ? energyCurve(clips, sec.sampleRate, duration) : new Float32Array(0)), [clips, sec, duration])
  // CM-4 hits and CM-3 take sync need a finer curve (20 values a second) than the drawn one; made only while either shows.
  const fineOn = hitsOn || takesOn
  const fine = useMemo(() => (sec && fineOn ? energyCurve(clips, sec.sampleRate, duration, HIT_BIN_SEC) : new Float32Array(0)), [clips, sec, duration, fineOn])
  const sections = useMemo(() => songSections(a.markers, sec, duration), [a.markers, sec, duration])
  const { beats, perBar } = useMemo(() => (sec ? songBeats(sec, duration) : { beats: [] as number[], perBar: 4 }), [sec, duration])
  const hits = useHitsModel(fine, duration, beats, perBar, sections)
  const footage = useMemo(() => footageSpans(a), [a])
  const coverage = useMemo(() => sectionCoverage(sections, footage), [sections, footage])
  const cuts = useMemo(
    () => (sec ? suggestCuts({ duration, sections, energy, beats, beatsPerBar: perBar, existing: existingCuts(a), dismissed: st.dismissed, density: st.density }) : []),
    [sec, duration, sections, energy, beats, perBar, a, st.dismissed, st.density]
  )
  const gapCount = coverage.reduce((n, c) => n + c.gaps.length, 0)
  const [barSlot, setBarSlot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    const el = document.querySelector<HTMLElement>('[data-testid="combined-bar-slot"]')
    if (el !== barSlot) setBarSlot(el)
  })

  const accept = (c: SuggestedCut): void => {
    // Only cut real footage: splitting a black filler (or nothing) changes no shot.
    const onFootage = footage.some(([f0, f1]) => c.t > f0 + 1e-6 && c.t < f1 - 1e-6)
    const made = onFootage ? splitAt(c.t, 'all') : 0
    if (made) setAssists({ open: null })
    setNote(made ? `Cut at ${formatTime(c.t)}` : `No footage at ${formatTime(c.t)} to cut. Add footage there first.`)
  }
  const open = st.open !== null ? (cuts.find((c) => Math.abs(c.t - st.open!) < 1e-6) ?? null) : null
  const [cutSet, setCutSet] = useState<CutToBeatSettings>(DEFAULT_CUT_TO_BEAT)
  const [cutOpen, setCutOpen] = useState(false)
  const cutToBeatNow = (): void => setNote(runCutToBeat(cutSet, beats, perBar))
  // Ctrl K: the same toggles and suggestion actions as the bar and the suggestion card (M4).
  useMvCommands(true, {
    'combined.assistEnergy': { run: () => setAssists({ energy: !st.energy }), checked: () => st.energy },
    'combined.assistCuts': { run: () => setAssists({ cuts: !st.cuts, open: null }), checked: () => st.cuts },
    'combined.assistCoverage': { run: () => setAssists({ coverage: !st.coverage }), checked: () => st.coverage },
    'combined.assistHits': { run: () => setHits({ show: !hitsOn }), checked: () => hitsOn },
    'combined.cutToBeat': { run: () => (beats.length ? setCutOpen(true) : setNote(NO_BEATS_REASON)) },
    'combined.assistNext': {
      run: () => {
        const next = nextSuggestion(cuts, open ? open.t : null)
        if (next) {
          setAssists({ cuts: true, open: next.t })
          scrubCombined(Math.max(0, next.t - 1))
        } else setNote(st.cuts ? 'No suggested cuts here.' : 'No suggested cuts: switch Cuts on to see them.')
      }
    },
    'combined.assistAccept': { run: () => (open ? accept(open) : setNote('Open a suggested cut first (Next suggested cut).')) },
    'combined.assistDismiss': { run: () => (open ? dismissSuggestion(open.t) : setNote('Open a suggested cut first (Next suggested cut).')) }
  })

  const summaryText = [
    st.cuts ? `${cuts.length} suggested ${cuts.length === 1 ? 'cut' : 'cuts'}` : '',
    st.coverage ? `Coverage ${Math.round(totalCoverage(coverage) * 100)}% · ${gapCount} ${gapCount === 1 ? 'gap' : 'gaps'}` : ''
  ]
    .filter(Boolean)
    .join(' · ')
  const controls = (
    <div className="mv-assist-bar" role="group" aria-label="Music Video assists" data-testid="mv-assist-bar">
      <Button kind="ghost" selected={st.energy} data-testid="mv-assist-energy" title="Show the song energy curve under the video tracks" onClick={() => setAssists({ energy: !st.energy })}>
        Energy
      </Button>
      <Button kind="ghost" selected={st.cuts} data-testid="mv-assist-cuts" title="Show suggested cuts on section changes and strong hits" onClick={() => setAssists({ cuts: !st.cuts, open: null })}>
        Cuts
      </Button>
      {st.cuts && (
        <Select
          label="Density"
          className="mv-assist-density"
          testId="mv-assist-density"
          title="How many cuts to suggest"
          value={st.density}
          options={CUT_DENSITIES.map((d) => ({ value: d, label: DENSITY_LABEL[d] }))}
          onChange={(density) => setAssists({ density, open: null })}
        />
      )}
      <Button kind="ghost" selected={st.coverage} data-testid="mv-assist-coverage" title="Show which parts of each song section still need footage" onClick={() => setAssists({ coverage: !st.coverage })}>
        Coverage
      </Button>
      <span className="muted small mv-assist-summary" data-testid="mv-assist-summary" title={summaryText || undefined}>
        {summaryText}
      </span>
      {st.cuts && st.dismissed.size > 0 && (
        <Button kind="ghost" data-testid="mv-assist-restore" title="Show the suggestions you dismissed again" onClick={restoreSuggestions}>
          Show dismissed ({st.dismissed.size})
        </Button>
      )}
      <CutToBeatControls value={cutSet} onChange={setCutSet} onRun={cutToBeatNow} disabled={beats.length === 0} open={cutOpen} setOpen={setCutOpen} />
      <HitsToggle />
      <TakesToggle />
      {note && (
        <span className="muted small mv-assist-note" role="status" data-testid="mv-assist-note" title={note}>
          {note}
        </span>
      )}
    </div>
  )
  const portal = barSlot ? createPortal(controls, barSlot) : null
  const ready = axisState.active && !!axisState.pps
  const x = (t: number): number => axis.toPx(t)
  const w = Math.max(0, size.w - labelW)
  // Energy: an area under the curve, about one point per 3 px (never finer than half a bin).
  const energyPath = (() => {
    if (!ready || !st.energy || !energy.length || w <= 0) return ''
    const t0 = Math.max(0, axis.fromPx(0))
    const t1 = Math.min(duration, axis.fromPx(w))
    if (!(t1 > t0)) return ''
    const step = Math.max(ENERGY_BIN_SEC / 2, (t1 - t0) / Math.max(1, w / 3))
    let d = `M${x(t0).toFixed(1)},${ENERGY_H}`
    for (let t = t0; t <= t1; t += step) d += ` L${x(t).toFixed(1)},${(ENERGY_H - (energy[Math.floor(t / ENERGY_BIN_SEC)] ?? 0) * (ENERGY_H - 2)).toFixed(1)}`
    return `${d} L${x(t1).toFixed(1)},${ENERGY_H} Z`
  })()

  return (
    <>
      <div ref={frame} className="mv-assist-frame" style={{ top: size.top, height: size.h || undefined }} data-testid="mv-assists">
        {ready && (
          <div className="mv-assist-clip" style={{ left: labelW }}>
            {st.coverage &&
              coverage.flatMap((c) =>
                c.gaps.map(([g0, g1]) => (
                  <div
                    key={`gap-${g0}`}
                    className="mv-gap"
                    data-testid="mv-gap"
                    style={{ left: x(g0), width: Math.max(2, x(g1) - x(g0)) }}
                    title={`${c.name}: no footage ${formatTime(g0)}–${formatTime(g1)} (${Math.round(c.covered * 100)}% of the section covered)`}
                  >
                    {/* A narrow piece (a gap split by a section boundary) keeps the label in its tooltip only. */}
                    {x(g1) - x(g0) >= 96 && <span className="mv-gap-label">Needs footage</span>}
                  </div>
                ))
              )}
            {st.coverage && (
              <div className="mv-coverage-strip" data-testid="mv-coverage-strip">
                {coverage.map((c) => (
                  <div key={`cov-${c.from}`} className={`mv-cov-seg${c.covered >= 0.999 ? ' is-full' : ''}`} style={{ left: x(c.from), width: Math.max(1, x(c.to) - x(c.from)) }} title={`${c.name}: ${Math.round(c.covered * 100)}% covered`}>
                    <span>{`${c.name} ${Math.round(c.covered * 100)}%`}</span>
                  </div>
                ))}
              </div>
            )}
            {energyPath && (
              <svg className="mv-energy" data-testid="mv-energy" width={w} height={ENERGY_H} aria-hidden="true">
                <path d={energyPath} />
              </svg>
            )}
            <HitsLane model={hits} x={x} top={st.coverage ? 14 : 0} />
            {st.cuts &&
              cuts.map((c) => (
                <div key={`cut-${c.t}`} className={`mv-ghost${open === c ? ' is-open' : ''}`} style={{ left: x(c.t) }}>
                  <Button
                    kind="ghost"
                    className="mv-ghost-chip"
                    data-testid="mv-ghost"
                    data-t={c.t}
                    aria-label={`Suggested cut at ${formatTime(c.t)}${c.bar ? `, bar ${c.bar}` : ''}`}
                    title={`Suggested cut (${c.reason === 'section' ? 'section change' : 'strong hit'}) at ${formatTime(c.t)}${c.bar ? ` · bar ${c.bar}` : ''}`}
                    onClick={() => setAssists({ open: open === c ? null : c.t })}
                  >
                    ✂
                  </Button>
                </div>
              ))}
          </div>
        )}
        {ready && <HitsControls model={hits} sections={sections} onNote={setNote} />}
        {ready && <TakesControls song={fine} songLength={sec ? songSeconds(sec) : 0} beats={beats} perBar={perBar} left={labelW + 8} raised={hitsOn} onNote={setNote} />}
        {ready && open && <SuggestionCard cut={open} left={labelW + x(open.t)} onAccept={() => accept(open)} onDismiss={() => dismissSuggestion(open.t)} onClose={() => setAssists({ open: null })} />}
      </div>
      {portal}
    </>
  )
}

const STEP_OPTIONS: { value: string; label: string }[] = [
  { value: '1', label: 'Every beat' },
  { value: '2', label: 'Every 2 beats' },
  { value: '4', label: 'Every 4 beats' },
  { value: 'bar', label: 'Every bar' }
]
/** How long an assists-bar note stays (ms). */
const NOTE_MS = 8000
const STRENGTH_OPTIONS = [
  { value: '1', label: 'All the way' },
  { value: '0.5', label: 'Halfway' },
  { value: '0.25', label: 'A quarter of the way' }
]
const TOLERANCE_OPTIONS = [
  { value: '0', label: 'No limit' },
  { value: '0.1', label: '0.1 s' },
  { value: '0.25', label: '0.25 s' },
  { value: '0.5', label: '0.5 s' }
]

/**
 * "Cut to beat": the bar button, Edit › Trim and Ctrl K open this dialog (where to snap to, how far, scope); Apply is one undo step.
 * A dialog, not a popover: the assists bar sits in the clipped mixer summary strip, where an anchored popover is dismissed by its own scroll-into-view.
 */
function CutToBeatControls({ value, onChange, onRun, disabled, open, setOpen }: { value: CutToBeatSettings; onChange: (v: CutToBeatSettings) => void; onRun: () => void; disabled: boolean; open: boolean; setOpen: (o: boolean) => void }): React.JSX.Element {
  return (
    <>
      <Button kind="ghost" data-testid="mv-cut-to-beat" disabled={disabled} title={disabled ? NO_BEATS_REASON : 'Move the cuts you already have onto the song beats'} onClick={() => setOpen(true)}>
        Cut to beat
      </Button>
      {open && (
        <Dialog
          title="Cut to beat"
          size="S"
          onClose={() => setOpen(false)}
          actions={
            <>
              <Button kind="secondary" data-testid="mv-cutbeat-cancel" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                kind="primary"
                data-primary
                data-testid="mv-cutbeat-apply"
                title="Move the cuts you already have onto the song beats; lengths stay the same (Ctrl+Z undoes it)"
                onClick={() => {
                  setOpen(false)
                  onRun()
                }}
              >
                Cut to beat
              </Button>
            </>
          }
        >
        <div className="mv-cutbeat" data-testid="mv-cut-to-beat-panel">
          <Select
            label="Snap to"
            testId="mv-cutbeat-step"
            value={String(value.step)}
            options={STEP_OPTIONS}
            onChange={(s) => onChange({ ...value, step: s === 'bar' ? 'bar' : (Number(s) as 1 | 2 | 4) })}
          />
          <Select label="How far" title="How far each cut moves toward the nearest beat" testId="mv-cutbeat-strength" value={String(value.strength)} options={STRENGTH_OPTIONS} onChange={(s) => onChange({ ...value, strength: Number(s) })} />
          <Select label="At most" testId="mv-cutbeat-tolerance" value={String(value.tolerance)} options={TOLERANCE_OPTIONS} onChange={(s) => onChange({ ...value, tolerance: Number(s) })} />
          <Select
            label="Scenes"
            testId="mv-cutbeat-scope"
            value={value.scope}
            options={[
              { value: 'all', label: 'All scenes' },
              { value: 'selection', label: 'Selected scenes' }
            ]}
            onChange={(scope) => onChange({ ...value, scope })}
          />
        </div>
        </Dialog>
      )}
    </>
  )
}

/** The open suggestion: Preview (playhead one second before it), Accept (Tab) = Split there, Dismiss (Esc). Focus starts on Accept. */
function SuggestionCard({ cut, left, onAccept, onDismiss, onClose }: { cut: SuggestedCut; left: number; onAccept: () => void; onDismiss: () => void; onClose: () => void }): React.JSX.Element {
  const acceptRef = useRef<HTMLButtonElement>(null)
  useEffect(() => acceptRef.current?.focus(), [cut.t])
  return (
    <div
      className="mv-cut-card"
      role="dialog"
      aria-label="Suggested cut"
      data-testid="mv-cut-card"
      style={{ left }}
      onKeyDown={(e) => {
        // Tab and Esc act only inside this card, so Tab keeps moving focus everywhere else in the app.
        if (e.key === 'Tab' && !e.shiftKey) {
          e.preventDefault()
          onAccept()
        } else if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          onDismiss()
        }
      }}
    >
      <div className="mv-cut-title">Suggested cut</div>
      <div className="small">
        {cut.reason === 'section' ? 'Section change' : 'Strong hit'} at {formatTime(cut.t)}
        {cut.bar ? ` · bar ${cut.bar}` : ''}
      </div>
      <div className="mv-cut-actions">
        <Button kind="ghost" data-testid="mv-cut-preview" title="Move the playhead to one second before this cut" onClick={() => scrubCombined(Math.max(0, cut.t - 1))}>
          ▶ Preview
        </Button>
        <Button ref={acceptRef} kind="primary" data-testid="mv-cut-accept" title="Split the clips at this point (Tab)" onClick={onAccept}>
          Accept (Tab)
        </Button>
        <Button kind="ghost" data-testid="mv-cut-dismiss" title="Hide this suggestion (Esc)" onClick={onDismiss}>
          Dismiss (Esc)
        </Button>
        <Button kind="ghost" aria-label="Close" title="Close" onClick={onClose}>
          ×
        </Button>
      </div>
    </div>
  )
}
