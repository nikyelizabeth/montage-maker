import { useEffect, useMemo, useState } from 'react'
import { noteEventToScreen, type ScreenNoteEvent } from '../../../../shared/screenNote'
import { heldPitchesFromInputState, samePitches } from '../../../../shared/heldNotes'
import type { NoteSink } from '../../../../shared/music/onScreenKeyboard'
import type { MusicSection } from '../../../../shared/music/model'
import { LOWER_DEFAULT, LOWER_LABELS, LOWER_TABS, LOWER_MIN, LOWER_MAX, clampLowerHeight, lowerAutoCollapsed, openFor, setHeight, setTab, toggleOpen, type LowerTab } from '../../../../shared/music/lowerPanel'
import { getLower, OPEN_LOWER_EVENT, putLower, useLower } from '../../store/lowerPanel'
import * as projectStore from '../../store/project'
import { Button, IconButton, Tabs } from '../../ui'
import { Splitter } from '../Splitter'
import { MusicInspector } from './MusicInspector'
import { PianoRoll } from './PianoRoll'
import { Detached } from '../PopOut'
import { useDetached } from '../../store/workspace'
import './lowerPanel.css'
import { LowerPanelBody } from './LowerPanelBody'
import { DrumEditor } from './DrumEditor'
import { ClipLauncherPanel } from './ClipLauncherPanel'
import { OnScreenKeyboard } from './OnScreenKeyboard'
import { BeatMapPanel, useBeatMapAnalysis } from './BeatMapPanel'
import { useMusicSelection } from '../../store/musicSelection'
import { replaceTempoMap } from '../../store/musicEdits'
import { NoteRepeatControls } from './NoteRepeat'
import { labsFlagEnabled } from '../LabsSettingsSection'
import { NOTE_REPEAT_LABS_ID } from '../../../../shared/music/noteRepeat'
import { PAD_BASE_PITCH } from '../../../../shared/music/keyboardModes'
import {
  getNoteRepeatSettings,
  mapPadThroughLevels,
  noteRepeatPadDown,
  noteRepeatPadUp,
  publishNoteRepeatToEngine,
  setNoteRepeatSink
} from '../../store/noteRepeat'

/**
 * DAW-UI-polish cp4: one resizable, collapsible lower panel with tabs over the existing editors (no new editor logic).
 * Piano roll = PianoRoll; Clip editor and Song properties = MusicInspector (always mounted: it owns the shared inspector kind).
 * Effects and Sampler tabs are not listed until those editors exist. State is view state per project, never in the project file.
 */
export function LowerPanel({ section }: { section: MusicSection }): React.JSX.Element {
  const filePath = projectStore.useProjectState().filePath
  const st = useLower(filePath)
  const sel = useMusicSelection()
  const beatAnalysis = useBeatMapAnalysis(section, sel.clips)
  const [context, setContext] = useState('')
  const pianoAway = useDetached().includes('pianoRoll')
  const [userOpened, setUserOpened] = useState(false)
  const autoCollapsed = lowerAutoCollapsed(st, section.tracks, userOpened)
  const open = st.open && !autoCollapsed
  const edit = (next: typeof st): void => { setUserOpened(true); putLower(filePath, next) }
  useEffect(() => {
    const onOpen = (e: Event): void => {
      const kind = (e as CustomEvent<'midi' | 'audio' | 'keys' | 'drums'>).detail
      edit(kind === 'keys' || kind === 'drums' ? setTab(getLower(filePath), kind) : openFor(getLower(filePath), kind))
    }
    const onKey = (e: KeyboardEvent): void => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.key.toLowerCase() !== 'l') return
      if ((e.target as HTMLElement | null)?.closest('input, select, textarea')) return
      e.preventDefault()
      edit(toggleOpen(getLower(filePath)))
    }
    window.addEventListener(OPEN_LOWER_EVENT, onOpen)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener(OPEN_LOWER_EVENT, onOpen)
      window.removeEventListener('keydown', onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filePath])
  // Video-only projects (no music track) never start the audio engine: the keys light up but send nothing.
  const hasTrack = section.tracks.length > 0
  const engineSink = useMemo<NoteSink | null>(() => {
    if (!hasTrack) return null
    return (e) => { void Promise.resolve(window.api.audio.midi.screenNote([noteEventToScreen(e)])).catch(() => undefined) }
  }, [hasTrack])
  useEffect(() => {
    setNoteRepeatSink(engineSink)
    return () => setNoteRepeatSink(null)
  }, [engineSink])
  const noteRepeatOn = labsFlagEnabled(NOTE_REPEAT_LABS_ID)
  // R14xbb: republish Labs settings + tempo + live instrument track whenever they change (running engine only).
  const liveTrackId = sel.track
  const tempoKey = JSON.stringify(section.tempoMap)
  useEffect(() => {
    void publishNoteRepeatToEngine()
  }, [noteRepeatOn, liveTrackId, tempoKey, hasTrack])
  const sink = useMemo<NoteSink | null>(() => {
    if (!engineSink) return null
    if (!noteRepeatOn) return engineSink
    return (e) => {
      const s = getNoteRepeatSettings()
      if (!s.enabled && s.levels === 'off') {
        engineSink(e)
        return
      }
      let pitch = e.pitch
      let velocity = e.velocity
      const padIndex = e.pitch - PAD_BASE_PITCH
      if (s.levels !== 'off' && padIndex >= 0 && padIndex < 16) {
        const mapped = mapPadThroughLevels(padIndex, PAD_BASE_PITCH, s)
        pitch = mapped.pitch
        velocity = mapped.velocity
      }
      if (e.kind === 'noteOn') noteRepeatPadDown(pitch, velocity)
      else noteRepeatPadUp(pitch)
    }
  }, [engineSink, noteRepeatOn])
  const controlSink = useMemo<((e: ScreenNoteEvent) => void) | null>(() => {
    if (!hasTrack) return null
    return (e) => { void Promise.resolve(window.api.audio.midi.screenNote([e])).catch(() => undefined) }
  }, [hasTrack])
  const [recording, setRecording] = useState(false)
  useEffect(() => {
    const on = (e: Event): void => setRecording((e as CustomEvent<boolean>).detail === true)
    window.addEventListener('mm-recording-state', on)
    return () => window.removeEventListener('mm-recording-state', on)
  }, [])
  // Hardware MIDI lights the same keys: poll held notes only while the Keys tab is visible and a music track exists.
  const [hwHeld, setHwHeld] = useState<number[]>([])
  const keysVisible = st.open && st.tab === 'keys'
  useEffect(() => {
    if (!keysVisible || !hasTrack) { setHwHeld((p) => (p.length ? [] : p)); return }
    let alive = true
    const tick = async (): Promise<void> => {
      try {
        const next = heldPitchesFromInputState(await window.api.audio.midi.inputState())
        if (alive) setHwHeld((p) => (samePitches(p, next) ? p : next))
      } catch { /* engine not running or no inputs selected: nothing lit */ }
    }
    void tick()
    const timer = window.setInterval(() => { void tick() }, 120)
    return () => { alive = false; window.clearInterval(timer) }
  }, [keysVisible, hasTrack])
  // Pop-up keyboard (S/M/L, draggable, kept inside the window); "Dock below" moves it to the Keys tab.
  const [pop, setPop] = useState<{ open: boolean; size: 'S' | 'M' | 'L'; x: number; y: number }>({ open: false, size: 'M', x: 80, y: 120 })
  useEffect(() => {
    const toggle = (): void => setPop((p) => ({ ...p, open: !p.open }))
    window.addEventListener('mm-toggle-keyboard-popup', toggle)
    return () => window.removeEventListener('mm-toggle-keyboard-popup', toggle)
  }, [])
  const popOctaves = pop.size === 'S' ? 2 : pop.size === 'M' ? 3 : 5
  const dragPop = (e: React.PointerEvent): void => {
    if ((e.target as HTMLElement).closest('button')) return
    const sx = e.clientX, sy = e.clientY, ox = pop.x, oy = pop.y
    const move = (ev: PointerEvent): void => {
      const maxX = Math.max(0, document.documentElement.clientWidth - 120)
      const maxY = Math.max(0, document.documentElement.clientHeight - 60)
      setPop((p) => ({ ...p, x: Math.min(maxX, Math.max(0, ox + ev.clientX - sx)), y: Math.min(maxY, Math.max(0, oy + ev.clientY - sy)) }))
    }
    const up = (): void => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  const tabId = (t: LowerTab): string => `ui-tab-${t}`
  return (
    <section className="lower-panel" data-testid="lower-panel" data-open={open} data-tab={st.tab} style={{ ['--lower-h' as string]: `${st.height}px` }} aria-label="Lower panel">
      <div className="lower-split-host" data-testid="lower-split">
        <Splitter
          orientation="horizontal"
          label="Resize arrangement and lower panel"
          value={st.height}
          min={LOWER_MIN}
          max={LOWER_MAX}
          after
          onChange={(h) => edit(setHeight(getLower(filePath), h))}
          onCommit={(h) => edit(setHeight(getLower(filePath), h))}
          onReset={() => edit(setHeight(getLower(filePath), LOWER_DEFAULT))}
        />
      </div>
      <Tabs
        label="Lower panel tabs"
        className="lower-tabs"
        items={LOWER_TABS.map((t) => ({ id: t, label: LOWER_LABELS[t], testId: `lower-tab-${t}`, controls: `lower-body-${t}` }))}
        value={open ? st.tab : null}
        onChange={(t) => edit(setTab(st, t))}
        trailing={
          <>
          {st.tab === 'piano' && context && <span className="piano-context" data-testid="piano-context">{context}</span>}
          <Button kind="ghost" className="lower-collapse" data-testid="lower-collapse" aria-expanded={open} title="Collapse or expand the lower panel (Alt+L)" onClick={() => edit(autoCollapsed ? { ...st, open: true } : toggleOpen(st))}>
            {open ? 'Collapse ▾' : 'Expand ▴'}
          </Button>
          </>
        }
      />
      <div className="lower-body" hidden={!open}>
        <div id="lower-body-piano" role="tabpanel" aria-labelledby={tabId('piano')} hidden={st.tab !== 'piano'}>
          <LowerPanelBody testId="lower-body-piano-pad">
            {/* DAW-CARRY-5: one piano roll at a time; while it is in its own window this tab says so and offers Dock back. */}
            {pianoAway ? <Detached id="pianoRoll" what="The piano roll" /> : <PianoRoll section={section} onContext={setContext} />}
          </LowerPanelBody>
        </div>
        <div id="lower-body-drums" role="tabpanel" aria-labelledby={tabId('drums')} hidden={st.tab !== 'drums'}>
          <LowerPanelBody testId="lower-body-drums-pad">
            <DrumEditor section={section} />
          </LowerPanelBody>
        </div>
        <div id="lower-body-keys" role="tabpanel" aria-labelledby={tabId('keys')} hidden={st.tab !== 'keys'}>
          <LowerPanelBody testId="lower-body-keys-pad">
            {st.tab === 'keys' && noteRepeatOn && <NoteRepeatControls />}
            {st.tab === 'keys' && <OnScreenKeyboard octaves={3} sink={sink} controlSink={controlSink} litPitches={hwHeld} midiIn={hwHeld.length > 0} recording={recording} trackName={section.tracks[0]?.name ?? null} onPopOut={() => setPop((p) => ({ ...p, open: true }))} />}
          </LowerPanelBody>
        </div>
        <div id="lower-body-clip" role="tabpanel" aria-labelledby={tabId('clip')} hidden={st.tab !== 'clip'} data-testid="lower-inspector-host">
          <LowerPanelBody testId="lower-body-clip-pad">
            {/* Labs beat mapping: panel self-hides when labs.beatMapping is off; Apply = one undo step. */}
            <div data-testid="beat-map-mount-slot">
              <BeatMapPanel
                sampleRate={section.sampleRate}
                sig={section.timeSigMap[0] ? { num: section.timeSigMap[0].num, den: section.timeSigMap[0].den } : undefined}
                analysis={beatAnalysis.analysis}
                suggestContext={{ hasClip: beatAnalysis.hasClip, hasAnalysisRef: beatAnalysis.hasAnalysisRef }}
                onApply={(tempo) => replaceTempoMap(tempo)}
              />
            </div>
            {st.tab === 'clip' && <MusicInspector section={section} panel="clip" />}
          </LowerPanelBody>
        </div>
        <div id="lower-body-song" role="tabpanel" aria-labelledby={tabId('song')} hidden={st.tab !== 'song'} data-testid="lower-song-host">
          <LowerPanelBody testId="lower-body-song-pad">
            {st.tab === 'song' && <MusicInspector section={section} panel="song" />}
          </LowerPanelBody>
        </div>
        <div id="lower-body-session" role="tabpanel" aria-labelledby={tabId('session')} hidden={st.tab !== 'session'}>
          <LowerPanelBody testId="lower-body-session-pad">
            {st.tab === 'session' && <ClipLauncherPanel section={section} />}
          </LowerPanelBody>
        </div>
      </div>
      {pop.open && (
        <div className="keyboard-popup" role="dialog" aria-label="On-screen keyboard" data-testid="keyboard-popup" data-size={pop.size} style={{ left: pop.x, top: pop.y }}>
          <div className="keyboard-popup-bar" onPointerDown={dragPop}>
            <span>Keyboard</span>
            {(['S', 'M', 'L'] as const).map((s) => (
              <Button key={s} selected={pop.size === s} data-testid={`keyboard-popup-${s}`} onClick={() => setPop((p) => ({ ...p, size: s }))}>{s}</Button>
            ))}
            <Button data-testid="keyboard-popup-dock" onClick={() => { setPop((p) => ({ ...p, open: false })); edit(setTab(getLower(filePath), 'keys')) }}>Dock below</Button>
            <IconButton label="Close keyboard" data-testid="keyboard-popup-close" onClick={() => setPop((p) => ({ ...p, open: false }))}>✕</IconButton>
          </div>
          <OnScreenKeyboard octaves={popOctaves} sink={sink} controlSink={controlSink} litPitches={hwHeld} midiIn={hwHeld.length > 0} recording={recording} trackName={section.tracks[0]?.name ?? null} />
        </div>
      )}
    </section>
  )
}
