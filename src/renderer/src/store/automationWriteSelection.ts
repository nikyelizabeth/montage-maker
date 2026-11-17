/**
 * Write automation to a selection (1.6.14): window side. Resolves loop or selected clip as the range, then runs one
 * musicCommand batch. Does not touch the audio thread.
 */
import {
  AUTOMATION_WRITE_SELECTION_LABS_ID,
  planRelativeWriteVolume,
  planSnapshotSelection,
  planWriteCurrentValues,
  resolveWriteRange
} from '../../../shared/music/automationWriteSelection'
import { readMusic, type MusicSection } from '../../../shared/music/model'
import { TempoMap } from '../../../shared/music/timebase'
import { musicCommand } from './musicEdits'
import { musicSelection } from './musicSelection'
import * as store from './project'

export { AUTOMATION_WRITE_SELECTION_LABS_ID }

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

function tempoOf(section: MusicSection): TempoMap | undefined {
  try {
    return new TempoMap({ tempo: section.tempoMap, sig: section.timeSigMap }, section.sampleRate)
  } catch {
    return undefined
  }
}

function liveSection(): MusicSection | null {
  const live = readMusic(store.getState().project.music)
  return live.status === 'ok' ? live.section : null
}

function activeTrackId(section: MusicSection): string | null {
  const sel = musicSelection()
  if (sel.track && section.tracks.some((t) => t.id === sel.track)) return sel.track
  if (sel.clips.length === 1) {
    for (const t of section.tracks) {
      if ((t.clips ?? []).some((c) => c.id === sel.clips[0])) return t.id
    }
  }
  return section.tracks.find((t) => t.type === 'audio')?.id ?? null
}

function rangeFor(section: MusicSection) {
  const sel = musicSelection()
  return resolveWriteRange(section, sel.clips[0] ?? null)
}

export function writeAutomationSelectionActive(): boolean {
  return labsOn(AUTOMATION_WRITE_SELECTION_LABS_ID)
}

export function writeCurrentAutomationToSelection(): string | null {
  if (!writeAutomationSelectionActive()) return 'Enable Write automation to selection in Settings → Labs.'
  const section = liveSection()
  if (!section) return 'The music section is not available.'
  const trackId = activeTrackId(section)
  if (!trackId) return 'Select an audio track or clip first.'
  const range = rangeFor(section)
  if (!range) return 'Enable the loop, or select an audio clip, to set the write range.'
  const cmd = planWriteCurrentValues(section, trackId, range, {
    tempo: tempoOf(section),
    newCurveId: () => crypto.randomUUID()
  })
  if (!cmd) return 'Nothing to write for this selection.'
  return musicCommand(cmd)
}

export function snapshotAutomationToSelection(): string | null {
  if (!writeAutomationSelectionActive()) return 'Enable Write automation to selection in Settings → Labs.'
  const section = liveSection()
  if (!section) return 'The music section is not available.'
  const trackId = activeTrackId(section)
  if (!trackId) return 'Select an audio track or clip first.'
  const range = rangeFor(section)
  if (!range) return 'Enable the loop, or select an audio clip, to set the write range.'
  const cmd = planSnapshotSelection(section, trackId, range, {
    tempo: tempoOf(section),
    newCurveId: () => crypto.randomUUID()
  })
  if (!cmd) return 'Nothing to snapshot for this selection.'
  return musicCommand(cmd)
}

export function relativeWriteAutomationSelection(deltaDb: number): string | null {
  if (!writeAutomationSelectionActive()) return 'Enable Write automation to selection in Settings → Labs.'
  const section = liveSection()
  if (!section) return 'The music section is not available.'
  const trackId = activeTrackId(section)
  if (!trackId) return 'Select an audio track or clip first.'
  const range = rangeFor(section)
  if (!range) return 'Enable the loop, or select an audio clip, to set the write range.'
  if (!Number.isFinite(deltaDb) || deltaDb === 0) return 'Enter a non-zero relative change in dB.'
  const cmd = planRelativeWriteVolume(section, trackId, range, deltaDb, {
    tempo: tempoOf(section),
    newCurveId: () => crypto.randomUUID()
  })
  if (!cmd) return 'Nothing to relative-write for this selection.'
  return musicCommand(cmd)
}
