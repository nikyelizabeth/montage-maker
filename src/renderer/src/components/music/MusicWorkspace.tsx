import { useEffect, useMemo, useState } from 'react'
import { TempoMap } from '../../../../shared/music/timebase'
import { normalizeDevicePrefs, parseDeviceState, type DeviceChoice } from '../../../../shared/audioDevices'
import { INSTRUMENT_HOST_TRACK_TYPES, readMusic, type MusicSection } from '../../../../shared/music/model'
import { cleanReason, fromDeviceState, STARTING, statusLabel, type EngineStatus } from '../../../../shared/music/engineStatus'
import type { WorkspaceView } from '../../../../shared/workspaceMode'
import { registerMusicShortcuts } from '../../store/musicShortcuts'
import { startMidiControlDispatch } from '../../store/midiControl'
import { startTimecodeFollow } from '../../store/timecodeFollow'
import { useEngineSection } from '../../store/automationControl'
import { metronomeExtra, useMetronome } from '../../store/musicMetronome'
import { sectionRefs } from '../../../../shared/audioPlayback'
import { getMusicViewMode, panelsFor, setMusicViewMode, toggleEditMix, useMusicViewMode } from './musicViewMode'
import { Button, Notice, Popover } from '../../ui'
import { registerCommands, runCommand } from '../../store/commands'
import { Detached } from '../PopOut'
import { useDetached } from '../../store/workspace'
import { Arrangement } from './Arrangement'
import { Mixer } from './Mixer'
import { MusicActivityCentre } from './MusicActivityCentre'
import { LowerPanel } from './LowerPanel'
import { TransportBar } from './TransportBar'
import { useTrackCommands } from './useTrackCommands'
import { PluginEditorsList } from './PluginEditorsList'
import { LoopBrowserHost } from './LoopBrowserHost'
import { AdrCueHost } from './AdrCuePanel'
import { SfxSpottingHost } from './SfxSpottingPanel'
import { DialogueConformHost } from './DialogueConformPanel'
import { SpectralRepairHost } from './SpectralRepairPanel'
import { PostCueSheetHost } from './PostCueSheetPanel'
import { useEditorProject, usePluginEditorCommands } from '../../store/plugins'
import { musicRenderRefusal } from '../../../../shared/music/availability'
import { audioOnlySection } from '../../../../shared/music/instrumentScore'

/**
 * The Music Studio area of the one project (DAW-B6). It shows the audio engine status (starting / ready / unavailable with the
 * reason) with a way into device setup, and an honest guided empty state. The Arrangement and Mixer panels arrive with task 3290;
 * nothing here pretends to be them. The engine is asked only when this workspace is open, never at app startup.
 */
type Reply = { ok?: boolean; error?: string; [k: string]: unknown }
const asReply = (v: unknown): Reply => (typeof v === 'object' && v !== null ? (v as Reply) : { ok: false, error: 'No answer from the audio engine.' })

function useEngineStatus(): EngineStatus {
  const [status, setStatus] = useState<EngineStatus>(STARTING)
  useEffect(() => {
    let alive = true
    const off = window.api.audio.onState((s) => {
      if (alive) setStatus(fromDeviceState(parseDeviceState(s)))
    })
    void (async () => {
      const r = asReply(await window.api.audio.setup())
      if (!alive) return
      if (r.ok === false) return setStatus({ kind: 'unavailable', reason: cleanReason(r.error) })
      const live = parseDeviceState(r['state'])
      if (live.state === 'open') return setStatus(fromDeviceState(live))
      const resolved = r['resolved'] as { choice: DeviceChoice | null } | undefined
      const choice = resolved?.choice ?? normalizeDevicePrefs(r['saved']) ?? null
      if (!choice) return setStatus({ kind: 'unavailable', reason: 'No audio output device was found. Open device setup to choose one.' })
      const o = asReply(await window.api.audio.open(choice))
      if (!alive) return
      setStatus(o.ok === false ? { kind: 'unavailable', reason: cleanReason(o.error, 'The audio device could not be opened.') } : fromDeviceState(parseDeviceState(o['value'])))
    })()
    return () => {
      alive = false
      off()
    }
  }, [])
  return status
}

// Height of the arrangement area above the mixer: view state only (local storage), never part of the project.
const ARR_KEY = 'mm.music.arrangementHeight'
const ARR_MIN = 120
const ARR_MAX = 900
const ARR_DEFAULT = 300
const clampArrH = (n: number): number => Math.max(ARR_MIN, Math.min(ARR_MAX, Math.round(n)))
function loadArrH(): number {
  try {
    const n = Number(localStorage.getItem(ARR_KEY))
    return Number.isFinite(n) && n > 0 ? clampArrH(n) : ARR_DEFAULT
  } catch {
    return ARR_DEFAULT
  }
}

// Width of the mixer docked on the right: view state only (local storage), never part of the project.
const DOCK_KEY = 'mm.music.mixerDockWidth'
const DOCK_MIN = 260
const DOCK_MAX = 900
const DOCK_DEFAULT = 420
const clampDock = (n: number): number => Math.max(DOCK_MIN, Math.min(DOCK_MAX, Math.round(n)))
function loadDock(): number {
  try {
    const n = Number(localStorage.getItem(DOCK_KEY))
    return Number.isFinite(n) && n > 0 ? clampDock(n) : DOCK_DEFAULT
  } catch {
    return DOCK_DEFAULT
  }
}

// Feature-limitation notices hidden in this app session (session storage: view state only, never part of the project).
const NOTICE_KEY = 'mm.music.hiddenNotices'
/** POLISH-DAW-E10 N4: takes intro dismissed per profile (Electron partition / localStorage), never project data. */
const TAKES_NOTICE_KEY = 'mm.music.takesNoticeHidden'
function loadHiddenNotices(): string[] {
  try {
    const v: unknown = JSON.parse(sessionStorage.getItem(NOTICE_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : []
  } catch {
    return []
  }
}
function loadTakesNoticeHidden(): boolean {
  try {
    return localStorage.getItem(TAKES_NOTICE_KEY) === '1'
  } catch {
    return false
  }
}

/** The insert-effects notice can be hidden for this session; a different limitation text (another project or feature) shows again. */
function useHiddenNotice(limitation: string | null): { noticeHidden: boolean; hideNotice: () => void } {
  // Mix render keeps refusing on its own (RenderMixDialog / main), so hiding the notice never hides the refusal.
  const [hidden, setHidden] = useState(loadHiddenNotices)
  const hideNotice = (): void => {
    if (!limitation) return
    const next = [...hidden, limitation]
    setHidden(next)
    try {
      sessionStorage.setItem(NOTICE_KEY, JSON.stringify(next))
    } catch {
      /* view state only */
    }
  }
  return { noticeHidden: !!limitation && hidden.includes(limitation), hideNotice }
}

/** Persists a view-state number (panel size) to local storage; never part of the project. */
function useStoredNumber(key: string, value: number): void {
  useEffect(() => {
    try {
      localStorage.setItem(key, String(value))
    } catch {
      /* view state only */
    }
  }, [key, value])
}

/** The engine follows the section: after an edit (debounced) the clips are loaded and the graph is set, so play streams audio. Returns the sync error, if any. */
function useEngineSync(ready: boolean, section: MusicSection | null): string {
  const [syncError, setSyncError] = useState('')
  const metronome = useMetronome()
  useEffect(() => {
    if (!ready || !section) return
    let alive = true
    const timer = setTimeout(() => {
      // The metronome clicks (when on) ride along with the graph; changing a metronome setting re-syncs it.
      void (window.api.audio.playback.sync(section, sectionRefs(section), metronomeExtra(section, { ...metronome, countInBeats: 0 })) as Promise<Reply | undefined>).then((r) => {
        if (alive) setSyncError(r && r.ok === false ? String(r.error ?? 'The audio engine did not accept the music.') : '')
      })
    }, 200)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [ready, section, metronome])
  return syncError
}

interface ResizeHandleProps {
  className: string
  orientation: 'horizontal' | 'vertical'
  label: string
  min: number
  max: number
  value: number
  testId: string
  /** +1: the value grows with the pointer; -1: it shrinks (a dock on the right edge). */
  dragSign: 1 | -1
  /** Arrow key -> change of the value. */
  keyDeltas: Record<string, number>
  clamp: (n: number) => number
  onChange: (n: number) => void
}

/** A keyboard- and pointer-resizable split handle (view state only). */
function ResizeHandle(p: ResizeHandleProps): React.JSX.Element {
  const horizontal = p.orientation === 'horizontal'
  return (
    <div
      className={p.className}
      role="separator"
      aria-orientation={p.orientation}
      aria-label={p.label}
      aria-valuemin={p.min}
      aria-valuemax={p.max}
      aria-valuenow={p.value}
      tabIndex={0}
      data-testid={p.testId}
      onPointerDown={(e) => {
        const p0 = horizontal ? e.clientY : e.clientX
        const v0 = p.value
        const move = (ev: PointerEvent): void => p.onChange(p.clamp(v0 + p.dragSign * ((horizontal ? ev.clientY : ev.clientX) - p0)))
        const up = (): void => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', up)
      }}
      onKeyDown={(e) => {
        const d = p.keyDeltas[e.key]
        if (d === undefined) return
        p.onChange(p.clamp(p.value + d))
        e.preventDefault()
      }}
    />
  )
}

/** Arrangement, lower panel and mixer for the chosen view mode, with their split handles. */
function MusicBody({ section }: { section: MusicSection }): React.JSX.Element {
  const [arrH, setArrH] = useState(loadArrH)
  const [dockW, setDockW] = useState(loadDock)
  useStoredNumber(DOCK_KEY, dockW)
  useStoredNumber(ARR_KEY, arrH)
  // The view mode (Arrange / Mix / Edit) is chosen with the page tabs of the studio bar (Header).
  const mode = useMusicViewMode()
  const panels = panelsFor(mode)
  // DAW-CARRY-5: while the mixer is in its own window, its docked place says so and offers Dock back (one mixer at a time).
  const away = useDetached()
  const mixerAway = away.includes('musicMixer')
  // DAW-CARRY-5b: the same for the arrangement (its split handle goes with it; the lower panel and the mixer get the height).
  const arrAway = away.includes('arrangement')
  return (
    <div className="music-body" data-mode={mode} data-testid="music-body">
      <div className="music-main">
        {panels.arrangement && arrAway && (
          <div className="split-arr detached" data-testid="music-panel-arrangement" data-detached="true">
            <Detached id="arrangement" what="The arrangement" />
          </div>
        )}
        {panels.arrangement && !arrAway && (
          <div className="split-arr" style={{ ['--arr-h' as string]: `${arrH}px` }} data-testid="music-panel-arrangement">
            <Arrangement section={section} />
          </div>
        )}
        {panels.arrangement && !arrAway && (
          <ResizeHandle
            className="split-handle"
            orientation="horizontal"
            label="Resize arrangement and mixer"
            min={ARR_MIN}
            max={ARR_MAX}
            value={arrH}
            testId="arr-mixer-split"
            dragSign={1}
            keyDeltas={{ ArrowUp: -20, ArrowDown: 20 }}
            clamp={clampArrH}
            onChange={setArrH}
          />
        )}
        {/* 3436b1b: the lower panel (Piano roll, Clip editor, Song properties) sits right under the arrangement so its fields are visible
            at 1920x1080 without scrolling past the tall mixer; the mixer follows it and the workspace scrolls to it. */}
        {panels.lower && <LowerPanel section={section} />}
      </div>
      {/* FIX-UX-DAW-CARRY-5-review F10: while the mixer is in its own window the dock shrinks to a slim placeholder (no resize
          handle) and the arrangement gets the width; the saved dock width is kept and comes back with Dock back. */}
      {panels.mixer && panels.arrangement && mixerAway && (
        <div className="music-dock detached" data-testid="music-dock" data-detached="true">
          <Detached id="musicMixer" what="The music mixer" />
        </div>
      )}
      {panels.mixer && panels.arrangement && !mixerAway && (
        <>
          <ResizeHandle
            className="split-handle-v"
            orientation="vertical"
            label="Resize mixer dock"
            min={DOCK_MIN}
            max={DOCK_MAX}
            value={dockW}
            testId="mixer-dock-split"
            dragSign={-1}
            keyDeltas={{ ArrowLeft: 20, ArrowRight: -20 }}
            clamp={clampDock}
            onChange={setDockW}
          />
          <div className="music-dock" style={{ width: dockW }} data-testid="music-dock">
            <Mixer section={section} docked />
            <PluginEditorsList section={section} />
          </div>
        </>
      )}
      {panels.mixer && !panels.arrangement && (mixerAway ? <Detached id="musicMixer" what="The music mixer" /> : <><Mixer section={section} /><PluginEditorsList section={section} /></>)}
    </div>
  )
}

export function MusicWorkspace({ music, view }: { music: unknown; view: WorkspaceView }): React.JSX.Element {
  const status = useEngineStatus()
  useEffect(() => registerMusicShortcuts(), [])
  useEffect(() => startMidiControlDispatch(), []) // DAW-E8b: mapped controller messages -> the same store calls as the on-screen controls
  useEffect(() => startTimecodeFollow(), []) // ST6c: timecode chase steps -> the same transport calls (music + video player)
  const read = readMusic(music)
  const section = read.status === 'ok' ? read.section : null
  useTrackCommands(section)
  usePluginEditorCommands() // DAW-E5a: Show / Dock / Close plugin editor (Ctrl K)
  useEditorProject()
  // PARITY-DAW-edit-mix: Arrange / Mix / Editor views + Ctrl+= toggle (registry-only; studio bar tabs stay the click path).
  useEffect(
    () =>
      registerCommands({
        'music.viewArrange': { run: () => setMusicViewMode('arrange') },
        'music.viewMix': { run: () => setMusicViewMode('mix') },
        'music.viewEdit': { run: () => setMusicViewMode('edit') },
        'music.toggleEditMix': { run: () => { toggleEditMix() } }
      }),
    []
  )
  // In-app check hook (same pattern as __mmSel): drive view mode without relying on synthetic Mod+= delivery.
  useEffect(() => {
    const w = window as unknown as { __mmMusicView?: unknown }
    w.__mmMusicView = {
      get: getMusicViewMode,
      set: setMusicViewMode,
      toggle: () => toggleEditMix(),
      run: (id: string) => runCommand(id)
    }
    return () => { delete w.__mmMusicView }
  }, [])
  const clips = section ? section.tracks.reduce((n, t) => n + (t.clips?.length ?? 0), 0) + (section.midi?.clips.length ?? 0) : 0
  const tempo = section?.tempoMap[0]?.bpm
  const sig = section?.timeSigMap[0]
  const ready = status.kind === 'ready'
  const tempoMap = useMemo(() => (section ? new TempoMap({ tempo: section.tempoMap, sig: section.timeSigMap }, section.sampleRate) : null), [section])
  const limitation = section ? musicRenderRefusal(audioOnlySection(section)) : null
  // The insert-effects notice can be hidden for this session; a different limitation text (another project or feature) shows again.
  // Mix render keeps refusing on its own (RenderMixDialog / main), so hiding the notice never hides the refusal.
  const { noticeHidden, hideNotice } = useHiddenNotice(limitation)
  const [takesNoticeHidden, setTakesNoticeHidden] = useState(loadTakesNoticeHidden)
  const hideTakesNotice = (): void => {
    setTakesNoticeHidden(true)
    try {
      localStorage.setItem(TAKES_NOTICE_KEY, '1')
    } catch {
      /* view state only */
    }
  }
  // DAW-E7d: the engine plays the section with the strips' automation modes and live gesture overrides applied
  const syncError = useEngineSync(ready, useEngineSection(section))
  return (
    <div className="music-workspace" data-testid="music-workspace">
      {syncError && (
        <div className="transport-error" role="alert" data-testid="sync-error">
          {syncError}
        </div>
      )}
      <TransportBar tempoMap={tempoMap} bpm={tempo} midiTrackIds={section ? section.tracks.filter(t => INSTRUMENT_HOST_TRACK_TYPES.includes(t.type)).map(t => t.id) : []} engineReady={status.kind === 'ready'} sampleRate={status.kind === 'ready' ? status.sampleRate : (section?.sampleRate ?? 48000)} />
      {/* UX-8: music Activity centre on the existing jobs queue (mix/stems/bounce/stretch); hidden when empty. */}
      <MusicActivityCentre />
      {limitation && !noticeHidden && <Notice testId="music-feature-notice" onDismiss={hideNotice}>{limitation}</Notice>}
      {!!section?.takeLanes?.length && !!section.takes?.length && !takesNoticeHidden && (
        <Notice testId="music-takes-notice" onDismiss={hideTakesNotice} dismissLabel="Dismiss take lanes tip">
          Earlier recording passes are saved as take lanes. Pick takes and fades in the take lanes panel under the arrangement; a track with a comp plays the comp.
        </Notice>
      )}
      {section && <MusicBody section={section} />}
      <div className={`studio-notice${section ? ' compact' : ''}`} data-testid="music-empty" data-state={section ? (clips ? 'content' : 'empty') : read.status}>
        {section && clips === 0 && (
          <>
            <h2>Start your song</h2>
            <div className="studio-actions" data-testid="music-empty-actions">
              <Button kind="primary" data-testid="music-empty-add-audio" title="Choose audio files and place them at the playhead" onClick={() => void runCommand('music.addAudio')}>
                Add audio…
              </Button>
              <Popover label="How to start your song" trigger="?">
                <p className="muted small" data-testid="music-empty-help">
                  This project has {section.tracks.filter((t) => t.type === 'audio').length} empty audio tracks and a master. Choose your audio device (Audio device setup…), then Add audio… or drop audio files on the tracks to place sound at the playhead.
                </p>
              </Popover>
            </div>
          </>
        )}
        {!section && read.status === 'absent' && (
          <>
            <h2>{view.state === 'empty' ? view.title : 'No music yet'}</h2>
            <p>This project has no music content yet. It stays the same project; choose your audio device above to get ready.</p>
          </>
        )}
        {!section && read.status !== 'absent' && (
          <>
            <h2>Music is kept as it is</h2>
            <p>{'notice' in read ? read.notice : ''}</p>
          </>
        )}
      </div>
      <div className="music-status" role="status" data-testid="audio-status" data-state={status.kind}>
        <span className="music-status-text">{statusLabel(status)}</span>
        {section && tempo !== undefined && sig && (
          <span className="music-status-song" data-testid="song-info">
            {tempo} bpm · {sig.num}/{sig.den} · {section.sampleRate / 1000} kHz
          </span>
        )}
      </div>
      <LoopBrowserHost />
      <AdrCueHost />
      <SfxSpottingHost />
      <DialogueConformHost />
      <SpectralRepairHost />
      <PostCueSheetHost />
    </div>
  )
}
