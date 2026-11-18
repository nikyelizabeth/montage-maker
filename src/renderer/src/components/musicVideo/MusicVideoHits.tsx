import React, { useMemo } from 'react'
import { formatTime } from '../../../../shared/timeline'
import { HIT_BIN_SEC, HIT_EFFECTS, HIT_EFFECT_LABEL, HIT_SENSITIVITIES, detectHits, hitKey, type HitEffect, type HitSensitivity, type MusicHit } from '../../store/musicVideo/cmWave2'
import { applyHits, restoreHits, setHits, toggleHit, useHits } from '../../store/musicVideo/hitState'
import type { SongSection } from '../../store/musicVideo/cmWave1'
import { Button, Select } from '../../ui'
import { useMvCommands } from './useMvCommands'

const SENS_LABEL: Record<HitSensitivity, string> = { low: 'Strong only', medium: 'Normal', high: 'Every hit' }
const EFFECT_TIP: Record<HitEffect, string> = {
  zoom: 'A short punch-in zoom on each hit',
  flash: 'A short flash to white on each hit',
  swell: 'A soft swell of the picture on each hit'
}

export interface HitsModel {
  hits: MusicHit[]
  /** Hits Apply would use: switched on and inside the chosen section. */
  active: MusicHit[]
  beatLen: number
}

/** CM-4 hits of the song (fine energy curve) plus the ones Apply would use. */
export function useHitsModel(energy: ArrayLike<number>, duration: number, beats: readonly number[], perBar: number, sections: readonly SongSection[]): HitsModel {
  const st = useHits()
  const hits = useMemo(
    () => (st.show ? detectHits({ energy, binSec: HIT_BIN_SEC, duration, beats, beatsPerBar: perBar, sensitivity: st.sensitivity }) : []),
    [st.show, energy, duration, beats, perBar, st.sensitivity]
  )
  const section = st.section === 'all' ? null : (sections.find((s) => hitKey(s.from) === st.section) ?? null)
  const active = hits.filter((h) => !st.skipped.has(hitKey(h.t)) && (!section || (h.t >= section.from && h.t < section.to)))
  const beatLen = beats.length > 1 ? (beats[beats.length - 1]! - beats[0]!) / (beats.length - 1) : 0
  return { hits, active, beatLen }
}

/** The Hits toggle for the Music Video assists bar (the bar has no room for more at 1366 px). */
export function HitsToggle(): React.JSX.Element {
  const st = useHits()
  return (
    <Button kind="ghost" selected={st.show} data-testid="mv-hits-toggle" title="Show the song's hits (kicks, snares, accents) as a lane over the video" onClick={() => setHits({ show: !st.show })}>
      Hits
    </Button>
  )
}

/** While the hits lane shows: a small toolbar at the bottom right of the video tracks with sensitivity, effect, where, Apply. */
export function HitsControls({ model, sections, onNote }: { model: HitsModel; sections: readonly SongSection[]; onNote: (s: string) => void }): React.JSX.Element | null {
  const st = useHits()
  // Ctrl K "Apply hit effects" runs this same Apply while the hits toolbar shows (M4).
  useMvCommands(st.show, { 'combined.hitsApply': { run: () => (model.active.length ? apply() : onNote('No hits are on here. Switch some hits on first.')) } })
  if (!st.show) return null
  function apply(): void {
    const r = applyHits(
      model.active.map((h) => h.t),
      st.effect,
      model.beatLen
    )
    onNote(
      r.applied
        ? `${HIT_EFFECT_LABEL[st.effect]} on ${r.applied} ${r.applied === 1 ? 'hit' : 'hits'}${r.replaced ? ` · ${r.replaced} ${r.replaced === 1 ? 'transition' : 'transitions'} replaced` : ''}${r.skipped ? ` · ${r.skipped} without footage or locked skipped` : ''}`
        : 'No footage under these hits. Add footage there first.'
    )
  }
  return (
    <div className="mv-hits-tools" role="group" aria-label="Hit effects" data-testid="mv-hits-tools">
      <span className="mv-cut-title">Hits {model.hits.length}</span>
      <Select
        label="Hits to find"
        className="mv-assist-density"
        testId="mv-hits-sensitivity"
        title="How many hits to find"
        value={st.sensitivity}
        options={HIT_SENSITIVITIES.map((s) => ({ value: s, label: SENS_LABEL[s] }))}
        onChange={(sensitivity) => setHits({ sensitivity })}
      />
      <Select
        label="Effect"
        className="mv-assist-density"
        testId="mv-hits-effect"
        title={EFFECT_TIP[st.effect]}
        value={st.effect}
        options={HIT_EFFECTS.map((e) => ({ value: e, label: HIT_EFFECT_LABEL[e] }))}
        onChange={(effect) => setHits({ effect })}
      />
      <Select
        label="Where"
        className="mv-assist-density"
        testId="mv-hits-where"
        title="Which part of the song Apply covers"
        value={st.section}
        options={[{ value: 'all', label: 'Whole song' }, ...sections.map((s) => ({ value: hitKey(s.from), label: s.name }))]}
        onChange={(section) => setHits({ section })}
      />
      <Button
        kind="primary"
        data-testid="mv-hits-apply"
        disabled={!model.active.length}
        title={`Put the ${HIT_EFFECT_LABEL[st.effect].toLowerCase()} effect on the picture at each hit that is on (one undo step)`}
        onClick={apply}
      >
        Apply ({model.active.length})
      </Button>
      {st.skipped.size > 0 && (
        <Button kind="ghost" data-testid="mv-hits-restore" title="Switch every hit back on" onClick={restoreHits}>
          All on
        </Button>
      )}
    </div>
  )
}

/**
 * The hits lane at the top of the video tracks (under the coverage strip, clear of the toolbar at the bottom right): one
 * mark per hit, height by strength; click switches a hit off or on.
 */
export function HitsLane({ model, x, top }: { model: HitsModel; x: (t: number) => number; top: number }): React.JSX.Element | null {
  const st = useHits()
  if (!st.show) return null
  const inSection = new Set(model.active.map((h) => hitKey(h.t)))
  return (
    <div className="mv-hits-lane" style={{ top }} data-testid="mv-hits-lane" role="group" aria-label={`Song hits: ${model.hits.length}`}>
      {model.hits.map((h) => {
        const k = hitKey(h.t)
        const off = st.skipped.has(k)
        const where = `${formatTime(h.t)}${h.bar ? ` · bar ${h.bar} beat ${h.beat}` : ''}`
        return (
          <Button
            key={k}
            kind="ghost"
            className={`mv-hit${off ? ' is-off' : ''}${!off && !inSection.has(k) ? ' is-outside' : ''}`}
            style={{ left: x(h.t) - 4, ['--mv-hit-h' as string]: `${Math.round(6 + h.strength * 14)}px` }}
            data-testid="mv-hit"
            data-t={h.t}
            selected={!off}
            aria-label={`Hit at ${where}`}
            title={`Hit at ${where} (${off ? 'off — click to switch on' : 'click to switch off'})`}
            onClick={() => toggleHit(h.t)}
          />
        )
      })}
    </div>
  )
}
