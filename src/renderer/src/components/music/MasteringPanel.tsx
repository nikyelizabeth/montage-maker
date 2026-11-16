import { useEffect, useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { MAX_GAIN_DB, MIN_GAIN_DB } from '../../../../shared/music/model'
import { dbLabel, parseDbInput } from '../../../../shared/musicUi'
import { Button, SegmentedControl, Switch, TextField } from '../../ui'
import { InfoTip } from '../InfoTip'
import { musicCommand } from '../../store/musicEdits'
import { registerCommands } from '../../store/commands'
import { onAudioMeters } from '../../store/viewUi'
import { LevelMeter } from './Strip'
import { MasteringScopes } from './meterScopesView'
import { setMasterAnalysis } from '../../store/meterTap'
import { InsertStrip, openStripSlots } from './InsertStrip'
import { ReferenceMatchPanel } from './referenceMatchPanel'
import {
  EMPTY_MASTERING_METERS,
  formatLufs,
  formatPeakDb,
  masteringMetersFromEvent,
  type MasteringMeterSnapshot
} from './masteringMeters'
import {
  INITIAL_MASTERING_REFERENCE,
  matchStatusText,
  referenceMatchGainDb,
  setListenSide,
  setMatchLoudness,
  setMixLufs,
  setReferenceLufs,
  toggleListenSide,
  toggleMatchLoudness,
  type MasteringReferenceState
} from './masteringReference'

const clampDb = (db: number): number => Math.max(MIN_GAIN_DB, Math.min(MAX_GAIN_DB, db))

const SIDE_ITEMS = [
  { id: 'mix', label: 'Mix', title: 'Listen to the project master bus', testId: 'mastering-side-mix' },
  { id: 'reference', label: 'Reference', title: 'Compare against a reference level (playback path still unfinished)', testId: 'mastering-side-ref' }
]

/**
 * Mastering chain panel (R12b-master-ui): master inserts (order/bypass via InsertStrip),
 * gain staging (setMaster, one undo step), live peak meters, and reference A/B with
 * loudness-match toggle. Unfinished assistant DSP (style / Create master) stays dark.
 * Mounted under Mixer › Tools; never changes an export by itself.
 */
export function MasteringPanel({ section }: { section: MusicSection }): React.JSX.Element {
  const [meters, setMeters] = useState<MasteringMeterSnapshot>(EMPTY_MASTERING_METERS)
  const [refState, setRefState] = useState<MasteringReferenceState>(INITIAL_MASTERING_REFERENCE)
  const [gainDraft, setGainDraft] = useState<string | null>(null)
  const gainDb = section.master.gainDb

  useEffect(() => onAudioMeters((m) => setMeters(masteringMetersFromEvent(m))), [])

  // Master loudness + scopes analysis: off until asked for; switched off again when the panel goes away.
  const [tapError, setTapError] = useState<string | null>(null)
  const [tapOn, setTapOn] = useState(false)
  const setTap = async (on: boolean): Promise<void> => {
    const r = await setMasterAnalysis(on)
    setTapError(r.ok ? null : r.error)
    if (!r.ok) return
    setTapOn(on)
    setMeters((m) => ({ ...m, loudness: on ? r.loudness : null }))
  }
  useEffect(() => () => void setMasterAnalysis(false), [])

  useEffect(
    () =>
      registerCommands({
        'music.masteringPanel': {
          run: () => {
            const tools = document.querySelector<HTMLDetailsElement>('[data-testid="mixer-tools"]')
            if (tools) tools.open = true
            document.querySelector<HTMLElement>('[data-testid="mastering-panel"]')?.scrollIntoView({ block: 'nearest' })
          }
        },
        'music.masteringReferenceAB': { run: () => setRefState((s) => toggleListenSide(s)) },
        'music.masteringLoudnessMatch': { run: () => setRefState((s) => toggleMatchLoudness(s)) },
        'music.editMasterEffects': {
          run: () => openStripSlots('@master')
        }
      }),
    []
  )

  // Hold the latest live integrated reading into the mix LUFS slot used by match math.
  const holdMix = (): void => {
    const v = meters.loudness?.integrated ?? null
    setRefState((s) => setMixLufs(s, v))
  }
  const holdAsReference = (): void => {
    const v = meters.loudness?.integrated ?? refState.mixLufs
    setRefState((s) => setReferenceLufs(s, v))
  }

  const matchGain = referenceMatchGainDb(refState)
  const peakDb = meters.peakDb
  const integrated = meters.loudness?.integrated ?? null
  const truePeak = meters.loudness
    ? Math.max(meters.loudness.truePeakL ?? -Infinity, meters.loudness.truePeakR ?? -Infinity)
    : -Infinity

  const applyGain = (raw: string): boolean => {
    const v = parseDbInput(raw)
    if (v === null) return false
    musicCommand({ op: 'setMaster', gainDb: clampDb(v) })
    setGainDraft(null)
    return true
  }

  return (
    <section className="mixer-monitor" data-testid="mastering-panel" role="group" aria-label="Mastering">
      <h4 className="mx-name">
        Mastering
        <InfoTip topic="Mastering panel">
          Master bus inserts, gain and a loudness-matched reference compare. Changes to inserts and master gain are undoable project edits; the A/B match gain is monitoring-only and never part of an export.
        </InfoTip>
      </h4>

      <div className="monitor-speakers" data-testid="mastering-chain" role="group" aria-label="Master chain">
        <h5 className="mx-cap monitor-box-head">Master chain</h5>
        <p className="muted small">Order, bypass and parameters use the same undoable insert commands as the Master strip.</p>
        <InsertStrip target="@master" name="Master" inserts={section.master.inserts} sampleRate={section.sampleRate} />
        <Button data-testid="mastering-open-effects" onClick={() => openStripSlots('@master')}>
          Effects on Master…
        </Button>
      </div>

      <div className="monitor-speakers" data-testid="mastering-gain" role="group" aria-label="Gain staging">
        <h5 className="mx-cap monitor-box-head">Gain staging</h5>
        <TextField
          label="Master volume"
          value={gainDraft ?? dbLabel(gainDb)}
          data-testid="mastering-gain-input"
          hint="dB such as -6 or +3, or -inf. Enter applies (one undo step)."
          onChange={(v) => setGainDraft(v)}
          onBlur={(e) => {
            if (!applyGain(e.currentTarget.value)) setGainDraft(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              if (!applyGain(e.currentTarget.value)) setGainDraft(e.currentTarget.value)
            } else if (e.key === 'Escape') {
              setGainDraft(null)
            }
          }}
        />
        <p className="muted small" data-testid="mastering-gain-readout">
          {dbLabel(gainDb)} dB
        </p>
      </div>

      <div className="monitor-speakers" data-testid="mastering-meters" role="group" aria-label="Monitor levels">
        <h5 className="mx-cap monitor-box-head">Monitor levels</h5>
        <div className="mu-fader-row">
          <LevelMeter kind="peak" db={peakDb > -Infinity ? peakDb : -60} label="Master peak" vertical />
          <LevelMeter
            kind="lufs"
            db={integrated !== null ? Math.max(-60, Math.min(0, integrated)) : -60}
            label="Master loudness"
            vertical
          />
        </div>
        <p className="muted small" data-testid="mastering-peak-text">
          Peak {formatPeakDb(peakDb)}
          {meters.loudness
            ? ` · Integrated ${formatLufs(integrated)} · True peak ${formatPeakDb(truePeak)}`
            : ' · Loudness — (turn on Loudness and scopes below)'}
        </p>
        <Button data-testid="mastering-hold-mix" disabled={integrated === null} onClick={holdMix} title="Store the live integrated loudness as the mix level for matching">
          Hold mix LUFS
        </Button>
      </div>

      <MasteringScopes scopes={meters.loudness?.scopes ?? null} on={tapOn} onToggle={(on) => void setTap(on)} error={tapError} />

      <div className="monitor-speakers" data-testid="mastering-reference" role="group" aria-label="Reference A/B">
        <h5 className="mx-cap monitor-box-head">Reference A/B</h5>
        <SegmentedControl
          label="Listen"
          items={SIDE_ITEMS}
          value={refState.side}
          onChange={(id) => setRefState((s) => setListenSide(s, id === 'reference' ? 'reference' : 'mix'))}
        />
        <Switch
          label="Match loudness"
          checked={refState.matchLoudness}
          testId="mastering-match"
          title="Gain the reference so its integrated loudness matches the mix (monitoring only)"
          onChange={(on) => setRefState((s) => setMatchLoudness(s, on))}
        />
        <p className="muted small" data-testid="mastering-match-status" role="status">
          {matchStatusText(refState)}
          {matchGain !== null && refState.matchLoudness && refState.side === 'reference'
            ? ` Applied ${matchGain >= 0 ? '+' : ''}${matchGain.toFixed(1)} dB.`
            : ''}
        </p>
        <p className="muted small" data-testid="mastering-lufs-slots">
          Mix {formatLufs(refState.mixLufs)} · Reference {formatLufs(refState.referenceLufs)}
        </p>
        <Button data-testid="mastering-hold-ref" onClick={holdAsReference} title="Store the current mix LUFS (or live reading) as the reference level">
          Hold as reference LUFS
        </Button>
        <output className="muted small" data-testid="mastering-ref-playback-dark" aria-live="polite">
          Reference media playback — not ready (level match works; file/track audition stays dark).
        </output>
      </div>

      <ReferenceMatchPanel section={section} loudness={meters.loudness} analysisOn={tapOn} onAnalysis={(on) => void setTap(on)} />

      <div className="monitor-speakers" data-testid="mastering-assistant-dark" role="group" aria-label="Master assistant (unfinished)">
        <h5 className="mx-cap monitor-box-head">Master assistant</h5>
        <p className="muted small">Style and one-click Create master stay unfinished — DSP and on-device assistant are not wired.</p>
        <Button disabled data-testid="mastering-style-warm" title="Not ready">
          Warm
        </Button>
        <Button disabled data-testid="mastering-style-balanced" title="Not ready">
          Balanced
        </Button>
        <Button disabled data-testid="mastering-style-open" title="Not ready">
          Open
        </Button>
        <Button disabled data-testid="mastering-create" title="Not ready">
          Create master
        </Button>
      </div>
    </section>
  )
}
