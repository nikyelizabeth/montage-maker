/**
 * Track state (TL-track-state / E4): persisted hide + named colour on panel/music rows, and helpers
 * that decide whether a panel's picture is drawn (mute / hide / picture solo). Lock refuse stays in
 * `laneLock.ts`. View-only row prefs (hidden rows in the timeline chrome) must never call these.
 *
 * Units: colour is `#rrggbb`; hide/mute/solo are booleans. Picture visibility is Preview/export only.
 */
import type { PanelConfig } from '../types'
import { isMusicLane, lockRefusalForMusic, ownPanelInScene, type LaneTarget } from './laneLock'
import type { Arrangement, ScenePanel } from './model'
import { cleanColor } from './panelEdges'
import { alpha8, opacityOf } from './panelOpacity'

/** `requires` stamp when a project stores hide or named colour on a lane. */
export const TRACK_STATE_FEATURE = 'track-state'

export type LanePictureFlags = { mute?: boolean; solo?: boolean; hidden?: boolean }

/** PanelConfig (or subset) + ScenePanel.hidden → flags used for picture visibility. */
export function pictureFlags(panel: ScenePanel, cfg?: Pick<PanelConfig, 'mute' | 'solo'> | null): LanePictureFlags {
  return {
    mute: cfg?.mute === true ? true : undefined,
    solo: cfg?.solo === true ? true : undefined,
    hidden: panel.hidden === true ? true : undefined
  }
}

/** True when any panel config is soloed (drives picture solo like audio solo). */
export function anyPictureSolo(panels: Array<Pick<PanelConfig, 'solo'> | null | undefined> | undefined): boolean {
  return !!panels?.some((p) => p?.solo === true)
}

/**
 * Whether this panel's picture should be decoded/drawn. Mute, persisted hide, or (when any solo)
 * a non-soloed panel are omitted; opacity 0 also hides. Sound is decided separately in `audio.ts`.
 */
export function panelPictureShown(
  panel: ScenePanel,
  cfg?: Pick<PanelConfig, 'mute' | 'solo'> | null,
  anySolo = false
): boolean {
  if (panel.hidden === true) return false
  if (cfg?.mute === true) return false
  if (anySolo && cfg?.solo !== true) return false
  return alpha8(opacityOf(panel)) > 0
}

/** Effective opacity for a Lane: 0 when picture is suppressed, else the panel's stored opacity. */
export function effectiveLaneOpacity(
  panel: ScenePanel,
  cfg?: Pick<PanelConfig, 'mute' | 'solo'> | null,
  anySolo = false
): { opacity?: number } {
  if (!panelPictureShown(panel, cfg, anySolo)) return { opacity: 0 }
  const o = opacityOf(panel)
  return alpha8(o) < 255 ? { opacity: o } : {}
}

export function setLaneHidden(a: Arrangement, target: LaneTarget, hidden: boolean): void {
  if (isMusicLane(target)) {
    if (hidden) a.musicHidden = true
    else delete a.musicHidden
    return
  }
  const panel = ownPanel(a, target.sceneId, target.panelId)
  if (!panel) return
  if (hidden) panel.hidden = true
  else delete panel.hidden
}

export function setLaneColor(a: Arrangement, target: LaneTarget, color: string | null): void {
  const hex = color === null || color === '' ? undefined : cleanColor(color)
  if (isMusicLane(target)) {
    if (hex) a.musicColor = hex
    else delete a.musicColor
    return
  }
  const panel = ownPanel(a, target.sceneId, target.panelId)
  if (!panel) return
  if (hex) panel.color = hex
  else delete panel.color
}

export function laneColorOf(a: Arrangement, target: LaneTarget): string | undefined {
  if (isMusicLane(target)) return a.musicColor
  const panel = ownPanel(a, target.sceneId, target.panelId)
  return panel?.color
}

/** Refuse music clip / music-lane content edits when the music row is locked. */
export function musicEditRefusal(a: Arrangement): string | null {
  return lockRefusalForMusic(a)
}

/** True when any panel/music uses persisted hide or named colour (for `requires`). */
export function arrangementUsesTrackState(a: Arrangement): boolean {
  if (a.musicHidden || a.musicColor) return true
  return a.scenes.some((s) => s.panels.some((p) => p.hidden === true || !!p.color))
}

function ownPanel(a: Arrangement, sceneId: string, panelId: string): ScenePanel | null {
  const scene = a.scenes.find((s) => s.id === sceneId)
  return scene ? ownPanelInScene(scene, panelId) : null
}
