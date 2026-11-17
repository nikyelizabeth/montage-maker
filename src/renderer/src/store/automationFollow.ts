/**
 * Automation follows clips (1.6.14): window side. Preference (default on) + Labs gate; wraps clip place commands
 * so automation under the clip moves/copies in the same undo step. Does not touch the audio thread.
 */
import {
  AUTOMATION_FOLLOW_LABS_ID,
  AUTOMATION_FOLLOW_PREF_KEY,
  attachAutomationFollow,
  automationFollowPrefOn
} from '../../../shared/music/automationFollow'
import { readMusic, type MusicCommand, type MusicSection } from '../../../shared/music/model'
import { TempoMap } from '../../../shared/music/timebase'
import { duplicateClipCommand, musicCommand, newClipId } from './musicEdits'
import { musicSelection } from './musicSelection'
import * as store from './project'

export { AUTOMATION_FOLLOW_LABS_ID, AUTOMATION_FOLLOW_PREF_KEY }

/** Labs gate without importing the Settings view (store must not import view). */
function labsOn(id: string): boolean {
  try {
    const raw = localStorage.getItem('montage.labs.flags')
    if (!raw) return false
    const o = JSON.parse(raw) as Record<string, unknown>
    return o[id] === true
  } catch {
    return false
  }
}

/** Preference is on by default; only localStorage "0" turns it off. */
export function isAutomationFollowOn(): boolean {
  try {
    return automationFollowPrefOn(localStorage.getItem(AUTOMATION_FOLLOW_PREF_KEY))
  } catch {
    return true
  }
}

export function setAutomationFollowOn(on: boolean): void {
  try {
    if (on) localStorage.removeItem(AUTOMATION_FOLLOW_PREF_KEY)
    else localStorage.setItem(AUTOMATION_FOLLOW_PREF_KEY, '0')
    window.dispatchEvent(new CustomEvent('montage-automation-follow-changed', { detail: { on } }))
  } catch {
    /* ignore quota / private mode */
  }
}

function tempoOf(section: MusicSection): TempoMap | undefined {
  try {
    return new TempoMap({ tempo: section.tempoMap, sig: section.timeSigMap }, section.sampleRate)
  } catch {
    return undefined
  }
}

/** True when Labs is on and the preference is on. */
export function automationFollowActive(): boolean {
  return labsOn(AUTOMATION_FOLLOW_LABS_ID) && isAutomationFollowOn()
}

/** Expand a clip place command with follow automation when active (pure wrap; no undo yet). */
export function wrapAutomationFollow(section: MusicSection, cmd: MusicCommand): MusicCommand {
  return attachAutomationFollow(section, cmd, {
    enabled: automationFollowActive(),
    tempo: tempoOf(section),
    newCurveId: () => crypto.randomUUID()
  })
}

/**
 * Expand a clip place command with follow automation when active, then run it as one musicCommand / undo step.
 */
export function musicCommandWithAutomationFollow(section: MusicSection, cmd: MusicCommand): string | null {
  return musicCommand(wrapAutomationFollow(section, cmd))
}

/** Duplicate the selected audio clip with automation-follow when Labs+preference are on (one undo). */
export function runDuplicateClipWithFollow(): string | null {
  const live = readMusic(store.getState().project.music)
  if (live.status !== 'ok') return 'The music section is not available.'
  const sel = musicSelection()
  const clip = sel.clips.length === 1 ? live.section.tracks.flatMap((t) => t.clips ?? []).find((c) => c.id === sel.clips[0]) : undefined
  if (!clip) return 'Select one audio clip first.'
  return musicCommandWithAutomationFollow(live.section, duplicateClipCommand(clip, newClipId()))
}
