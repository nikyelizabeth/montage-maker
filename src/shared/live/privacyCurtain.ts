/**
 * Live privacy curtain (LV-7 / LIVE-privacy). Pure gate: when active, every authorized
 * preview / program / (later) virtual-camera output is the safe scene or safe slate — never
 * a queued capture frame. Fail-closed on lock. No I/O, no Electron, no network.
 */
import type { LivePictureFrame } from './compositor'
import { composeLiveProgram, type ComposeLiveOpts, type ComposeLiveResult } from './compositor'
import type { LiveScene, LiveSceneSet, LiveSource } from './scene'

/** Max time from activate → next authorized output must be safe (one frame @ 30 fps with headroom). */
export const LIVE_PRIVACY_CURTAIN_LATENCY_BUDGET_MS = 50

/** Marker so leak tests can prove sensitive pixels never leave the gate. */
export const LIVE_PRIVACY_SAFE_SLATE_RGB = [18, 22, 28] as const

/** Built-in safe scene id created by ensurePrivacySafeScene. */
export const LIVE_PRIVACY_SAFE_SCENE_ID = 'live-privacy-safe'

/** Slate copy: fixed light ink on the dark program slate (theme-independent contrast). */
export const LIVE_PRIVACY_SLATE_TITLE = 'Privacy'
export const LIVE_PRIVACY_SLATE_SUBTITLE = 'Be right back'
export const LIVE_PRIVACY_SLATE_FG = '#f2f4f8'

export type LivePrivacyCurtainReason = 'hotkey' | 'command' | 'lock' | 'fail-closed' | 'stop'

export interface LivePrivacyCurtainState {
  active: boolean
  /** Preferred safe scene id (BRB / privacy placeholder). */
  safeSceneId: string | null
  /** Scene id before the curtain (restored on deactivate when still present). */
  previousSceneId: string | null
  activatedAtMs: number | null
  reason: LivePrivacyCurtainReason | null
}

export function idlePrivacyCurtain(): LivePrivacyCurtainState {
  return {
    active: false,
    safeSceneId: null,
    previousSceneId: null,
    activatedAtMs: null,
    reason: null
  }
}

/** Opaque safe slate (not black): honest “privacy on”, never a blank/fake live frame. */
export function livePrivacySafeSlateRgba(width: number, height: number): Uint8ClampedArray {
  const w = Math.max(1, Math.floor(width))
  const h = Math.max(1, Math.floor(height))
  const out = new Uint8ClampedArray(w * h * 4)
  const [r, g, b] = LIVE_PRIVACY_SAFE_SLATE_RGB
  for (let i = 0; i < w * h; i++) {
    const o = i * 4
    out[o] = r
    out[o + 1] = g
    out[o + 2] = b
    out[o + 3] = 255
  }
  return out
}

export function livePrivacySafeSlateFrame(
  sourceId: string,
  opts?: { width?: number; height?: number }
): LivePictureFrame {
  const width = opts?.width ?? 320
  const height = opts?.height ?? 180
  return { sourceId, rgba: livePrivacySafeSlateRgba(width, height), width, height }
}

/**
 * Ensure a built-in privacy safe scene exists (manager: may reuse BRB-style placeholder).
 * Never deletes existing sources; adds a text card + scene when missing.
 */
export function ensurePrivacySafeScene(
  set: LiveSceneSet,
  opts?: { id?: string; name?: string }
): { set: LiveSceneSet; safeSceneId: string; created: boolean } {
  const safeId = opts?.id ?? LIVE_PRIVACY_SAFE_SCENE_ID
  const existing = set.scenes.find((s) => s.id === safeId || s.templateId === 'be-right-back')
  if (existing) return { set, safeSceneId: existing.id, created: false }

  const textId = `${safeId}-text`
  const source: LiveSource = {
    id: textId,
    kind: 'text',
    label: LIVE_PRIVACY_SLATE_TITLE,
    text: LIVE_PRIVACY_SLATE_SUBTITLE,
    style: { role: 'headline', templateId: 'privacy-curtain' }
  }
  const scene: LiveScene = {
    id: safeId,
    name: opts?.name ?? LIVE_PRIVACY_SLATE_TITLE,
    layout: { id: 'single' },
    sources: [textId],
    templateId: 'be-right-back'
  }
  return {
    set: { sources: [...set.sources, source], scenes: [...set.scenes, scene] },
    safeSceneId: safeId,
    created: true
  }
}

/** True for the built-in privacy / BRB safe scene (system-owned while the curtain is up). */
export function isPrivacySystemScene(
  scene: Pick<LiveScene, 'id' | 'templateId'> | null | undefined,
  safeSceneId?: string | null
): boolean {
  if (!scene) return false
  if (safeSceneId && scene.id === safeSceneId) return true
  return scene.id === LIVE_PRIVACY_SAFE_SCENE_ID || scene.templateId === 'be-right-back'
}

/** Short non-blocking activation copy: names the safe scene and what lift restores. */
export function privacyCurtainActivationMessage(safeName: string, restoreName: string | null): string {
  const safe = safeName.trim() || LIVE_PRIVACY_SLATE_TITLE
  const restore = (restoreName ?? '').trim() || 'your previous scene'
  return `Showing “${safe}”. Lift restores “${restore}”.`
}

export function activatePrivacyCurtain(
  state: LivePrivacyCurtainState,
  opts: {
    nowMs: number
    currentSceneId: string | null
    safeSceneId: string
    reason: LivePrivacyCurtainReason
  }
): LivePrivacyCurtainState {
  return {
    active: true,
    safeSceneId: opts.safeSceneId,
    previousSceneId: state.active ? state.previousSceneId : opts.currentSceneId,
    activatedAtMs: opts.nowMs,
    reason: opts.reason
  }
}

export function deactivatePrivacyCurtain(state: LivePrivacyCurtainState): LivePrivacyCurtainState {
  if (!state.active) return state
  // Keep previousSceneId so the UI can restore the person’s scene after lift.
  return {
    active: false,
    safeSceneId: state.safeSceneId,
    previousSceneId: state.previousSceneId,
    activatedAtMs: null,
    reason: 'stop'
  }
}

/** Lock / crash path: curtain on, no restore of the prior scene until the person lifts it. */
export function failClosedPrivacyCurtain(
  state: LivePrivacyCurtainState,
  opts: { nowMs: number; safeSceneId: string }
): LivePrivacyCurtainState {
  return activatePrivacyCurtain(state, {
    nowMs: opts.nowMs,
    currentSceneId: state.previousSceneId,
    safeSceneId: opts.safeSceneId,
    reason: 'fail-closed'
  })
}

/**
 * Bounded pending-frame queue for Live output. Drop-on-activate: sensitive frames never drain
 * after the curtain is up (renderer stall cannot leak them).
 */
export class LiveOutputFrameQueue {
  private q: LivePictureFrame[] = []
  dropped = 0

  push(frame: LivePictureFrame): void {
    this.q.push(frame)
  }

  /** Drop every pending frame (curtain activate / fail-closed). */
  clear(): number {
    const n = this.q.length
    this.q = []
    this.dropped += n
    return n
  }

  /** Take every pending frame without counting them as dropped. */
  drain(): LivePictureFrame[] {
    const out = this.q
    this.q = []
    return out
  }

  /** Peek without removing (tests). */
  pending(): readonly LivePictureFrame[] {
    return this.q
  }

  size(): number {
    return this.q.length
  }
}

export interface AuthorizeLiveOutputResult {
  /** Frames safe to paint / encode / send to a sink. */
  frames: LivePictureFrame[]
  /** How many queued sensitive frames were discarded. */
  dropped: number
  /** Ms since curtain activate (0 when inactive). */
  latencyMs: number
  /** True when output is the privacy slate / safe path. */
  curtain: boolean
  withinBudget: boolean
}

/**
 * Authorize the next Live output. When the curtain is active: flush the queue, ignore
 * incoming sensitive frames, return only the safe slate. Latency is measured from activate.
 */
export function authorizeLiveOutput(
  curtain: LivePrivacyCurtainState,
  queue: LiveOutputFrameQueue,
  incoming: readonly LivePictureFrame[],
  opts: { nowMs: number; safeSourceId?: string; width?: number; height?: number }
): AuthorizeLiveOutputResult {
  if (!curtain.active) {
    for (const f of incoming) queue.push(f)
    return { frames: queue.drain(), dropped: 0, latencyMs: 0, curtain: false, withinBudget: true }
  }

  const droppedIncoming = incoming.length
  const droppedQueued = queue.clear()
  const latencyMs =
    curtain.activatedAtMs !== null ? Math.max(0, opts.nowMs - curtain.activatedAtMs) : 0
  const slate = livePrivacySafeSlateFrame(opts.safeSourceId ?? 'live-privacy-safe', {
    width: opts.width,
    height: opts.height
  })
  return {
    frames: [slate],
    dropped: droppedIncoming + droppedQueued,
    latencyMs,
    curtain: true,
    withinBudget: latencyMs <= LIVE_PRIVACY_CURTAIN_LATENCY_BUDGET_MS
  }
}

/** Scene the UI / compose path should show while the curtain is up. */
export function resolveCurtainScene(
  set: LiveSceneSet,
  curtain: LivePrivacyCurtainState,
  currentSceneId: string | null
): LiveScene | null {
  if (curtain.active && curtain.safeSceneId) {
    return set.scenes.find((s) => s.id === curtain.safeSceneId) ?? null
  }
  return set.scenes.find((s) => s.id === currentSceneId) ?? set.scenes[0] ?? null
}

/**
 * Compose one authorized Live frame. Curtain active → safe slate fill (capture frames ignored).
 * Preview and program must both call this (or authorizeLiveOutput + compose) so they stay in lockstep.
 */
export function composeAuthorizedLiveProgram(
  curtain: LivePrivacyCurtainState,
  scene: LiveScene,
  sources: readonly LiveSource[],
  frames: readonly LivePictureFrame[],
  outW: number,
  outH: number,
  opts: ComposeLiveOpts & { nowMs?: number; queue?: LiveOutputFrameQueue } = {}
): ComposeLiveResult & { auth: AuthorizeLiveOutputResult } {
  const queue = opts.queue ?? new LiveOutputFrameQueue()
  const nowMs = opts.nowMs ?? 0
  const auth = authorizeLiveOutput(curtain, queue, frames, {
    nowMs,
    safeSourceId: curtain.safeSceneId ?? 'live-privacy-safe',
    width: outW,
    height: outH
  })
  if (curtain.active) {
    const rgba = livePrivacySafeSlateRgba(outW, outH)
    return {
      rgba,
      width: Math.max(1, Math.floor(outW)),
      height: Math.max(1, Math.floor(outH)),
      skipped: ['privacy-curtain: capture frames hidden'],
      painted: ['privacy-curtain'],
      auth
    }
  }
  const composed = composeLiveProgram(scene, sources, auth.frames, outW, outH, opts)
  return { ...composed, auth }
}

/** True when every sample matches the safe slate (leak detector). */
export function isPrivacySafeSlate(rgba: Uint8ClampedArray | Uint8Array): boolean {
  const [r, g, b] = LIVE_PRIVACY_SAFE_SLATE_RGB
  if (rgba.length < 4) return false
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i] !== r || rgba[i + 1] !== g || rgba[i + 2] !== b || rgba[i + 3] !== 255) return false
  }
  return true
}
