import { useEffect, useRef } from 'react'
import type { MusicSection } from '../../../shared/music/model'
import { addMemoryLocationCommand, nextMemoryName } from '../../../shared/music/memoryLocations'
import { stripArm } from '../../../shared/music/recording'
import { registerCommands } from './commands'
import { musicCommand } from './musicEdits'
import { cycleAutomationMode } from './automationControl'
import { pickedStrips } from './mixerSelection'
import { musicSelection } from './musicSelection'
import { getRecStrips, useRecStrips } from './recStrips'
import { isViewWindow } from './project'
import { focusedSlot, pluginSlotsAvailable, requestSlotAction, setPluginsDialog } from './plugins'
import { SLOT_ACTIONS, SLOT_ACTION_COMMAND } from '../../../shared/plugins/slotActions'
import { runDawAddTrack } from './musicAddTrack'
import { requestRemoveTrack } from './musicRemoveTrack'
import { musicPlayhead } from './musicTransport'
import { toggleTrackInactive } from './inactiveTracks'
import { labsRecordSafeOn, recTrackArmPayload } from './musicRecord'

/**
 * Registry bindings for the track toggles (UX audit F15): music.muteTrack / soloTrack / armTrack act on the selected track
 * (the track picked in the arrangement, or the one strip picked in the mixer). The per-strip buttons still act on their own
 * track (same `setTrack` / `rec.track` calls); Add group and Add return have no target, so their buttons run the commands.
 * Lives in store/ (model layer) because arming calls the recorder IPC; the view re-exports it from music/useTrackCommands.ts.
 */
function targetTrack(section: MusicSection): MusicSection['tracks'][number] | null {
  const id = musicSelection().track ?? (pickedStrips().size === 1 ? [...pickedStrips()][0] : null)
  return (id && section.tracks.find((t) => t.id === id)) || null
}

/** Track whose Plugins dialog "Insert plugin..." opens: the selected track, else the first track that plays sound
 *  (audio, instrument, MIDI, drum), else the first non-folder track. Exported for tests. */
export function pluginTarget(section: MusicSection): MusicSection['tracks'][number] | null {
  return targetTrack(section)
    ?? section.tracks.find((t) => t.type === 'audio' || t.type === 'instrument' || t.type === 'midi' || t.type === 'drum')
    ?? section.tracks.find((t) => t.type !== 'folder')
    ?? null
}

export function addRoutingTrack(section: MusicSection, type: 'bus' | 'aux'): string | null {
  const name = type === 'bus' ? `Group ${section.tracks.filter((t) => t.type === 'bus').length + 1}` : `Return ${section.tracks.filter((t) => t.type === 'aux').length + 1}`
  return musicCommand({ op: 'addTrack', id: crypto.randomUUID(), name, type })
}

export function useTrackCommands(section: MusicSection | null): void {
  useRecStrips() // keeps the recorder status subscription alive for music.track.arm
  const ref = useRef(section)
  ref.current = section
  useEffect(() => registerCommands({
    'music.muteTrack': { run: () => { const s = ref.current; const t = s && targetTrack(s); if (t) musicCommand({ op: 'setTrack', id: t.id, mute: !t.mute }) } },
    'labs.inactiveTracks': { run: () => { const s = ref.current; const t = s && targetTrack(s); if (s && t) toggleTrackInactive(s, t.id) } },
    'music.soloTrack': { run: () => { const s = ref.current; const t = s && targetTrack(s); if (t) musicCommand({ op: 'setTrack', id: t.id, solo: !t.solo }) } },
    'music.armTrack': {
      run: () => {
        const s = ref.current
        const t = s && targetTrack(s)
        if (!s || !t || t.type !== 'audio' || t.locked === true || t.inactive === true || isViewWindow()) return
        const ordinal = s.tracks.slice(0, s.tracks.indexOf(t)).filter((x) => x.type === 'audio').length
        const rec = getRecStrips()
        const arm = stripArm(ordinal, rec.available ? { available: true, deviceInputs: rec.status?.deviceInputs ?? 0, tracks: rec.status?.tracks ?? [] } : null)
        if (arm?.enabled) void window.api.audio.rec.track(ordinal, recTrackArmPayload(!arm.armed, t, labsRecordSafeOn()))
      }
    },
    // DAW-E7d: the same per-strip mode the mixer strip and the arrangement header show (view state, not music data)
    'music.automationMode': { run: () => { const s = ref.current; const t = s && targetTrack(s); if (t) cycleAutomationMode(t.id) } },
    'music.addMemoryLocation': {
      run: () => {
        const s = ref.current
        if (!s || isViewWindow()) return
        const name = nextMemoryName(s.markers ?? [])
        musicCommand(addMemoryLocationCommand(crypto.randomUUID(), musicPlayhead(), name))
      }
    },
    'music.addAudioTrack': { run: () => { if (ref.current) runDawAddTrack(ref.current, 'audio') } },
    'music.addInstrumentTrack': { run: () => { if (ref.current) runDawAddTrack(ref.current, 'midiInstrument') } },
    'music.removeTrack': {
      run: () => {
        const s = ref.current
        const t = s && targetTrack(s)
        if (!s || !t || isViewWindow()) return
        requestRemoveTrack(s, t.id)
      }
    },
    'music.addGroupTrack': { run: () => { if (ref.current) addRoutingTrack(ref.current, 'bus') } },
    'music.addReturnTrack': { run: () => { if (ref.current) addRoutingTrack(ref.current, 'aux') } },
    // DAW-E3a2: opens the selected track's Plugins dialog (shown by its mixer strip; editor window only). UIREVIEW-DAW-E3a2 M3:
    // with no selected track it opens the first audio/instrument track's dialog instead of silently doing nothing.
    'music.insertPlugin': { run: () => { const s = ref.current; const t = s && pluginTarget(s); if (t && pluginSlotsAvailable() && !isViewWindow()) setPluginsDialog(t.id) } },
    // DAW-E4a2: the five slot-settings commands; the Plugins dialog carries them out (picks the slot, shows refusals)
    ...Object.fromEntries(SLOT_ACTIONS.map((a) => [SLOT_ACTION_COMMAND[a], { run: () => {
      const s = ref.current
      if (!s || !pluginSlotsAvailable() || isViewWindow()) return
      const f = focusedSlot()
      const chain = f && (f.chain === '@master' || s.tracks.some((t) => t.id === f.chain)) ? f.chain : pluginTarget(s)?.id
      if (chain) requestSlotAction(a, chain, f?.chain === chain ? f.slotId : null)
    } }]))
  }), [])
}
