import { useEffect, useMemo, useRef, useState } from 'react'
import { inspectorRegistry } from '../../../../shared/inspector'
import { MAX_GAIN_DB, MIN_GAIN_DB, type MusicClip, type MusicSection, type MusicSource, type MusicTrack } from '../../../../shared/music/model'
import { musicKindOf, registerMusicInspector } from '../../../../shared/music/inspectorKinds'
import { dbLabel } from '../../../../shared/musicUi'
import { getInspectorKind, setInspectorKind } from '../../store/inspectorKind'
import { readEnvelope } from '../../../../shared/music/clipEnvelope'
import { clipAnchorCommand, clipEnvelopeCommand, clipGainCommand, duplicateClipCommand, newClipId, pianoCommand, musicCommand, playheadInsideClip, slipClipCommand, splitClipCommand } from '../../store/musicEdits'
import { arrangementApplyGroupFades } from './ArrangementHandlers'
import { useMusicPlayhead } from '../../store/musicTransport'
import { useMusicSelection } from '../../store/musicSelection'
import { Button, Select, Switch, TextField as UiTextField } from '../../ui'
import { EmptyState } from '../EmptyState'
import type { EmptyModel } from '../../../../shared/emptyStates'
import { DerivedAudioActions } from './DerivedAudioActions'
import { ClipStretchControls } from './ClipStretchControls'
import { TransposeControls } from './TransposeControls'
import { ClipTuneControls } from './ClipTuneControls'
import { ClipOfflineControls } from './ClipOfflineControls'
import { SamplePencilControls } from './SamplePencil'
import { RecordSafeControls } from './RecordSafe'
import { InactiveTrackControls } from './InactiveTrack'
import { AutomationFollowControls, AUTOMATION_FOLLOW_LABS_ID } from './AutomationFollow'
import { AutomationWriteSelectionControls, AUTOMATION_WRITE_SELECTION_LABS_ID } from './AutomationWriteSelection'
import { INACTIVE_TRACKS_LABS_ID } from '../../../../shared/music/inactiveTracks'
import { labsFlagEnabled } from '../LabsSettingsSection'
import { SAMPLE_PENCIL_LABS_ID } from '../../../../shared/music/samplePencil'
import { RECORD_SAFE_LABS_ID } from '../../../../shared/music/recordSafe'
import { musicCommandWithAutomationFollow } from '../../store/automationFollow'
import type { NoteEdit } from '../../../../shared/music/pianoRoll'
import type { MidiClip } from '../../../../shared/music/midi'
import { getDocumentSerial } from '../../store/project'
import { useProjectState } from '../../store/project'
import { noteName } from '../../../../shared/music/pianoKeys'
import { readMusic, INSTRUMENT_HOST_TRACK_TYPES } from '../../../../shared/music/model'
import { TrackInstrumentButton } from './TrackInstrumentButton'
import { TrackNotesButton } from '../notes/TrackNotesButton'
import { RackPanel } from './RackPanel'
import { TempoRampPanel } from './TempoRampPanel'
import { MidiFxPanel } from './MidiFxPanel'
import { ExpressionMapPanel } from './ExpressionMapPanel'
import { SidechainEntryField } from './mixerSidechain'
import type { SurroundPanFormat } from '../../../../shared/music/surroundPan'
import { MasterFormatField, SurroundPanner } from './SurroundPanner'
import { ObjectPanner } from './ObjectPanner'
import './musicInspector.css'

/**
 * Lower-panel Clip / Song content for the Music Studio (DAW-B9d + OWNER-ui-fixes-music-lower-panel).
 * Clip and Song are separate tabs: Song never appears under Clip, and the old General overview that only
 * linked to Song is gone. Fields commit on Enter/blur as one undo step. Kinds stay registered for any
 * shared Inspector surfaces that still read the music registry.
 */
registerMusicInspector(inspectorRegistry)

type Props = { section: MusicSection }
/** Lower-panel Clip vs Song: each tab owns its own content (owner 2026-11-23 shots 12–13). */
export type MusicInspectorPanel = 'clip' | 'song'

const CLIP_EMPTY: EmptyModel = {
  id: 'music-clip',
  icon: '✂',
  title: 'Select a clip',
  text: 'Click a clip in the arrangement to edit its start, gain, fades and source here. Song tempo and time signature live in the Song tab.',
  srText: 'No clip selected. Select a clip in the arrangement to edit clip properties.',
  actions: []
}

/** A number committed on Enter or blur; Escape puts the old value back. */
function NumberField({ label, value, min, max, step = 1, onCommit, testId }: { label: string; value: number; min?: number; max?: number; step?: number; onCommit: (v: number) => void; testId?: string }): React.JSX.Element {
  const [text, setText] = useState<string | null>(null)
  const done = (): void => {
    const t = text
    setText(null)
    if (t === null) return
    const v = Number(t)
    if (t.trim() !== '' && Number.isFinite(v) && v !== value && (min === undefined || v >= min) && (max === undefined || v <= max)) onCommit(v)
  }
  return (
    <UiTextField
      label={label}
      type="number"
      data-testid={testId}
      value={text ?? String(value)}
      min={min}
      max={max}
      step={step}
      onChange={setText}
      onBlur={done}
      onKeyDown={(e) => {
        if (e.key === 'Enter') done()
        else if (e.key === 'Escape') setText(null)
      }}
    />
  )
}

function NameField({ label, value, onCommit, testId }: { label: string; value: string; onCommit: (v: string) => void; testId?: string }): React.JSX.Element {
  const [text, setText] = useState<string | null>(null)
  const done = (): void => {
    const t = text?.trim()
    setText(null)
    if (t && t !== value) onCommit(t)
  }
  return (
    <UiTextField
      label={label}
      data-testid={testId}
      value={text ?? value}
      maxLength={80}
      onChange={setText}
      onBlur={done}
      onKeyDown={(e) => {
        if (e.key === 'Enter') done()
        else if (e.key === 'Escape') setText(null)
      }}
    />
  )
}

const note = (err: string | null): void => {
  if (err) window.alert(err)
}

function SongBody({ section }: Props): React.JSX.Element {
  const t0 = section.tempoMap[0]
  const s0 = section.timeSigMap[0]
  return (
    <div className="inspector-fields" data-testid="inspector-song">
      {t0 && <NumberField label="Tempo (bpm)" value={t0.bpm} min={20} max={400} step={0.1} testId="insp-tempo" onCommit={(bpm) => note(musicCommand({ op: 'setTempo', tick: t0.tick, bpm }))} />}
      {s0 && (
        <>
          <NumberField label="Beats per bar" value={s0.num} min={1} max={32} testId="insp-sig-num" onCommit={(num) => note(musicCommand({ op: 'setTimeSig', bar: s0.bar, num, den: s0.den }))} />
          <NumberField label="Beat unit (1/n)" value={s0.den} min={1} max={32} testId="insp-sig-den" onCommit={(den) => note(musicCommand({ op: 'setTimeSig', bar: s0.bar, num: s0.num, den }))} />
        </>
      )}
      <TempoRampPanel section={section} />
      <p className="muted">Sample rate {section.sampleRate / 1000} kHz (set when the project was created)</p>
      <p className="muted">
        {section.tracks.length} tracks · master {dbLabel(section.master.gainDb)} dB
      </p>
      <MasterFormatField section={section} />
    </div>
  )
}

function TrackBody({ track, format }: { track: MusicTrack; format?: SurroundPanFormat }): React.JSX.Element {
  const music = useProjectState().project.music
  const read = readMusic(music)
  const section = read.status === 'ok' ? read.section : undefined
  if (section && INSTRUMENT_HOST_TRACK_TYPES.includes(track.type)) return <div className="inspector-fields" data-testid="inspector-track-instrument"><TrackInstrumentButton track={track} section={section} testId="insp-track-instrument" /><RackPanel track={track} /><MidiFxPanel track={track} /><ExpressionMapPanel track={track} /><SidechainEntryField section={section} trackId={track.id} /></div>
  if (track.type !== 'audio') return <p className="muted">Saved track data is kept. Playback and editing for this track type are unavailable in this version.</p>
  return (
    <div className="inspector-fields" data-testid="inspector-track">
      <NameField label="Name" value={track.name} testId="insp-track-name" onCommit={(name) => note(musicCommand({ op: 'renameTrack', id: track.id, name }))} />
      <NumberField label="Gain (dB)" value={track.gainDb} min={MIN_GAIN_DB} max={MAX_GAIN_DB} step={0.1} testId="insp-track-gain" onCommit={(gainDb) => note(musicCommand({ op: 'setTrack', id: track.id, gainDb }))} />
      <NumberField label="Pan (-1 left … 1 right)" value={track.pan} min={-1} max={1} step={0.05} testId="insp-track-pan" onCommit={(pan) => note(musicCommand({ op: 'setTrack', id: track.id, pan }))} />
      <Switch label="Mute" checked={track.mute} testId="insp-track-mute" onChange={() => note(musicCommand({ op: 'setTrack', id: track.id, mute: !track.mute }))} />
      <Switch label="Solo" checked={track.solo} testId="insp-track-solo" onChange={() => note(musicCommand({ op: 'setTrack', id: track.id, solo: !track.solo }))} />
      <SurroundPanner track={track} format={format} />
      {section && format !== undefined && <ObjectPanner track={track} section={section} />}
      {/* MIX-v3-ref-sidechain: sidechain entry (MixerV3-inspector.png ROUTING "Sidechain…"): the compressor/gate key source. */}
      {section && <SidechainEntryField section={section} trackId={track.id} />}
      {labsFlagEnabled(RECORD_SAFE_LABS_ID) && <RecordSafeControls key={`recsafe-${track.id}`} track={track} />}
      {section && labsFlagEnabled(INACTIVE_TRACKS_LABS_ID) && <InactiveTrackControls key={`inactive-${track.id}`} section={section} track={track} />}
      {labsFlagEnabled(AUTOMATION_FOLLOW_LABS_ID) && <AutomationFollowControls key={`autofollow-${track.id}`} />}
      {labsFlagEnabled(AUTOMATION_WRITE_SELECTION_LABS_ID) && <AutomationWriteSelectionControls key={`autowrite-${track.id}`} />}
    </div>
  )
}

function ClipBody({ clip, sampleRate, source, selected }: { clip: MusicClip; sampleRate: number; source?: MusicSource; selected: readonly string[] }): React.JSX.Element {
  const [derivedProblem, setDerivedProblem] = useState('')
  const secs = (n: number): number => Math.round((n / sampleRate) * 1000) / 1000
  const playhead = useMusicPlayhead()
  const music = useProjectState().project.music
  const read = readMusic(music)
  const section = read.status === 'ok' ? read.section : undefined
  const envPoints = readEnvelope(clip.gainEnv, clip.length)?.length ?? clip.gainEnv?.length ?? 0
  // the latest source offset that still leaves the clip length inside the source file (unknown source: no upper limit)
  const slipMax = source ? Math.max(0, Math.round(source.duration * sampleRate) - clip.length) : undefined
  return (
    <div className="inspector-fields" data-testid="inspector-clip">
      <NumberField label="Start (seconds)" value={secs(clip.start)} min={0} step={0.001} testId="insp-clip-start" onCommit={(v) => note(section ? musicCommandWithAutomationFollow(section, { op: 'moveClip', id: clip.id, start: Math.round(v * sampleRate) }) : musicCommand({ op: 'moveClip', id: clip.id, start: Math.round(v * sampleRate) }))} />
      {/* develop line-superset (exact Start commit without the follow wrap; live field above keeps follow when section is available) */}
      {false && (
      <NumberField label="Start (seconds)" value={secs(clip.start)} min={0} step={0.001} testId="insp-clip-start" onCommit={(v) => note(musicCommand({ op: 'moveClip', id: clip.id, start: Math.round(v * sampleRate) }))} />
      )}
      <Select
        label="Anchor"
        value={clip.anchor}
        options={[{ value: 'musical', label: 'Musical (follows tempo changes)' }, { value: 'absolute', label: 'Absolute (stays at its time)' }]}
        testId="insp-clip-anchor"
        title="Musical clips move with the beat when the tempo changes; absolute clips keep their time. Switching never moves the clip."
        onChange={(v) => { if (v !== clip.anchor) note(musicCommand(clipAnchorCommand(clip, v))) }}
      />
      <NumberField label="Source offset (seconds)" value={secs(clip.sourceStart)} min={0} max={slipMax === undefined ? undefined : secs(slipMax)} step={0.001} testId="insp-clip-slip" onCommit={(v) => note(musicCommand(slipClipCommand(clip, Math.round(v * sampleRate))))} />
      <NumberField label="Clip gain (dB)" value={clip.gainDb} min={MIN_GAIN_DB} max={MAX_GAIN_DB} step={0.1} testId="insp-clip-gain" onCommit={(v) => note(musicCommand(clipGainCommand(clip, v)))} />
      <NumberField label="Fade in (seconds)" value={secs(clip.fadeIn)} min={0} step={0.001} testId="insp-clip-fade-in" onCommit={(v) => note(arrangementApplyGroupFades(clip.id, Math.round(v * sampleRate), clip.fadeOut))} />
      <NumberField label="Fade out (seconds)" value={secs(clip.fadeOut)} min={0} step={0.001} testId="insp-clip-fade-out" onCommit={(v) => note(arrangementApplyGroupFades(clip.id, clip.fadeIn, Math.round(v * sampleRate)))} />
      <div className="inspector-actions">
        <Button data-testid="insp-clip-split" disabled={!playheadInsideClip(clip, playhead)} title="Split this clip at the playhead" onClick={() => note(musicCommand(splitClipCommand(clip, playhead, newClipId())))}>
          Split at playhead
        </Button>
        <Button data-testid="insp-clip-duplicate" title="Copy this clip right after it on the same track" onClick={() => note(section ? musicCommandWithAutomationFollow(section, duplicateClipCommand(clip, newClipId())) : musicCommand(duplicateClipCommand(clip, newClipId())))}>
          Duplicate
        </Button>
        {false && (
        <Button data-testid="insp-clip-duplicate" title="Copy this clip right after it on the same track" onClick={() => note(musicCommand(duplicateClipCommand(clip, newClipId())))}>
          Duplicate
        </Button>
        )}
      </div>
      {clip.gainEnv && (
        <div className="inspector-actions" data-testid="insp-clip-envelope">
          <span className="muted">Gain envelope: {envPoints} point{envPoints === 1 ? '' : 's'}</span>
          <Button data-testid="insp-clip-envelope-remove" title="Remove the gain envelope from this clip" onClick={() => note(musicCommand(clipEnvelopeCommand(clip, null)))}>
            Remove envelope
          </Button>
        </div>
      )}
      <DerivedAudioActions clipIds={[...selected]} onError={setDerivedProblem} />
      <ClipStretchControls key={clip.id} clip={clip} />
      <TransposeControls key={`transpose-${clip.id}`} audioClip={clip} />
      <ClipOfflineControls key={`offline-${clip.id}`} clip={clip} />
      {labsFlagEnabled(SAMPLE_PENCIL_LABS_ID) && <SamplePencilControls key={`pencil-${clip.id}`} clip={clip} />}
      <ClipTuneControls key={`tune-${clip.id}`} clip={clip} />
      {derivedProblem && <p role="alert" className="muted" data-testid="derive-problem">{derivedProblem}</p>}
      <p className="muted">Length {secs(clip.length)} s · source offset {secs(clip.sourceStart)} s. Drag the clip edges in the arrangement to trim.</p>
    </div>
  )
}

/**
 * Command Search entries for Slip, Clip gain and Fades: they need a value, so they put focus on that Clip field instead of
 * running anything. Returns the reason when no audio clip is selected (the field is then not drawn).
 */
export { focusClipField } from './focusFields'

export function MusicInspector({ section, panel = 'clip' }: Props & { panel?: MusicInspectorPanel }): React.JSX.Element {
  const sel = useMusicSelection()
  const selectionKind = musicKindOf(sel, section)
  // Song tab: only song fields (no General overview that merely links to Song). Clip tab: never Song.
  // Take over the shared Inspector kind while the Music workspace shows this panel; give it back after.
  useEffect(() => {
    const before = getInspectorKind()
    return () => setInspectorKind(before)
  }, [])
  useEffect(() => {
    if (panel === 'song') setInspectorKind('musicProject')
    else if (selectionKind === 'audioClip' || selectionKind === 'midiNotes') setInspectorKind(selectionKind)
  }, [panel, selectionKind])
  const clipId = sel.clips[sel.clips.length - 1]
  const clipFound = useMemo(() => section.tracks.flatMap((t) => t.clips ?? []).find((c) => c.id === clipId), [section, clipId])
  const track = section.tracks.find((t) => t.id === sel.track)
  const midi = section.midi?.clips.find(c => c.id === sel.midi?.clipId)
  const hasClipSelection = Boolean(clipFound) || Boolean(midi && sel.midi)

  if (panel === 'song') {
    return (
      <div className="music-inspector" data-testid="music-inspector" data-kind="musicProject" data-panel="song">
        <h3 className="music-section-title">Song</h3>
        <SongBody section={section} />
      </div>
    )
  }

  if (!hasClipSelection) {
    return (
      <div className="music-inspector" data-testid="music-inspector" data-kind="none" data-panel="clip">
        <EmptyState model={CLIP_EMPTY} compact />
      </div>
    )
  }

  // Clip tab: show the selected clip (or MIDI notes) directly — no Song defs, no General overview tab.
  if (midi && sel.midi && selectionKind === 'midiNotes') {
    return (
      <div className="music-inspector" data-testid="music-inspector" data-kind="midiNotes" data-panel="clip">
        <h3 className="music-section-title">MIDI notes</h3>
        <p className="muted small">{midiSelectionSummary(midi, sel.midi.noteIds ?? [])}</p>
        <MidiNotesBody key={`${getDocumentSerial()}/${midi.id}/${sel.midi.noteIds.join(',')}`} clip={midi} ids={sel.midi.noteIds ?? []} serial={getDocumentSerial()} />
      </div>
    )
  }

  if (clipFound) {
    const source = clipFound.media.kind === 'music' ? section.sources?.find((s) => s.id === clipFound.media.id) : undefined
    return (
      <div className="music-inspector" data-testid="music-inspector" data-kind="audioClip" data-panel="clip">
        <h3 className="music-section-title">Clip</h3>
        <ClipBody clip={clipFound} sampleRate={section.sampleRate} source={source} selected={sel.clips} />
        {track ? (
          <>
            <h3 className="music-section-title">{track.name}</h3>
            <div className="inspector-fields" data-testid="inspector-track-notes"><TrackNotesButton track={track} surface="inspector" /></div>
            <TrackBody track={track} format={section.master.format} />
          </>
        ) : null}
      </div>
    )
  }

  return (
    <div className="music-inspector" data-testid="music-inspector" data-kind="none" data-panel="clip">
      <EmptyState model={CLIP_EMPTY} compact />
    </div>
  )
}

/**
 * FIX-UX-DAW-CARRY-5b-review M2: the MIDI notes section header says what is selected (count, first note's pitch and velocity),
 * so a selection made in the Piano roll pop-out is readable in the editor Inspector at 1366x768 without scrolling.
 */
export function midiSelectionSummary(clip: Pick<MidiClip, 'notes'>, ids: readonly string[]): string {
  const chosen = new Set(ids), selected = clip.notes.filter(n => chosen.has(n.id)), first = selected[0]
  if (!first) return 'No notes selected · tick, duration, pitch and velocity'
  const count = `${selected.length} note${selected.length === 1 ? '' : 's'} selected`
  const mixed = new Set(selected.map(n => n.velocity)).size > 1
  const where = selected.length === 1 ? '' : 'first '
  return `${count} · ${where}pitch ${noteName(first.pitch)} (${first.pitch}) · velocity ${mixed ? 'mixed' : first.velocity}`
}

/**
 * M2: a new note selection (MidiNotesBody is keyed by the selected ids, so it mounts once per selection) scrolls the lower panel
 * once so its section header and the pitch field are in view, as soon as the Clip tab is actually shown (a ResizeObserver fires
 * when a hidden tab gets its size). Only the lower-panel scroller moves (scrollTop), never the window or the studio layout; after
 * that one scroll the user's own scrolling is left alone.
 */
function useRevealOnce(ref: React.RefObject<HTMLElement | null>, active: boolean): void {
  useEffect(() => {
    const el = ref.current
    const scroller = el?.closest<HTMLElement>('.lower-body')
    if (!active || !el || !scroller || typeof ResizeObserver === 'undefined') return
    const reveal = (): void => {
      const box = scroller.getBoundingClientRect()
      if (el.getClientRects().length === 0 || box.height === 0) return // tab or panel still hidden: wait until it is shown
      ro.disconnect()
      const top = (el.closest<HTMLElement>('.section') ?? el).getBoundingClientRect().top
      const pitch = el.querySelector<HTMLElement>('[data-testid="midi-note-pitch"]')?.getBoundingClientRect()
      if (top >= box.top && (!pitch || pitch.bottom <= box.bottom)) return // already readable
      scroller.scrollTop += top - box.top
    }
    const ro = new ResizeObserver(reveal)
    ro.observe(el)
    ro.observe(scroller)
    return () => ro.disconnect()
  }, [ref, active])
}

function MidiNotesBody({ clip, ids, serial }: { clip: MidiClip; ids: readonly string[]; serial: number }): React.JSX.Element {
  const chosen = new Set(ids), selected = clip.notes.filter(n => chosen.has(n.id)), first = selected[0]
  const commit = (edit: NoteEdit): void => note(pianoCommand(clip, edit, serial))
  const fields = useRef<HTMLDivElement>(null)
  useRevealOnce(fields, !!first)
  const mixed = first ? new Set(selected.map(n => n.velocity)).size > 1 : false
  return <div className="inspector-fields" data-testid="inspector-midi-notes" ref={fields}>
    <TransposeControls key={`transpose-${clip.id}`} midiClip={clip} />
    {!first && <p className="muted">Select notes in the piano roll or its note list. MIDI editing stores data only; playback and recording are unavailable.</p>}
    {first && <>
      <p>{selected.length} selected {mixed ? '(mixed velocities)' : ''}. Position and size changes preserve the other selected notes' offsets.</p>
      <NumberField label="Start tick (first selected)" value={first.tick} min={0} max={clip.lengthTicks - first.duration} testId="midi-note-tick" onCommit={tick => commit({ type: 'move', ids, ticks: tick - first.tick, pitches: 0 })} />
      <NumberField label="Duration ticks (first selected)" value={first.duration} min={1} max={clip.lengthTicks - first.tick} testId="midi-note-duration" onCommit={duration => commit({ type: 'resize', ids, ticks: duration - first.duration })} />
      <NumberField label="Pitch (first selected, 0–127)" value={first.pitch} min={0} max={127} testId="midi-note-pitch" onCommit={pitch => commit({ type: 'move', ids, ticks: 0, pitches: pitch - first.pitch })} />
      <NumberField label={mixed ? 'Velocity (set all selected)' : 'Velocity'} value={first.velocity} min={1} max={127} testId="midi-note-velocity" onCommit={velocity => commit({ type: 'velocity', ids, velocity })} />
    </>}
  </div>
}
