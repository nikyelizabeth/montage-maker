/**
 * Live auto scene switching rules (LV-8, dark behind `liveStudio`). Pure and Electron-free: no capture, no
 * network, no timers of its own. The caller feeds `LiveSwitchInputs` (levels/VAD from the existing analysis, the
 * focused app, the clock) and applies the returned decision with its normal scene-take path.
 *
 * Rules (documented, tested):
 * - Kinds: `speaker` (a source's level is above a threshold), `app` (focused app/window title contains text),
 *   `timer` (every N seconds since the last switch, cycles through `sceneIds`), `idle` (no input activity for N s).
 * - Priority: lower number = higher priority. Among rules that match, the highest priority wins; ties keep list order.
 * - Debounce: a rule's condition must hold continuously for `holdMs` before it fires, and no automatic switch happens
 *   within `minDwellMs` of the previous switch (flap guard). Both are clamped.
 * - Manual always wins: any manual cut/Take calls `manualOverride`, which disarms the engine. A disarmed engine never
 *   switches until `rearm` is called by the person. Automation never starts Go Live or any network by itself.
 * - A rule whose target scene is missing is ignored (never throws). Protected/locked sessions are refused by the caller
 *   passing `locked: true`: the engine then returns `refuse`.
 */
export const LIVE_SWITCH_CAPS = {
  maxRules: 24,
  idMax: 64,
  holdMsMax: 60_000,
  dwellMsMax: 600_000,
  timerSecMin: 2,
  timerSecMax: 3600,
  idleSecMin: 2,
  idleSecMax: 3600,
  thresholdDbMin: -80,
  thresholdDbMax: 0,
  textMax: 80
} as const

export type LiveSwitchRuleKind = 'speaker' | 'app' | 'timer' | 'idle'

export interface LiveSwitchRule {
  id: string
  kind: LiveSwitchRuleKind
  enabled: boolean
  /** Lower = higher priority. */
  priority: number
  /** Scene to cut to (timer rules cycle `sceneIds` when present). */
  sceneId: string
  /** speaker: source whose level is watched. */
  sourceId?: string
  /** speaker: level in dBFS that counts as speaking. */
  thresholdDb?: number
  /** app: case-insensitive substring of the focused app/window title. */
  appMatch?: string
  /** timer/idle: seconds. */
  seconds?: number
  sceneIds?: string[]
  /** Condition must hold this long before firing. */
  holdMs: number
}

export interface LiveSwitchConfig {
  rules: LiveSwitchRule[]
  /** Minimum time between automatic switches. */
  minDwellMs: number
}

export interface LiveSwitchState {
  /** False after a manual cut until `rearmSwitch`. */
  armed: boolean
  /** Scene currently on program (set by the caller via `noteProgramScene`). */
  programSceneId: string | null
  lastSwitchAtMs: number
  lastActivityAtMs: number
  /** Per-rule time the condition first became true (continuous), or absent. */
  since: Record<string, number>
  timerIndex: Record<string, number>
}

export interface LiveSwitchInputs {
  nowMs: number
  /** Source id -> level in dBFS (from the existing audio analysis / VAD). */
  levelsDb: Record<string, number>
  focusedApp: string
  /** True when the person touched a control/input recently (resets idle). */
  activity: boolean
  locked: boolean
}

export type LiveSwitchDecision =
  | { action: 'none'; reason: string }
  | { action: 'switch'; sceneId: string; ruleId: string; reason: string }
  | { action: 'refuse'; reason: string }

export const defaultSwitchConfig = (): LiveSwitchConfig => ({ rules: [], minDwellMs: 3000 })

export function initialSwitchState(nowMs = 0, armed = false): LiveSwitchState {
  return { armed, programSceneId: null, lastSwitchAtMs: nowMs, lastActivityAtMs: nowMs, since: {}, timerIndex: {} }
}

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/
const clamp = (n: unknown, lo: number, hi: number, d: number): number =>
  typeof n === 'number' && Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d

/** Drop malformed rules, clamp numbers, cap the list. Never throws on saved JSON. */
export function cleanSwitchConfig(raw: unknown): LiveSwitchConfig {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<LiveSwitchConfig>
  const seen = new Set<string>()
  const rules: LiveSwitchRule[] = []
  for (const r of Array.isArray(o.rules) ? o.rules : []) {
    if (!r || typeof r !== 'object') continue
    if (!['speaker', 'app', 'timer', 'idle'].includes(r.kind)) continue
    if (typeof r.id !== 'string' || !ID_RE.test(r.id) || seen.has(r.id)) continue
    if (typeof r.sceneId !== 'string' || !ID_RE.test(r.sceneId)) continue
    seen.add(r.id)
    const c: LiveSwitchRule = {
      id: r.id,
      kind: r.kind,
      enabled: r.enabled !== false,
      priority: Math.round(clamp(r.priority, 0, 999, 100)),
      sceneId: r.sceneId,
      holdMs: Math.round(clamp(r.holdMs, 0, LIVE_SWITCH_CAPS.holdMsMax, 500))
    }
    if (r.kind === 'speaker') {
      if (typeof r.sourceId !== 'string' || !ID_RE.test(r.sourceId)) continue
      c.sourceId = r.sourceId
      c.thresholdDb = clamp(r.thresholdDb, LIVE_SWITCH_CAPS.thresholdDbMin, LIVE_SWITCH_CAPS.thresholdDbMax, -40)
    } else if (r.kind === 'app') {
      const t = typeof r.appMatch === 'string' ? r.appMatch.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, LIVE_SWITCH_CAPS.textMax) : ''
      if (!t) continue
      c.appMatch = t
    } else if (r.kind === 'timer') {
      c.seconds = Math.round(clamp(r.seconds, LIVE_SWITCH_CAPS.timerSecMin, LIVE_SWITCH_CAPS.timerSecMax, 30))
      const ids = (Array.isArray(r.sceneIds) ? r.sceneIds : []).filter((s) => typeof s === 'string' && ID_RE.test(s)).slice(0, 8)
      if (ids.length) c.sceneIds = ids
    } else {
      c.seconds = Math.round(clamp(r.seconds, LIVE_SWITCH_CAPS.idleSecMin, LIVE_SWITCH_CAPS.idleSecMax, 60))
    }
    rules.push(c)
    if (rules.length >= LIVE_SWITCH_CAPS.maxRules) break
  }
  return { rules, minDwellMs: Math.round(clamp(o.minDwellMs, 0, LIVE_SWITCH_CAPS.dwellMsMax, 3000)) }
}

/** Manual cut/Take: automation stops until the person re-arms. */
export function manualOverride(s: LiveSwitchState, sceneId: string | null, nowMs: number): LiveSwitchState {
  return { ...s, armed: false, programSceneId: sceneId, lastSwitchAtMs: nowMs, since: {}, timerIndex: {} }
}

export function rearmSwitch(s: LiveSwitchState, nowMs: number): LiveSwitchState {
  return { ...s, armed: true, lastSwitchAtMs: nowMs, lastActivityAtMs: nowMs, since: {} }
}

export function disarmSwitch(s: LiveSwitchState): LiveSwitchState {
  return { ...s, armed: false, since: {} }
}

/** Caller records the scene it actually put on program after applying a `switch` decision. */
export function noteProgramScene(s: LiveSwitchState, sceneId: string, nowMs: number): LiveSwitchState {
  return { ...s, programSceneId: sceneId, lastSwitchAtMs: nowMs, since: {} }
}

function conditionHolds(r: LiveSwitchRule, s: LiveSwitchState, i: LiveSwitchInputs): boolean {
  if (r.kind === 'speaker') {
    const lv = r.sourceId ? i.levelsDb[r.sourceId] : undefined
    return typeof lv === 'number' && Number.isFinite(lv) && lv >= (r.thresholdDb ?? -40)
  }
  if (r.kind === 'app') return !!r.appMatch && i.focusedApp.toLowerCase().includes(r.appMatch.toLowerCase())
  if (r.kind === 'idle') return i.nowMs - s.lastActivityAtMs >= (r.seconds ?? 60) * 1000
  return i.nowMs - s.lastSwitchAtMs >= (r.seconds ?? 30) * 1000
}

/**
 * Pure step. Returns the next state (condition timers, activity) and a decision. Applying a `switch` is the
 * caller's job; it then calls `noteProgramScene`. Never mutates the input state.
 */
export function evaluateSwitch(
  cfg: LiveSwitchConfig,
  state: LiveSwitchState,
  inputs: LiveSwitchInputs,
  knownSceneIds: readonly string[]
): { state: LiveSwitchState; decision: LiveSwitchDecision } {
  const st: LiveSwitchState = {
    ...state,
    lastActivityAtMs: inputs.activity ? inputs.nowMs : state.lastActivityAtMs,
    since: { ...state.since },
    timerIndex: { ...state.timerIndex }
  }
  if (inputs.locked) return { state: { ...st, since: {} }, decision: { action: 'refuse', reason: 'Locked: automation paused' } }
  if (!st.armed) return { state: { ...st, since: {} }, decision: { action: 'none', reason: 'Manual control: automation not armed' } }

  const known = new Set(knownSceneIds)
  const active = cfg.rules.filter((r) => r.enabled).slice().sort((a, b) => a.priority - b.priority)
  let winner: { r: LiveSwitchRule; scene: string } | null = null
  for (const r of active) {
    if (!conditionHolds(r, st, inputs)) { delete st.since[r.id]; continue }
    if (st.since[r.id] === undefined) st.since[r.id] = inputs.nowMs
    if (winner) continue
    if (inputs.nowMs - st.since[r.id] < r.holdMs) continue
    let scene = r.sceneId
    if (r.kind === 'timer' && r.sceneIds?.length) {
      const live = r.sceneIds.filter((x) => known.has(x))
      if (live.length === 0) continue
      scene = live[(st.timerIndex[r.id] ?? 0) % live.length]
    }
    if (!known.has(scene)) continue
    if (scene === st.programSceneId) continue
    winner = { r, scene }
  }
  if (!winner) return { state: st, decision: { action: 'none', reason: 'No rule matched' } }
  if (inputs.nowMs - st.lastSwitchAtMs < cfg.minDwellMs) return { state: st, decision: { action: 'none', reason: 'Dwell: too soon after last switch' } }
  if (winner.r.kind === 'timer') st.timerIndex[winner.r.id] = (st.timerIndex[winner.r.id] ?? 0) + 1
  return { state: st, decision: { action: 'switch', sceneId: winner.scene, ruleId: winner.r.id, reason: `Rule ${winner.r.kind}` } }
}

/** Undoable editing helpers for the rules panel (pure; return a new config). */
export function upsertSwitchRule(cfg: LiveSwitchConfig, rule: LiveSwitchRule): LiveSwitchConfig {
  const rules = cfg.rules.some((r) => r.id === rule.id) ? cfg.rules.map((r) => (r.id === rule.id ? rule : r)) : [...cfg.rules, rule]
  return cleanSwitchConfig({ ...cfg, rules })
}
export function removeSwitchRule(cfg: LiveSwitchConfig, id: string): LiveSwitchConfig {
  return { ...cfg, rules: cfg.rules.filter((r) => r.id !== id) }
}
