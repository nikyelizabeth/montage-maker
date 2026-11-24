/**
 * Mixer meter bridge loudness block and custom mixer views (R12b-mixer-views-meters).
 *
 * - Loudness block: a card beside the Master strip with the engine's master loudness (momentary, short-term, integrated LUFS,
 *   LRA, true peak) against a chosen target. Readings come only from the engine's `meters` events (MT1/MT2 master analysis);
 *   the analysis itself stays owned by Mixer > Tools > Scopes (`music.masteringScopes`), the card's Measure button runs that
 *   same command. Nothing is invented: without a reading every value is "—".
 * - Mixer views: named snapshots of how the mixer is drawn, kept in the profile (view preference, never in the project) and
 *   recalled in one click. Recalling never changes a track, a level or an export.
 */
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { sanitizeLoudness, type LoudnessReading } from '../../../../shared/audioProtocol'
import {
  LOUDNESS_TARGETS, bridgeNumber, loudnessBridge, loudnessTarget, sanitizeLoudnessTarget, targetWord, type LoudnessTargetId
} from '../../../../shared/mixerViewLoudness'
import {
  MAX_VIEW_NAME, deleteView, recallView, renameView, sanitizeSavedViews, saveView, viewMatches, viewToggles, type SavedMixerView
} from '../../../../shared/mixerViewPresets'
import { setMixerFaderHeight, setMixerWide, toggleFolderCollapsed, toggleStripFolded, toggleStripHidden, useMixerView } from '../../store/mixerView'
import { onAudioMeters } from '../../store/viewUi'
import { registerCommands, runCommand } from '../../store/commands'
import { getState, isViewWindow } from '../../store/project'
import { Button, Checkbox, Select, TextField } from '../../ui'
import { DetailsMenu } from '../../ui/DetailsMenu'
import { InfoTip } from '../InfoTip'
import { LevelMeter } from './Strip'
import {
  clearLoudnessHistory, loudnessHistoryNow, setLoudnessSource, sparkPoints, subscribeLoudnessHistory, type LoudnessHistory
} from './loudnessHistory'
import { setMeterBridge, useMeterBridge } from './meterOptions'

// ---- profile preferences (localStorage, like the meter options) ----

const VIEWS_KEY = 'mm.mixerViews'
const LOUD_KEY = 'mm.mixerLoudness'

interface LoudnessPrefs { shown: boolean; target: LoudnessTargetId }

function read(key: string): unknown {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
function write(key: string, v: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(v))
  } catch {
    /* view preference only */
  }
}
function loadLoudness(): LoudnessPrefs {
  const o = read(LOUD_KEY)
  const r = typeof o === 'object' && o !== null ? (o as Record<string, unknown>) : {}
  return { shown: r['shown'] !== false, target: sanitizeLoudnessTarget(r['target']) }
}

let views: SavedMixerView[] = sanitizeSavedViews(read(VIEWS_KEY))
let loud: LoudnessPrefs = loadLoudness()
const listeners = new Set<() => void>()
const subscribe = (cb: () => void): (() => void) => {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
const notify = (): void => {
  for (const l of listeners) l()
}
function setViews(next: SavedMixerView[]): void {
  views = next
  write(VIEWS_KEY, views)
  notify()
}
export function setLoudnessPrefs(patch: Partial<LoudnessPrefs>): void {
  loud = { shown: patch.shown ?? loud.shown, target: sanitizeLoudnessTarget(patch.target ?? loud.target) }
  write(LOUD_KEY, loud)
  notify()
}
export const useLoudnessPrefs = (): LoudnessPrefs => useSyncExternalStore(subscribe, () => loud)
const useSavedViews = (): SavedMixerView[] => useSyncExternalStore(subscribe, () => views)

/** Turns the mixer into a saved view (view stores only; unknown strip ids of the open project are skipped). */
function applySavedView(saved: SavedMixerView, trackIds: readonly string[], current: ReturnType<typeof useMixerView>): void {
  const want = recallView(saved, trackIds)
  const t = viewToggles(current, want)
  for (const id of t.hidden) toggleStripHidden(id)
  for (const id of t.collapsed) toggleFolderCollapsed(id)
  for (const id of t.folded) toggleStripFolded(id)
  setMixerWide(want.wide)
  setMixerFaderHeight(want.faderHeight)
  setMeterBridge({ mode: saved.meterMode })
  setLoudnessPrefs({ shown: saved.loudness })
}

// ---- loudness block ----

/** The latest master loudness reading from the engine's meters events (null while the analysis is off). */
function useMasterLoudness(): LoudnessReading | null {
  const [r, setR] = useState<LoudnessReading | null>(null)
  useEffect(
    () =>
      onAudioMeters((m) => {
        const o = typeof m === 'object' && m !== null ? (m as Record<string, unknown>) : {}
        setR(sanitizeLoudness(o['loudness']))
      }),
    []
  )
  return r
}

const barDb = (v: number | null): number => (v === null ? -60 : Math.max(-60, Math.min(0, v)))

/** Meter-bridge card beside the Master strip: master loudness against the chosen target. */
export function MixerLoudnessBlock(): React.JSX.Element | null {
  const prefs = useLoudnessPrefs()
  const reading = useMasterLoudness()
  // MIX-v3-meters-loudness: Ctrl K "Clear loudness history" whenever the Mix page (and so this card's slot) is mounted.
  useEffect(() => (isViewWindow() ? undefined : registerCommands({ 'music.loudnessHistoryClear': { run: clearLoudnessHistory } })), [])
  if (!prefs.shown) return null
  const t = loudnessTarget(prefs.target)
  const b = loudnessBridge(reading, prefs.target)
  const rows: [string, string, string, string][] = [
    ['M', bridgeNumber(b.bars.momentary), 'Momentary loudness (400 ms), LUFS', 'momentary'],
    ['S', bridgeNumber(b.bars.shortTerm), 'Short-term loudness (3 s), LUFS', 'short'],
    ['I', bridgeNumber(b.bars.integrated), 'Integrated loudness since the analysis started, LUFS', 'integrated'],
    ['LRA', b.bars.lra === null ? '—' : b.bars.lra.toFixed(1), 'Loudness range, LU', 'lra'],
    ['TP', bridgeNumber(b.bars.truePeak), 'True peak of the louder channel, dBTP', 'truepeak']
  ]
  const spoken = b.live
    ? `Master loudness: momentary ${b.momentary}, short-term ${b.shortTerm}, integrated ${b.integrated}, ${b.delta} against ${t.label}, ${targetWord(b.target)}; range ${b.lra}; true peak ${b.truePeak}${b.truePeakOver ? `, above ${t.ceilingDbtp} dBTP` : ''}`
    : 'Master loudness: no reading. Turn on the loudness analysis to measure.'
  return (
    <section className="mx-strip mx-loudness" data-testid="mixer-loudness" data-live={b.live} data-target={b.target} aria-label="Master loudness">
      <div className="mx-top" aria-hidden="true" />
      <h4 className="mx-name">
        LUFS
        <InfoTip topic="Loudness block">
          Master loudness measured off the audio thread: M momentary (400 ms), S short-term (3 s), I integrated since the analysis
          started, LRA loudness range, TP true peak. The target line compares I with the chosen target; ±1 LU counts as on target.
          Measuring never changes the sound or an export.
        </InfoTip>
      </h4>
      <p className="sr-only" aria-live="off" data-testid="mixer-loudness-spoken">{spoken}</p>
      <div className="mu-fader-row mx-loud-bars" aria-hidden="true">
        <LevelMeter kind="lufs" db={barDb(b.bars.momentary)} label="Momentary" vertical />
        <LevelMeter kind="lufs" db={barDb(b.bars.shortTerm)} label="Short-term" vertical />
        <LevelMeter kind="lufs" db={barDb(b.bars.integrated)} label="Integrated" vertical />
      </div>
      <dl className="mx-loud-rows" aria-hidden="true">
        {rows.map(([k, v, title, id]) => (
          <div key={k} className={`mx-loud-row${id === 'truepeak' && b.truePeakOver ? ' is-over' : ''}`} title={title} data-testid={`mixer-loudness-${id}`}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p className={`mx-loud-target is-${b.target}`} data-testid="mixer-loudness-delta" title={`${t.title}. ${targetWord(b.target)}`} aria-hidden="true">
        {b.delta === '—' ? t.label : b.delta}
      </p>
      <LoudnessSparkline compact />
      {!isViewWindow() ? (
        <Button
          className="mx-loud-measure"
          data-testid="mixer-loudness-measure"
          title="Turn the master loudness analysis on or off (the same switch as Mixer › Tools › Scopes)"
          onClick={() => void runCommand('music.masteringScopes')}
        >
          Measure
        </Button>
      ) : null}
    </section>
  )
}

// ---- loudness history (MIX-v3-meters-loudness) ----

setLoudnessSource(onAudioMeters)
const useLoudnessHistory = (): LoudnessHistory => useSyncExternalStore(subscribeLoudnessHistory, loudnessHistoryNow)

/** Short-term loudness of the last two minutes as a line (engine readings only; empty while the analysis is off). */
function LoudnessSparkline({ compact }: { compact?: boolean }): React.JSX.Element {
  const h = useLoudnessHistory()
  const w = compact ? 60 : 300
  const ht = compact ? 18 : 28
  const pts = sparkPoints(h.points, w, ht)
  return (
    <svg
      className={`mx-loud-spark${compact ? ' is-compact' : ''}`}
      data-testid={compact ? 'mixer-loudness-spark' : 'mixer-loudness-history-spark'}
      data-points={h.points.length}
      viewBox={`0 0 ${w} ${ht}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={h.points.length ? `Short-term loudness history, ${h.points.length} seconds, latest ${h.points[h.points.length - 1]!.lufs.toFixed(1)} LUFS` : 'Short-term loudness history: no readings yet'}
    >
      <title>{h.points.length ? 'Short-term loudness (3 s) of the last two minutes' : 'No loudness readings yet: turn on Measure'}</title>
      {pts ? <polyline points={pts} fill="none" vectorEffect="non-scaling-stroke" /> : null}
    </svg>
  )
}

/** Mastering console: LOUDNESS HISTORY card (MixerV3-mastering.png): sparkline + Integrated / Short / TP fields. */
export function LoudnessHistoryCard(): React.JSX.Element {
  const prefs = useLoudnessPrefs()
  const h = useLoudnessHistory()
  const b = loudnessBridge(h.last, prefs.target)
  const fields: [string, string, string, string][] = [
    ['Integrated', bridgeNumber(b.bars.integrated), 'Integrated loudness since the analysis started, LUFS', 'integrated'],
    ['Short', bridgeNumber(b.bars.shortTerm), 'Short-term loudness (3 s), LUFS', 'short'],
    ['TP', bridgeNumber(b.bars.truePeak), 'True peak of the louder channel, dBTP', 'truepeak'],
  ]
  const empty = h.points.length === 0 && !b.live
  return (
    <section className="mx-loud-history" data-testid="mixer-loudness-history" data-live={b.live} aria-label="Loudness history">
      <h4 className="mx-console-head">
        Loudness history
        <InfoTip topic="Loudness history">
          Short-term master loudness (3 s) of the last two minutes, from the master loudness analysis. Turn it on with Measure or
          Mixer › Tools › Scopes. Measuring never changes the sound or an export.
        </InfoTip>
      </h4>
      {empty ? (
        <p className="small muted" role="status" data-testid="mixer-loudness-history-empty">
          No loudness history yet. Turn on Measure (or Tools › Scopes) while the mix plays to draw the last two minutes.
        </p>
      ) : (
        <LoudnessSparkline />
      )}
      <div className="mx-loud-fields">
        {fields.map(([k, v, title, id]) => (
          <span key={id} className={`mx-loud-field${id === 'truepeak' && b.truePeakOver ? ' is-over' : ''}`} title={title} data-testid={`mixer-loudness-history-${id}`}>
            {k} {v}
          </span>
        ))}
      </div>
      {!isViewWindow() ? (
        <div className="mx-console-row">
          {/* FIX-MIX-v3-meters-loudness-review: one Measure on screen; it lives on the LUFS card (music.masteringScopes). */}
          <Button kind="ghost" data-testid="mixer-loudness-history-clear" disabled={h.points.length === 0} title="Clear the drawn loudness history (view only; the analysis keeps running)" onClick={clearLoudnessHistory}>
            Clear history
          </Button>
        </div>
      ) : null}
    </section>
  )
}

// ---- mixer views menu ----

const isProtected = (): boolean => getState().protection !== null

/** "Views" menu in the mixer header: save, recall, rename and delete named mixer views; loudness block on/off and target. */
export function MixerViewsMenu({ section }: { section: MusicSection }): React.JSX.Element {
  const list = useSavedViews()
  const view = useMixerView()
  const meter = useMeterBridge()
  const prefs = useLoudnessPrefs()
  const [name, setName] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null)
  const trackIds = section.tracks.map((t) => t.id)
  const current = { view, meterMode: meter.mode, loudness: prefs.shown }
  const active = list.find((v) => viewMatches(v, current, trackIds)) ?? null
  const nextName = name.trim() || `View ${list.length + 1}`

  const save = (): void => {
    const prot = isProtected()
    const r = saveView(list, nextName, current, `mv-${crypto.randomUUID().slice(0, 12)}`, prot)
    if (!r.ok) return setMsg(r.error)
    setViews(r.views)
    setName('')
    setMsg(`${r.replaced ? 'Updated' : 'Saved'} view "${r.saved.name}".${prot ? ' Protected project: hidden and folded strips are not kept.' : ''}`)
  }

  return (
    <DetailsMenu
      className="mx-menu mx-views-menu"
      data-testid="mixer-views"
      summaryClassName="ui-btn ui-btn-secondary mixsnap-sum"
      summary={<>{active ? active.name : 'Views'} <span aria-hidden="true">▾</span></>}
      summaryLabel={active ? `Mixer views, current: ${active.name}` : 'Mixer views'}
      summaryTitle="Saved mixer views: which strips show, strip width, fader height, meter type and the loudness block"
      onClose={() => { setMsg(null); setRenaming(null) }}
    >
      <div className="mixsnap mx-views">
        <div className="mixsnap-row">
          <TextField label="View name" value={name} placeholder={nextName} maxLength={MAX_VIEW_NAME} data-testid="mixer-view-name" onChange={setName} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save() } }} />
          <Button data-testid="mixer-view-save" title="Keep how the mixer looks now under this name (a view with the same name is replaced)" onClick={save}>Save view</Button>
        </div>
        <ul className="mixsnap-list" aria-label="Saved mixer views" data-testid="mixer-view-list">
          {list.length === 0 ? <li className="small muted">No saved views yet.</li> : null}
          {list.map((v) => (
            <li key={v.id} data-testid="mixer-view-item" data-active={active?.id === v.id}>
              {renaming?.id === v.id ? (
                <span className="mixsnap-row">
                  <TextField label="New name" value={renaming.name} maxLength={MAX_VIEW_NAME} data-testid="mixer-view-rename-field" onChange={(n) => setRenaming({ id: v.id, name: n })} />
                  <Button data-testid="mixer-view-rename-ok" onClick={() => { const r = renameView(list, v.id, renaming.name); if (!r.ok) return setMsg(r.error); setViews(r.views); setRenaming(null); setMsg(null) }}>Rename</Button>
                  <Button onClick={() => setRenaming(null)}>Cancel</Button>
                </span>
              ) : (
                <span className="mixsnap-row">
                  <span className="mixsnap-name">{v.name}</span>
                  <Button data-testid="mixer-view-recall" selected={active?.id === v.id} title="Show the mixer like this view (strips keep playing; no level changes)" onClick={() => { applySavedView(v, trackIds, view); setMsg(`Showing view "${v.name}".`) }}>Show</Button>
                  <Button data-testid="mixer-view-rename" onClick={() => setRenaming({ id: v.id, name: v.name })}>Rename</Button>
                  <Button data-testid="mixer-view-delete" title="Delete this saved view (the mixer stays as it is)" onClick={() => { setViews(deleteView(list, v.id)); setMsg(`Deleted view "${v.name}".`) }}>Delete</Button>
                </span>
              )}
            </li>
          ))}
        </ul>
        <div className="mixsnap-row" role="group" aria-label="Loudness block">
          <Checkbox label="Loudness block" checked={prefs.shown} testId="mixer-loudness-shown" title="Show the master loudness card beside the Master strip" onChange={(on) => setLoudnessPrefs({ shown: on })} />
          <Select
            label="Target"
            testId="mixer-loudness-target"
            title={loudnessTarget(prefs.target).title}
            options={LOUDNESS_TARGETS.map((t) => ({ value: t.id, label: t.label }))}
            value={prefs.target}
            onChange={(id: LoudnessTargetId) => setLoudnessPrefs({ target: id })}
          />
        </div>
        {msg ? <p className="small" role="status" data-testid="mixer-view-msg">{msg}</p> : null}
      </div>
    </DetailsMenu>
  )
}
