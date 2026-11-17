/**
 * R13-combined-actions: pure, nondestructive Music Video lifecycle transforms (DAW addendum 0B).
 * One project keeps optional music and video; these never convert or delete the other side.
 * Unknown keys in the music section are preserved (spread). Callers apply one undo step via store.edit.
 */
import type { Project } from './types'
import { hasMusicData, hasVideoData } from './projectKind'
import { emptyMusicSection, musicHasContent, readMusic, type MusicSection } from './music/model'
import { starterMusicSection } from './music/starter'
import { defaultSync } from './music/timebase'

/** Flags kept under `music.combined` (unknown-key preserve on the music section). */
export interface CombinedBridge {
  /** Music project is ready for picture (Add video to this music project). */
  videoReady?: boolean
  /** Synchronized music-video intent (Create synchronized music video). */
  syncMusicVideo?: boolean
  /** Song should be used from the Montage / video side (Use this song in Montage). */
  useSongInMontage?: boolean
}

export type CombinedActionOk = { ok: true; project: Project; label: string; changed: boolean }
export type CombinedActionFail = { ok: false; reason: string }
export type CombinedActionResult = CombinedActionOk | CombinedActionFail

export type OpenMusicArrangementResult =
  | { ok: true; navigate: 'music'; reason?: undefined }
  | { ok: false; reason: string }

const no = (reason: string): CombinedActionFail => ({ ok: false, reason })

function cloneProject(p: Project): Project {
  return structuredClone(p) as Project
}

/** Read the Combined bridge from a music section (or raw music blob). */
export function readCombinedBridge(music: unknown): CombinedBridge {
  if (!music || typeof music !== 'object' || Array.isArray(music)) return {}
  const raw = (music as Record<string, unknown>).combined
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const o = raw as Record<string, unknown>
  const out: CombinedBridge = {}
  if (o.videoReady === true) out.videoReady = true
  if (o.syncMusicVideo === true) out.syncMusicVideo = true
  if (o.useSongInMontage === true) out.useSongInMontage = true
  return out
}

function withBridge(section: MusicSection, patch: CombinedBridge): MusicSection {
  const prev = readCombinedBridge(section)
  const combined: CombinedBridge = { ...prev, ...patch }
  return { ...section, combined }
}

function musicSectionOrFail(project: Project): { ok: true; section: MusicSection } | CombinedActionFail {
  const read = readMusic(project.music)
  if (read.status === 'ok') return { ok: true, section: read.section }
  if (read.status === 'absent') return { ok: true, section: emptyMusicSection() }
  if (read.status === 'opaque') return no('The music part of this project cannot be edited here; it is kept unchanged.')
  if (read.status === 'newer') return no('The music part was written by a newer build; it is kept unchanged.')
  return no('The music part of this project cannot be edited here; it is kept unchanged.')
}

function putMusic(project: Project, section: MusicSection): Project {
  const next = cloneProject(project)
  next.music = section as unknown as Record<string, unknown>
  return next
}

/**
 * Add video to this music project: mark the music project ready for picture.
 * Does not remove music, media, or arrangement data. Idempotent when already marked.
 */
export function addVideoToMusicProject(project: Project): CombinedActionResult {
  if (!hasMusicData(project)) return no('Open or create a Music Studio session in this project first.')
  const m = musicSectionOrFail(project)
  if (!m.ok) return m
  const bridge = readCombinedBridge(m.section)
  if (bridge.videoReady) return { ok: true, project, label: 'Add video to this music project', changed: false }
  const section = withBridge(m.section, { videoReady: true })
  return { ok: true, project: putMusic(project, section), label: 'Add video to this music project', changed: true }
}

/**
 * Create synchronized music video: video-ready + sync flag + default music↔video sync model.
 * Never deletes existing edits. Idempotent when already synced.
 */
export function createSyncedMusicVideo(project: Project): CombinedActionResult {
  if (!hasMusicData(project)) return no('Open or create a Music Studio session in this project first.')
  const m = musicSectionOrFail(project)
  if (!m.ok) return m
  const bridge = readCombinedBridge(m.section)
  const hasSync = m.section.sync != null
  if (bridge.videoReady && bridge.syncMusicVideo && hasSync) {
    return { ok: true, project, label: 'Create synchronized music video', changed: false }
  }
  let section = withBridge(m.section, { videoReady: true, syncMusicVideo: true })
  if (!section.sync) section = { ...section, sync: defaultSync() }
  return { ok: true, project: putMusic(project, section), label: 'Create synchronized music video', changed: true }
}

/**
 * Attach or create a Music Studio session for this video project.
 * Creates a starter music section when absent/empty; leaves an existing session untouched.
 */
export function attachMusicSession(project: Project): CombinedActionResult {
  const read = readMusic(project.music)
  if (read.status === 'opaque' || read.status === 'newer' || read.status === 'corrupt') {
    return no('The music part of this project cannot be edited here; it is kept unchanged.')
  }
  if (read.status === 'ok' && musicHasContent(read.section)) {
    return { ok: true, project, label: 'Attach Music Studio session', changed: false }
  }
  // Default songwriter starter so the section has tracks (empty template is not content for kinds).
  const section = starterMusicSection({ template: 'songwriter' })
  const next = putMusic(project, section)
  // Video fields untouched: media, arrangement, audio, render stay as cloned.
  if (hasVideoData(project)) {
    // ensure clone kept video data
    if ((next.media?.length ?? 0) !== (project.media?.length ?? 0)) {
      return no('Internal error: video media was changed while attaching music.')
    }
  }
  return { ok: true, project: next, label: 'Attach Music Studio session', changed: true }
}

/**
 * Use this song in Montage: mark the song for the video/Montage side without bouncing or deleting audio.
 */
export function useSongInMontage(project: Project): CombinedActionResult {
  if (!hasMusicData(project)) return no('This project has no song to use in Montage yet.')
  const m = musicSectionOrFail(project)
  if (!m.ok) return m
  const bridge = readCombinedBridge(m.section)
  if (bridge.useSongInMontage && bridge.videoReady) {
    return { ok: true, project, label: 'Use this song in Montage', changed: false }
  }
  const section = withBridge(m.section, { useSongInMontage: true, videoReady: true })
  return { ok: true, project: putMusic(project, section), label: 'Use this song in Montage', changed: true }
}

/**
 * Open associated music arrangement: navigation intent only (no project mutation).
 * Done when music content exists; the UI switches to Music Studio (Arrange).
 */
export function openAssociatedMusicArrangement(project: Project): OpenMusicArrangementResult {
  if (!hasMusicData(project)) return { ok: false, reason: 'This project has no Music Studio arrangement yet.' }
  const read = readMusic(project.music)
  if (read.status === 'opaque' || read.status === 'newer' || read.status === 'corrupt') {
    return { ok: false, reason: 'The music part of this project cannot be opened for editing here.' }
  }
  return { ok: true, navigate: 'music' }
}

/** Command ids registered for these actions. */
export const COMBINED_ACTION_COMMAND_IDS = [
  'combined.addVideo',
  'combined.createSynced',
  'combined.attachMusic',
  'combined.useSongInMontage',
  'combined.openMusicArrangement'
] as const

export type CombinedActionCommandId = (typeof COMBINED_ACTION_COMMAND_IDS)[number]
