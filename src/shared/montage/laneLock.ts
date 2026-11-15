/**
 * Lane lock and sync lock (CE-sync-lock). Patent-safe model: ripple + sync lock + link groups only
 * (no trackless spine / anchor lanes). Link groups stay look-only; sync lock is time shift.
 *
 * Units: times in seconds on the float fps edit grid (`Math.round(t * fps) / fps` via edit helpers).
 */
import { musicTimeline } from './audio'
import { editFrameLen, locate, removeClips, settleEdits, snapEditSeconds, splitClip, type ClipRef } from './edit'
import type { Arrangement, ClipInstance, MusicClip, Scene, ScenePanel } from './model'
import { panelLabel } from './panelName'

export type LaneTarget = { sceneId: string; panelId: string } | { lane: 'music' }

export type LaneLockFlags = { locked?: boolean; syncLock?: boolean }

export const panelFlags = (panel: ScenePanel): LaneLockFlags => ({
  locked: panel.locked === true ? true : undefined,
  syncLock: panel.syncLock === true ? true : undefined
})

export const isMusicLane = (t: LaneTarget): t is { lane: 'music' } => 'lane' in t && t.lane === 'music'

export function panelName(panel: ScenePanel, cfg?: { name?: string } | null): string {
  return panelLabel(panel.index, cfg)
}

export function laneName(a: Arrangement, target: LaneTarget, cfg?: { name?: string } | null): string {
  if (isMusicLane(target)) return 'Music'
  const scene = a.scenes.find((s) => s.id === target.sceneId)
  const panel = scene?.panels.find((p) => p.id === target.panelId)
  return panel ? panelName(panel, cfg) : 'That lane'
}

/** Persist only when true (omit defaults on save). */
export function setLaneLocked(a: Arrangement, target: LaneTarget, locked: boolean): void {
  if (isMusicLane(target)) {
    if (locked) a.musicLocked = true
    else delete a.musicLocked
    return
  }
  const panel = ownPanel(a, target.sceneId, target.panelId)
  if (!panel) return
  if (locked) panel.locked = true
  else delete panel.locked
}

export function setLaneSyncLock(a: Arrangement, target: LaneTarget, syncLock: boolean): void {
  if (isMusicLane(target)) {
    if (syncLock) a.musicSyncLock = true
    else delete a.musicSyncLock
    return
  }
  const panel = ownPanel(a, target.sceneId, target.panelId)
  if (!panel) return
  if (syncLock) panel.syncLock = true
  else delete panel.syncLock
}

export function lockRefusalForPanel(panel: ScenePanel, cfg?: { name?: string } | null): string | null {
  if (panel.locked !== true) return null
  return `${panelName(panel, cfg)} is locked. Unlock it first.`
}

export function lockRefusalForMusic(a: Arrangement): string | null {
  if (a.musicLocked !== true) return null
  return 'Music is locked. Unlock it first.'
}

export function lockRefusalForTarget(a: Arrangement, target: LaneTarget, cfg?: { name?: string } | null): string | null {
  if (isMusicLane(target)) return lockRefusalForMusic(a)
  const panel = ownPanel(a, target.sceneId, target.panelId)
  if (!panel) return 'That scene or panel is not there, or the panel only mirrors another.'
  return lockRefusalForPanel(panel, cfg)
}

/** Refuse when any named clip lives on a locked lane. */
export function lockRefusalForRefs(a: Arrangement, refs: ClipRef[], cfgFor?: (panel: ScenePanel) => { name?: string } | null): string | null {
  for (const r of refs) {
    const at = locate(a, r)
    if (!at) continue
    const why = lockRefusalForPanel(at.panel, cfgFor?.(at.panel) ?? null)
    if (why) return why
  }
  return null
}

function ownPanel(a: Arrangement, sceneId: string, panelId: string): ScenePanel | null {
  const scene = a.scenes.find((s) => s.id === sceneId)
  const panel = scene?.panels.find((p) => p.id === panelId)
  if (!panel || panel.mirrorOf !== null) return null
  return panel
}

export function ownPanelInScene(scene: Scene, panelId: string): ScenePanel | null {
  const panel = scene.panels.find((p) => p.id === panelId)
  if (!panel || panel.mirrorOf !== null) return null
  return panel
}

/**
 * Sync-locked source panels in the same scene other than `panelId`.
 * Primary must itself be sync-locked; mirrors are never peers.
 */
export function syncPanelPeers(scene: Scene, panelId: string): ScenePanel[] {
  const self = ownPanelInScene(scene, panelId)
  if (!self || self.syncLock !== true) return []
  return scene.panels.filter((p) => p.id !== panelId && p.mirrorOf === null && p.syncLock === true)
}

export function musicIsSyncPeer(a: Arrangement, primaryHasSync: boolean): boolean {
  return primaryHasSync && a.musicSyncLock === true
}

/** Lane-local time of a montage time inside a scene (panel offset included). */
export function laneTimeAt(scene: Scene, panel: ScenePanel, montageTime: number): number {
  return montageTime - scene.start + panel.offset
}

function clipAtLaneTime(panel: ScenePanel, laneTime: number): ClipInstance | null {
  return panel.clips.find((c) => laneTime >= c.start - 1e-9 && laneTime < c.start + c.duration - 1e-9) ?? null
}

function splitAt(a: Arrangement, scene: Scene, panel: ScenePanel, laneTime: number, fps: number): void {
  const t = snapEditSeconds(laneTime, fps)
  const c = clipAtLaneTime(panel, t)
  if (!c) return
  const fromStart = t - c.start
  const frame = editFrameLen(fps)
  if (fromStart < frame - 1e-9 || fromStart > c.duration - frame + 1e-9) return
  splitClip(a, { scene: scene.id, panel: panel.id, clip: c.id }, t, fps, undefined)
}

function findBefore(panel: ScenePanel, laneTime: number): string | null {
  const next = panel.clips.find((c) => c.start >= laneTime - 1e-9)
  return next?.id ?? null
}

/** Black filler (`sourceId: null`) so later clips on a sync peer shift by the same Δ. */
export function insertBlackGap(
  a: Arrangement,
  sceneId: string,
  panelId: string,
  before: string | null,
  seconds: number,
  fps: number
): ClipRef | null {
  const scene = a.scenes.find((s) => s.id === sceneId)
  const panel = scene ? ownPanelInScene(scene, panelId) : null
  if (!scene || !panel) return null
  const dur = Math.max(editFrameLen(fps), snapEditSeconds(seconds, fps))
  const i = before === null ? panel.clips.length : panel.clips.findIndex((c) => c.id === before)
  const at = i < 0 ? panel.clips.length : i
  const base = `${panel.id}.blk.${panel.clips.length}`
  let unique = base
  let n = 2
  while (panel.clips.some((c) => c.id === unique)) unique = `${base}~${n++}`
  const clip: ClipInstance = { id: unique, sourceId: null, start: 0, duration: dur, hold: 0, filter: 'none' }
  panel.clips.splice(at, 0, clip)
  return { scene: sceneId, panel: panelId, clip: unique }
}

/** Open [from, to) on a lane and drop interior clips (peer close after ripple delete). */
export function closeLaneRange(a: Arrangement, scene: Scene, panel: ScenePanel, from: number, to: number, fps: number): number {
  const lo = snapEditSeconds(from, fps)
  const hi = snapEditSeconds(to, fps)
  if (hi - lo < editFrameLen(fps) - 1e-9) return 0
  splitAt(a, scene, panel, lo, fps)
  splitAt(a, scene, panel, hi, fps)
  const drop: ClipRef[] = panel.clips
    .filter((c) => c.start >= lo - 1e-9 && c.start + c.duration <= hi + 1e-9)
    .map((c) => ({ scene: scene.id, panel: panel.id, clip: c.id }))
  if (!drop.length) return 0
  return removeClips(a, drop)
}

function newMusicId(clips: MusicClip[]): string {
  let n = 0
  while (clips.some((c) => c.id === `m${n}`)) n++
  return `m${n}`
}

/** Silence spacer on the music lane (no track read; musicTimeline still advances). */
export function makeMusicSpacer(clips: MusicClip[], seconds: number, fps: number): MusicClip {
  return {
    id: newMusicId(clips),
    sourceId: '',
    in: 0,
    duration: Math.max(editFrameLen(fps), snapEditSeconds(seconds, fps)),
    spacer: true
  }
}

/**
 * Insert a silence spacer into `a.music` so later pieces start `seconds` later.
 * `montageTime` is absolute montage time; spacers only matter when music is sync-locked.
 */
export function insertMusicSpacer(a: Arrangement, montageTime: number, seconds: number, fps: number, autoCrossfade = 0): void {
  const dur = Math.max(editFrameLen(fps), snapEditSeconds(seconds, fps))
  if (!a.music) a.music = []
  const clips = a.music
  if (!clips.length) {
    clips.push(makeMusicSpacer(clips, dur, fps))
    return
  }
  const tl = musicTimeline(clips, autoCrossfade)
  const t = snapEditSeconds(montageTime, fps)
  // After the last piece: append.
  const last = tl[tl.length - 1]
  if (t >= last.start + clips[clips.length - 1].duration - 1e-9) {
    clips.push(makeMusicSpacer(clips, dur, fps))
    return
  }
  for (let i = 0; i < clips.length; i++) {
    const start = tl[i].start
    const end = start + clips[i].duration
    if (t < start - 1e-9) {
      clips.splice(i, 0, makeMusicSpacer(clips, dur, fps))
      return
    }
    if (t <= end + 1e-9) {
      const local = Math.max(0, t - start)
      const c = clips[i]
      if (local < editFrameLen(fps) / 2) {
        clips.splice(i, 0, makeMusicSpacer(clips, dur, fps))
        return
      }
      if (local > c.duration - editFrameLen(fps) / 2) {
        clips.splice(i + 1, 0, makeMusicSpacer(clips, dur, fps))
        return
      }
      // Split a real piece; spacer goes between the halves.
      if (c.spacer) {
        // Grow an existing spacer instead of nesting.
        c.duration = snapEditSeconds(c.duration + dur, fps)
        return
      }
      const left: MusicClip = { ...c, duration: local }
      const right: MusicClip = {
        ...c,
        id: newMusicId(clips),
        in: c.in + local,
        duration: c.duration - local,
        crossfade: 0
      }
      clips.splice(i, 1, left, makeMusicSpacer(clips, dur, fps), right)
      return
    }
  }
  clips.push(makeMusicSpacer(clips, dur, fps))
}

/** Remove `seconds` of music starting at montageTime (spacers first). */
export function closeMusicRange(a: Arrangement, montageTime: number, seconds: number, fps: number, autoCrossfade = 0): void {
  if (!a.music?.length) return
  const need = Math.max(editFrameLen(fps), snapEditSeconds(seconds, fps))
  const clips = a.music
  const tl = musicTimeline(clips, autoCrossfade)
  const t = snapEditSeconds(montageTime, fps)
  let left = need
  for (let i = 0; i < clips.length && left > editFrameLen(fps) / 2; i++) {
    const start = tl[i].start
    const end = start + clips[i].duration
    if (end <= t + 1e-9) continue
    if (start >= t + need - 1e-9) break
    const lo = Math.max(t, start)
    const hi = Math.min(t + need, end)
    const take = hi - lo
    if (take < editFrameLen(fps) / 2) continue
    const c = clips[i]
    const local = lo - start
    if (c.spacer || c.sourceId === '') {
      if (local < editFrameLen(fps) / 2 && take >= c.duration - editFrameLen(fps) / 2) {
        clips.splice(i, 1)
        i--
      } else if (local < editFrameLen(fps) / 2) {
        c.duration = snapEditSeconds(c.duration - take, fps)
      } else if (local + take >= c.duration - editFrameLen(fps) / 2) {
        c.duration = snapEditSeconds(local, fps)
      } else {
        c.duration = snapEditSeconds(c.duration - take, fps)
      }
      left -= take
      continue
    }
    // Real audio: cut the overlapping window (same as closing a video peer).
    if (local < editFrameLen(fps) / 2 && take >= c.duration - editFrameLen(fps) / 2) {
      clips.splice(i, 1)
      i--
    } else if (local < editFrameLen(fps) / 2) {
      c.in = c.in + take
      c.duration = snapEditSeconds(c.duration - take, fps)
    } else if (local + take >= c.duration - editFrameLen(fps) / 2) {
      c.duration = snapEditSeconds(local, fps)
    } else {
      const right: MusicClip = {
        ...c,
        id: newMusicId(clips),
        in: c.in + local + take,
        duration: c.duration - local - take,
        crossfade: 0
      }
      c.duration = snapEditSeconds(local, fps)
      clips.splice(i + 1, 0, right)
      i++
    }
    left -= take
  }
  if (!clips.length) delete a.music
}

/**
 * After an insert of `dur` at `montageTime` on a sync-locked primary lane, shift peers
 * (black gaps on panels; silence spacer on music when musicSyncLock).
 */
export function syncShiftInsert(
  a: Arrangement,
  scene: Scene,
  primaryPanelId: string,
  montageTime: number,
  dur: number,
  fps: number,
  autoCrossfade = 0
): void {
  const primary = ownPanelInScene(scene, primaryPanelId)
  if (!primary || primary.syncLock !== true) return
  const seconds = Math.max(editFrameLen(fps), snapEditSeconds(dur, fps))
  for (const peer of syncPanelPeers(scene, primaryPanelId)) {
    if (peer.locked === true) continue
    const peerLane = laneTimeAt(scene, peer, montageTime)
    splitAt(a, scene, peer, peerLane, fps)
    insertBlackGap(a, scene.id, peer.id, findBefore(peer, peerLane), seconds, fps)
  }
  if (musicIsSyncPeer(a, true) && a.musicLocked !== true) insertMusicSpacer(a, montageTime, seconds, fps, autoCrossfade)
}

/**
 * After a ripple delete that removed `dur` starting at `montageTime` on a sync-locked primary,
 * close the same window on peers.
 */
export function syncShiftRemove(
  a: Arrangement,
  scene: Scene,
  primaryPanelId: string,
  montageTime: number,
  dur: number,
  fps: number,
  autoCrossfade = 0
): void {
  const primary = ownPanelInScene(scene, primaryPanelId)
  if (!primary || primary.syncLock !== true) return
  const seconds = Math.max(editFrameLen(fps), snapEditSeconds(dur, fps))
  for (const peer of syncPanelPeers(scene, primaryPanelId)) {
    if (peer.locked === true) continue
    const lo = laneTimeAt(scene, peer, montageTime)
    closeLaneRange(a, scene, peer, lo, lo + seconds, fps)
  }
  if (musicIsSyncPeer(a, true) && a.musicLocked !== true) closeMusicRange(a, montageTime, seconds, fps, autoCrossfade)
  settleEdits(a, fps)
}

/** True when any panel or music uses lane/sync lock (for `requires`). */
export function arrangementUsesLaneLock(a: Arrangement): boolean {
  if (a.musicLocked || a.musicSyncLock) return true
  return a.scenes.some((s) => s.panels.some((p) => p.locked === true || p.syncLock === true))
}

export const LANE_LOCK_FEATURE = 'core-edit-lane-lock'
