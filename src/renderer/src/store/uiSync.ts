import { allRefs, refKey } from '../../../shared/montage/edit'
import { emptyUi, musicMeterFrame, MusicMeterWants, parseUiIntent, type UiClock, type UiIntent, type UiState } from '../../../shared/uiSync'
import { readMusic } from '../../../shared/music/model'
import { activePreview, onActivePreview } from '../preview/active'
import { loudnessSnapshot, onLoudness } from '../preview/loudness'
import { getMonitor, onMonitor, setMonitor } from '../preview/monitor'
import type { PreviewEngine } from '../preview/engine'
import type { TimelineViewState } from '../../../shared/timelineView'
import { getSelection, setSelection, subscribeSelection } from './selection'
import { applyRemoteTimelineView, bindTimelineProject, getTimelineView, subscribeTimelineView } from './timelineView'
import * as store from './project'
import { applyRemoteMusicSelection, musicSelection, subscribeMusicSelection } from './musicSelection'
import type { MusicSelection } from '../../../shared/music/inspectorKinds'

/**
 * Editor side of the shared UI state (D3.6, `shared/uiSync.ts`). It follows the selection store and the active
 * preview, takes the rest (scenes, selected panel, saved looks, import progress, jobs) from `set()`, and publishes to
 * the pop-out windows while there are any. A view's intent is validated and then run here: a `set` goes through the same
 * setters the editor's own UI uses, a `cmd` through `run` (App's handlers, or the preview engine for transport).
 */
export interface UiSyncOptions {
  /** App-owned commands (dialogs, the import scan, the export dialog, saved looks). */
  run: (name: string, args: unknown) => void
  setScenes: (ids: string[]) => void
  setPanel: (i: number) => void
}

export interface UiSync {
  /** The state App owns; published when it changed. */
  set: (patch: Partial<Pick<UiState, 'scenes' | 'panel' | 'presets' | 'scan' | 'jobs' | 'performance' | 'inspector' | 'kind'>>) => void
  setViews: (n: number) => void
  /** The full state for one view that just opened or asked again. */
  snapshotTo: (viewId: number) => void
  stop: () => void
}

const METER_MS = 100
const WANT_MS = 3000

export function startUiSync(o: UiSyncOptions): UiSync {
  const api = window.api.ui
  const state = emptyUi()
  let views = 0
  let except: number | undefined

  const publish = (patch: Partial<UiState>, skip?: number): void => {
    Object.assign(state, patch)
    if (views > 0) api.publish({ kind: 'state', patch }, skip)
  }

  // Selection: what the editor's own UI or a view's intent set.
  const selectionPatch = (): Partial<UiState> => {
    const s = getSelection()
    return { selection: { keys: [...s.keys], anchor: s.anchor } }
  }
  state.selection = selectionPatch().selection!
  const offSelection = subscribeSelection(() => publish(selectionPatch(), except))

  // Timeline view state follows the open project's path; the editor owns it, a pop-out's changes arrive as intents.
  bindTimelineProject(store.getState().filePath)
  state.timelineView = getTimelineView()
  const offTimelineView = subscribeTimelineView(() => publish({ timelineView: getTimelineView() }, except))
  const offProjectPath = store.subscribe(() => bindTimelineProject(store.getState().filePath))

  // DAW-CARRY-5b: the Music Studio selection (ids only), so a music pop-out and the editor's Inspector show the same thing.
  const musicPatch = (): Partial<UiState> => {
    const m = musicSelection()
    return { musicSelection: { clips: [...m.clips], track: m.track, ...(m.midi ? { midi: { clipId: m.midi.clipId, noteIds: [...m.midi.noteIds] } } : {}) } }
  }
  state.musicSelection = musicPatch().musicSelection!
  const offMusicSelection = subscribeMusicSelection(() => publish(musicPatch(), except))

  // The listening volume and the loudness measurements are the editor's too (it plays the sound).
  state.monitor = getMonitor()
  state.loudness = loudnessSnapshot()
  const offMonitor = onMonitor((m) => publish({ monitor: m }))
  const offLoudness = onLoudness(() => publish({ loudness: loudnessSnapshot() }))

  // The preview clock and meters: only while views exist, and levels only while a view shows meters.
  const wants = new Map<number, { ids: string[]; until: number }>()
  const wantedIds = (): string[] | null => {
    const now = Date.now()
    const ids = new Set<string>()
    let any = false
    for (const [v, w] of wants) {
      if (w.until < now) {
        wants.delete(v)
        continue
      }
      any = true
      for (const id of w.ids) ids.add(id)
    }
    return any ? [...ids] : null
  }
  let engine: PreviewEngine | null = null
  let offEngine: (() => void) | null = null
  let lastMeter = 0
  const clockOf = (e: PreviewEngine, withMeters: boolean): UiClock => {
    const s = e.getState()
    const ids = withMeters ? wantedIds() : null
    return {
      time: s.time,
      now: e.now(),
      duration: s.duration,
      fps: s.fps,
      playing: s.playing,
      rate: s.rate ?? 1,
      dir: s.dir ?? 1,
      skipped: !!s.skipped,
      buffering: s.buffering,
      preparing: s.preparing,
      flashing: e.isFlashing,
      loudnessKey: e.loudnessKey,
      levels: ids ? e.levels() : state.clock?.levels ?? { music: 0, panels: 0, master: 0, clipping: false, dropped: 0 },
      channels: ids ? e.channelLevels(ids) : (state.clock?.channels ?? {})
    }
  }
  // A clock update the throttle swallowed (e.g. Stop: pause, rate and seek in a few ms) goes out on the next tick.
  let pending = false
  const sendClock = (force = false): void => {
    if (!engine || views === 0) return
    const t = performance.now()
    if (!force && t - lastMeter < METER_MS) {
      pending = true
      return
    }
    pending = false
    lastMeter = t
    publish({ clock: clockOf(engine, true) })
  }
  const follow = (e: PreviewEngine | null): void => {
    if (e === engine) return
    offEngine?.()
    engine = e
    // A change of play/pause, direction or speed is sent at once (the 100 ms throttle may not swallow the last word of a run).
    let shape = ''
    offEngine = e
      ? e.subscribe((s) => {
          const now = `${s.playing}|${s.rate ?? 1}|${s.dir ?? 1}`
          const changed = now !== shape
          shape = now
          sendClock(changed)
        })
      : null
    if (!e) publish({ clock: null })
  }
  const offActive = onActivePreview(follow)
  follow(activePreview())
  // Meters move without a state change while playing: keep sending while someone asked for them.
  const timer = setInterval(() => {
    if (engine && views > 0 && (pending || wantedIds())) sendClock()
  }, METER_MS)

  // DAW-CARRY-5c: the Music mixer pop-out's meters. The editor listens to its own `audio:meters` only while a musicMixer window
  // asks, and sends each asking view a capped frame (no input level, only the current section's tracks) through the targeted
  // `ui:snapshotTo`, at most ~30 Hz per view. `audio:meters` itself never reaches a view.
  const musicWants = new MusicMeterWants()
  let offMusicMeters: (() => void) | null = null
  const stopMusicMeters = (): void => {
    musicWants.clear()
    offMusicMeters?.()
    offMusicMeters = null
  }
  const relayMusicMeters = (m: unknown): void => {
    const now = Date.now()
    if (!musicWants.live(now).length) {
      stopMusicMeters()
      return
    }
    const due = musicWants.due(now)
    if (!due.length) return
    const read = readMusic(store.getState().project.music)
    const frame = musicMeterFrame(m, new Set(read.status === 'ok' ? read.section.tracks.map((t) => t.id) : []))
    for (const v of due) api.snapshotTo(v, { kind: 'musicMeters', frame })
    musicFramesSent += due.length
  }
  let musicFramesSent = 0
  // In-app check hook (read-only, same pattern as `__mmSel`): who asks, whether the editor listens, frames sent so far.
  ;(window as unknown as { __mmMusicMeters?: unknown }).__mmMusicMeters = { asking: () => musicWants.live(Date.now()).length, relaying: () => offMusicMeters !== null, sent: () => musicFramesSent }
  const askMusicMeters = (from: number, panel: string | null, on: boolean): void => {
    if (!musicWants.ask(from, panel, on, Date.now())) return
    if (musicWants.live(Date.now()).length) offMusicMeters ??= window.api.audio.onMeters(relayMusicMeters)
    else stopMusicMeters()
  }
  // A new or closed project, or the lock (which also closes the pop-outs), ends every ask.
  const offBoundary = store.onDocumentBoundary(stopMusicMeters)

  const exec = (name: string, args: unknown, from: number, panel: string | null = null): void => {
    const e = engine
    switch (name) {
      case 'musicMeters':
        askMusicMeters(from, panel, (args as { on: boolean }).on)
        return
      case 'seek':
        e?.seek(args as number)
        return
      case 'play':
        void e?.play()
        return
      case 'pause':
        e?.pause()
        return
      case 'toggle':
        e?.toggle()
        return
      case 'stop':
        e?.stop()
        return
      case 'reverse':
        void e?.playReverse()
        return
      case 'rate':
        e?.setRate(args as number)
        return
      case 'step':
        e?.step(args as number)
        return
      case 'flash':
        e?.setFlashing(args as boolean)
        sendClock(true)
        return
      case 'meters': {
        const a = args as { on: boolean; ids: string[] }
        if (a.on) wants.set(from, { ids: a.ids, until: Date.now() + WANT_MS })
        else wants.delete(from)
        return
      }
      case 'monitor':
        setMonitor(args as { db: number; mute: boolean })
        return
      default:
        o.run(name, args)
    }
  }

  const handle = (from: number, raw: unknown, panel: string | null): void => {
    const intent: UiIntent | null = parseUiIntent(raw)
    if (!intent) return
    if (intent.kind === 'cmd') {
      exec(intent.name, intent.args, from, panel)
      return
    }
    except = from // the sender already shows what it set
    try {
      if (intent.key === 'selection') {
        const v = intent.value as { keys: string[]; anchor: string | null }
        const exists = new Set(allRefs(store.getState().project.arrangement).map(refKey))
        const keys = v.keys.filter((k) => exists.has(k))
        const anchor = v.anchor && exists.has(v.anchor) ? v.anchor : null
        setSelection(keys, anchor)
        // Something the sender asked for was dropped: tell it too.
        if (keys.length !== v.keys.length || anchor !== v.anchor) publish(selectionPatch())
      } else if (intent.key === 'scenes') o.setScenes(intent.value as string[])
      else if (intent.key === 'panel') o.setPanel(intent.value as number)
      else if (intent.key === 'timelineView') applyRemoteTimelineView(intent.value as TimelineViewState)
      else if (intent.key === 'musicSelection') applyRemoteMusicSelection(intent.value as MusicSelection)
    } finally {
      except = undefined
    }
  }
  // `panel` is what main's own window registry says the sender shows (null: unknown); never read from the intent.
  const offIntent = api.onIntent(({ from, panel, intent }) => handle(from, intent, typeof panel === 'string' ? panel : null))

  return {
    set: (patch) => {
      // Only what changed is sent (App calls this on every render of the values it passes).
      const changed: Partial<UiState> = {}
      for (const k of Object.keys(patch) as (keyof typeof patch)[]) if (state[k] !== patch[k]) (changed as Record<string, unknown>)[k] = patch[k]
      if (Object.keys(changed).length) publish(changed)
    },
    setViews: (n) => {
      views = n
      if (n > 0) sendClock(true)
      else stopMusicMeters()
    },
    snapshotTo: (viewId) => {
      if (engine) state.clock = clockOf(engine, false)
      api.snapshotTo(viewId, { kind: 'state', patch: { ...state, selection: selectionPatch().selection! } })
    },
    stop: () => {
      offSelection()
      offTimelineView()
      offMusicSelection()
      offProjectPath()
      offMonitor()
      offLoudness()
      offActive()
      offEngine?.()
      offIntent()
      offBoundary()
      stopMusicMeters()
      clearInterval(timer)
    }
  }
}
