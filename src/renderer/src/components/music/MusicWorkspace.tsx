import { useEffect, useState } from 'react'
import { normalizeDevicePrefs, parseDeviceState, type DeviceChoice } from '../../../../shared/audioDevices'
import { INSTRUMENT_HOST_TRACK_TYPES, readMusic } from '../../../../shared/music/model'
import { cleanReason, fromDeviceState, STARTING, statusLabel, type EngineStatus } from '../../../../shared/music/engineStatus'
import type { WorkspaceView } from '../../../../shared/workspaceMode'
import { runCommand } from '../../store/commands'
import { registerMusicShortcuts } from '../../store/musicShortcuts'
import { sectionRefs } from '../../../../shared/audioPlayback'
import { OutputMeter } from './ArrangementLanes'
import { Arrangement } from './Arrangement'
import { Mixer } from './Mixer'
import { MusicInspector } from './MusicInspector'
import { TransportBar } from './TransportBar'
import { musicRenderRefusal } from '../../../../shared/music/availability'
import { audioOnlySection } from '../../../../shared/music/instrumentScore'
import { PianoRoll } from './PianoRoll'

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

export function MusicWorkspace({ music, view }: { music: unknown; view: WorkspaceView }): React.JSX.Element {
  const status = useEngineStatus()
  useEffect(() => registerMusicShortcuts(), [])
  const read = readMusic(music)
  const section = read.status === 'ok' ? read.section : null
  const clips = section ? section.tracks.reduce((n, t) => n + (t.clips?.length ?? 0), 0) + (section.midi?.clips.length ?? 0) : 0
  const tempo = section?.tempoMap[0]?.bpm
  const sig = section?.timeSigMap[0]
  const ready = status.kind === 'ready'
  const limitation = section ? musicRenderRefusal(audioOnlySection(section)) : null
  const [syncError, setSyncError] = useState('')
  // The engine follows the section: after an edit (debounced) the clips are loaded and the graph is set, so play streams audio.
  useEffect(() => {
    if (!ready || !section) return
    let alive = true
    const timer = setTimeout(() => {
      void (window.api.audio.playback.sync(section, sectionRefs(section)) as Promise<Reply | undefined>).then((r) => {
        if (alive) setSyncError(r && r.ok === false ? String(r.error ?? 'The audio engine did not accept the music.') : '')
      })
    }, 200)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [ready, section])
  return (
    <div className="music-workspace" data-testid="music-workspace">
      <div className="music-status" role="status" data-testid="audio-status" data-state={status.kind}>
        <span className="music-status-text">{statusLabel(status)}</span>
        {section && tempo !== undefined && sig && (
          <span className="music-status-song" data-testid="song-info">
            {tempo} bpm · {sig.num}/{sig.den} · {section.sampleRate / 1000} kHz
          </span>
        )}
        <OutputMeter />
        <button type="button" onClick={() => void runCommand('music.addAudio')} disabled={read.status !== 'ok' && read.status !== 'absent'} data-testid="music-add-audio">
          Add audio…
        </button>
        <button type="button" onClick={() => void runCommand('music.deviceSetup')} data-testid="open-device-setup">
          Open device setup…
        </button>
      </div>
      {syncError && (
        <div className="transport-error" role="alert" data-testid="sync-error">
          {syncError}
        </div>
      )}
      <TransportBar midiTrackIds={section ? section.tracks.filter(t => INSTRUMENT_HOST_TRACK_TYPES.includes(t.type)).map(t => t.id) : []} engineReady={status.kind === 'ready'} sampleRate={status.kind === 'ready' ? status.sampleRate : (section?.sampleRate ?? 48000)} />
      {limitation && <p className="warn" role="alert" data-testid="music-feature-notice">{limitation}</p>}
      {!!section?.takeLanes?.length && <p className="muted small" data-testid="music-takes-notice">Earlier recording passes are saved. Take selection and comp editing are unavailable in this version; the latest recorded pass is on the timeline.</p>}
      {section && <Arrangement section={section} />}
      {section && <Mixer section={section} />}
      {section && <PianoRoll section={section} />}
      {section && <MusicInspector section={section} />}
      <div className="studio-notice" data-testid="music-empty" data-state={section ? (clips ? 'content' : 'empty') : read.status}>
        {section && clips === 0 && (
          <>
            <h2>Start your song</h2>
            <p>
              This project has {section.tracks.filter(t => t.type === 'audio').length} empty audio tracks and a master. Choose your audio device above, then use “Add audio…” (or drop
              audio files on the tracks) to place sound at the playhead.
            </p>
          </>
        )}
        {section && clips > 0 && (
          <>
            <h2>
              {section.tracks.length} tracks, {clips} clips
            </h2>
            <p>Drag clips to move them, drag their edges to trim, and press Delete to remove the selected ones. Undo works as everywhere.</p>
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
    </div>
  )
}
