/**
 * Adaptive bitrate policy (LV-2 / BC-adaptive). Pure: no I/O, no Electron, no network.
 * Dark behind `liveStudio`. Evaluates stream-health samples and proposes the next encoding ladder
 * step (bitrate, then resolution). Main applies steps via the sink soft-relaunch hook; every
 * accepted step is logged as a health `adaptive` transition.
 *
 * Platform caps are a dated in-repo snapshot (manager: never download rules from a CDN).
 * Congestion → step down; recovery → step up only after cooldown + sustained health (hysteresis).
 * Minimum quality floor is enforced; capability may be `unavailable` when the encoder cannot adapt.
 */
import type { BroadcastProfile } from './broadcastProfile'
import type { StreamHealthSnapshot } from './streamHealth'

/** Dated generic platform caps (safe snapshot; not fetched). */
export const PLATFORM_ADAPTIVE_RULES_AS_OF = '2026-11-22'

export const PLATFORM_ADAPTIVE_CAPS = {
  maxWidth: 1920,
  maxHeight: 1080,
  maxFps: 60,
  maxVideoKbps: 8_000,
  minWidth: 640,
  minHeight: 360,
  /** Floor above the absolute BroadcastProfile minimum (200) so recovery stays watchable. */
  minVideoKbps: 500,
  keyframeSec: 2
} as const

/** Must wait this long after any step before another change. */
export const ADAPTIVE_COOLDOWN_MS = 8_000
/** Extra healthy time required before stepping back up. */
export const ADAPTIVE_RECOVERY_HOLD_MS = 15_000
/** Send bitrate below this fraction of target ⇒ congested. */
export const ADAPTIVE_DOWN_BITRATE_RATIO = 0.55
export const ADAPTIVE_DROP_RATE = 0.05
export const ADAPTIVE_ENCODER_LOAD = 0.85
/** Recovery: send bitrate at least this fraction of target and no drop/load pressure. */
export const ADAPTIVE_UP_BITRATE_RATIO = 0.85

export type AdaptiveCapability = 'available' | 'unavailable'

export interface AdaptiveLevel {
  /** 0 = best (baseline); higher = lower quality. */
  index: number
  width: number
  height: number
  videoKbps: number
  label: string
}

export interface AdaptivePolicyState {
  levels: readonly AdaptiveLevel[]
  levelIndex: number
  lastChangeMs: number
  /** First moment the stream looked healthy enough to recover (null while congested / after a step). */
  healthySinceMs: number | null
  capability: AdaptiveCapability
  unavailableReason: string | null
  /** Baseline keyframe interval preserved across steps (timestamps/GOP stay consistent). */
  keyframeSec: number
  fps: number
  preset: BroadcastProfile['preset']
}

export interface AdaptiveEncoding {
  width: number
  height: number
  videoKbps: number
  keyframeSec: number
  fps: number
  preset: BroadcastProfile['preset']
}

export type AdaptiveAction = 'hold' | 'step-down' | 'step-up' | 'unavailable'

export interface AdaptiveEvaluation {
  state: AdaptivePolicyState
  action: AdaptiveAction
  /** When action is step-*; encoding to apply. */
  apply: AdaptiveEncoding | null
  fromLabel: string
  toLabel: string
  note: string
}

function even(n: number): number {
  const x = Math.max(2, Math.round(n))
  return x % 2 === 0 ? x : x - 1
}

function clampKbps(n: number): number {
  return Math.min(PLATFORM_ADAPTIVE_CAPS.maxVideoKbps, Math.max(PLATFORM_ADAPTIVE_CAPS.minVideoKbps, Math.round(n)))
}

function levelLabel(width: number, height: number, kbps: number): string {
  return `${width}×${height} @ ${kbps} kbps`
}

/** Build a short descending ladder from the Go Live baseline, clamped to platform caps + floor. */
export function buildAdaptiveLadder(
  baseline: Pick<BroadcastProfile, 'width' | 'height' | 'videoKbps'>
): AdaptiveLevel[] {
  const w0 = even(Math.min(PLATFORM_ADAPTIVE_CAPS.maxWidth, Math.max(PLATFORM_ADAPTIVE_CAPS.minWidth, baseline.width)))
  const h0 = even(Math.min(PLATFORM_ADAPTIVE_CAPS.maxHeight, Math.max(PLATFORM_ADAPTIVE_CAPS.minHeight, baseline.height)))
  const k0 = clampKbps(baseline.videoKbps)
  const candidates: Array<{ width: number; height: number; videoKbps: number }> = [
    { width: w0, height: h0, videoKbps: k0 },
    { width: w0, height: h0, videoKbps: clampKbps(k0 * 0.75) },
    { width: w0, height: h0, videoKbps: clampKbps(k0 * 0.55) },
    {
      width: even(Math.max(PLATFORM_ADAPTIVE_CAPS.minWidth, w0 * 0.75)),
      height: even(Math.max(PLATFORM_ADAPTIVE_CAPS.minHeight, h0 * 0.75)),
      videoKbps: clampKbps(k0 * 0.4)
    },
    {
      width: PLATFORM_ADAPTIVE_CAPS.minWidth,
      height: even(Math.max(PLATFORM_ADAPTIVE_CAPS.minHeight, Math.round((PLATFORM_ADAPTIVE_CAPS.minWidth * h0) / w0))),
      videoKbps: PLATFORM_ADAPTIVE_CAPS.minVideoKbps
    }
  ]
  const out: AdaptiveLevel[] = []
  const seen = new Set<string>()
  for (const c of candidates) {
    const key = `${c.width}x${c.height}@${c.videoKbps}`
    if (seen.has(key)) continue
    // Skip steps that are not a real step-down from the previous kept level.
    const prev = out[out.length - 1]
    if (prev && c.videoKbps >= prev.videoKbps && c.width >= prev.width && c.height >= prev.height) continue
    seen.add(key)
    out.push({
      index: out.length,
      width: c.width,
      height: c.height,
      videoKbps: c.videoKbps,
      label: levelLabel(c.width, c.height, c.videoKbps)
    })
  }
  return out
}

export function createAdaptivePolicy(
  baseline: BroadcastProfile,
  opts: { capability?: AdaptiveCapability; unavailableReason?: string; nowMs?: number } = {}
): AdaptivePolicyState {
  const capability = opts.capability ?? 'available'
  const levels = buildAdaptiveLadder(baseline)
  return {
    levels,
    levelIndex: 0,
    lastChangeMs: opts.nowMs ?? 0,
    healthySinceMs: null,
    capability,
    unavailableReason: capability === 'unavailable'
      ? (opts.unavailableReason ?? 'This encoder cannot change bitrate while live.')
      : null,
    keyframeSec: baseline.keyframeSec,
    fps: baseline.fps,
    preset: baseline.preset
  }
}

export function currentAdaptiveEncoding(state: AdaptivePolicyState): AdaptiveEncoding {
  const lvl = state.levels[state.levelIndex] ?? state.levels[0]!
  return {
    width: lvl.width,
    height: lvl.height,
    videoKbps: lvl.videoKbps,
    keyframeSec: state.keyframeSec,
    fps: state.fps,
    preset: state.preset
  }
}

/** Congestion signals from a health snapshot (null metrics never invent pressure). */
export function isCongested(snap: StreamHealthSnapshot): boolean {
  if (!snap.onAir || snap.sinkState !== 'live') return snap.sinkState === 'reconnecting'
  if (snap.bitrateKbps !== null && snap.targetKbps !== null && snap.targetKbps > 0) {
    if (snap.bitrateKbps < snap.targetKbps * ADAPTIVE_DOWN_BITRATE_RATIO) return true
  }
  const total = snap.framesSent + snap.framesDropped
  if (total > 0 && snap.framesDropped / total >= ADAPTIVE_DROP_RATE) return true
  if (snap.encoderLoad !== null && snap.encoderLoad >= ADAPTIVE_ENCODER_LOAD) return true
  return false
}

export function isHealthyForRecovery(snap: StreamHealthSnapshot): boolean {
  if (!snap.onAir || snap.sinkState !== 'live') return false
  if (isCongested(snap)) return false
  if (snap.bitrateKbps !== null && snap.targetKbps !== null && snap.targetKbps > 0) {
    if (snap.bitrateKbps < snap.targetKbps * ADAPTIVE_UP_BITRATE_RATIO) return false
  }
  return true
}

function encodingOf(state: AdaptivePolicyState, index: number): AdaptiveEncoding {
  const lvl = state.levels[index]!
  return {
    width: lvl.width,
    height: lvl.height,
    videoKbps: lvl.videoKbps,
    keyframeSec: state.keyframeSec,
    fps: state.fps,
    preset: state.preset
  }
}

/**
 * Deterministic policy step. Call once per health sample while on air.
 * Never oscillates within cooldown; recovery requires sustained healthy samples.
 */
export function evaluateAdaptive(
  state: AdaptivePolicyState,
  snap: StreamHealthSnapshot,
  nowMs: number
): AdaptiveEvaluation {
  const cur = state.levels[state.levelIndex]!
  const hold = (action: AdaptiveAction, note: string): AdaptiveEvaluation => ({
    state,
    action,
    apply: null,
    fromLabel: cur.label,
    toLabel: cur.label,
    note
  })

  if (state.capability === 'unavailable') {
    return hold('unavailable', state.unavailableReason ?? 'Adaptive bitrate is unavailable.')
  }
  if (!snap.onAir) return hold('hold', 'Off air.')

  const sinceChange = nowMs - state.lastChangeMs
  if (sinceChange < ADAPTIVE_COOLDOWN_MS) {
    return {
      state: { ...state, healthySinceMs: null },
      action: 'hold',
      apply: null,
      fromLabel: cur.label,
      toLabel: cur.label,
      note: 'Cooldown after the last quality change.'
    }
  }

  if (isCongested(snap) && state.levelIndex < state.levels.length - 1) {
    const nextIndex = state.levelIndex + 1
    const next = state.levels[nextIndex]!
    const nextState: AdaptivePolicyState = {
      ...state,
      levelIndex: nextIndex,
      lastChangeMs: nowMs,
      healthySinceMs: null
    }
    return {
      state: nextState,
      action: 'step-down',
      apply: encodingOf(nextState, nextIndex),
      fromLabel: cur.label,
      toLabel: next.label,
      note: 'Stepped down for congestion.'
    }
  }

  if (isCongested(snap)) {
    return {
      state: { ...state, healthySinceMs: null },
      action: 'hold',
      apply: null,
      fromLabel: cur.label,
      toLabel: cur.label,
      note: 'Already at the minimum quality floor.'
    }
  }

  if (isHealthyForRecovery(snap) && state.levelIndex > 0) {
    const healthySince = state.healthySinceMs ?? nowMs
    const held = nowMs - healthySince
    if (held < ADAPTIVE_RECOVERY_HOLD_MS) {
      return {
        state: { ...state, healthySinceMs: healthySince },
        action: 'hold',
        apply: null,
        fromLabel: cur.label,
        toLabel: cur.label,
        note: 'Holding before recovery step-up.'
      }
    }
    const nextIndex = state.levelIndex - 1
    const next = state.levels[nextIndex]!
    const nextState: AdaptivePolicyState = {
      ...state,
      levelIndex: nextIndex,
      lastChangeMs: nowMs,
      healthySinceMs: null
    }
    return {
      state: nextState,
      action: 'step-up',
      apply: encodingOf(nextState, nextIndex),
      fromLabel: cur.label,
      toLabel: next.label,
      note: 'Recovered; stepped quality back up.'
    }
  }

  return {
    state: { ...state, healthySinceMs: null },
    action: 'hold',
    apply: null,
    fromLabel: cur.label,
    toLabel: cur.label,
    note: 'Stable.'
  }
}

/** UI/status-safe summary (never includes secrets). */
export function adaptiveStatusView(state: AdaptivePolicyState | null): {
  capability: AdaptiveCapability
  unavailableReason: string | null
  levelIndex: number
  levelCount: number
  label: string | null
  rulesAsOf: string
} {
  if (!state) {
    return {
      capability: 'unavailable',
      unavailableReason: 'Adaptive bitrate starts after Go Live.',
      levelIndex: 0,
      levelCount: 0,
      label: null,
      rulesAsOf: PLATFORM_ADAPTIVE_RULES_AS_OF
    }
  }
  const lvl = state.levels[state.levelIndex]
  return {
    capability: state.capability,
    unavailableReason: state.unavailableReason,
    levelIndex: state.levelIndex,
    levelCount: state.levels.length,
    label: lvl?.label ?? null,
    rulesAsOf: PLATFORM_ADAPTIVE_RULES_AS_OF
  }
}
