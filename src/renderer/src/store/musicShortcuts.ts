import { readMusic } from '../../../shared/music/model'
import { stepBeat } from '../../../shared/music/snap'
import { TempoMap } from '../../../shared/music/timebase'
import { commitMusicLoop, locateMusic, musicLoop, musicPlayhead, musicPlaying, setMusicPlayhead, validLoop } from './musicTransport'
import { getMetronome, setMetronome } from './musicMetronome'
import { getState } from './project'
import { registerCommands } from './commands'
import { cycleSoloMode, toggleMonitorSwitch, toggleTalkback } from './musicMonitor'

/**
 * Bindings of the Music Studio's own keys (scope `music`, so they never fire in Video Studio or while typing in a text field):
 * Space play/stop, L loop on/off, Left/Right one beat. Mounted by the Music workspace only. Delete, Undo and Redo need no binding
 * here: Delete is the arrangement's selection key, Undo/Redo are the global history keys.
 */
type Reply = { ok?: boolean; error?: string } | undefined

/** The Tuner panel owns its on/off state; the command asks it to flip through this event. */
export const TUNER_TOGGLE_EVENT = 'mm-tuner-toggle'

export async function playStopMusic(): Promise<void> {
  await (window.api.audio.playback.transport({ action: musicPlaying() ? 'stop' : 'play' }) as Promise<Reply>)
}

export async function toggleMusicLoop(): Promise<void> {
  const l = musicLoop()
  if (!l.enabled && !validLoop(l)) return
  await commitMusicLoop({ ...l, enabled: !l.enabled })
}

export async function stepMusicPlayhead(dir: -1 | 1): Promise<void> {
  const read = readMusic(getState().project.music)
  if (read.status !== 'ok') return
  const s = read.section
  let map: TempoMap
  try {
    map = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  } catch {
    return
  }
  const to = stepBeat(musicPlayhead(), dir, map)
  if (to !== musicPlayhead()) await locateMusic(to)
  else setMusicPlayhead(to)
}

/** Custom event App uses for Edit › Playback › Record MIDI (TransportBar listens while mounted). */
export const MUSIC_RECORD_EVENT = 'mm-music-record'

export function registerMusicShortcuts(): () => void {
  // music.playStop stays App-bound (REACH-16 / APP_COMMAND_IDS) so Edit › Playback is not empty on the first Music paint.
  return registerCommands({
    'music.loopToggle': { run: () => void toggleMusicLoop() },
    'music.metronomeToggle': { run: () => setMetronome({ enabled: !getMetronome().enabled }) },
    'music.tunerToggle': { run: () => { window.dispatchEvent(new CustomEvent(TUNER_TOGGLE_EVENT)) } },
    'music.monitorDim': { run: () => void toggleMonitorSwitch('dim') },
    'music.monitorMono': { run: () => void toggleMonitorSwitch('monoCheck') },
    'music.monitorMute': { run: () => void toggleMonitorSwitch('mute') },
    'music.talkback': { run: () => void toggleTalkback() },
    'music.soloMode': { run: () => void cycleSoloMode() },
    'music.locateBack': { run: () => void stepMusicPlayhead(-1) },
    'music.locateForward': { run: () => void stepMusicPlayhead(1) }
  })
}
