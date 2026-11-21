/**
 * Live program record (LIVE-scenes-sources). Thin adapter over the SHARED capture engine: it validates the scene set and then starts
 * the same `CaptureController` (path-B MMCAP1 writer, encrypt-before-disk, journal recovery) with a dry-run/null program source.
 * It is a second entry point, not a second pipeline. Nothing starts without `userInitiated`, and nothing starts while `liveStudio` is dark.
 * No network send exists here (broadcasting is out of scope for this stage).
 *
 * Program picture frames (when present) go through `composeLiveProgram` → `applyLiveFilterStack` — the same path as Live preview.
 */
import type { CaptureController } from './captureController'
import { validateLiveSceneSet, type LiveSceneSet } from '../shared/live/scene'
import type { CaptureSession, CaptureSource } from '../shared/capture'

/** Shared Live program/preview compositor (filters per source). */
export { composeLiveProgram, type LivePictureFrame, type ComposeLiveResult } from '../shared/live/compositor'

export interface LiveRecordOpts { enabled: () => boolean }

export async function startLiveProgram(
  controller: CaptureController,
  set: LiveSceneSet,
  userInitiated: boolean,
  opts: LiveRecordOpts,
  sceneId?: string
): Promise<{ session: CaptureSession | null; error: string | null }> {
  if (!opts.enabled()) return { session: null, error: 'Live Studio is not available.' }
  const bad = validateLiveSceneSet(set)
  if (bad) return { session: null, error: bad }
  const scene = set.scenes.find((s) => s.id === sceneId) ?? set.scenes[0]
  if (!scene) return { session: null, error: 'There is no active scene to record.' }
  const source: CaptureSource = { id: `null:live-${scene.id}`, kind: 'null', label: `Live: ${scene.name}`, grant: 'granted' }
  const session = await controller.start(source, userInitiated)
  return { session, error: session.state === 'recording' ? null : (session.notice ?? 'The recording did not start.') }
}
