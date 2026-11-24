/**
 * MX-2i cp3a: main-process control of the audio service's monitor section, cue (headphone) mixes, talkback and feedback guard
 * (protocol 22, shared/monitorProtocol.ts). Holds the user's settings, sends only what changed, and re-sends everything after a
 * service restart. Requests go out only when the service runs with protocol >= 22, so a video-only project never starts it.
 * Electron-free. Monitoring never enters the track graph: nothing here touches setGraph/setTrack.
 */
import { MONITOR_MAX_CUES, MONITOR_MAX_SOURCES, MONITOR_PROTOCOL, validateMonitorRequest, type MonitorRequest } from '../../shared/monitorProtocol'
import { DEFAULT_MONITOR_SECTION, resolveMonitorOutput, type MonitorSection, type SoloMode } from '../../shared/monitorSection'
import { MONITOR_CALIBRATION_PROTOCOL, MONITOR_SPEAKERS_PROTOCOL } from '../../shared/audioProtocol'
import { calibrationWire, cleanTestTone, parseCalibration, type SpeakerCalibration, type TestToneRequest } from '../../shared/speakerCalibration'
import { applySpeakerMapPatch, cleanSpeakerMapPatch, defaultSpeakerMaps, speakerWire, type SpeakerMapPatch, type SpeakerMaps } from '../../shared/monitorSpeakers'
import type { AudioService } from '../audioService'
import { setMonitorSoloMode } from './monitorBridge'

type Svc = Pick<AudioService, 'request' | 'addReadyListener' | 'protocolVersion'>
type Req = MonitorRequest extends infer R ? (R extends { id: number } ? Omit<R, 'id'> : never) : never

export interface CueState {
  /** Device output channel pair; -1/-1 = no output (the cue stays silent). */
  outL: number
  outR: number
  levelDb: number
  mute: boolean
  /** Hearing-protection limiter. On by default (safest for headphones). */
  limiter: boolean
  ceilingDb: number
  /** Monitor source (= recording input strip) sends into this cue; -60 dB or below = silent. */
  sends: CueSend[]
}

export interface CueSend {
  source: number
  levelDb: number
  mute: boolean
  /** Pre-fader (the input's monitor fader is bypassed). Default post. */
  pre: boolean
}

export interface TalkbackState {
  /** Device input channel of the talkback mic; -1 = talkback off. */
  input: number
  levelDb: number
  latch: boolean
  autoDim: boolean
  dimDb: number
  cues: number[]
}

export interface MonitorControlState {
  section: MonitorSection
  /** An AFL/PFL solo is active somewhere (the speakers then play the solo bus). Set by the playback side. */
  soloActive: boolean
  /** MX2j: how a track solo is heard during playback (window setting, never saved in the project; exports stay in place). */
  soloMode: SoloMode
  /** MX2j: soloing one track clears the other solos. */
  soloExclusive: boolean
  feedbackAutoMute: boolean
  cues: CueState[]
  talkback: TalkbackState
  talkbackOn: boolean
  /** R12b-monitoring: speaker map, trim, delay and bass management per speaker set; the selected set is sent to the engine. */
  speakerMaps: SpeakerMaps
  /** IMM-calibration: per-speaker calibration of a non-stereo layout (null = none; stereo keeps speakerMaps). */
  calibration: SpeakerCalibration | null
  /** IMM-calibration: the running test burst (transient, never persisted; the engine ends it by itself after `seconds`). */
  calibrationTone: TestToneRequest | null
}

export interface MonitorPatch {
  speakerMap?: SpeakerMapPatch
  /** A whole calibration, or null to clear it. */
  calibration?: SpeakerCalibration | null
  /** Starts (restarts) a capped test burst on one speaker of the calibration, or null to stop it. */
  tone?: { role: string; levelDbfs?: number; seconds?: number } | null
  section?: Partial<Omit<MonitorSection, 'trimDb'>> & { trimDb?: Partial<MonitorSection['trimDb']> }
  feedbackAutoMute?: boolean
  soloMode?: SoloMode
  soloExclusive?: boolean
  cue?: { index: number; send?: { source: number } & Partial<Omit<CueSend, 'source'>> } & Partial<Omit<CueState, 'sends'>>
  talkback?: Partial<TalkbackState>
}

export const SEND_OFF_DB = -60
export const DEFAULT_CUE: CueState = { outL: -1, outR: -1, levelDb: 0, mute: false, limiter: true, ceilingDb: -6, sends: [] }
export const DEFAULT_TALKBACK: TalkbackState = { input: -1, levelDb: 0, latch: false, autoDim: true, dimDb: -20, cues: [] }

export function defaultMonitorState(): MonitorControlState {
  return {
    section: { ...DEFAULT_MONITOR_SECTION, trimDb: { ...DEFAULT_MONITOR_SECTION.trimDb } },
    soloActive: false,
    soloMode: 'in-place',
    soloExclusive: false,
    feedbackAutoMute: true,
    cues: Array.from({ length: MONITOR_MAX_CUES }, () => ({ ...DEFAULT_CUE, sends: [] })),
    talkback: { ...DEFAULT_TALKBACK, cues: [] },
    talkbackOn: false,
    speakerMaps: defaultSpeakerMaps(),
    calibration: null,
    calibrationTone: null
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const db = (v: unknown, lo: number, hi: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : undefined)
const ch = (v: unknown): number | undefined => (typeof v === 'number' && Number.isInteger(v) && v >= -1 && v <= 63 ? v : undefined)
const bool = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined)
const gain = (dB: number): number => Math.pow(10, dB / 20)

function cleanSectionPatch(s: Record<string, unknown>): NonNullable<MonitorPatch['section']> {
  const sec: NonNullable<MonitorPatch['section']> = {}
  if (s['speakers'] === 'main' || s['speakers'] === 'alt') sec.speakers = s['speakers']
  if (isObj(s['trimDb'])) {
    const t: Partial<MonitorSection['trimDb']> = {}
    const m = db(s['trimDb']['main'], -24, 12), a = db(s['trimDb']['alt'], -24, 12)
    if (m !== undefined) t.main = m
    if (a !== undefined) t.alt = a
    sec.trimDb = t
  }
  for (const k of ['dim', 'monoCheck', 'mute'] as const) { const b = bool(s[k]); if (b !== undefined) sec[k] = b }
  const dimDb = db(s['dimDb'], -60, 0)
  if (dimDb !== undefined) sec.dimDb = dimDb
  if (s['source'] === 'main' || s['source'] === 'cue' || s['source'] === 'solo') sec.source = s['source']
  if (s['referenceDb'] === null) sec.referenceDb = null
  else { const r = db(s['referenceDb'], -60, 0); if (r !== undefined) sec.referenceDb = r }
  return sec
}

/** A cue patch, or null when its cue index or its send's source is out of range (the whole patch is then refused). */
function cleanCuePatch(c: Record<string, unknown>): NonNullable<MonitorPatch['cue']> | null {
  const index = c['index']
  if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= MONITOR_MAX_CUES) return null
  const cue: NonNullable<MonitorPatch['cue']> = { index }
  const oL = ch(c['outL']), oR = ch(c['outR'])
  if (oL !== undefined && oR !== undefined && (oL < 0) === (oR < 0)) { cue.outL = oL; cue.outR = oR }
  const lv = db(c['levelDb'], -60, 12), ce = db(c['ceilingDb'], -60, 0)
  if (lv !== undefined) cue.levelDb = lv
  if (ce !== undefined) cue.ceilingDb = ce
  for (const k of ['mute', 'limiter'] as const) { const b = bool(c[k]); if (b !== undefined) cue[k] = b }
  if (isObj(c['send'])) {
    const sd = c['send']
    const source = sd['source']
    if (typeof source !== 'number' || !Number.isInteger(source) || source < 0 || source >= MONITOR_MAX_SOURCES) return null
    const send: NonNullable<NonNullable<MonitorPatch['cue']>['send']> = { source }
    const sl = db(sd['levelDb'], SEND_OFF_DB, 12)
    if (sl !== undefined) send.levelDb = sl
    for (const k of ['mute', 'pre'] as const) { const b = bool(sd[k]); if (b !== undefined) send[k] = b }
    cue.send = send
  }
  return cue
}

function cleanTalkbackPatch(t: Record<string, unknown>): NonNullable<MonitorPatch['talkback']> {
  const tb: NonNullable<MonitorPatch['talkback']> = {}
  const inp = ch(t['input'])
  if (inp !== undefined) tb.input = inp
  const lv = db(t['levelDb'], -60, 12), dd = db(t['dimDb'], -60, 0)
  if (lv !== undefined) tb.levelDb = lv
  if (dd !== undefined) tb.dimDb = dd
  for (const k of ['latch', 'autoDim'] as const) { const b = bool(t[k]); if (b !== undefined) tb[k] = b }
  if (Array.isArray(t['cues'])) tb.cues = [...new Set(t['cues'].filter((c): c is number => typeof c === 'number' && Number.isInteger(c) && c >= 0 && c < MONITOR_MAX_CUES))].sort()
  return tb
}

/** Validates a renderer patch into the allowed fields; unknown or out-of-type fields are dropped, numbers clamped. */
export function cleanMonitorPatch(raw: unknown): MonitorPatch | null {
  if (!isObj(raw)) return null
  const out: MonitorPatch = {}
  if (isObj(raw['section'])) out.section = cleanSectionPatch(raw['section'])
  const fb = bool(raw['feedbackAutoMute'])
  if (fb !== undefined) out.feedbackAutoMute = fb
  if (raw['soloMode'] === 'in-place' || raw['soloMode'] === 'afl' || raw['soloMode'] === 'pfl') out.soloMode = raw['soloMode']
  const ex = bool(raw['soloExclusive'])
  if (ex !== undefined) out.soloExclusive = ex
  if (isObj(raw['cue'])) {
    const cue = cleanCuePatch(raw['cue'])
    if (!cue) return null
    out.cue = cue
  }
  if (isObj(raw['talkback'])) out.talkback = cleanTalkbackPatch(raw['talkback'])
  if (raw['speakerMap'] !== undefined) {
    const sm = cleanSpeakerMapPatch(raw['speakerMap'])
    if (!sm) return null
    out.speakerMap = sm
  }
  if (raw['calibration'] === null) out.calibration = null
  else if (raw['calibration'] !== undefined) {
    const cal = parseCalibration(raw['calibration'])
    if (!cal) return null
    out.calibration = cal
  }
  if (raw['tone'] === null) out.tone = null
  else if (isObj(raw['tone']) && typeof raw['tone']['role'] === 'string') {
    const t = raw['tone']
    out.tone = { role: t['role'] as string, levelDbfs: typeof t['levelDbfs'] === 'number' ? t['levelDbfs'] : undefined, seconds: typeof t['seconds'] === 'number' ? t['seconds'] : undefined }
  }
  return out
}

/** Applies a cleaned patch to a state copy (pure). */
export function applyMonitorPatch(s: MonitorControlState, p: MonitorPatch): MonitorControlState {
  const next: MonitorControlState = { ...s, section: { ...s.section, trimDb: { ...s.section.trimDb } }, cues: s.cues.map((c) => ({ ...c, sends: c.sends.map((x) => ({ ...x })) })), talkback: { ...s.talkback, cues: [...s.talkback.cues] } }
  if (p.section) {
    const { trimDb, ...rest } = p.section
    next.section = { ...next.section, ...rest, trimDb: { ...next.section.trimDb, ...(trimDb ?? {}) } }
  }
  if (p.feedbackAutoMute !== undefined) next.feedbackAutoMute = p.feedbackAutoMute
  if (p.soloMode !== undefined) next.soloMode = p.soloMode
  if (p.soloExclusive !== undefined) next.soloExclusive = p.soloExclusive
  if (p.cue) {
    const { index, send, ...rest } = p.cue
    const cue = { ...next.cues[index]!, ...rest }
    if (send) {
      const old = cue.sends.find((x) => x.source === send.source) ?? { source: send.source, levelDb: SEND_OFF_DB, mute: false, pre: false }
      cue.sends = [...cue.sends.filter((x) => x.source !== send.source), { ...old, ...send }].sort((a, b) => a.source - b.source)
    }
    next.cues[index] = cue
  }
  if (p.talkback) next.talkback = { ...next.talkback, ...p.talkback }
  if (p.speakerMap) next.speakerMaps = applySpeakerMapPatch(next.speakerMaps, p.speakerMap)
  if (p.calibration !== undefined) { next.calibration = p.calibration; if (!p.calibration || p.calibration.layoutId === '2.0') next.calibrationTone = null }
  if (p.tone !== undefined) next.calibrationTone = p.tone && next.calibration && next.calibration.layoutId !== '2.0' ? cleanTestTone(next.calibration, p.tone) : null
  return next
}

/** The engine requests that express a state (the full set; the client drops the ones already sent). */
export function monitorRequests(s: MonitorControlState): Req[] {
  const out = resolveMonitorOutput(s.section, s.soloActive)
  const reqs: Req[] = [{ type: 'monitorSection', gain: out.gain, mono: out.mono, autoMute: s.feedbackAutoMute }]
  // IMM-calibration: only a non-stereo layout is sent (flush() skips it below protocol 46). It replaces the stereo speaker stage in the
  // engine, so no monitorSpeakers goes out while it is active. A stereo project's request list is unchanged.
  if (s.calibration && s.calibration.layoutId !== '2.0') {
    const c = calibrationWire(s.calibration)
    const tone = s.calibrationTone
    const idx = tone ? s.calibration.speakers.findIndex((x) => x.role === tone.role) : -1
    reqs.push({
      type: 'monitorCalibration', outs: c.outs, trims: c.trims, delays: c.delays,
      ...(tone && idx >= 0 ? { tone: { speaker: idx, levelDb: tone.levelDbfs, seconds: tone.seconds } } : {})
    })
  } else {
    // R12b-monitoring: the selected speaker set (needs protocol 37; flush() skips it for an older service, which keeps the plain write)
    const w = speakerWire(s.speakerMaps[s.section.speakers])
    reqs.push({ type: 'monitorSpeakers', outs: [...w.outs], trims: [...w.trims], delays: [...w.delays], bass: w.bass, crossoverHz: w.crossoverHz })
  }
  s.cues.forEach((c, cue) => {
    reqs.push({ type: 'monitorCue', cue, outL: c.outL, outR: c.outR, level: gain(c.levelDb), mute: c.mute, limiter: c.limiter, ceilingDb: c.ceilingDb })
    for (const sd of c.sends) reqs.push({ type: 'monitorSend', cue, source: sd.source, level: sd.levelDb <= SEND_OFF_DB ? 0 : gain(sd.levelDb), post: !sd.pre, mute: sd.mute })
  })
  const t = s.talkback
  reqs.push({ type: 'monitorTalkback', action: 'config', input: t.input, level: gain(t.levelDb), latch: t.latch, autoDim: t.autoDim, dimDb: t.dimDb, cues: [...t.cues] })
  return reqs
}

const keyOf = (r: Req): string => (r.type === 'monitorCue' ? `cue${r.cue}` : r.type === 'monitorSend' ? `send${r.cue}:${r.source}` : r.type)

export interface MonitorStatusView {
  active: boolean
  talkback: boolean
  feedback: boolean
  latencyMs: number | null
  warnings: string[]
}

/** Numbers, flags and the service's fixed warning texts only. */
export function parseMonitorStatus(reply: unknown): MonitorStatusView | null {
  if (!isObj(reply) || reply['ok'] !== true) return null
  const lat = isObj(reply['latency']) && typeof reply['latency']['totalMs'] === 'number' && Number.isFinite(reply['latency']['totalMs']) ? (reply['latency']['totalMs'] as number) : null
  const warnings = Array.isArray(reply['warnings']) ? reply['warnings'].filter((w): w is string => typeof w === 'string' && w.length <= 300).slice(0, 8) : []
  return { active: reply['active'] === true, talkback: reply['talkback'] === true, feedback: reply['feedback'] === true, latencyMs: lat, warnings }
}

export class MonitorControl {
  private readonly svc: Svc
  private st: MonitorControlState
  private sent = new Map<string, string>()
  private chain: Promise<unknown> = Promise.resolve()

  constructor(svc: Svc, initial: MonitorControlState = defaultMonitorState()) {
    this.svc = svc
    this.st = initial
    svc.addReadyListener((restarted) => {
      if (restarted) { this.sent.clear(); this.st = { ...this.st, talkbackOn: false } }
      void this.flush()
    })
  }

  get state(): MonitorControlState { return this.st }

  /** Applies a renderer patch (already cleaned) and sends what changed. */
  update(p: MonitorPatch): Promise<void> {
    const mode = this.st.soloMode
    this.st = applyMonitorPatch(this.st, p)
    // MX2j: the playback side re-syncs its graph and solo taps (the mode is not an engine monitor request).
    if (this.st.soloMode !== mode) setMonitorSoloMode(this.st.soloMode)
    return this.flush()
  }

  /** The playback side reports whether any track feeds the AFL/PFL solo bus. */
  setSoloActive(on: boolean): Promise<void> {
    if (this.st.soloActive === on) return Promise.resolve()
    this.st = { ...this.st, soloActive: on }
    return this.flush()
  }

  /** Talkback button. A latching talkback toggles on press; a momentary one follows press/release. */
  talkback(action: 'press' | 'release'): Promise<MonitorStatusView | null> {
    if (this.st.talkback.input < 0) return Promise.resolve(null)
    let on = this.st.talkbackOn
    if (this.st.talkback.latch) { if (action === 'press') on = !on } else on = action === 'press'
    this.st = { ...this.st, talkbackOn: on }
    return this.run({ type: 'monitorTalkback', action })
  }

  /** Clears a latched feedback trip (the speakers play again). */
  clearFeedback(): Promise<MonitorStatusView | null> {
    return this.run({ type: 'monitorSection', clearFeedback: true })
  }

  status(): Promise<MonitorStatusView | null> {
    return this.run({ type: 'monitorStatus' })
  }

  private run(req: Req): Promise<MonitorStatusView | null> {
    if (this.svc.protocolVersion < MONITOR_PROTOCOL) return Promise.resolve(null)
    const p = this.chain.then(async () => parseMonitorStatus(await this.svc.request(req as never).catch(() => null)))
    this.chain = p.catch(() => null)
    return p
  }

  private flush(): Promise<void> {
    if (this.svc.protocolVersion < MONITOR_PROTOCOL) return Promise.resolve()
    const now = monitorRequests(this.st)
    // Leaving a non-stereo layout: the engine's stereo speaker stage takes over when monitorSpeakers is sent anew (it also ends calibration).
    if (!now.some((r) => r.type === 'monitorCalibration') && this.sent.delete(keyOf({ type: 'monitorCalibration' } as Req))) this.sent.delete(keyOf({ type: 'monitorSpeakers' } as Req))
    for (const req of now) {
      if (req.type === 'monitorSpeakers' && this.svc.protocolVersion < MONITOR_SPEAKERS_PROTOCOL) continue
      if (req.type === 'monitorCalibration' && this.svc.protocolVersion < MONITOR_CALIBRATION_PROTOCOL) continue
      const k = keyOf(req), v = JSON.stringify(req)
      if (this.sent.get(k) === v) continue
      if (validateMonitorRequest({ ...req, id: 0 } as Record<string, unknown>)) continue
      this.sent.set(k, v)
      this.chain = this.chain.then(async () => {
        const reply = await this.svc.request(req as never).catch(() => null)
        if (!reply || !reply.ok) this.sent.delete(k) // retry on the next change or restart
      })
    }
    return this.chain.then(() => undefined)
  }
}
