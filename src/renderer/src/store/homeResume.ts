/**
 * Snapshot / apply Home resume positions (UX-home-today-round4).
 * Positions stay in UI prefs — never written into the project file.
 */
import { TempoMap } from '../../../shared/music/timebase'
import { readMusic } from '../../../shared/music/model'
import type { ResumePosition } from '../../../shared/resumePosition'
import type { WorkspaceMode } from '../../../shared/workspaceMode'
import { activePreview } from '../preview/active'
import { locateMusic, musicPlayhead } from './musicTransport'
import { getResumePosition, rememberResumePosition } from './resumePositions'

/** Pending seek after open/continue; cleared once applied or timed out. */
let pending: { file: string; atStored: boolean } | null = null

export function requestResumeAfterOpen(file: string, atStored: boolean): void {
  pending = atStored ? { file, atStored: true } : null
}

export function takePendingResume(file: string | null | undefined): boolean {
  if (!pending || !file || pending.file !== file || !pending.atStored) return false
  pending = null
  return true
}

export function snapshotResumePosition(
  profile: string | null | undefined,
  file: string | null | undefined,
  kind: WorkspaceMode,
  musicRaw: unknown,
  fps: number
): void {
  if (!file) return
  const at = Date.now()
  const samples = musicPlayhead()
  const preview = activePreview()
  const seconds = preview ? preview.now() : undefined
  const pos: ResumePosition = { file, kind, at }

  if (kind === 'music' || kind === 'combined') {
    if (samples > 0) {
      pos.samples = samples
      const read = readMusic(musicRaw)
      if (read.status === 'ok') {
        const sr = read.section.sampleRate
        pos.sampleRate = sr
        try {
          const map = new TempoMap({ tempo: read.section.tempoMap, sig: read.section.timeSigMap }, sr)
          const c = map.samplesToBbt((samples / sr) * map.sr)
          if (c.bar > 0) {
            pos.bar = c.bar
            pos.beat = c.beat
          }
        } catch {
          /* no tempo → keep samples only */
        }
      }
    }
  }
  if (kind === 'video' || kind === 'combined') {
    if (typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0) {
      pos.seconds = seconds
      if (Number.isFinite(fps) && fps > 0) pos.frame = Math.max(1, Math.round(seconds * fps))
    }
  }
  rememberResumePosition(profile, pos)
}

/** Apply a stored resume once the engines are ready. Returns true when a seek ran. */
export async function applyResumePosition(
  profile: string | null | undefined,
  file: string | null | undefined,
  kind: WorkspaceMode
): Promise<boolean> {
  if (!file) return false
  const pos = getResumePosition(profile, file)
  if (!pos) return false
  let did = false
  if ((kind === 'music' || kind === 'combined') && typeof pos.samples === 'number' && pos.samples > 0) {
    await locateMusic(pos.samples)
    did = true
  }
  if ((kind === 'video' || kind === 'combined') && typeof pos.seconds === 'number' && pos.seconds > 0) {
    const preview = activePreview()
    if (preview) {
      preview.seek(pos.seconds)
      did = true
    }
  }
  return did
}
