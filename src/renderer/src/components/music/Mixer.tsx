import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { MusicSection } from '../../../../shared/music/model'
import { TrackNotesButton } from '../notes/TrackNotesButton'
import type { MusicInsert } from '../../../../shared/audioInserts'
import { INSTRUMENT_HOST_TRACK_TYPES, MASTER_OUTPUT, MAX_GAIN_DB, MIN_GAIN_DB, OUTPUT_TARGET_TYPES, SEND_TRACK_TYPES } from '../../../../shared/music/model'
import { Button, IconButton, Select } from '../../ui'
import {
  closeMixerTools,
  dockMixerTools,
  openMixerTools,
  resetMixerToolsFloat,
  setMixerToolsFloat,
  undockMixerTools
} from '../../../../shared/music/mixerTools'
import { FloatingPanel, type FloatHandleProps } from '../../ui/FloatingPanel'
import { getMixerTools, setMixerTools, useMixerTools } from '../../store/mixerTools'
import './mixer.css'
import { DetailsMenu } from '../../ui/DetailsMenu'
import { TrackPresetDialog } from './TrackPresetDialog'
import { InfoTip } from '../InfoTip'
import { DEFAULT_PAN_LAW_DB, PAN_LAWS_DB } from '../../../../shared/audioGraph'
import { stripArm } from '../../../../shared/music/recording'
import { armSafeReasonLabel, RECORD_SAFE_LABS_ID } from '../../../../shared/music/recordSafe'
import { recTrackArmPayload } from '../../store/musicRecord'
import { labsFlagEnabled } from '../LabsSettingsSection'
import { useRecStrips } from '../../store/recStrips'
import { isViewWindow } from '../../store/project'
import { onAudioMeters } from '../../store/viewUi'
import { dbLabel, panLabel, parseDbInput, parsePanInput, trackPalette, TRACK_ICONS, trackIconGlyph } from '../../../../shared/musicUi'
import { groupGains } from '../../../../shared/mixerFeel'
import { sendBars, sendSlots, stripHiddenReason, stripSummary } from '../../../../shared/mixerView'
import { FADER_HEIGHT_MAX, FADER_HEIGHT_MIN, FADER_HEIGHT_STEP, wholeStripsWidth } from '../../../../shared/mixerView'
import { pruneMixerView, setMixerFaderHeight, setMixerWide, showAllStrips, toggleStripFolded, toggleStripHidden, toggleStripPinned, setFaderTop, useFaderTop, useMixerView, usePinnedStrips } from '../../store/mixerView'
import { musicCommand } from '../../store/musicEdits'
import { eqBypassSelectedCommand, invertPolarityCommand, resetFadersCommand } from './mixerStripCommands'
import { StripEqSection, StripSectionBlock, setAllStripSections } from './stripSections'
import { gatePosition } from './stripSectionsModel'
import { requestRemoveTrack } from '../../store/musicRemoveTrack'
import { RemoveTrackDialog } from './RemoveTrackDialog'
import { registerCommands, runCommand } from '../../store/commands'
import { unfreezeCommands } from '../../../../shared/music/derivedAudio'
import { pickStrip, revealStrip, useMixerSelection } from '../../store/mixerSelection'
import { MixerChannelSearch, MixerNavSidebar, MixerOverview, focusChannelSearch, mixerNavState, pruneMixerNav, setChannelNavOpen, setChannelQuery, useChannelHistory, useMixerNav, type NavChannel } from './mixerNav'
import { channelMatches } from './mixerNavModel'
import { resetStripClip, useStripGr, useStripLevel } from '../../store/trackMeters'
import { directFeederCount } from './routingGraphModel'
import { MasterExtraMeters, StripExtraMeters } from './stripExtraMetersView'
import { RecordInputs } from './RecordInputs'
import { MidiLearnDialog } from './MidiLearnDialog'
import { TunerPanel } from './TunerPanel'
import { MonitorPanel } from './MonitorPanel'
import { MonitorBar } from './MonitorBar'
import { MasteringPanel } from './MasteringPanel'
import { MeterOptionsPanel } from './meterScopesView'
import { useBridgeLevel, useMeterBridge } from './meterOptions'
import { meterReadout } from '../../../../shared/meterBridge'
import { MetronomePanel } from './MetronomePanel'
import { Fader, LevelMeter, PanKnob, TrimKnob } from './Strip'
import { MixerVcaStrips, VcaMemberChip } from './mixerVca'
import { SnapshotMenu, SnapshotPills, StripSnapshotAb } from './snapshotPanel'
import { ConsolePanel, ConsoleSwitcher, MixFocusBanner, useConsoleCommands, useMixerConsole } from './mixerConsole'
import { useMixerFill, useMixerFillCommands, useMixerFillTop } from './mixerStereoFocus'
import { useReferenceCompareCommand } from './mixerReference'
import { consoleLayout } from './mixerConsoleModel'
import { MixerCustomizePanel, MixerMoreMenu } from './mixerCustomize'
import { MixerLoudnessBlock, MixerViewsMenu } from './mixerViews'
import { RoutingPanel, useStripRouteRole } from './mixerRouting'
import { FolderStrip, GroupBadges, GroupsPanel, useFolderCommands } from './mixerFolders'
import { abToggleCommand } from '../../../../shared/music/mixerSnapshot'
import { ModulationDialog } from './modulationPanel'
import { readExprBindings, setExprBindings } from '../../../../shared/expressions/wiring'
import { addVcaCommand, readVcas, vcaTrackIds } from '../../../../shared/music/vca'
import { addMacroCommand, readMacros } from '../../../../shared/music/macros'
import { trackSlotVar } from '../../../../shared/timelineVisuals'
import { pluginChips, pluginSlotsAvailable, setPluginsDialog, startSlotNotices, useChainRuntime, useInstalledPlugins, usePluginsDialog, type ChipStatus } from '../../store/plugins'
import { PluginSlotsDialog } from './PluginSlotsDialog'
import { openStripSlots, StripChips, StripSlotsDialog, useStripSlots } from './InsertStrip'
import { StripSendRows, sendRowsView } from './mixerSends'
import { pluginTarget } from '../../store/musicTrackCommands'
import { Badge } from '../../ui/Display'
import { sectionHasPluginSlots } from '../../../../shared/plugins/pluginState'
import { cpuPercent, latencyMs, pdcTotalSpoken, pdcTotalText, stripPerf, stripPerfSpoken, stripPerfText, type PdcNotice, type SlotLoad } from '../../../../shared/music/pdcDisplay'
import { usePdc } from '../../store/pdc'
import { laneRelease, laneValue } from '../../store/automationControl'
import { AutomationModeButton } from './AutomationLane'
import { MemoryLocationsPanel } from './MemoryLocationsPanel'

/** DAW-E3a2: hosted plugin slots need the editor's plugin bridge (Music Studio; main refuses everything else). */
const musicPluginsOn = pluginSlotsAvailable()

/**
 * Mixer of the Music Studio (DAW-B9c), docked inside the Music workspace: one strip per audio track (fader, pan, mute, solo) and
 * the master strip. Faders and pan change locally while dragged and are committed as ONE `setTrack` / `setMaster` command when the
 * gesture ends (pointer up, key up), so Undo is one step per gesture, not per event. The engine reports only the output peak, so the
 * master strip carries the meter (with peak hold); track strips show no meter rather than a made-up one. Stereo for now.
 */
const clampDb = (db: number): number => Math.max(MIN_GAIN_DB, Math.min(MAX_GAIN_DB, db))
const toDb = (peak: number): number => (peak > 0.00001 ? 20 * Math.log10(peak) : -Infinity)
const HOLD_MS = 1500

/** A value shown while it is being dragged and committed once at the end of the gesture. */
function useGesture<T>(value: T, commit: (v: T) => void): [T, (v: T) => void, () => void] {
  const [local, setLocal] = useState<T | null>(null)
  const pending = useRef<T | null>(null)
  return [
    local ?? value,
    (v) => {
      pending.current = v
      setLocal(v)
    },
    () => {
      const v = pending.current
      pending.current = null
      setLocal(null)
      if (v !== null && v !== value) commit(v)
    }
  ]
}

/**
 * Shows a value; click or Enter opens a text box to type an exact value. Enter applies (`onApply` returns false for text that is not
 * a number, which keeps the box open and flags it), Escape or leaving the box cancels. Apply is one command, so one undo step.
 */
function ValueEntry({ text, label, hint, onApply, testId }: { text: string; label: string; hint: string; onApply: (raw: string) => boolean; testId: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [bad, setBad] = useState(false)
  if (!open) {
    return (
      <button type="button" className="mu-readout mx-value" data-testid={testId} title={`${label}: ${text}. Click or press Enter to type an exact value (${hint})`} aria-label={`${label}: ${text}. Type an exact value`} onClick={() => setOpen(true)}>
        {text}
      </button>
    )
  }
  return (
    <input
      className={`mx-value-edit${bad ? ' bad' : ''}`}
      data-testid={`${testId}-input`}
      autoFocus
      defaultValue={text.replace(/^Trim /, '').replace(/ dB$/, '')}
      aria-label={`Type ${label}`}
      aria-invalid={bad}
      title={hint}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={() => { setOpen(false); setBad(false) }}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Escape') { e.preventDefault(); setOpen(false); setBad(false) }
        else if (e.key === 'Enter') {
          e.preventDefault()
          if (onApply(e.currentTarget.value)) { setOpen(false); setBad(false) } else setBad(true)
        }
      }}
    />
  )
}

function MixerMeter({ label }: { label: string }): React.JSX.Element {
  const [peak, setPeak] = useState(0)
  const [hold, setHold] = useState<{ db: number; at: number }>({ db: -Infinity, at: 0 })
  useEffect(
    () =>
      onAudioMeters((m) => {
        const p = Number((m as { outputPeak?: number }).outputPeak) || 0
        const db = toDb(p)
        const now = Date.now()
        setPeak(p)
        setHold((h) => (db >= h.db || now - h.at > HOLD_MS ? { db, at: now } : h))
      }),
    []
  )
  return (
    // Same meter column as the track strips (groove + unlit scale, clip-latch row kept as space) so Master reads as one of them.
    <div className="mx-meters mx-master-meters" data-testid="mixer-master-meter" data-peak={peak.toFixed(4)}>
      <LevelMeter kind="peak" db={toDb(peak)} hold={hold.db} label={label} vertical />
      <span className="mx-clip mx-ghost" aria-hidden="true" />
    </div>
  )
}

/** Invisible stand-in for the strip M / S row, so cards without it (Master, the docked row labels) keep the same row heights and
 *  their dB rows line up with the strips'. Hidden from assistive tech and never focusable (visibility: hidden). */
function GhostToggles(): React.JSX.Element {
  return (
    <div className="mu-toggles mx-ghost" aria-hidden="true">
      <Button className="mu-toggle" tabIndex={-1}>M</Button>
    </div>
  )
}

/** Docked mixer (MainV3): the row names at the left of the narrow strips; labels only, on the same rows as the strip controls. */
function RowLabels(): React.JSX.Element {
  return (
    <div className="mx-strip mx-rowlabels" data-testid="mixer-row-labels" aria-hidden="true">
      <div className="mx-top" />
      <h4 className="mx-name">{' '}</h4>
      <ul className="mx-chips">
        <li className="mx-chip mx-chip-none mx-rowlabel" data-row="effects">Effects</li>
        <li className="mx-chip mx-chip-none" />
        <li className="mx-chip mx-chip-none" />
      </ul>
      <div className="mx-sendbars"><span className="mx-cap mx-rowlabel" data-row="sends">Sends</span></div>
      <div className="mx-knob-space mx-rowlabel" data-row="pan">Pan</div>
      <div className="mx-xmeters mx-xmeters-label" aria-hidden="true"><span className="mx-xmeter-lab">GR / W / Ph</span></div>
      <div className="mu-fader-row" />
      <span className="mu-readout mx-value mx-ghost">0.0 dB</span>
      <GhostToggles />
      <div className="mx-menu mx-ghost"><span className="mx-menu-sum">⋯</span></div>
      <p className="mx-out mx-rowlabel" data-row="out">Out</p>
    </div>
  )
}

/** DAW-C7: the label of a non-audio track kind (audio tracks show no label). */
const TYPE_LABEL: Record<string, string> = { folder: 'Folder', bus: 'Group', aux: 'Return', midi: 'MIDI', instrument: 'Instrument', drum: 'Drums' }
/** Tracks that get a full fader strip. DAW-D18b: MIDI/instrument/drum tracks too (no record arm, no trim, no routing). */
const FADER_STRIP_TYPES: readonly string[] = ['audio', 'bus', 'aux', ...INSTRUMENT_HOST_TRACK_TYPES]

/**
 * DAW-CARRY-2b: routing of one strip: where it plays to (master, a group or a return), polarity, and sends to returns.
 * Each change is one `setOutput` / `setTrack` / `setSend` / `removeSend` command (one undo step); a refusal (a loop) is shown.
 */
function RoutingControls({ section, track, invert }: { section: MusicSection; track: MusicSection['tracks'][number]; invert?: React.ReactNode }): React.JSX.Element {
  const [why, setWhy] = useState<string | null>(null)
  const run = (cmd: Parameters<typeof musicCommand>[0]): void => setWhy(musicCommand(cmd))
  const targets = section.tracks.filter((x) => x.id !== track.id && OUTPUT_TARGET_TYPES.includes(x.type))
  const returns = section.tracks.filter((x) => x.type === 'aux')
  const sends = track.sends ?? []
  const canSend = SEND_TRACK_TYPES.includes(track.type)
  return (
    <div className="mx-routing" data-testid="mixer-routing" role="group" aria-label={`${track.name} routing`}>
      <label className="small">
        Output
        <select data-testid="mixer-output" value={track.output?.to ?? MASTER_OUTPUT} aria-label={`Output of ${track.name}`} onChange={(e) => run({ op: 'setOutput', id: track.id, to: e.target.value })}>
          <option value={MASTER_OUTPUT}>Master</option>
          {targets.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      {/* MIX-v3: polarity (Ø) is on the strip face (StripInputRow) on wide strips; FIX-MIX-v3 M2: narrow / docked strips have no
          face row, so their one Ø is here. Never both. */}
      {invert}
      {/* MX-5: send levels, pre/post and adding a send live in the strip's effects dialog (one editor for sends). */}
      {canSend ? (
        <Button data-testid="mixer-open-sends" title={returns.length ? `Send levels of ${track.name}` : 'Add a return first (Add return under the mixer)'} onClick={() => openStripSlots(track.id, sends[0] ? { send: sends[0].id } : null)}>
          {sends.length ? `Sends (${sends.length})…` : 'Sends…'}
        </Button>
      ) : null}
      {why ? (
        <p className="muted small" role="status" data-testid="mixer-routing-refused">
          {why}
        </p>
      ) : null}
    </div>
  )
}

/**
 * MX-1: level of one strip (post-fader, or pre-fader when chosen in Meter options), from the audio thread's per-block reports. Left and right peak bars share one peak hold, the
 * RMS bar is the louder channel, and the CLIP latch (a sample at or above 0 dBFS) stays lit until it is clicked.
 */
function StripMeters({ id, name }: { id: string; name: string }): React.JSX.Element {
  const lv = useStripLevel(id)
  // Real insert GR only (null while meters.gr is absent) — never show a invented 0 dB reading.
  const grDb = useStripGr(id)
  // Meter options (Tools › Meters): which bars, how fast they fall, how long the hold stays. Display only.
  const opts = useMeterBridge()
  const b = useBridgeLevel(lv, opts)
  const hold = opts.hold === 'off' ? undefined : b.holdDb
  // The numeric peak follows the tap; CLIP and max stay post-fader (what leaves the strip).
  const preTap = opts.tap === 'pre' && lv.pre !== null
  const peakReadDb = preTap ? Math.max(b.peakDbL, b.peakDbR) : lv.hold.db
  return (
    <div className="mx-meters" data-testid="mixer-strip-meters" data-mode={opts.mode} data-tap={preTap ? 'pre' : 'post'} data-pre-peak-l={lv.pre ? lv.pre.peakDbL.toFixed(2) : ''} data-peak-l={lv.peakDbL.toFixed(2)} data-peak-r={lv.peakDbR.toFixed(2)} data-rms={lv.rmsDb.toFixed(2)} data-shown-l={b.peakDbL.toFixed(2)} data-avg={b.avgDb.toFixed(2)} data-hold={hold === undefined ? 'off' : hold.toFixed(2)} data-gr={grDb === null ? '' : grDb.toFixed(2)} data-clip={lv.clip}>
      {b.showPeak ? <LevelMeter kind="peak" db={b.peakDbL} hold={hold} label={`${name} left`} vertical /> : null}
      {b.showPeak ? <LevelMeter kind="peak" db={b.peakDbR} hold={hold} label={`${name} right`} vertical /> : null}
      {b.average ? <LevelMeter kind="rms" db={b.avgDb} hold={b.showPeak ? undefined : hold} label={b.average === 'rms' ? name : `${name} ${meterReadout(opts.mode, b.avgDb)}`} vertical /> : null}
      {grDb !== null ? <LevelMeter kind="gr" db={grDb} label={name} vertical /> : <span className="mu-meter v k-gr mx-gr-empty" data-testid="mixer-gr-empty" aria-label={`${name} gain reduction`} title="No live gain-reduction reading">—</span>}
      <button type="button" className={`mx-clip${lv.clip ? ' on' : ''}`} data-testid="mixer-clip" aria-pressed={lv.clip} aria-label={`Clip indicator of ${name}: ${lv.clips} clip${lv.clips === 1 ? '' : 's'}${lv.clip ? ', click to reset' : ''}`} title={lv.clip ? 'Clipped. Click to reset the clip indicator, the clip count, the max peak and the peak hold' : 'No clipping. Click to reset the clip count, the max peak and the peak hold'} onClick={() => resetStripClip(id)}>
        {lv.clip ? 'CLIP' : 'OK'}
        {lv.clips > 0 ? ` ×${lv.clips}` : ''}
      </button>
      <output className="mu-readout" data-testid="mixer-max-readout" aria-label={`${name} max peak`} aria-live="off">
        {`max ${lv.maxDb > -Infinity ? dbLabel(lv.maxDb) : '-inf'} dB`}
      </output>
      <output className="mu-readout" data-testid="mixer-peak-readout" aria-live="off">
        {b.showPeak ? (peakReadDb > -Infinity ? `${dbLabel(peakReadDb)} dB` : '-inf dB') : meterReadout(opts.mode, b.avgDb)}
      </output>
      {/* MX-1b: clip warnings are announced once per new clip, not on every report */}
      <span className="sr-only" role="status" data-testid="mixer-clip-live">{lv.clips > 0 ? `${name} clipped, ${lv.clips} time${lv.clips === 1 ? '' : 's'}` : ''}</span>
    </div>
  )
}

/** "-12.1" / "+0.4" / "-inf" for the compact Pk / RMS row (unit named by the row's title). */
export const pkRmsText = (db: number): string => (Number.isFinite(db) && db > -120 ? dbLabel(db) : '-inf')

/**
 * MIX-v3-meters-loudness (MixerV3.png): the visible Pk / RMS row under the meters. Pk is the strip's post-fader peak hold (the
 * clip latch resets it), RMS the louder channel's RMS, both from the engine's per-block reports. The full spoken readouts stay
 * in StripMeters; this row is a visual summary only (hidden from assistive tech, hidden on docked strips by CSS).
 */
function StripPkRms({ id }: { id: string }): React.JSX.Element {
  const lv = useStripLevel(id)
  return (
    <div className="mx-pkrms" data-testid="mixer-pkrms" aria-hidden="true" title="Pk: peak hold (dBFS, reset with the clip bar) · RMS: average level (dBFS)">
      <span className="mx-pkrms-pk">Pk {pkRmsText(lv.hold.db)}</span>
      <span className="mx-pkrms-rms">RMS {pkRmsText(lv.rmsDb)}</span>
    </div>
  )
}

/** Master's Pk / RMS row: Pk is the master output peak hold; the engine reports no master RMS, so RMS shows "—" (never invented). */
function MasterPkRms(): React.JSX.Element {
  const [hold, setHold] = useState<{ db: number; at: number }>({ db: -Infinity, at: 0 })
  useEffect(
    () =>
      onAudioMeters((m) => {
        const db = toDb(Number((m as { outputPeak?: number }).outputPeak) || 0)
        const now = Date.now()
        setHold((h) => (db >= h.db || now - h.at > HOLD_MS ? { db, at: now } : h))
      }),
    []
  )
  return (
    <div className="mx-pkrms" data-testid="mixer-master-pkrms" aria-hidden="true" title="Pk: master output peak hold (dBFS) · RMS: not reported for the master; see the LUFS card">
      <span className="mx-pkrms-pk">Pk {pkRmsText(hold.db)}</span>
      <span className="mx-pkrms-rms">RMS —</span>
    </div>
  )
}

interface FaderGesture { starts: Record<string, number>; latest: Record<string, number> }

type MixTrack = MusicSection['tracks'][number]
type MixArm = NonNullable<ReturnType<typeof stripArm>>

/** Labs + live rec status: strip reason / arm title when the track is armed and waiting below the threshold. */
export function waitingForSignalArmReason(labsOn: boolean, waitingForSignal: boolean | undefined): string | null {
  return labsOn === true && waitingForSignal === true ? 'Waiting for signal' : null
}

/** The record-arm button: on the M / S / R row of the full Mix view, inside the strip menu of the docked mixer. */
function ArmButton({ track, ordinal, arm, onWhy }: { track: MixTrack; ordinal: number; arm: MixArm; onWhy: (why: string | null) => void }): React.JSX.Element {
  return (
    <Button
      className="mu-toggle t-arm"
      selected={!!arm.armed}
      tone="danger"
      data-testid="mixer-arm"
      aria-label={`Record arm ${track.name}`}
      title={track.locked ? `${track.name} is locked. Unlock the strip to arm it.` : arm.enabled ? 'Record arm' : (arm.reason ?? 'Cannot arm')}
      disabled={!arm.enabled || track.locked === true}
      onClick={() => {
        void window.api.audio.rec.track(ordinal, recTrackArmPayload(!arm.armed, track, labsFlagEnabled(RECORD_SAFE_LABS_ID))).then((raw) => {
          const r = raw as { ok?: boolean; error?: string }
          // Service refusal (e.g. record-on-signal change while recording) uses the same strip reason path as locked edits.
          if (r && r.ok === false) onWhy(r.error ?? 'Could not change record arm.')
          else onWhy(null)
        })
      }}
    >
      R
    </Button>
  )
}

function StripRecord({ track, arm }: { track: MixTrack; arm: MixArm }): React.JSX.Element {
  return (
    <div className="mx-rec" data-testid="mixer-rec" role="group" aria-label={`${track.name} recording`}>
      <select data-testid="mixer-input" disabled aria-label={`Input of ${track.name}`} title={arm.reason ?? 'Inputs follow the audio track order'} value="cur">
        <option value="cur">{arm.inputLabel ?? 'No input'}</option>
      </select>
      {arm.reason ? <p className="muted small" data-testid="mixer-arm-reason">{arm.reason}</p> : null}
    </div>
  )
}

function StripSummaryRows({ track, inputLabel, outLabel, panText }: { track: MixTrack; inputLabel: string | null | undefined; outLabel: string; panText: string }): React.JSX.Element {
  const summary = stripSummary(track)
  return (
    <>
      <dl className="mx-rows" data-testid="mixer-rows" aria-label={`${track.name} summary`}>
        {([['Input', inputLabel ?? '–'], ['Effects', summary.effects], ['EQ', summary.eq], ['Dyn', summary.dyn], ['Sends', summary.sends], ['Pan', panText], ['Out', outLabel]] as const).map(([k, v]) => (
          <div key={k} className="mx-row"><dt>{k}</dt><dd title={v}>{v}</dd></div>
        ))}
      </dl>
      <p className="mx-io muted small" data-testid="mixer-io" title={`Input: ${inputLabel ?? (track.type === 'audio' ? 'none' : 'n/a')}. Output: ${outLabel}`}>
        <span>In {inputLabel ?? '–'}</span> <span>Out {outLabel}</span>
      </p>
    </>
  )
}

/**
 * DAW-E6-3: the strip's plugin latency (ms; samples in the tooltip) and its hosted plugins' CPU share of the audio block. Shown
 * on every strip (empty when nothing is known) only in projects with plugin slots, so faders keep lining up and other mixes
 * look as before. Over 90 % of the block the CPU figure takes the shared warning badge.
 */
function StripPerfLine({ trackId, name, pdc, loads, sampleRate }: { trackId: string; name: string; pdc: PdcNotice | null; loads: SlotLoad[]; sampleRate: number }): React.JSX.Element {
  const perf = stripPerf(pdc?.tracks[trackId], loads)
  const text = stripPerfText(perf, sampleRate)
  if (!text) return <p className="mx-perf mx-ghost" data-testid="mixer-perf" data-empty="true" aria-hidden="true">{' '}</p>
  const lat = perf.latencySamples === null ? '– ms' : latencyMs(perf.latencySamples, sampleRate)
  // FIX-DAW-E6-3: the accessible name is visually hidden text (no aria-label on a <p>); the visible figures are hidden from readers.
  return (
    <p className="mx-perf" data-testid="mixer-perf" data-latency={perf.latencySamples ?? ''} data-cpu={perf.cpu ?? ''} data-overload={perf.overload} title={text.title}>
      <span className="sr-only" data-testid="mixer-perf-name">{stripPerfSpoken(name, perf, sampleRate)}</span>
      <span aria-hidden="true">{lat}</span>
      {/* narrow strips keep the latency; the CPU figure is then in the tooltip and the strip menu, unless it is overloaded */}
      {perf.cpu === null ? null : perf.overload
        ? <span aria-hidden="true"><Badge tone="warn">! <span className="mx-perf-cpuword">CPU </span>{cpuPercent(perf.cpu)}</Badge></span>
        : <span className="mx-perf-cpu" aria-hidden="true">· CPU {cpuPercent(perf.cpu)}</span>}
    </p>
  )
}

/** FIX-DAW-E6-3: the same figures as the strip tooltip, inside the strip's ⋯ menu, so keyboard users can read them too. */
function StripPerfDetail({ trackId, pdc, loads, sampleRate }: { trackId: string; pdc: PdcNotice | null; loads: SlotLoad[]; sampleRate: number }): React.JSX.Element | null {
  const text = stripPerfText(stripPerf(pdc?.tracks[trackId], loads), sampleRate)
  return text ? <p className="mx-perf-detail" data-testid="mixer-perf-detail">{text.title}</p> : null
}

const additiveKey = (e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }): boolean => e.ctrlKey || e.metaKey || e.shiftKey

/** POLISH-DAW-G2 U1: linked output strips show a middle ellipsis so "Out 2" / "Out 3" stay distinct; title keeps the full name. */
export function shortStripName(name: string, maxChars = 14): string {
  const m = /^(.*?)\s+(Output\s+(\d+))$/i.exec(name)
  if (m) {
    const out = `Out ${m[3]}`
    const headBudget = Math.max(2, maxChars - out.length - 1)
    const head = m[1].length > headBudget ? m[1].slice(0, headBudget) : m[1]
    return `${head}…${out}`
  }
  if (name.length <= maxChars) return name
  return `${name.slice(0, Math.max(1, maxChars - 1))}…`
}

/** MIX-v3: one-letter type tag of the strip head (the full type is in its tooltip). Audio strips carry none. */
const TYPE_TAG: Record<string, string> = { bus: 'G', aux: 'R', midi: 'M', instrument: 'M', drum: 'D' }

/**
 * MIX-v3 (MixerV3.png head, item 1): a slim meta row (track number, icon, type tag, pin, frozen) above the name. Display only:
 * pinning, icons and freezing keep their own controls (strip menu, piano roll); the row is hidden from readers, the strip's
 * accessible name and the name button carry the same facts.
 */
/** MIX-v3-suite-gaps (Suite 537): "3 tracks feed it" — the strip's accessible name and the count tag's tooltip. */
export const feederText = (n: number): string => (n === 0 ? 'no tracks feed it' : `${n} track${n === 1 ? '' : 's'} feed${n === 1 ? 's' : ''} it`)

function StripMeta({ track, number, pinned, inputMarks = false, feeders = null, badges }: { track: MixTrack; number: number; pinned: boolean; inputMarks?: boolean; feeders?: number | null; badges?: React.ReactNode }): React.JSX.Element {
  const glyph = trackIconGlyph(track.icon)
  const tag = TYPE_TAG[track.type]
  // FIX-MIX-v3 M2: narrow / docked strips have no trim/Ø face row, so a set trim or inverted polarity is marked here (never hidden).
  const trimDb = track.type === 'audio' ? (track.inputTrimDb ?? 0) : 0
  const showTrim = inputMarks && trimDb !== 0
  const showInvert = inputMarks && track.invert === true && hasInvertField(track)
  return (
    <div className="mx-meta" data-testid="mixer-meta" aria-hidden="true">
      <span className="mx-num" data-testid="mixer-num" title={`Track ${number}`}>{number}</span>
      {glyph ? <span className="mx-meta-icon" data-testid="mixer-meta-icon">{glyph}</span> : null}
      {tag ? <span className="mx-meta-tag" data-testid="mixer-meta-tag" title={TYPE_LABEL[track.type]}>{tag}</span> : null}
      {feeders !== null ? <span className={`mx-meta-tag mx-meta-feeders${feeders === 0 ? ' is-empty' : ''}`} data-testid="mixer-meta-feeders" title={`${TYPE_LABEL[track.type] ?? 'Bus'}: ${feederText(feeders)}`}>←{feeders}</span> : null}
      {track.frozen ? <span className="mx-meta-tag mx-meta-frozen" data-testid="mixer-meta-frozen" title="Frozen">❄</span> : null}
      {showInvert ? <span className="mx-meta-tag mx-meta-input" data-testid="mixer-meta-invert" title="Polarity inverted">Ø</span> : null}
      {showTrim ? <span className="mx-meta-tag mx-meta-input" data-testid="mixer-meta-trim" title={`Input trim ${trimDb > 0 ? '+' : ''}${trimDb.toFixed(1)} dB`}>T</span> : null}
      {badges}
      {pinned ? (
        <svg className="mx-meta-pin" data-testid="mixer-meta-pin" viewBox="0 0 12 12" width="10" height="10" focusable="false"><title>Pinned</title><path d="M4 1h4l-.6 3.2L9.5 6v1H6.6L6 11l-.6-4H2.5V6l2.1-1.8z" fill="currentColor" /></svg>
      ) : null}
    </div>
  )
}

/** MIX-v3: names up to this length are shown whole (two lines); linked outputs still keep their "…Out n" ending. */
export const STRIP_NAME_CHARS = 40

function StripName({ track, selected, number }: { track: MixTrack; selected: boolean; number: number }): React.JSX.Element {
  const [editing, setEditing] = useState(false)
  const nameDone = useRef(false)
  const commitName = (raw: string): void => {
    if (nameDone.current) return
    nameDone.current = true
    setEditing(false)
    const name = raw.trim()
    if (name && name !== track.name) musicCommand({ op: 'renameTrack', id: track.id, name })
  }
  const startEdit = (): void => { nameDone.current = false; setEditing(true) }
  if (editing) {
    return (
      <input
        className="mx-name-edit"
        data-testid="mixer-name-input"
        autoFocus
        defaultValue={track.name}
        aria-label={`Name of ${track.name}`}
        maxLength={60}
        onBlur={(e) => commitName(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commitName(e.currentTarget.value)
          else if (e.key === 'Escape') { nameDone.current = true; setEditing(false) }
        }}
      />
    )
  }
  return (
    <h4
      className="mx-name"
      title={`Track ${number}: ${track.name}. Click to select (Ctrl/Cmd or Shift to add); double-click or F2 to rename`}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`Select ${track.name}`}
      data-testid="mixer-select"
      onClick={(e) => pickStrip(track.id, additiveKey(e))}
      onDoubleClick={startEdit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          pickStrip(track.id, additiveKey(e))
        } else if (e.key === 'F2') {
          e.preventDefault()
          startEdit()
        }
      }}
    >
      {/* MIX-v3: the icon moved to the meta row; the name wraps to two lines (CSS clamp) instead of a 14-character cut */}
      <span className="mx-name-text" data-testid="mixer-name-text">{shortStripName(track.name, STRIP_NAME_CHARS)}</span>
    </h4>
  )
}

function StripTools({ section, track, folded, pinIndex, setWhy, children }: { section: MusicSection; track: MixTrack; folded: boolean; pinIndex: number; setWhy: (w: string | null) => void; children?: React.ReactNode }): React.JSX.Element {
  const [presetMode, setPresetMode] = useState<'save' | 'apply' | null>(null)
  return (
    <DetailsMenu className="mx-menu" data-testid="mixer-menu" summaryLabel={`Strip menu of ${track.name}`} summaryTitle="Details, style, note, hide and pin of this strip">
    <div className="mx-tools" role="group" aria-label={`${track.name} strip tools`}>
      <button type="button" className="btn mx-fold" data-testid="mixer-fold" aria-expanded={!folded} aria-label={`${folded ? 'Show' : 'Hide'} details of ${track.name}`} title={folded ? 'Show style, routing and record input' : 'Fold style, routing and record input away'} onClick={() => toggleStripFolded(track.id)}>
        {folded ? '▸ Details' : '▾ Details'}
      </button>
      {folded ? null : <details className="mx-style" data-testid="mixer-style">
        <summary aria-label={`Colour and icon of ${track.name}`} title="Colour and icon">Style</summary>
        <div role="group" aria-label={`${track.name} colour`} className="mx-swatches">
          {trackPalette(document.documentElement.dataset['colorBlind'] === 'true').map((c) => (
            <button key={c.hex} type="button" data-testid="mixer-color" className="mx-swatch" style={{ background: c.hex }} aria-pressed={track.color === c.hex} aria-label={`${c.name} for ${track.name}`} title={c.name} onClick={() => musicCommand({ op: 'setTrack', id: track.id, color: c.hex })} />
          ))}
          <button type="button" data-testid="mixer-color-clear" className="mx-swatch-clear" aria-label={`Default colour for ${track.name}`} onClick={() => musicCommand({ op: 'setTrack', id: track.id, color: null })}>×</button>
        </div>
        <div role="group" aria-label={`${track.name} icon`} className="mx-swatches">
          {TRACK_ICONS.map((i) => (
            <button key={i.id} type="button" data-testid="mixer-icon" className="mx-swatch-icon" aria-pressed={track.icon === i.id} aria-label={`${i.name} icon for ${track.name}`} title={i.name} onClick={() => musicCommand({ op: 'setTrack', id: track.id, icon: i.id })}>{i.glyph}</button>
          ))}
          <button type="button" data-testid="mixer-icon-clear" className="mx-swatch-clear" aria-label={`No icon for ${track.name}`} onClick={() => musicCommand({ op: 'setTrack', id: track.id, icon: null })}>×</button>
        </div>
      </details>}
      {folded || !(track.type === 'audio' || track.type === 'bus' || track.type === 'aux') ? null : (
        <details className="mx-note" data-testid="mixer-note" open={Boolean(track.note)}>
          <summary aria-label={`Note of ${track.name}`} title="A short note for this strip (saved with the project, encrypted in a protected project)">Note{track.note ? ' •' : ''}</summary>
          <textarea
            key={track.note ?? ''}
            data-testid="mixer-note-text"
            aria-label={`Note for ${track.name}`}
            maxLength={500}
            rows={3}
            defaultValue={track.note ?? ''}
            onBlur={(e) => { if (e.currentTarget.value !== (track.note ?? '')) setWhy(musicCommand({ op: 'setTrack', id: track.id, note: e.currentTarget.value })) }}
          />
        </details>
      )}
      {TYPE_LABEL[track.type] ? <span className="mx-type">{TYPE_LABEL[track.type]}</span> : null}
      {track.type === 'aux' ? (
        <Button className="mx-pin" selected={track.soloSafe !== false} data-testid="mixer-solo-safe" aria-label={`Solo safe for ${track.name}`} title="Solo safe: this return stays audible when other strips are soloed (same as Ctrl+click on S)" onClick={() => setWhy(musicCommand({ op: 'setTrack', id: track.id, soloSafe: track.soloSafe === false }))}>
          {track.soloSafe !== false ? 'Solo safe ✓' : 'Solo safe'}
        </Button>
      ) : null}
      <button type="button" className="btn mx-hide" data-testid="mixer-hide" aria-label={`Hide ${track.name} strip`} title="Hide this strip (the track keeps playing)" onClick={() => toggleStripHidden(track.id)}>Hide</button>
      <button type="button" className={`btn mx-pin${pinIndex >= 0 ? ' on' : ''}`} data-testid="mixer-pin" aria-pressed={pinIndex >= 0} aria-label={`Pin ${track.name} strip`} title={pinIndex >= 0 ? 'Pinned: stays at the left edge while the strips scroll. Click to unpin.' : 'Pin this strip at the left edge while the strips scroll (not saved)'} onClick={() => toggleStripPinned(track.id)}>{pinIndex >= 0 ? 'Pinned' : 'Pin'}</button>
      {track.type === 'folder' ? null : (
        <>
          <Button className="mx-preset" data-testid="mixer-preset-save" aria-label={`Save ${track.name} as a preset`} title="Save this strip or track as a named preset" onClick={() => setPresetMode('save')}>Save as preset…</Button>
          <Button className="mx-preset" data-testid="mixer-preset-apply" aria-label={`Apply a preset to ${track.name}`} title="Apply a saved preset to this strip (one undo step)" disabled={track.locked === true} onClick={() => setPresetMode('apply')}>Apply preset…</Button>
        </>
      )}
      {track.type === 'bus' || track.type === 'aux' ? (
        <Button className="mx-delete" kind="danger" data-testid="mixer-delete-track" disabled={track.locked === true || isViewWindow()} aria-label={`Delete ${track.type === 'bus' ? 'group' : 'return'} track ${track.name}`} title={track.type === 'bus' ? 'Delete this group track; its tracks go back to the master output (Undo restores it)' : 'Delete this return track; sends to it are removed (Undo restores them)'} onClick={() => setWhy(requestRemoveTrack(section, track.id))}>
          {track.type === 'bus' ? 'Delete group track…' : 'Delete return track…'}
        </Button>
      ) : null}
      {presetMode ? <TrackPresetDialog mode={presetMode} trackId={track.id} trackName={track.name} onClose={() => setPresetMode(null)} /> : null}
      {children}
    </div>
    </DetailsMenu>
  )
}

/** DAW-D16c: a frozen instrument strip says so and can be unfrozen (the same `unfreezeCommands` batch as the piano roll, one undo step). */
function FrozenControl({ section, track, setWhy }: { section: MusicSection; track: MixTrack; setWhy: (w: string | null) => void }): React.JSX.Element {
  return (
    <div className="mx-frozen" data-testid="mixer-frozen">
      <span className="badge" data-testid="mixer-frozen-badge" title="This track is frozen: its audio plays instead of the instrument">Frozen</span>
      <Button data-testid="mixer-unfreeze" aria-label={`Unfreeze ${track.name}`} title="Remove the frozen audio and play the instrument again; undo restores it" onClick={() => {
        const cmd = unfreezeCommands(section, track.id)
        setWhy('reason' in cmd ? cmd.reason : musicCommand(cmd))
      }}>Unfreeze</Button>
    </div>
  )
}

/** The record-arm state of an audio strip (null on other strips); a disabled one carries the reason it cannot arm. */
function stripArmState(track: MusicSection['tracks'][number], ordinal: number, rec: ReturnType<typeof useRecStrips>) {
  const liveArm = track.type === 'audio' && !isViewWindow()
    ? stripArm(ordinal, rec.available ? { available: true, deviceInputs: rec.status?.deviceInputs ?? 0, tracks: rec.status?.tracks ?? [] } : null)
    : null
  if (liveArm && track.inactive === true) return { ...liveArm, armed: false, enabled: false, reason: armSafeReasonLabel('inactive') }
  const waitingReason = liveArm
    ? waitingForSignalArmReason(labsFlagEnabled(RECORD_SAFE_LABS_ID), rec.status?.tracks[ordinal]?.waitingForSignal)
    : null
  if (liveArm && waitingReason) return { ...liveArm, reason: waitingReason }
  return track.type === 'audio'
    ? (liveArm ?? { inputLabel: null, armed: false, enabled: false, reason: isViewWindow() ? 'Record arm works in the main Music window (pop-out cannot reach the recorder yet).' : 'No audio input is open. Choose an input in device setup.' })
    : null
}

/** The strip's send bars. The "Sends" caption opens the strip's sends (the first send's level, or the list to add one) where the track can send. */
function SendArea({ track, sends, detail = false, nameOf, setWhy }: {
  track: MusicSection['tracks'][number]; sends: ReturnType<typeof sendBars>
  /** MIX-v3-sends-inserts: standard-width Mix strips show destination, level and Pre / Post per send. */
  detail?: boolean; nameOf?: (id: string) => string; setWhy?: (why: string | null) => void
}): React.JSX.Element {
  const canSendHere = SEND_TRACK_TYPES.includes(track.type)
  if (detail && nameOf && sends.length > 0) {
    return (
      <div className="mx-sendbars mx-sends-detail" data-testid="mixer-sendbars" role="group" aria-label={`${track.name} sends`}>
        <Button kind="ghost" className="mx-cap mx-cap-hit" data-testid="mixer-sends-open" aria-label={`Sends of ${track.name}`} title={`Sends of ${track.name}…`} onClick={() => openStripSlots(track.id, { send: sends[0]!.key })}>Sends</Button>
        <StripSendRows trackId={track.id} trackName={track.name} rows={sendRowsView(track.sends, nameOf)} locked={track.locked === true}
          onOpen={(key) => openStripSlots(track.id, key ? { send: key } : null)} run={(cmd) => setWhy?.(musicCommand(cmd))} />
      </div>
    )
  }
  const sendsCap = canSendHere ? (
    <button type="button" className="mx-cap mx-cap-hit" data-testid="mixer-sends-open" aria-label={sends.length ? `Sends of ${track.name}` : `Add a send to ${track.name}`}
      title={sends.length ? `Sends of ${track.name}…` : `${track.name} has no sends: click to add one`} onClick={() => openStripSlots(track.id, sends[0] ? { send: sends[0].key } : null)}>Sends</button>
  ) : <span className="mx-cap">Sends</span>
  return sends.length > 0 ? (
    <div className="mx-sendbars" data-testid="mixer-sendbars" role="group" aria-label={`${track.name} sends`}>
      {sendsCap}
      {sendSlots(sends).map((b, i) => !b ? (
        <span key={`empty${i}`} className="mx-sendbar mx-slot-empty" aria-hidden="true" />
      ) : 'more' in b ? (
        <button type="button" key={b.key} className="mx-sendmore mx-cap-hit" data-testid="mixer-sendmore" aria-label={`${b.more} more sends of ${track.name}`} title={`Sends to ${b.names.join(', ')}`} onClick={() => openStripSlots(track.id, null)}>+{b.more}</button>
      ) : (
        <button type="button" key={b.key} className="mx-sendbar mx-sendbar-hit" data-testid="mixer-sendbar" aria-label={`Send level to ${b.name}`} title={`Send to ${b.name}: click for its level`} onClick={() => openStripSlots(track.id, { send: b.key })}><i style={{ width: `${Math.round(b.fill * 100)}%` }} /></button>
      ))}
    </div>
  ) : (
    <div className="mx-sendbars" data-testid="mixer-sendbars-empty" title={canSendHere ? undefined : `${track.name} has no sends`}>
      {sendsCap}
    </div>
  )
}

/** Solo; on an aux return Ctrl+click toggles solo safe instead. */
function SoloButton({ track, setWhy }: { track: MusicSection['tracks'][number]; setWhy: (why: string | null) => void }): React.JSX.Element {
  return (
    <Button
      className="mu-toggle t-solo"
      selected={!!track.solo}
      tone="warn"
      data-testid="mixer-solo"
      data-solo-safe={track.type === 'aux' ? (track.soloSafe !== false ? 'true' : 'false') : undefined}
      aria-label={track.type === 'aux' ? `Solo ${track.name}${track.soloSafe !== false ? ' (solo safe on)' : ' (solo safe off)'}` : `Solo ${track.name}`}
      title={track.type === 'aux'
        ? (track.soloSafe !== false
          ? 'Solo. Solo safe is on: this return stays audible when other strips are soloed. Ctrl+click to turn solo safe off.'
          : 'Solo. Solo safe is off: this return mutes when other strips are soloed. Ctrl+click to turn solo safe on.')
        : 'Solo'}
      onClick={(e) => {
        if (track.type === 'aux' && (e.ctrlKey || e.metaKey)) {
          const on = track.soloSafe !== false
          setWhy(musicCommand({ op: 'setTrack', id: track.id, soloSafe: !on }))
          return
        }
        setWhy(musicCommand({ op: 'setTrack', id: track.id, solo: !track.solo }))
      }}
    >
      S
    </Button>
  )
}

/**
 * MIX-v3 (items 26 + 27): input trim and polarity on the face of the strip, above the inserts (signal order). Trim is a value chip
 * (click to type -24..+24 dB; the drag knob stays in the strip menu), Ø inverts polarity. Both are the existing `setTrack` fields,
 * one command and one undo step each; a refusal (a locked strip) shows its reason. Strips without the field show nothing.
 */
/** Strips whose polarity can be inverted (audio, group, return); instrument hosts have no `invert` field. */
const hasInvertField = (track: MixTrack): boolean => !INSTRUMENT_HOST_TRACK_TYPES.includes(track.type)

/** The one Ø control of a strip: on the face (wide) or in the strip menu's routing block (narrow / docked). One `setTrack` command. */
function InvertButton({ track, setWhy }: { track: MixTrack; setWhy: (w: string | null) => void }): React.JSX.Element {
  return (
    <Button className="mu-toggle mx-invert" selected={track.invert === true} data-testid="mixer-invert" aria-label={`Invert polarity of ${track.name}`} title={track.invert ? 'Polarity inverted. Click to restore.' : 'Invert polarity'} onClick={() => setWhy(musicCommand({ op: 'setTrack', id: track.id, invert: !track.invert }))}>
      Ø
    </Button>
  )
}

function StripInputRow({ track, trim, setWhy }: { track: MixTrack; trim: number; setWhy: (w: string | null) => void }): React.JSX.Element | null {
  const hasTrim = track.type === 'audio'
  const hasInvert = hasInvertField(track)
  if (!hasTrim && !hasInvert) return <div className="mx-input mx-input-empty" data-testid="mixer-input-row" aria-hidden="true" />
  return (
    <div className="mx-input" data-testid="mixer-input-row" role="group" aria-label={`${track.name} input`}>
      {hasTrim ? (
        // FIX-MIX-v3 M1: the chip names itself ("Trim -6.0", board dock style) so it is not read as the fader volume.
        <ValueEntry
          testId="mixer-trim-value" label={`${track.name} input trim`} text={`Trim ${trim > 0 ? '+' : ''}${trim.toFixed(1)}`} hint="dB from -24 to +24, such as -6 or +3"
          onApply={(raw) => {
            const v = parseDbInput(raw.replace(/^\s*trim\s*/i, ''))
            if (v === null || !Number.isFinite(v)) return false
            const db = Math.round(Math.max(-24, Math.min(24, v)) * 10) / 10
            if (db !== (track.inputTrimDb ?? 0)) setWhy(musicCommand({ op: 'setTrack', id: track.id, inputTrimDb: db }))
            return true
          }}
        />
      ) : <span className="mx-input-gap" aria-hidden="true" />}
      {hasInvert ? <InvertButton track={track} setWhy={setWhy} /> : null}
    </div>
  )
}

type StripChipSrc = { type: string; bypass: boolean; crashed?: boolean; idle?: boolean; status?: ChipStatus }[]
type StripArm = ReturnType<typeof stripArmState>

/** Pan and input trim gestures of one strip (one command per gesture; a pan recorded into its lane is not also set). */
function useStripPanTrim(track: MixTrack, setWhy: (w: string | null) => void): { pan: number; setPan: (v: number) => void; endPan: () => void; trim: number; setTrim: (v: number) => void; endTrim: () => void } {
  // DAW-E7d: in write / touch / latch while playing, a pan move is recorded into the pan lane instead of the pan setting
  const panRecorded = useRef(false)
  const [pan, setPanLocal, endPanLocal] = useGesture(track.pan, (v) => {
    if (panRecorded.current) { panRecorded.current = false; return }
    setWhy(musicCommand({ op: 'setTrack', id: track.id, pan: Math.max(-1, Math.min(1, v)) }))
  })
  const setPan = (v: number): void => {
    if (!track.locked && laneValue({ target: track.id, prop: 'pan' }, Math.max(-1, Math.min(1, v)))) panRecorded.current = true
    setPanLocal(v)
  }
  const endPan = (): void => {
    laneRelease({ target: track.id, prop: 'pan' })
    endPanLocal()
    panRecorded.current = false
  }
  const [trim, setTrim, endTrim] = useGesture(track.inputTrimDb ?? 0, (v) => setWhy(musicCommand({ op: 'setTrack', id: track.id, inputTrimDb: v })))
  return { pan, setPan, endPan, trim, setTrim, endTrim }
}

/**
 * MX-5: each chip opens what it names: a built-in insert its editor (effects dialog), a hosted plugin its own editor window (editor
 * window only: plugin hosting is not reachable from pop-outs). MIX-v3-sections-eq-gate: on the Mix page the inputs/inserts, EQ and
 * sends sections collapse (whole console, per profile).
 */
function StripInsertsArea({ track, sampleRate, docked, narrow, faceInput, trim, chipSrc, onPlugins, setWhy }: {
  track: MixTrack; sampleRate: number; docked: boolean; narrow: boolean; faceInput: boolean; trim: number; chipSrc: StripChipSrc; onPlugins: () => void; setWhy: (w: string | null) => void
}): React.JSX.Element {
  const chips = (
    <StripChips chain={track.id} name={track.name} inserts={track.inserts} pluginSlots={track.pluginSlots} chips={chipSrc}
      pluginsOn={musicPluginsOn && !isViewWindow()} onPlugins={onPlugins} onWhy={setWhy} />
  )
  if (docked) return chips
  return (
    <>
      <StripSectionBlock section="inserts" compact={narrow} count={chipSrc.length} stripName={track.name}>
        {faceInput ? <StripInputRow track={track} trim={trim} setWhy={setWhy} /> : null}
        {chips}
      </StripSectionBlock>
      <StripEqSection target={track.id} stripName={track.name} inserts={track.inserts} locked={track.locked === true} sampleRate={sampleRate} compact={narrow} onWhy={setWhy} />
    </>
  )
}

function lockTitle(track: MixTrack): string {
  if (!track.locked) return 'Lock this strip against accidental changes'
  return INSTRUMENT_HOST_TRACK_TYPES.includes(track.type)
    ? 'Locked: fader, pan, mute and solo cannot change. Click to unlock.'
    : 'Locked: fader, pan, mute, solo, trim, record arm, output and sends cannot change. Click to unlock.'
}

function StripToggles({ track, ordinal, arm, setWhy }: { track: MixTrack; ordinal: number; arm: StripArm; setWhy: (w: string | null) => void }): React.JSX.Element {
  return (
    <div className="mu-toggles" role="group" aria-label={`${track.name} controls`}>
      <Button className="mu-toggle t-mute" selected={!!track.mute} data-testid="mixer-mute" aria-label={`Mute ${track.name}`} title="Mute" onClick={() => setWhy(musicCommand({ op: 'setTrack', id: track.id, mute: !track.mute }))}>
        M
      </Button>
      <SoloButton track={track} setWhy={setWhy} />
      {arm ? <ArmButton track={track} ordinal={ordinal} arm={arm} onWhy={setWhy} /> : null}
      <Button className="mu-toggle t-lock" selected={track.locked === true} data-testid="mixer-lock" aria-label={`Lock ${track.name}`} title={lockTitle(track)} onClick={() => setWhy(musicCommand({ op: 'setTrack', id: track.id, locked: !track.locked }))}>
        <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor" />{track.locked ? <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="1.6" /> : <path d="M5 7V5a3 3 0 0 1 5.6-1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />}</svg>
      </Button>
    </div>
  )
}

/** The strip menu's content: snapshot A/B, trim, pan entry, record, routing and (plugin projects) the latency / CPU detail. */
function StripMenuBody({ section, track, folded, arm, trim, setTrim, endTrim, pan, setPan, endPan, menuInvert, pdc, perfLoads }: {
  section: MusicSection; track: MixTrack; folded: boolean; arm: StripArm; trim: number; setTrim: (v: number) => void; endTrim: () => void
  pan: number; setPan: (v: number) => void; endPan: () => void; menuInvert: React.ReactNode; pdc?: PdcNotice | null; perfLoads: SlotLoad[]
}): React.JSX.Element {
  return (
    <>
      {track.type !== 'folder' ? (
        <StripSnapshotAb section={section} trackId={track.id} trackName={track.name} locked={track.locked === true} />
      ) : null}
      {track.type === 'audio' ? (
        <div className="mx-trim" data-testid="mixer-trim">
          <span className="mx-trim-label">Trim {trim > 0 ? '+' : ''}{trim.toFixed(1)} dB</span>
          <TrimKnob db={trim} label={track.name} onChange={setTrim} onEnd={endTrim} />
        </div>
      ) : null}
      <ValueEntry
        testId="mixer-pan" label={`${track.name} pan`} text={panLabel(pan)} hint="C, L40, R12 or a percent from -100 to 100"
        onApply={(raw) => { const v = parsePanInput(raw); if (v === null) return false; setPan(v); endPan(); return true }}
      />
      {arm && !folded && !isViewWindow() ? <StripRecord track={track} arm={arm} /> : null}
      {/* DAW-D18b: instrument strips have fader, pan, M/S and lock; output and sends stay audio-side for now. */}
      {INSTRUMENT_HOST_TRACK_TYPES.includes(track.type) ? null : folded ? menuInvert : <RoutingControls section={section} track={track} invert={menuInvert} />}
      {pdc !== undefined ? <StripPerfDetail trackId={track.id} pdc={pdc} loads={perfLoads} sampleRate={section.sampleRate} /> : null}
    </>
  )
}

function TrackStrip({ section, track, number, ordinal, db, selected, folded, pinIndex, narrow, docked, pdc, onFader, onFaderEnd }: { section: MusicSection; track: MusicSection['tracks'][number]; number: number; ordinal: number; db: number; selected: boolean; folded: boolean; pinIndex: number; narrow: boolean; docked: boolean; pdc?: PdcNotice | null; onFader: (db: number, alt: boolean) => void; onFaderEnd: () => void }): React.JSX.Element {
  const rec = useRecStrips()
  const faderTop = useFaderTop()
  // PARITY-DAW-track-punch: always show R on audio strips. Live arm IPC is editor-only (audio:rec:*);
  // pop-out shows a disabled R until lane A opens rec invoke for the musicMixer panel.
  const arm = stripArmState(track, ordinal, rec)
  // MX-1b2: a refused edit (a locked strip) shows its reason on the strip; the model is the authority, this only displays it.
  const [why, setWhy] = useState<string | null>(null)
  const pluginsOpen = usePluginsDialog() === track.id // DAW-E3a2 (strip click or the "Insert plugin..." command)
  const setPluginsOpen = (open: boolean): void => setPluginsDialog(open ? track.id : null)
  const runtime = useChainRuntime(track.id)
  const perfLoads = [...runtime.values()].flatMap((r) => (r.metrics ? [r.metrics] : []))
  const installed = useInstalledPlugins() // UIREVIEW-DAW-E4a M3: slot status (missing / other version) on the chips
  const chipSrc: { type: string; bypass: boolean; crashed?: boolean; idle?: boolean; status?: ChipStatus }[] = [...(track.inserts ?? []), ...pluginChips(track.pluginSlots, runtime, undefined, installed)]
  const lockedNote = `${track.name} is locked. Unlock the strip to change it.`
  // DAW-E7d: in write / touch / latch while playing, a pan move is recorded into the pan lane instead of the pan setting
  const { pan, setPan, endPan, trim, setTrim, endTrim } = useStripPanTrim(track, setWhy)
  const faderMove = (v: number, alt: boolean): void => {
    if (track.locked) { setWhy(lockedNote); return }
    setWhy(null)
    onFader(v, alt)
  }
  const end = (): void => {
    endPan()
    endTrim()
    onFaderEnd()
  }
  const outTo = track.output?.to ?? MASTER_OUTPUT
  const outLabel = outTo === MASTER_OUTPUT ? 'Master' : (section.tracks.find((x) => x.id === outTo)?.name ?? outTo)
  const slot = Math.max(0, section.tracks.findIndex((x) => x.id === track.id))
  const color = track.color ?? `var(${trackSlotVar(slot)})`
  const nameOf = (id: string): string => section.tracks.find((x) => x.id === id)?.name ?? id
  const sends = sendBars(track, nameOf)
  const stripStyle = { '--strip-color': color, ...(pinIndex >= 0 ? { left: pinIndex * (narrow ? 64 : 92) } : {}) } as React.CSSProperties
  // FIX-MIX-v3 M2: a 64 px strip cannot fit a readable trim chip plus Ø, so narrow (and docked) strips draw no trim/Ø face row:
  // trim stays on the strip menu's drag knob, Ø moves into the strip menu's routing block, and the meta row marks a set state.
  const faceInput = !narrow && !docked
  const menuInvert = !faceInput && hasInvertField(track) ? <InvertButton track={track} setWhy={setWhy} /> : null
  // MIX-v3-routing-dock: Tools › Routing overview highlight (view only): the highlighted bus and the channels feeding it glow.
  const routeRole = useStripRouteRole(section, track.id)
  // MIX-v3-suite-gaps (Suite 537): group and return strips count the tracks routed straight into them (outputs or sends).
  const feeders = directFeederCount(section.tracks, track.id)
  return (
    <section className={`mx-strip${selected ? ' selected' : ''}${pinIndex >= 0 ? ' pinned' : ''}${routeRole ? ` is-route-${routeRole}` : ''}`} style={stripStyle} data-testid="mixer-strip" data-route-hl={routeRole ?? undefined} data-track-id={track.id} data-pinned={pinIndex >= 0} data-track-type={track.type} data-inactive={track.inactive === true ? 'true' : undefined} data-selected={selected} aria-label={`Channel ${track.name}`} onPointerUp={end} onKeyUp={end}>
      <div className="mx-top" data-testid="mixer-top" aria-hidden="true" />
      <StripMeta track={track} number={number} pinned={pinIndex >= 0} inputMarks={!faceInput} feeders={feeders} badges={<GroupBadges section={section} vcas={readVcas(section)} trackId={track.id} />} />
      {feeders !== null ? <span className="sr-only" data-testid="mixer-feeders-sr">{`${track.name}: ${feederText(feeders)}`}</span> : null}
      <StripName track={track} selected={selected} number={number} />
      {/* NOTES-track-v2: the same open-note badge and popover as the track header (meta row is aria-hidden, so it sits here) */}
      <TrackNotesButton track={track} surface="mixer" />
      {/* MX-5: each chip opens what it names: a built-in insert its editor (effects dialog), a hosted plugin its own editor
          window (editor window only: plugin hosting is not reachable from pop-outs).
          MIX-v3-sections-eq-gate: on the Mix page the inputs/inserts, EQ and sends sections collapse (whole console, per profile). */}
      <StripInsertsArea track={track} sampleRate={section.sampleRate} docked={docked} narrow={narrow} faceInput={faceInput} trim={trim} chipSrc={chipSrc} onPlugins={() => setPluginsOpen(true)} setWhy={setWhy} />
      {pluginsOpen ? <PluginSlotsDialog chain={track.id} name={track.name} raw={track.pluginSlots} instrumentTrack={track.type === 'instrument'} sampleRate={section.sampleRate} onClose={() => setPluginsOpen(false)} /> : null}
      <StripSummaryRows track={track} inputLabel={arm?.inputLabel} outLabel={outLabel} panText={panLabel(pan)} />
      {/* The send area is always reserved (SEND_SLOTS rows) so faders, dB and M/S line up across the row; empty slots are invisible. */}
      {/* MX-5: a send bar opens that send's level in the effects dialog; "Sends" opens the list (add a send there). */}
      {docked ? <SendArea track={track} sends={sends} /> : (
        <StripSectionBlock section="sends" compact={narrow} count={sends.length} stripName={track.name}>
          <SendArea track={track} sends={sends} detail={!narrow} nameOf={nameOf} setWhy={setWhy} />
        </StripSectionBlock>
      )}
      <PanKnob pan={pan} label={track.name} onChange={setPan} onEnd={endPan} />
      <StripExtraMeters id={track.id} gatePos={docked ? undefined : gatePosition(track.inserts)} />
      <div className="mu-fader-row">
        <Fader db={db} label={track.name} maxDb={faderTop} onChange={faderMove} onEnd={onFaderEnd} />
        <StripMeters id={track.id} name={track.name} />
        <VcaMemberChip section={section} trackId={track.id} />
      </div>
      <StripPkRms id={track.id} />
      <div className="mx-db-row">
        <ValueEntry
          testId="mixer-db" label={`${track.name} volume`} text={`${dbLabel(db)} dB`} hint="dB such as -6 or +3, or -inf"
          onApply={(raw) => { const v = parseDbInput(raw); if (v === null) return false; faderMove(clampDb(v), false); onFaderEnd(); return true }}
        />
        {/* MIX-v3 (item 15): the selected strip names its fine mode, as on MixerV3.png; the behaviour is the fader's own Ctrl/Cmd rule */}
        {selected && !docked ? <span className="mx-fine-tag" data-testid="mixer-fine-tag" title="Fine adjustment: Ctrl/Cmd-drag, Ctrl/Cmd-wheel or Ctrl/Cmd-arrow keys. Double-click the fader for 0 dB.">fine</span> : null}
      </div>
      <AutomationModeButton target={track.id} name={track.name} testId="mixer-automation-mode" />
      <StripToggles track={track} ordinal={ordinal} arm={arm} setWhy={setWhy} />
      {why ? <p className="mx-lock-why small" role="status" data-testid="mixer-lock-why">{why}</p> : null}
      {track.frozen ? <FrozenControl section={section} track={track} setWhy={setWhy} /> : null}
      <StripTools section={section} track={track} folded={folded} pinIndex={pinIndex} setWhy={setWhy}>
        <StripMenuBody section={section} track={track} folded={folded} arm={arm} trim={trim} setTrim={setTrim} endTrim={endTrim} pan={pan} setPan={setPan} endPan={endPan} menuInvert={menuInvert} pdc={pdc} perfLoads={perfLoads} />
      </StripTools>
      {pdc !== undefined ? <StripPerfLine trackId={track.id} name={track.name} pdc={pdc} loads={perfLoads} sampleRate={section.sampleRate} /> : null}
      <p className="mx-out" data-testid="mixer-out-label" title={`Output: ${outLabel}`}>{outTo === MASTER_OUTPUT ? outLabel : `→ ${outLabel}`}</p>
      <div className="mx-band" data-testid="mixer-band" style={track.color ? { background: track.color } : undefined} aria-hidden="true">{ordinal}</div>
    </section>
  )
}

/** Command Search path to the Pan law field (the value is chosen there, not run from search). */
export { focusPanLaw } from './focusFields'

const PAN_LAW_LABELS: Record<string, string> = { '0': '0 dB', '-3': '-3 dB (as before)', '-4.5': '-4.5 dB', '-6': '-6 dB' }

/** MX-4b: the project pan law (mono sources only; stereo audio keeps its balance). One `setPanLaw` command per change. */
function PanLawControl({ panLawDb }: { panLawDb: number }): React.JSX.Element {
  return (
    <Select
      className="mx-panlaw"
      testId="mixer-pan-law"
      label="Pan law"
      value={String(panLawDb)}
      options={PAN_LAWS_DB.map((v) => ({ value: String(v), label: PAN_LAW_LABELS[String(v)] ?? `${v} dB` }))}
      onChange={(v) => { musicCommand({ op: 'setPanLaw', panLawDb: Number(v) }) }}
    />
  )
}

function MasterStrip({ gainDb, panLawDb, inserts, pdc, sampleRate, docked, narrow }: { gainDb: number; panLawDb: number; inserts?: MusicInsert[]; pdc?: PdcNotice | null; sampleRate: number; docked: boolean; narrow: boolean }): React.JSX.Element {
  const faderTop = useFaderTop()
  // DAW-E7d: in write / touch / latch while playing, a master fader move is recorded into the master volume lane (dB offset)
  const recorded = useRef(false)
  const [db, setDbLocal, endLocal] = useGesture(gainDb, (v) => {
    if (recorded.current) { recorded.current = false; return }
    musicCommand({ op: 'setMaster', gainDb: clampDb(v) })
  })
  const setDb = (v: number): void => {
    if (laneValue({ target: 'master', prop: 'volume' }, v - gainDb)) recorded.current = true
    setDbLocal(v)
  }
  const end = (): void => {
    laneRelease({ target: 'master', prop: 'volume' })
    endLocal()
    recorded.current = false
  }
  return (
    <section className="mx-strip mx-master" data-testid="mixer-master" aria-label="Channel Master" onPointerUp={end} onKeyUp={end}>
      <div className="mx-top" aria-hidden="true" />
      <h4 className="mx-name">Master</h4>
      {/* Same section heights as the track strips (sections, send area + pan knob row) so the Master fader lines up with theirs. */}
      {docked ? (
        <>
          <StripChips chain="@master" name="Master" inserts={inserts} chips={inserts ?? []} pluginsOn={false} testId="mixer-master-chips" />
          <div className="mx-sendbars mx-master-space" aria-hidden="true" />
        </>
      ) : (
        <>
          <StripSectionBlock section="inserts" compact={narrow} count={inserts?.length ?? 0} stripName="Master">
            <div className="mx-input mx-input-empty" aria-hidden="true" />
            <StripChips chain="@master" name="Master" inserts={inserts} chips={inserts ?? []} pluginsOn={false} testId="mixer-master-chips" />
          </StripSectionBlock>
          <StripEqSection target="@master" stripName="Master" inserts={inserts} locked={false} sampleRate={sampleRate} compact={narrow} />
          <StripSectionBlock section="sends" compact={narrow} stripName="Master">
            <div className="mx-sendbars mx-master-space" aria-hidden="true" />
          </StripSectionBlock>
        </>
      )}
      <div className="mx-knob-space" aria-hidden="true" />
      <MasterExtraMeters gate={!docked} hasGate={gatePosition(inserts) >= 0} />
      <div className="mu-fader-row">
        <Fader db={db} label="Master" maxDb={faderTop} onChange={(v) => setDb(clampDb(v))} onEnd={end} />
        <MixerMeter label="Master" />
      </div>
      <MasterPkRms />
      <ValueEntry
        testId="mixer-master-db" label="Master volume" text={`${dbLabel(db)} dB`} hint="dB such as -6 or +3, or -inf"
        onApply={(raw) => { const v = parseDbInput(raw); if (v === null) return false; setDb(clampDb(v)); end(); return true }}
      />
      <AutomationModeButton target="master" name="Master" testId="mixer-master-automation-mode" />
      {/* The master has no mute / solo in the model: the row is kept as space so dB lines up with the strips. */}
      <GhostToggles />
      <DetailsMenu className="mx-menu mx-master-menu" data-testid="mixer-master-menu" summaryLabel="Master options" summaryTitle={pdc === undefined ? 'Master options: pan law' : 'Master options: pan law, plugin latency'}>
        {/* FIX-DAW-E6-3: the options float beside the card (left of it, bottom-aligned with ⋯) instead of covering dB / PDC. */}
        <div className="mx-master-pop" data-testid="mixer-master-pop">
        <PanLawControl panLawDb={panLawDb} />
        {/* DAW-E6-3: what the latency / CPU figures mean, behind the "?" (help-text rule: no paragraph on the strip) */}
        {pdc === undefined ? null : (
          <p className="mx-pdc-help" data-testid="mixer-pdc-help">
            <span title="Plugin delay compensation">PDC</span>
            <InfoTip topic="plugin latency and CPU">Plugins that look ahead delay their track. The mixer delays the other tracks by the same amount (plugin delay compensation, PDC), so the mix stays in time; the PDC total under the master is how late the whole mix plays. Each strip shows its plugins&apos; latency and their CPU share of the audio block; over 90 % risks dropouts.</InfoTip>
          </p>
        )}
        </div>
      </DetailsMenu>
      {/* DAW-E6-3: the delay the whole mix gets so every track stays in time (getPdc total). */}
      {pdc === undefined ? null : pdc === null ? <p className="mx-perf mx-ghost" data-testid="mixer-pdc-total" data-empty="true" aria-hidden="true">{' '}</p> : (
        <p className="mx-perf" data-testid="mixer-pdc-total" data-total={pdc.totalSamples} data-limited={pdc.limited} title={pdcTotalText(pdc.totalSamples, pdc.limited, sampleRate).title}>
          <span className="sr-only" data-testid="mixer-pdc-name">{pdcTotalSpoken(pdc.totalSamples, pdc.limited, sampleRate)}</span>
          {pdc.limited
            ? <span aria-hidden="true"><Badge tone="warn">! {latencyMs(pdc.totalSamples, sampleRate)}</Badge></span>
            : <><span className="mx-perf-label" aria-hidden="true">PDC</span><span aria-hidden="true">{latencyMs(pdc.totalSamples, sampleRate)}</span></>}
        </p>
      )}
      {/* FIX-DAW-E6-3: narrow / docked cards have no room for "PDC" beside the figure, so there it is the caption under it (the
          row where track strips name their output); wide cards keep it inline and leave this caption invisible. */}
      {pdc ? <p className="mx-out mx-pdc-cap" data-testid="mixer-pdc-cap" aria-hidden="true">PDC</p> : <p className="mx-out mx-ghost" aria-hidden="true">{' '}</p>}
    </section>
  )
}

type MixerSelection = ReturnType<typeof useMixerSelection>
type MixerViewState = ReturnType<typeof useMixerView>
type MixerNavState = ReturnType<typeof useMixerNav>
type MixerVcas = ReturnType<typeof readVcas>
// MixerV1 strip filters: Buses keeps groups+returns (existing harness); FX returns / VCAs are real-data-only extras.
type StripFilter = 'all' | 'tracks' | 'buses' | 'returns' | 'vcas'
const isBus = (t: { type: string }): boolean => t.type === 'bus' || t.type === 'aux'
const isReturn = (t: { type: string }): boolean => t.type === 'aux'

/** Held registry commands of the mixer: VCA/macro, selected-strip tools, modulation/expressions, A/B, and the Mix page search/nav/pin. */
function useMixerHeldCommands({ docked, sectionRef, selectionRef, pinnedRef, setModulationOpen, setPictureFocus, setExprFocus }: {
  docked: boolean
  sectionRef: React.MutableRefObject<MusicSection>
  selectionRef: React.MutableRefObject<MixerSelection>
  pinnedRef: React.MutableRefObject<ReturnType<typeof usePinnedStrips>>
  setModulationOpen: (open: boolean) => void
  setPictureFocus: React.Dispatch<React.SetStateAction<number>>
  setExprFocus: (on: boolean) => void
}): void {
  const setAllExpressions = (on: boolean): void => {
    const s = sectionRef.current
    const list = readExprBindings(s)
    if (list.some((b) => b.enabled !== on)) musicCommand(setExprBindings(list.map((b) => ({ ...b, enabled: on })), on ? 'Enable expressions' : 'Disable expressions'))
  }
  useEffect(() => isViewWindow() ? undefined : registerCommands({
    'music.addVca': { run: () => {
      const s = sectionRef.current
      const n = readVcas(s).length + 1
      musicCommand(addVcaCommand(s, { id: `vca-${crypto.randomUUID().slice(0, 8)}`, name: `VCA ${n}`, members: s.tracks.filter((t) => selectionRef.current.has(t.id) && t.type !== 'folder').map((t) => t.id) }))
    } },
    'music.addMacro': { run: () => {
      const s = sectionRef.current
      const picked = s.tracks.filter((t) => selectionRef.current.has(t.id) && FADER_STRIP_TYPES.includes(t.type))
      // A new macro sits at 100% on the current levels; moving it down fades the picked strips together (up to 24 dB).
      musicCommand(addMacroCommand(s, { id: `macro-${crypto.randomUUID().slice(0, 8)}`, name: `Macro ${readMacros(s).length + 1}`, value: 1, targets: picked.map((t) => ({ kind: 'gainDb' as const, id: t.id, min: Math.max(MIN_GAIN_DB, t.gainDb - 24), max: t.gainDb })) }))
    } },
    // MIX-v3: held commands on the selected strips (the strip face has the same per-strip controls: fader double-click, Ø).
    'music.mixerResetFaders': { run: () => {
      const cmd = resetFadersCommand(sectionRef.current.tracks, selectionRef.current, FADER_STRIP_TYPES)
      if (cmd) musicCommand(cmd)
    } },
    'music.mixerInvertPolarity': { run: () => {
      const cmd = invertPolarityCommand(sectionRef.current.tracks, selectionRef.current, INSTRUMENT_HOST_TRACK_TYPES)
      if (cmd) musicCommand(cmd)
    } },
    // MIX-v3-sections-eq-gate: held. Sections are a view preference (whole console, per profile); EQ bypass acts on the selection.
    'music.mixerExpandSections': { run: () => setAllStripSections(true) },
    'music.mixerCollapseSections': { run: () => setAllStripSections(false) },
    'music.mixerEqBypass': { run: () => {
      const cmd = eqBypassSelectedCommand(sectionRef.current.tracks, selectionRef.current)
      if (cmd) musicCommand(cmd)
    } },
    'music.modulation':{ run: () => setModulationOpen(true) },
    // Music Video + Labs only (the registry hides it elsewhere): the same dialog, whose cards then show "Modulate picture".
    'music.modulatePicture': { run: () => { setPictureFocus((n) => n + 1); setModulationOpen(true) } },
    // EXPRb: held commands. edit opens the dialog on the expression field; enable/disable switch every expression in one undo step.
    'expr.edit': { run: () => { setExprFocus(true); setPictureFocus((n) => n + 1); setModulationOpen(true) } },
    'expr.enable': { run: () => setAllExpressions(true) },
    'expr.disable': { run: () => setAllExpressions(false) },
    'music.mixAb': { run: () => { const r = abToggleCommand(sectionRef.current); if (r.ok) musicCommand(r.command) } },
  }), [])
  // MIX-v3-pin-search-nav: held commands for the Mix page console (the docked mixer has no search, overview or channel list).
  useEffect(() => docked || isViewWindow() ? undefined : registerCommands({
    'music.mixerFindChannel': { run: () => { focusChannelSearch() } },
    'music.mixerChannelNav': { run: () => setChannelNavOpen(!mixerNavState().open) },
    'music.mixerPinSelected': { run: () => {
      const ids = sectionRef.current.tracks.filter((t) => selectionRef.current.has(t.id) && FADER_STRIP_TYPES.includes(t.type)).map((t) => t.id)
      const pins = pinnedRef.current
      const pin = ids.some((id) => !pins.includes(id))
      for (const id of ids) if (pins.includes(id) !== pin) toggleStripPinned(id)
    } },
  }), [docked])
}

/** MIX-v3-workspaces: console workspace (layout only) on the main window Mix page; the docked mixer and pop-outs stay on Mixing. */
function useConsoleState(docked: boolean): { consoleOn: boolean; layout: ReturnType<typeof consoleLayout>; focusOn: boolean; fillOn: boolean; fillTop: number } {
  const consoleOn = !docked && !isViewWindow()
  const consoleSt = useMixerConsole()
  const layout = consoleLayout(consoleOn ? consoleSt.id : 'mixing')
  // Mix focus is a sub-state of Live: Esc turns it off and the Live layout (large M/S/R, scenes, banks) stays.
  const focusOn = consoleOn && consoleSt.focus && layout.focus
  useConsoleCommands(consoleOn)
  // MIX-v3-stereo-focus: fullscreen mixer (fills the window below the menu row; main window Mix page only; Esc exits first).
  useMixerFillCommands(consoleOn)
  // MIX-v3-ref-sidechain: Ctrl K "Reference comparison" opens Reference match in the Tools dock.
  useReferenceCompareCommand(consoleOn)
  const fillOn = useMixerFill() && consoleOn
  const fillTop = useMixerFillTop(fillOn)
  return { consoleOn, layout, focusOn, fillOn, fillTop }
}

function useArmedCount(): number {
  const recArm = useRecStrips()
  return recArm.available ? (recArm.status?.tracks ?? []).filter((t) => t.armed).length : 0
}

/** Type filter + G-4 Spill (the mixer shows only the tracks one VCA controls; view only, every track keeps playing; Esc shows all again). */
function useStripFilter(section: MusicSection, docked: boolean, view: MixerViewState, query: string) {
  const [filterPick, setFilter] = useState<StripFilter>('all')
  const hasBuses = section.tracks.some(isBus)
  const hasReturns = section.tracks.some(isReturn)
  const vcas = readVcas(section)
  const hasVcas = vcas.length > 0
  const filterGone =
    (filterPick === 'buses' && !hasBuses) ||
    (filterPick === 'returns' && !hasReturns) ||
    (filterPick === 'vcas' && !hasVcas)
  const filter: StripFilter = docked || filterGone ? 'all' : filterPick
  const [spillPick, setSpill] = useState<string | null>(null)
  const spill = spillPick && vcas.some((v) => v.id === spillPick) ? spillPick : null
  const spillIds = spill ? new Set(vcaTrackIds(vcas, spill)) : null
  // Spill overrides the VCAs-only filter so member tracks stay visible while a VCA is spilled.
  const hiddenByFilter = (t: MusicSection['tracks'][number], idx: number): boolean =>
    (filter === 'vcas' && !spillIds) ||
    (filter === 'tracks' && isBus(t)) ||
    (filter === 'buses' && !isBus(t)) ||
    (filter === 'returns' && !isReturn(t)) ||
    !channelMatches(t.name, idx + 1, query)
  const onScreen = (t: MusicSection['tracks'][number], idx: number): boolean =>
    !stripHiddenReason(section.tracks, view, t.id) && !(spillIds && !spillIds.has(t.id)) && !hiddenByFilter(t, idx)
  useEffect(() => {
    if (!spill) return
    // Innermost state first: capture phase so this runs before the mix-focus Esc (also on window), and preventDefault so that
    // one Esc closes the spill only; focus exits on the next Esc.
    const esc = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); setSpill(null) } }
    window.addEventListener('keydown', esc, true)
    return () => window.removeEventListener('keydown', esc, true)
  }, [spill])
  return { filter, setFilter, hasBuses, hasReturns, vcas, hasVcas, spill, setSpill, onScreen }
}

function buildNavChannels(section: MusicSection, view: MixerViewState, pinned: ReturnType<typeof usePinnedStrips>): NavChannel[] {
  const navChannels: NavChannel[] = []
  section.tracks.forEach((t, idx) => {
    if (!FADER_STRIP_TYPES.includes(t.type)) return
    navChannels.push({ id: t.id, name: t.name, number: idx + 1, color: t.color ?? `var(${trackSlotVar(idx)})`, pinned: pinned.includes(t.id), shown: !stripHiddenReason(section.tracks, view, t.id) })
  })
  return navChannels
}

/**
 * Board measurement (view only): the docked row shows whole strips only (H2), and cards outside the scrolling strip row (Master,
 * row labels) leave room for its scrollbar at the bottom so the bottom-aligned dB / M/S rows line up across all cards.
 */
function useBoardFit(docked: boolean): { boardRef: React.RefObject<HTMLDivElement | null>; fitPx: number | null; sbPx: number } {
  const boardRef = useRef<HTMLDivElement>(null)
  const [fitPx, setFitPx] = useState<number | null>(null)
  const [sbPx, setSbPx] = useState(0)
  useEffect(() => {
    const board = boardRef.current
    if (!board) return
    const measure = (): void => {
      const strips = board.querySelector<HTMLElement>(':scope > .mx-strips')
      if (!strips) return
      const first = strips.querySelector<HTMLElement>(':scope > .mx-strip')
      setSbPx(first ? Math.max(0, strips.offsetHeight - first.offsetHeight) : 0)
      if (!docked) return setFitPx(null)
      const kids = [...board.children].filter((c): c is HTMLElement => c instanceof HTMLElement)
      const others = kids.filter((c) => c !== strips).reduce((w, c) => w + c.offsetWidth, 0)
      const boardGap = parseFloat(getComputedStyle(board).columnGap) || 0
      const stripGap = parseFloat(getComputedStyle(strips).columnGap) || 0
      setFitPx(wholeStripsWidth(board.clientWidth - others - boardGap * (kids.length - 1), first?.offsetWidth ?? 0, stripGap))
    }
    const ro = new ResizeObserver(measure)
    ro.observe(board)
    const strips = board.querySelector(':scope > .mx-strips')
    if (strips) ro.observe(strips)
    measure()
    return () => ro.disconnect()
  }, [docked])
  return { boardRef, fitPx, sbPx }
}

function useFaderGestures(section: MusicSection, selection: MixerSelection): { levelOf: (id: string, db: number) => number; faderMove: (anchorId: string, db: number, alt: boolean) => void; faderEnd: () => void } {
  const [live, setLive] = useState<Record<string, number> | null>(null)
  const gesture = useRef<FaderGesture | null>(null)
  const levelOf = (id: string, db: number): number => live?.[id] ?? db
  const faderMove = (anchorId: string, db: number, alt: boolean): void => {
    if (!gesture.current) {
      const ids = new Set<string>(selection.has(anchorId) || alt ? [...selection, anchorId] : [anchorId])
      const starts: Record<string, number> = {}
      for (const t of section.tracks) if (ids.has(t.id) && !t.locked && FADER_STRIP_TYPES.includes(t.type)) starts[t.id] = t.gainDb
      if (starts[anchorId] === undefined) return
      gesture.current = { starts, latest: starts }
    }
    const g = gesture.current
    const out = groupGains(g.starts, anchorId, clampDb(db), alt, MIN_GAIN_DB, MAX_GAIN_DB)
    g.latest = out
    setLive(out)
    // DAW-E7d: in write / touch / latch while playing, the move is recorded as a volume lane offset from the fader setting
    for (const id of Object.keys(out)) laneValue({ target: id, prop: 'volume' }, out[id] - g.starts[id])
  }
  const faderEnd = (): void => {
    const g = gesture.current
    gesture.current = null
    setLive(null)
    if (!g) return
    // DAW-E7d: strips whose gesture was recorded into their volume lane keep their fader setting (one undo step per gesture)
    const recorded = new Set(Object.keys(g.latest).filter((id) => laneRelease({ target: id, prop: 'volume' })))
    const cmds = Object.keys(g.latest)
      .filter((id) => !recorded.has(id) && g.latest[id] !== g.starts[id])
      .map((id) => ({ op: 'setTrack' as const, id, gainDb: g.latest[id] }))
    if (cmds.length === 0) return
    musicCommand(cmds.length === 1 ? cmds[0] : { op: 'batch', label: `Move ${cmds.length} faders`, commands: cmds })
  }
  return { levelOf, faderMove, faderEnd }
}

function StripFilterButtons({ filter, setFilter, hasBuses, hasReturns, hasVcas }: { filter: StripFilter; setFilter: (f: StripFilter) => void; hasBuses: boolean; hasReturns: boolean; hasVcas: boolean }): React.JSX.Element {
  return (
    <div className="mx-filter" role="group" aria-label="Show strips" data-testid="mixer-filter">
      <Button selected={filter === 'all'} data-testid="mixer-filter-all" onClick={() => setFilter('all')}>All</Button>
      <Button selected={filter === 'tracks'} data-testid="mixer-filter-tracks" onClick={() => setFilter('tracks')}>Tracks</Button>
      {hasBuses ? <Button selected={filter === 'buses'} data-testid="mixer-filter-buses" onClick={() => setFilter('buses')} title="Group buses and FX returns">Buses</Button> : null}
      {hasReturns ? <Button selected={filter === 'returns'} data-testid="mixer-filter-returns" onClick={() => setFilter('returns')}>FX returns</Button> : null}
      {hasVcas ? <Button selected={filter === 'vcas'} data-testid="mixer-filter-vcas" onClick={() => setFilter('vcas')}>VCAs</Button> : null}
    </div>
  )
}

function MixerViewMenu({ docked, view, faderTop, nav }: { docked: boolean; view: MixerViewState; faderTop: number; nav: MixerNavState }): React.JSX.Element {
  return (
    <DetailsMenu
      className="mx-menu mx-view-menu"
      data-testid="mixer-view-menu"
      summaryClassName="btn mx-view-sum"
      summary={<>View <span aria-hidden="true">▾</span></>}
      summaryLabel="Mixer view options"
      summaryTitle={docked ? 'Fader height, fader top and strip width' : 'Fader height, fader top and the channel list'}
    >
    <div className="mx-tools mx-view-tools">
    <span className="mx-height" role="group" aria-label="Mixer height">
      <button type="button" className="btn" data-testid="mixer-shorter" aria-label="Shorter faders and meters" title="Shorter minimum fader height (faders fill the panel; the panel scrolls below this height)" disabled={view.faderHeight <= FADER_HEIGHT_MIN} onClick={() => setMixerFaderHeight(view.faderHeight - FADER_HEIGHT_STEP)}>−</button>
      <input type="range" data-testid="mixer-height" className="mx-height-range" min={FADER_HEIGHT_MIN} max={FADER_HEIGHT_MAX} step={FADER_HEIGHT_STEP} value={view.faderHeight} aria-label="Minimum fader and meter height" onChange={(e) => setMixerFaderHeight(Number(e.target.value))} />
      <button type="button" className="btn" data-testid="mixer-taller" aria-label="Taller faders and meters" title="Taller minimum fader height (faders fill the panel; the panel scrolls below this height)" disabled={view.faderHeight >= FADER_HEIGHT_MAX} onClick={() => setMixerFaderHeight(view.faderHeight + FADER_HEIGHT_STEP)}>+</button>
    </span>
    <button type="button" className="btn" data-testid="mixer-fader-top" aria-pressed={faderTop === 12} title="Fader top: +6 dB (default) or +12 dB. Changes the fader travel only; 0 dB stays at the same position and no level changes." onClick={() => setFaderTop(faderTop === 12 ? 6 : 12)}>
      {faderTop === 12 ? 'Fader top +12 dB' : 'Fader top +6 dB'}
    </button>
    {docked ? (
      <button type="button" className="btn" data-testid="mixer-width" aria-pressed={!view.wide} title="Narrow strips fit more tracks; wide strips show every control" onClick={() => setMixerWide(!view.wide)}>
        {view.wide ? 'Narrow strips' : 'Wide strips'}
      </button>
    ) : (
      <Button data-testid="mixer-nav-toggle" selected={nav.open} title="Channel list with bookmarks and recent picks beside the strips (remembered for this profile)" onClick={() => setChannelNavOpen(!nav.open)}>
        Channel list
      </Button>
    )}
    </div>
    </DetailsMenu>
  )
}

/** Spill banner + the list of strips hidden by the user (they keep playing). */
function MixerHiddenAndSpill({ section, view, vcas, spill, setSpill }: { section: MusicSection; view: MixerViewState; vcas: MixerVcas; spill: string | null; setSpill: (id: string | null) => void }): React.JSX.Element {
  return (
    <>
      {spill ? (
        <span className="mx-spill" data-testid="mixer-spill-banner" role="status">
          <span className="small">Spill: {vcas.find((v) => v.id === spill)?.name}</span>
          <Button data-testid="mixer-spill-close" title="Show every strip again (Esc)" onClick={() => setSpill(null)}>Show all</Button>
        </span>
      ) : null}
      {view.hidden.length > 0 ? (
        <span data-testid="mixer-hidden-list">
          <span className="muted small">{view.hidden.length} hidden (still playing): </span>
          {view.hidden.map((id) => (
            <Button key={id} data-testid="mixer-show" onClick={() => toggleStripHidden(id)}>
              Show {section.tracks.find((x) => x.id === id)?.name ?? id}
            </Button>
          ))}
          <Button data-testid="mixer-show-all" onClick={showAllStrips}>Show all</Button>
        </span>
      ) : null}
    </>
  )
}

function MixerViewBar({ section, docked, consoleOn, selection, view, faderTop, nav, query, noMatch, filter, setFilter, hasBuses, hasReturns, hasVcas, vcas, spill, setSpill }: {
  section: MusicSection; docked: boolean; consoleOn: boolean; selection: MixerSelection; view: MixerViewState; faderTop: number; nav: MixerNavState; query: string; noMatch: boolean
  filter: StripFilter; setFilter: (f: StripFilter) => void; hasBuses: boolean; hasReturns: boolean; hasVcas: boolean; vcas: MixerVcas; spill: string | null; setSpill: (id: string | null) => void
}): React.JSX.Element {
  const viewWindow = isViewWindow()
  return (
    <div className="mx-view" role="group" aria-label="Mixer view">
      <h3 className="music-section-title">Mixer</h3>
      {!docked ? <StripFilterButtons filter={filter} setFilter={setFilter} hasBuses={hasBuses} hasReturns={hasReturns} hasVcas={hasVcas} /> : null}
      {!docked ? <MixerChannelSearch /> : null}
      {consoleOn ? <ConsoleSwitcher /> : null}
      {!docked && query && noMatch ? <span className="muted small" role="status" data-testid="mixer-search-empty">No channel matches</span> : null}
      {!docked ? (
        <Button className="mx-width" data-testid="mixer-width" selected={!view.wide} title="Narrow strips fit more tracks; wide strips show every control" onClick={() => setMixerWide(!view.wide)}>
          Narrow / wide
        </Button>
      ) : null}
      <MixerViewMenu docked={docked} view={view} faderTop={faderTop} nav={nav} />
      <MixerViewsMenu section={section} />
      {!viewWindow ? <SnapshotMenu section={section} selected={selection} /> : null}
      {/* MIX-v3-snapshots: named mix pills (instant recall) beside the Snapshots menu; main window Mix page only. */}
      {!docked && !viewWindow ? <SnapshotPills section={section} /> : null}
      {/* MIX-v3-customize-clipboard: More ▾ (Customize, copy / paste strip settings, Paste special); main window Mix page only. */}
      {consoleOn ? <MixerMoreMenu section={section} /> : null}
      <MixerHiddenAndSpill section={section} view={view} vcas={vcas} spill={spill} setSpill={setSpill} />
      {/* FIX-UX-DAW-CARRY-5-review U4: one short line says where the editor-only controls are (help-text rule: no paragraph). */}
      {viewWindow ? (
        <span className="mx-popout-hint" data-testid="mixer-popout-hint">
          <InfoTip topic="controls in the main window">Record arm, the recorder, metronome and tuner are in the main window&apos;s mixer.</InfoTip>
        </span>
      ) : null}
    </div>
  )
}

function MixerAddRow({ focusOn, folderWhy }: { focusOn: boolean; folderWhy: string | null }): React.JSX.Element {
  return (
    <div className="mx-add" role="group" aria-label="Add routing track" hidden={focusOn}>
      <Button data-testid="mixer-add-group" onClick={() => void runCommand('music.addGroupTrack')}>
        Add group
      </Button>
      <Button data-testid="mixer-add-return" onClick={() => void runCommand('music.addReturnTrack')}>
        Add return
      </Button>
      {!isViewWindow() ? (
        <>
          <Button data-testid="mixer-add-vca" title="Add a VCA that controls the selected strips (moves their levels together, sums no audio)" onClick={() => void runCommand('music.addVca')}>
            Add VCA
          </Button>
          <Button data-testid="mixer-add-macro" title="Add a macro: one slider that fades the selected strips together" onClick={() => void runCommand('music.addMacro')}>
            Add macro
          </Button>
          <Button data-testid="mixer-add-folder" title="Put the selected strips in a new folder (one undo step; folders organise and pass on mute and solo)" onClick={() => void runCommand('music.mixerFolderFromSelection')}>
            Folder from selected
          </Button>
          <Button data-testid="mixer-modulation" title="LFOs, envelopes, step sequences and MIDI sources that move volume, pan and effect parameters" onClick={() => void runCommand('music.modulation')}>
            Modulation…
          </Button>
        </>
      ) : null}
      {folderWhy ? <p className="mx-lock-why small" role="status" data-testid="mixer-folder-why">{folderWhy}</p> : null}
    </div>
  )
}

/** The strip effects dialog (the track may have been removed while it was open: then nothing shows). */
function StripSlotsHost({ section, slots }: { section: MusicSection; slots: NonNullable<ReturnType<typeof useStripSlots>> }): React.JSX.Element | null {
  const owner = slots.chain === '@master' ? null : section.tracks.find((x) => x.id === slots.chain)
  if (owner === undefined) return null // the track was removed while the dialog was open
  return (
    <StripSlotsDialog
      key={`${slots.chain}:${JSON.stringify(slots.focus)}`}
      chain={slots.chain} name={owner?.name ?? 'Master'} inserts={owner ? owner.inserts : section.master.inserts} sends={owner?.sends}
      returns={section.tracks.filter((x) => x.type === 'aux' && x.id !== slots.chain).map((x) => ({ id: x.id, name: x.name }))}
      canSend={!!owner && SEND_TRACK_TYPES.includes(owner.type)} sampleRate={section.sampleRate} focus={slots.focus}
      onPlugins={owner && musicPluginsOn && !isViewWindow() ? () => { openStripSlots(null); setPluginsDialog(owner.id) } : undefined}
      onClose={() => openStripSlots(null)}
    />
  )
}

function MixerDialogs({ section, combined, slots, midiMapOpen, setMidiMapOpen, memoryOpen, setMemoryOpen, modulationOpen, setModulationOpen, pictureFocus, setPictureFocus, exprFocus, setExprFocus }: {
  section: MusicSection; combined: boolean; slots: ReturnType<typeof useStripSlots>
  midiMapOpen: boolean; setMidiMapOpen: (v: boolean) => void; memoryOpen: boolean; setMemoryOpen: (v: boolean) => void
  modulationOpen: boolean; setModulationOpen: (v: boolean) => void; pictureFocus: number; setPictureFocus: (n: number) => void; exprFocus: boolean; setExprFocus: (v: boolean) => void
}): React.JSX.Element {
  const viewWindow = isViewWindow()
  return (
    <>
      {/* The recorder, metronome and tuner drive the audio service from the main window only (DAW-CARRY-5). */}
      {/* Outside the Tools disclosure so the registry command (music.controllerMapping) also opens it while Tools is collapsed. */}
      {!viewWindow && midiMapOpen ? <MidiLearnDialog section={section} onClose={() => setMidiMapOpen(false)} /> : null}
      {!viewWindow && memoryOpen ? <MemoryLocationsPanel section={section} onClose={() => setMemoryOpen(false)} /> : null}
      {!viewWindow && modulationOpen ? <ModulationDialog key={pictureFocus} section={section} picture={combined} focus={pictureFocus ? (exprFocus ? 'expression' : 'picture') : undefined} onClose={() => { setModulationOpen(false); setPictureFocus(0); setExprFocus(false) }} /> : null}
      {slots ? <StripSlotsHost section={section} slots={slots} /> : null}
      {!viewWindow ? (
        <MixerToolsPanel
          section={section}
          onMidiMap={() => setMidiMapOpen(true)}
          onMemory={() => setMemoryOpen(true)}
        />
      ) : null}
    </>
  )
}

/**
 * MX-1b: fader moves. Dragging (or nudging) a fader moves the selected strips with it, keeping their offsets; Alt sets every
 * selected strip to the same value. The shown values follow the gesture, and the whole gesture is ONE `batch` command (one undo
 * step) when it ends. With no selection only the dragged strip moves. Nothing here creates a group or changes the mix ordering.
 */
export function Mixer({ section, docked = false, combined = false }: { section: MusicSection; docked?: boolean; combined?: boolean }): React.JSX.Element {
  const [midiMapOpen, setMidiMapOpen] = useState(false)
  const [memoryOpen, setMemoryOpen] = useState(false)
  const [modulationOpen, setModulationOpen] = useState(false)
  // > 0: opened by "Modulate picture…" (lands on the picture picker); bumped per run so a second run re-focuses an open dialog
  const [pictureFocus, setPictureFocus] = useState(0)
  const [exprFocus, setExprFocus] = useState(false)
  // FIX-DAW-E8b #11: Ctrl K "Controller mapping…" opens the same dialog as the Mixer > Tools button (editor window only).
  useEffect(() => isViewWindow() ? undefined : registerCommands({
    'music.controllerMapping': { run: () => setMidiMapOpen(true) },
    'music.memoryLocations': { run: () => setMemoryOpen(true) },
  }), [])
  // MX-5: Ctrl K "Effects and sends…" opens the selected track's effects dialog (the same one its chips and send bars open)
  const sectionRef = useRef(section)
  sectionRef.current = section
  useEffect(() => registerCommands({ 'music.editEffects': { run: () => { const t = pluginTarget(sectionRef.current); if (t) openStripSlots(t.id) } } }), [])
  const slots = useStripSlots()
  useEffect(() => { if (musicPluginsOn && !isViewWindow()) startSlotNotices() }, []) // DAW-E3a2: once per editor window
  // DAW-E6-3: latency / CPU figures only in the editor and only for a project with plugin slots (main polls while this is mounted)
  const perfOn = musicPluginsOn && !isViewWindow() && sectionHasPluginSlots(section)
  const pdc = usePdc(perfOn)
  const selection = useMixerSelection()
  const view = useMixerView()
  const pinned = usePinnedStrips()
  const pinnedRef = useRef(pinned)
  pinnedRef.current = pinned
  const faderTop = useFaderTop()
  // MIX-v3-pin-search-nav: channel search (name words or track number) on the Mix page; the docked mixer shows every strip.
  const nav = useMixerNav()
  useChannelHistory(!docked)
  const { consoleOn, layout, focusOn, fillOn, fillTop } = useConsoleState(docked)
  const armedCount = useArmedCount()
  const query = docked ? '' : nav.query
  const trackKey = section.tracks.map((t) => t.id).join(',')
  useEffect(() => {
    const ids = trackKey ? trackKey.split(',') : []
    pruneMixerView(ids)
    pruneMixerNav(ids)
  }, [trackKey])
  const { filter, setFilter, hasBuses, hasReturns, vcas, hasVcas, spill, setSpill, onScreen } = useStripFilter(section, docked, view, query)
  const navChannels = buildNavChannels(section, view, pinned)
  const overviewChannels = navChannels.filter((c) => { const idx = c.number - 1; return onScreen(section.tracks[idx], idx) })
  // Sidebar jump: a strip hidden by the search, the type filter or a spill comes back first, then it is selected and scrolled to.
  const jumpTo = (id: string): void => {
    const idx = section.tracks.findIndex((x) => x.id === id)
    if (idx >= 0 && !onScreen(section.tracks[idx], idx)) {
      setChannelQuery('')
      setFilter('all')
      setSpill(null)
    }
    window.setTimeout(() => revealStrip(id), 0)
  }
  // G-4: Add VCA / Add macro act on the selected strips (Ctrl K and the Add row run the same registry commands).
  const selectionRef = useRef(selection)
  selectionRef.current = selection
  useMixerHeldCommands({ docked, sectionRef, selectionRef, pinnedRef, setModulationOpen, setPictureFocus, setExprFocus })
  // MIX-v3-folders-groups: folder from selected strips / ungroup (registry commands; a refusal is shown in the Add row).
  const [folderWhy, setFolderWhy] = useState<string | null>(null)
  useFolderCommands(section, setFolderWhy)
  const { boardRef, fitPx, sbPx } = useBoardFit(docked)
  const { levelOf, faderMove, faderEnd } = useFaderGestures(section, selection)
  return (
    <div className={`mixer${view.wide ? '' : ' narrow'}${docked ? ' docked' : ''}${layout.big ? ' mx-big' : ''}${fillOn ? ' mx-fill' : ''}`} data-docked={docked} data-console={layout.id} data-fill={fillOn ? 'on' : undefined} data-testid="mixer" data-wide={view.wide} data-fader-height={view.faderHeight} style={{ '--mx-fader-h': `${view.faderHeight}px`, ...(fillOn ? { '--mx-fill-top': `${fillTop}px` } : {}) } as React.CSSProperties} role="group" aria-label="Mixer">
      {docked ? null : <RemoveTrackDialog />}
      <MixerViewBar section={section} docked={docked} consoleOn={consoleOn} selection={selection} view={view} faderTop={faderTop} nav={nav} query={query}
        noMatch={overviewChannels.length === 0} filter={filter} setFilter={setFilter} hasBuses={hasBuses} hasReturns={hasReturns} hasVcas={hasVcas} vcas={vcas} spill={spill} setSpill={setSpill} />
      {/* MIX-v3-monitor-cues: always-on monitoring bar (main window Mix page only; audio IPC stays in the main window). */}
      {consoleOn ? <MixFocusBanner /> : null}
      {!docked && !isViewWindow() ? <MonitorBar /> : null}
      {!docked ? <MixerOverview channels={overviewChannels} /> : null}
      <div className="mx-board" ref={boardRef} style={{ '--mx-sb': `${sbPx}px` } as React.CSSProperties}>
      {docked ? <RowLabels /> : null}
      {!docked && nav.open ? <MixerNavSidebar channels={navChannels} onJump={jumpTo} /> : null}
      <div className="mx-strips" data-testid="mixer-strips" style={fitPx ? { maxWidth: fitPx } : undefined}>
        {section.tracks.map((t, idx) => {
          if (!onScreen(t, idx)) return null
          return FADER_STRIP_TYPES.includes(t.type) ? (
          <TrackStrip
            key={t.id}
            section={section}
            track={t}
            number={idx + 1}
            ordinal={section.tracks.slice(0, idx).filter((x) => x.type === 'audio').length}
            db={levelOf(t.id, t.gainDb)}
            selected={selection.has(t.id)}
            folded={view.folded.includes(t.id)}
            pinIndex={pinned.indexOf(t.id)}
            narrow={!view.wide}
            docked={docked}
            {...(perfOn ? { pdc } : {})}
            onFader={(db, alt) => faderMove(t.id, db, alt)}
            onFaderEnd={faderEnd}
          />
        ) : t.type === 'folder' ? (
          // MIX-v3-folders-groups: folder strip with the combined member meter and folder M / S (applied to members by the engine).
          <FolderStrip key={t.id} section={section} track={t} number={idx + 1} selected={selection.has(t.id)} collapsed={view.collapsed.includes(t.id)} />
        ) : (
          <section key={t.id} className="mx-strip" data-testid="mixer-pending-track" aria-label={`Saved track ${t.name}`}>
            <h4 className="mx-name">{t.name}</h4>
            {t.frozen ? <FrozenControl section={section} track={t} setWhy={() => undefined} /> : null}
            <button type="button" className="btn" data-testid="mixer-hide" aria-label={`Hide ${t.name} strip`} title="Hide this strip (the track keeps playing)" onClick={() => toggleStripHidden(t.id)}>Hide</button>
          </section>
        )
        })}
        {filter === 'all' || filter === 'vcas' ? (
          <MixerVcaStrips section={section} spill={spill} faderTop={faderTop} onSpill={setSpill} />
        ) : null}
      </div>
      <MasterStrip gainDb={section.master.gainDb} panLawDb={typeof section.master.panLawDb === 'number' ? section.master.panLawDb : DEFAULT_PAN_LAW_DB} inserts={section.master.inserts} sampleRate={section.sampleRate} docked={docked} narrow={!view.wide} {...(perfOn ? { pdc } : {})} />
      <MixerLoudnessBlock />
      {consoleOn ? <MixerCustomizePanel /> : null}
      </div>
      {consoleOn ? <ConsolePanel section={section} channels={navChannels} selected={selection} onJump={jumpTo} armed={armedCount} /> : null}
      <MixerAddRow focusOn={focusOn} folderWhy={folderWhy} />
      <MixerDialogs section={section} combined={combined} slots={slots} midiMapOpen={midiMapOpen} setMidiMapOpen={setMidiMapOpen} memoryOpen={memoryOpen} setMemoryOpen={setMemoryOpen}
        modulationOpen={modulationOpen} setModulationOpen={setModulationOpen} pictureFocus={pictureFocus} setPictureFocus={setPictureFocus} exprFocus={exprFocus} setExprFocus={setExprFocus} />
    </div>
  )
}

/** Mixer › Tools: scrolls in its own area; Undock floats in the main window (audio IPC stays here); Close remembers closed. */
function MixerToolsPanel({
  section,
  onMidiMap,
  onMemory
}: {
  section: MusicSection
  onMidiMap: () => void
  onMemory: () => void
}): React.JSX.Element {
  const tools = useMixerTools()
  useEffect(() => {
    const onOpen = (): void => setMixerTools(openMixerTools(getMixerTools()))
    window.addEventListener('mm-open-mixer-tools', onOpen)
    return () => window.removeEventListener('mm-open-mixer-tools', onOpen)
  }, [])
  const body = (
    <div className="mixer-tools-body" data-testid="mixer-tools-body">
      <RecordInputs />
      <MonitorPanel />
      <MeterOptionsPanel />
      <MasteringPanel section={section} />
      <RoutingPanel section={section} />
      <GroupsPanel section={section} />
      <Button className="mixer-midi-map" data-testid="mixer-midi-map" title="Map a MIDI controller to faders, pan and transport" onClick={onMidiMap}>
        Controller mapping…
      </Button>
      <Button data-testid="mixer-memory-locations" title="Add, rename and recall memory locations and markers" onClick={onMemory}>
        Memory locations…
      </Button>
      <MetronomePanel />
      <TunerPanel />
    </div>
  )
  const head = (undocked: boolean, handle?: FloatHandleProps): React.JSX.Element => (
    <div {...handle} className={`mixer-tools-head${handle ? ' ' + handle.className : ''}`} data-testid="mixer-tools-head">
      <span className="mixer-tools-title">{undocked ? 'More tools' : 'Tools'}</span>
      <span className="mixer-tools-actions">
        {undocked ? (
          <Button kind="ghost" data-testid="mixer-tools-dock" title="Dock tools back under the mixer" onClick={() => setMixerTools(dockMixerTools(tools))}>
            Dock
          </Button>
        ) : (
          <Button kind="ghost" data-testid="mixer-tools-undock" title="Show tools in a floating panel (stays in this window so recording and the metronome keep working)" onClick={() => setMixerTools(undockMixerTools(tools))}>
            Undock
          </Button>
        )}
        <IconButton
          label="Close tools"
          data-testid="mixer-tools-close"
          title="Close tools (remembered for this profile)"
          onClick={() => setMixerTools(closeMixerTools(tools))}
        >
          ✕
        </IconButton>
      </span>
    </div>
  )

  if (tools.mode === 'closed') {
    return (
      <div className="mixer-tools is-closed" data-testid="mixer-tools" data-mode="closed">
        <Button kind="ghost" className="mixer-tools-reopen" data-testid="mixer-tools-open" title="Show recorder, monitoring, meters, mastering, metronome and tuner" onClick={() => setMixerTools(openMixerTools(tools))}>
          More tools…
        </Button>
        {/* Keep child panels mounted so Ctrl K commands (meters / mastering) stay registered. */}
        <div hidden>{body}</div>
      </div>
    )
  }

  if (tools.mode === 'undocked') {
    const float = (
      <FloatingPanel
        className="mixer-tools-float"
        testId="mixer-tools"
        label="More tools"
        rect={tools.float}
        onChange={(r) => setMixerTools(setMixerToolsFloat(getMixerTools(), r))}
        onReset={() => setMixerTools(resetMixerToolsFloat(getMixerTools()))}
      >
        {(handle) => (
          <>
            {head(true, handle)}
            {body}
          </>
        )}
      </FloatingPanel>
    )
    return (
      <>
        <div className="mixer-tools is-away" data-testid="mixer-tools-away">
          <span className="muted small">More tools are in a floating panel.</span>
          <Button kind="ghost" data-testid="mixer-tools-dock" onClick={() => setMixerTools(dockMixerTools(tools))}>
            Dock back
          </Button>
        </div>
        {typeof document !== 'undefined' ? createPortal(float, document.body) : float}
      </>
    )
  }

  return (
    <details
      className="mixer-tools"
      data-testid="mixer-tools"
      data-mode="docked"
      open
      onToggle={(e) => {
        if (!e.currentTarget.open) setMixerTools(closeMixerTools(tools))
      }}
    >
      <summary className="mixer-tools-sum">
        <span className="mixer-tools-sum-text">Tools <InfoTip topic="mixer tools">Recorder, monitoring, meters, mastering, metronome, tuner and memory locations.</InfoTip></span>
        <span
          className="mixer-tools-sum-actions"
          onClick={(e) => e.preventDefault()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <Button
            kind="ghost"
            data-testid="mixer-tools-undock"
            title="Show tools in a floating panel (stays in this window so recording and the metronome keep working)"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              setMixerTools(undockMixerTools(tools))
            }}
          >
            Undock
          </Button>
          <IconButton
            label="Close tools"
            data-testid="mixer-tools-close"
            title="Close tools (remembered for this profile)"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              setMixerTools(closeMixerTools(tools))
            }}
          >
            ✕
          </IconButton>
        </span>
      </summary>
      {body}
    </details>
  )
}
