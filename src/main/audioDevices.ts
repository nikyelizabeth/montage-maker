/**
 * Device setup on top of the audio service (task DAW-B2). Electron-free so tests can drive it with the Node stub.
 * - The service starts only when something asks (the Audio Device Setup dialog, later a music workspace): never at video-only startup.
 * - Device lists are fetched on request and cached; the renderer never waits on enumeration at startup.
 * - Everything the renderer sends is validated here and again by the service. A failure is an explicit `{ ok: false, error }`.
 */
import {
  CLOSED_STATE,
  asioErrorFallsBack,
  asioFallbackChoice,
  buildDiagnostics,
  isBackendId,
  parseDeviceState,
  resolveChoice,
  validateChoice,
  type BackendInfo,
  type DeviceChoice,
  type DeviceInfo,
  type DeviceList,
  type DeviceState,
  type Resolved,
  parseChannelNames
} from '../shared/audioDevices'
import { MAX_ROUND_TRIP_INPUT, MAX_ROUND_TRIP_OUTPUT, MAX_SWEEP_FRAMES, type AudioRequest } from '../shared/audioProtocol'
import { HW_INSERT_MAX_LATENCY } from '../shared/audioInserts'
import { CONV_IR_MAX_SECONDS } from '../shared/music/convIr'
import { SWEEP_DEFAULTS, deconvolve, levelVerdict, makeSweep, onsetFrame, peakDb, sweepSpecProblem, type LevelVerdict, type SweepSpec } from '../shared/music/spaceMeasure'
import { findMeasured, findRoundTrip, makeImpulse, normalizeRoundTrips, pingConsensus, storeRoundTrip, type MeasuredRoundTrip, type PingConsensus, type PingSample, type RoundTripKey } from '../shared/audioRoundTrip'
import type { AudioService } from './audioService'

type Svc = Pick<AudioService, 'ensureStarted' | 'request' | 'status'>
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never

export type Result<T> = { ok: true; value: T } | { ok: false; error: string }
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error })

const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function parseDevice(v: unknown): DeviceInfo | null {
  if (!isPlain(v) || typeof v['id'] !== 'string' || typeof v['name'] !== 'string') return null
  // ASIO drivers report every granular size (Focusrite USB ASIO: 64 sizes, FL Studio ASIO: 240), so up to 512 are kept.
  const nums = (x: unknown): number[] => (Array.isArray(x) ? x.filter((n): n is number => typeof n === 'number' && Number.isFinite(n)).slice(0, 512) : [])
  return {
    id: v['id'].slice(0, 128),
    name: v['name'].slice(0, 128),
    isDefault: v['isDefault'] === true,
    channels: typeof v['channels'] === 'number' && Number.isFinite(v['channels']) ? v['channels'] : 0,
    sampleRates: nums(v['sampleRates']),
    bufferSizes: nums(v['bufferSizes']),
    ...(Array.isArray(v['channelNames']) ? { channelNames: parseChannelNames(v['channelNames']) } : {})
  }
}

export function parseBackends(v: unknown): BackendInfo[] {
  const list = isPlain(v) && Array.isArray(v['backends']) ? v['backends'] : []
  const out: BackendInfo[] = []
  for (const b of list) {
    if (!isPlain(b) || !isBackendId(b['id']) || typeof b['label'] !== 'string') continue
    out.push({ id: b['id'], label: b['label'].slice(0, 40), available: b['available'] === true, ...(typeof b['reason'] === 'string' ? { reason: b['reason'].slice(0, 160) } : {}) })
  }
  return out
}

/**
 * Smallest WASAPI-exclusive buffer (frames at 44.1 kHz) a device delivers without underruns, measured on hardware.
 * JUCE lists sizes from the driver's advertised 3 ms minimum, but the Focusrite Solo 3rd gen driver really runs
 * ~15 ms callbacks below 1152 frames (xruns on almost every callback at 132..512, 88 in 8 s at 1024; 1152+ is clean).
 * Evidence: planning/hw-results/HW-SCARLETT-2-period-wasapi-exclusive-*.json. Matched by device name (lower case).
 */
const EXCLUSIVE_MIN_BUFFER: ReadonlyArray<{ match: string; frames: number }> = [{ match: 'focusrite usb audio', frames: 1152 }]

/** Drops exclusive-mode buffer sizes below the device's measured minimum; never empties the list. */
export function clampExclusiveBuffers(backend: string, deviceName: string, sizes: number[]): number[] {
  if (backend !== 'wasapi-exclusive') return sizes
  const rule = EXCLUSIVE_MIN_BUFFER.find((r) => deviceName.toLowerCase().includes(r.match))
  if (!rule) return sizes
  const kept = sizes.filter((n) => n >= rule.frames)
  return kept.length ? kept : sizes
}

export function parseDeviceList(v: unknown): DeviceList | null {
  if (!isPlain(v) || !isBackendId(v['backend'])) return null
  const backend = v['backend']
  const each = (x: unknown): DeviceInfo[] => (Array.isArray(x) ? x.map(parseDevice).filter((d): d is DeviceInfo => d !== null).slice(0, 64) : [])
  const outputs = each(v['outputs']).map((d) => ({ ...d, bufferSizes: clampExclusiveBuffers(backend, d.name, d.bufferSizes) }))
  return { backend, outputs, inputs: each(v['inputs']) }
}

/** Shown when the recording holds no clear copy of the impulse (no cable, monitoring feedback, too quiet). */
export const NO_LOOPBACK_MESSAGE = 'No loopback signal found. Connect output 1 to input 1 and try again.'

const MAX_ROUND_TRIP_FRAMES = 192_000 + 64 + 4096

/**
 * Reassembles the base64 float32 chunks of a `measureRoundTrip` (or, with `maxFrames` = MAX_SWEEP_FRAMES, `measureSweep`)
 * recording; null on any inconsistency (untrusted reply).
 */
export function readRoundTripChunks(first: Record<string, unknown>, maxFrames = MAX_ROUND_TRIP_FRAMES): { samples: Float32Array; next: number | null; add: (r: Record<string, unknown>) => boolean } | null {
  const total = first['frames']
  if (typeof total !== 'number' || !Number.isInteger(total) || total < 1 || total > maxFrames) return null
  const samples = new Float32Array(total)
  const state = { samples, next: 0 as number | null, add: (r: Record<string, unknown>): boolean => {
    const off = r['offset'], n = r['count'], data = r['data']
    if (r['frames'] !== total || off !== state.next || typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > 8000 || (off as number) + n > total || typeof data !== 'string') return false
    const bytes = Buffer.from(data, 'base64')
    if (bytes.length !== n * 4) return false
    for (let i = 0; i < n; i++) {
      const v = bytes.readFloatLE(i * 4)
      if (!Number.isFinite(v)) return false
      samples[(off as number) + i] = v
    }
    state.next = (off as number) + n >= total ? null : (off as number) + n
    return true
  } }
  return state.add(first) ? state : null
}

/** Options of a room measurement (Hz, seconds, linear level 0..1, 1-based input); absent fields use SWEEP_DEFAULTS, tail 3 s. */
export interface SpaceMeasureRequest { startHz?: number; endHz?: number; seconds?: number; level?: number; tailSeconds?: number; inputChannel?: number }
/**
 * Result of a room measurement. `ir` is mono at `sampleRate`, starting 1 ms before the direct sound (null when nothing came
 * back); `recordedPeakDb` is the recording's peak in dBFS and `level` the wizard's verdict on it.
 */
export interface SpaceMeasurement { sampleRate: number; recordedPeakDb: number; level: LevelVerdict; ir: Float32Array | null; latencyFrames: number }

export class DeviceController {
  private backendCache: BackendInfo[] | null = null
  private lists = new Map<string, DeviceList>()
  private current: DeviceState = { ...CLOSED_STATE }
  private notices: string[] = []
  private starting: Promise<boolean> | null = null
  /** Called when the service pushes a `deviceState` event. */
  onState?: (s: DeviceState) => void

  private svc: Svc
  private engineName: string

  constructor(svc: Svc, engineName = 'native service') {
    this.svc = svc
    this.engineName = engineName
  }

  get state(): DeviceState {
    return this.current
  }
  /** Buffer sizes the open output device reported (from the cached device list), or undefined when not known. */
  reportedOutputSizes(): number[] | undefined {
    const s = this.current
    if (s.state !== 'open' || !s.backend) return undefined
    const sizes = this.lists.get(s.backend)?.outputs.find((d) => d.id === s.outputId)?.bufferSizes
    return sizes && sizes.length ? sizes : undefined
  }
  get lastNotices(): string[] {
    return this.notices
  }

  private async call(req: DistributiveOmit<AudioRequest, 'id'>): Promise<Result<Record<string, unknown>>> {
    this.starting ??= this.svc.ensureStarted().finally(() => (this.starting = null))
    if (!(await this.starting)) return fail('The audio engine is not available.')
    const r = await this.svc.request(req)
    return r.ok ? { ok: true, value: r.result } : fail(r.error)
  }

  /** Feeds a service event in (wired by the owner of the AudioService). */
  handleEvent(name: string, data: Record<string, unknown>): void {
    if (name !== 'deviceState') return
    const s = parseDeviceState(data)
    // The WASAPI device opened by a fallback keeps its notice until the person opens something themselves.
    this.current = this.fallbackNotice && s.backend === 'wasapi-shared' ? { ...s, asioFallback: this.fallbackNotice } : s
    this.onState?.(this.current)
    if (s.state === 'disconnected' && s.backend === 'asio' && this.lastAsio && !this.fallingBack && this.allowAutoFallback()) {
      this.fallingBack = true
      void this.fallbackFromAsio(this.lastAsio, s.reason ?? 'the ASIO driver stopped').finally(() => (this.fallingBack = false))
    }
  }

  async backends(refresh = false): Promise<Result<BackendInfo[]>> {
    if (this.backendCache && !refresh) return { ok: true, value: this.backendCache }
    const r = await this.call({ type: 'listBackends' })
    if (!r.ok) return r
    this.backendCache = parseBackends(r.value)
    return { ok: true, value: this.backendCache }
  }

  async devices(backend: unknown, refresh = false): Promise<Result<DeviceList>> {
    if (!isBackendId(backend)) return fail('unknown backend')
    const cached = this.lists.get(backend)
    if (cached && !refresh) return { ok: true, value: cached }
    const r = await this.call({ type: 'listDevices', backend })
    if (!r.ok) return r
    const list = parseDeviceList(r.value)
    if (!list) return fail('The audio engine sent a device list that could not be read.')
    this.lists.set(backend, list)
    return { ok: true, value: list }
  }

  async open(raw: unknown): Promise<Result<DeviceState>> {
    const rawObj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
    const listed = this.lists.get(rawObj['backend'] as never)?.outputs.find((d) => d.id === rawObj['outputId'])?.bufferSizes
    const c = validateChoice(raw, listed)
    if (!c.ok) return fail(c.error)
    const { backend, outputId, inputId, sampleRate, bufferFrames, outputChannelStart } = c.value
    // A driver that crashed the engine in this session is not loaded again (the service restarts after a crash).
    if (backend === 'asio' && this.crashedAsio.has(outputId)) {
      const fb = await this.fallbackFromAsio(c.value, 'this ASIO driver stopped the audio engine earlier in this session')
      if (fb) return fb
      return fail('This ASIO driver stopped the audio engine earlier in this session; choose another driver or WASAPI.')
    }
    await this.applyWorkers(bufferFrames)
    const r = await this.call({ type: 'openDevice', backend, outputId, ...(inputId ? { inputId } : {}), sampleRate, bufferFrames, ...(outputChannelStart ? { outputChannelStart } : {}) })
    if (!r.ok) {
      if (backend === 'asio' && /engine stopped/i.test(r.error)) this.crashedAsio.add(outputId)
      if (backend === 'asio' && asioErrorFallsBack(r.error)) {
        const fb = await this.fallbackFromAsio(c.value, r.error)
        if (fb) return fb
      }
      this.current = { ...CLOSED_STATE, reason: r.error.slice(0, 120) }
      return r
    }
    this.fallbackNotice = null
    if (backend === 'wasapi-shared') this.lastWasapi = c.value
    if (backend === 'asio') this.lastAsio = c.value
    this.current = parseDeviceState(r.value)
    return { ok: true, value: this.current }
  }

  // DAW-ASIO2 §9: an ASIO driver that fails to open or disappears is replaced by WASAPI (shared): the last WASAPI setup that
  // worked, else the system default. The saved choice stays ASIO (main saves only what the person picks), so the next start
  // tries ASIO again; the notice offers "Use WASAPI" to switch for good.
  private lastWasapi: DeviceChoice | undefined
  private lastAsio: DeviceChoice | undefined
  private fallbackNotice: string | null = null
  private fallingBack = false
  private crashedAsio = new Set<string>()
  /** Main sets this: false while a take is open, so an automatic fallback never closes the device mid-take. */
  allowAutoFallback: () => boolean = () => true
  /** DAW-MC2: main sets this to the resolved graph worker count for a buffer size (src/shared/engineWorkers.ts); null = leave it. */
  workersFor: (bufferFrames: number) => Promise<number | null> | number | null = () => null

  // DAW-MC2: the service applies the count at this open (it is never changed while a device runs). A refusal (an older service
  // that does not speak protocol 12) leaves the engine single-threaded, which is the default anyway.
  private async applyWorkers(bufferFrames: number): Promise<void> {
    const workers = await Promise.resolve(this.workersFor(bufferFrames)).catch(() => null)
    if (workers === null) return
    await this.call({ type: 'setEngineWorkers', workers })
  }

  private async fallbackFromAsio(failed: DeviceChoice, reason: string): Promise<Result<DeviceState> | null> {
    const list = await this.devices('wasapi-shared', true)
    if (!list.ok) return null
    const plan = asioFallbackChoice(failed, this.lastWasapi, list.value)
    if (!plan) return null
    const { backend, outputId, inputId, sampleRate, bufferFrames } = plan.choice
    await this.applyWorkers(bufferFrames)
    const r = await this.call({ type: 'openDevice', backend, outputId, ...(inputId ? { inputId } : {}), sampleRate, bufferFrames })
    if (!r.ok) return null
    this.lastWasapi = plan.choice
    this.fallbackNotice = `${plan.notice} Reason: ${reason.slice(0, 120)}`
    this.current = { ...parseDeviceState(r.value), asioFallback: this.fallbackNotice }
    this.notices = [this.fallbackNotice]
    this.onState?.(this.current)
    return { ok: true, value: this.current }
  }

  /** §7: the open ASIO driver's own settings window. The service re-opens the device when something changed there. */
  async controlPanel(): Promise<Result<DeviceState>> {
    if (this.current.state !== 'open' || this.current.backend !== 'asio') return fail('Driver settings are only available for an open ASIO device.')
    const r = await this.call({ type: 'deviceControlPanel' })
    if (!r.ok) return r
    this.current = parseDeviceState(r.value)
    return { ok: true, value: this.current }
  }

  // ---- DAW-ASIO2c §5: measured round trip ----
  /** Profile storage for measured round trips (main wires it to the profile's `audioroundtrips` app file). */
  roundTripStore: { read: () => Promise<unknown>; write: (list: MeasuredRoundTrip[]) => Promise<void> } | null = null
  /** Main sets this: false while a take is open (a measurement plays a click and records input 1). */
  allowMeasure: () => boolean = () => true

  /** The key of the open device's setup, or null when no device is open. */
  roundTripKeyNow(): RoundTripKey | null {
    const s = this.current
    if (s.state !== 'open' || !s.backend || !s.outputId || !s.sampleRate || !s.bufferFrames) return null
    return { backend: s.backend, driver: s.outputId, bufferFrames: s.bufferFrames, sampleRate: s.sampleRate }
  }

  async roundTrips(): Promise<MeasuredRoundTrip[]> {
    return normalizeRoundTrips(this.roundTripStore ? await this.roundTripStore.read().catch(() => null) : null)
  }

  /**
   * Plays the impulse once on output 1 + 2, records input 1 (service), finds the impulse in the recording (findRoundTrip) and
   * stores the result for this backend + driver + buffer + rate. A failed measurement stores nothing.
   */
  async measureRoundTrip(now = new Date(), inputChannel = 1): Promise<Result<MeasuredRoundTrip>> {
    if (!this.allowMeasure()) return fail('Stop recording before measuring the round trip.')
    const key = this.roundTripKeyNow()
    if (!key) return fail('Open an audio device first.')
    if (!this.current.inputId) return fail('Choose an input first: the measurement records input 1.')
    const first = await this.call(inputChannel === 1 ? { type: 'measureRoundTrip' } : { type: 'measureRoundTrip', inputChannel })
    if (!first.ok) return first
    const rec = readRoundTripChunks(first.value)
    if (!rec) return fail('The audio engine sent a recording that could not be read.')
    while (rec.next !== null) {
      const more = await this.call({ type: 'measureRoundTrip', offset: rec.next })
      if (!more.ok) return more
      if (!rec.add(more.value)) return fail('The audio engine sent a recording that could not be read.')
    }
    const r = findRoundTrip(makeImpulse(64), rec.samples)
    if (!r.ok) return fail(NO_LOOPBACK_MESSAGE)
    const list = storeRoundTrip(await this.roundTrips(), key, r, now)
    if (this.roundTripStore) await this.roundTripStore.write(list)
    return { ok: true, value: findMeasured(list, key)! }
  }

  /**
   * R12b-hardware-inserts ping: plays the impulse on the hardware insert's send pair (`sendOutput`, 1-based first output) and
   * records its return input (`returnInput`), so the round trip through the outboard gear is measured. The result is only
   * returned (the insert stores it with the device rate it was measured at); it never replaces the device's own round trip.
   * 3715c1a: pings up to 5 times (stops once 3 agree within 1 sample, pingConsensus); disagreeing pings are refused with
   * the spread, because WASAPI shared mode can lose or shift the return between pings.
   */
  async pingHardwareInsert(sendOutput: number, returnInput: number): Promise<Result<{ samples: number; sampleRate: number; confidence: number; attempts: number; silent: number; backend: string }>> {
    if (!this.allowMeasure()) return fail('Stop recording before measuring the hardware insert.')
    if (!this.roundTripKeyNow()) return fail('Open an audio device first.')
    if (!this.current.inputId) return fail('Choose an input device first: the ping records the return input.')
    if (!Number.isInteger(sendOutput) || sendOutput < 1 || sendOutput > MAX_ROUND_TRIP_OUTPUT) return fail('Choose the send outputs first.')
    if (!Number.isInteger(returnInput) || returnInput < 1 || returnInput > MAX_ROUND_TRIP_INPUT) return fail('Choose the return inputs first.')
    const rate = this.current.sampleRate!
    const pings: PingSample[] = []
    let confidence = 0
    let verdict: PingConsensus | null = null
    while (verdict === null) {
      if (!this.allowMeasure()) return fail('Stop recording before measuring the hardware insert.')
      if (this.current.sampleRate !== rate) return fail('The device changed sample rate during the ping. Try again.')
      const one = await this.pingOnce(sendOutput, returnInput)
      if (!one.ok) return one
      pings.push(one.value ? one.value.samples : null)
      if (one.value) confidence = Math.max(confidence, one.value.confidence)
      verdict = pingConsensus(pings)
    }
    if (!verdict.ok) {
      if (verdict.reason === 'silent') return fail(`No signal came back. Check that outputs ${sendOutput}-${sendOutput + 1} feed the device and that it returns to inputs ${returnInput}-${returnInput + 1}.`)
      return fail(verdict.error)
    }
    if (verdict.samples > HW_INSERT_MAX_LATENCY) return fail('The round trip is longer than a hardware insert can compensate.')
    return { ok: true, value: { samples: verdict.samples, sampleRate: rate, confidence, attempts: verdict.attempts, silent: verdict.silent, backend: this.current.backend ?? '' } }
  }

  /** One hardware insert ping: the found round trip, or null when no loopback signal was found (silent ping). */
  private async pingOnce(sendOutput: number, returnInput: number): Promise<Result<{ samples: number; confidence: number } | null>> {
    const first = await this.call({ type: 'measureRoundTrip', inputChannel: returnInput, outputChannel: sendOutput })
    if (!first.ok) return first
    const rec = readRoundTripChunks(first.value)
    if (!rec) return fail('The audio engine sent a recording that could not be read.')
    while (rec.next !== null) {
      const more = await this.call({ type: 'measureRoundTrip', offset: rec.next })
      if (!more.ok) return more
      if (!rec.add(more.value)) return fail('The audio engine sent a recording that could not be read.')
    }
    const r = findRoundTrip(makeImpulse(64), rec.samples)
    return { ok: true, value: r.ok ? { samples: r.samples, confidence: r.confidence } : null }
  }

  /**
   * Acoustic Space Designer: plays the room sweep on output 1 + 2, records `inputChannel` (service, protocol 29), and
   * deconvolves the recording here (offline, never on the audio thread). The IR is trimmed to 1 ms before the direct sound,
   * which removes the interface latency; `latencyFrames` says how much was cut. A recording with no usable level returns the
   * level verdict without an IR so the wizard can say what to fix.
   */
  async measureSpace(req: SpaceMeasureRequest = {}): Promise<Result<SpaceMeasurement>> {
    if (!this.allowMeasure()) return fail('Stop recording before measuring a room.')
    if (!this.roundTripKeyNow()) return fail('Open an audio device first.')
    if (!this.current.inputId) return fail('Choose an input first: the measurement records a microphone.')
    const rate = this.current.sampleRate!
    const spec: SweepSpec = {
      startHz: req.startHz ?? SWEEP_DEFAULTS.startHz,
      endHz: Math.min(req.endHz ?? SWEEP_DEFAULTS.endHz, Math.floor(0.48 * rate)),
      seconds: req.seconds ?? SWEEP_DEFAULTS.seconds,
      level: req.level ?? SWEEP_DEFAULTS.level,
      sampleRate: rate
    }
    const tailSeconds = Math.min(CONV_IR_MAX_SECONDS, Math.max(0.5, req.tailSeconds ?? 3))
    const bad = sweepSpecProblem(spec)
    if (bad) return fail(`The sweep settings cannot be used: ${bad}.`)
    const input = req.inputChannel ?? 1
    const first = await this.call({ type: 'measureSweep', startHz: spec.startHz, endHz: spec.endHz, seconds: spec.seconds, level: spec.level!, tailSeconds, ...(input !== 1 ? { inputChannel: input } : {}) })
    if (!first.ok) return first
    if (first.value['sampleRate'] !== rate) return fail('The device changed sample rate during the measurement. Try again.')
    const rec = readRoundTripChunks(first.value, MAX_SWEEP_FRAMES)
    if (!rec) return fail('The audio engine sent a recording that could not be read.')
    while (rec.next !== null) {
      const more = await this.call({ type: 'measureSweep', offset: rec.next })
      if (!more.ok) return more
      if (!rec.add(more.value)) return fail('The audio engine sent a recording that could not be read.')
    }
    const recordedPeakDb = peakDb(rec.samples)
    const level = levelVerdict(recordedPeakDb)
    if (level === 'none') return { ok: true, value: { sampleRate: rate, recordedPeakDb, level, ir: null, latencyFrames: 0 } }
    // Only the tail after the sweep's end holds the complete room response, so the IR is at most tail long (minus latency).
    const sweep = makeSweep(spec)
    const raw = deconvolve(sweep, rec.samples, Math.max(1, rec.samples.length - sweep.length))
    const start = Math.max(0, onsetFrame(raw) - Math.round(0.001 * rate))
    const ir = raw.slice(start)
    return { ok: true, value: { sampleRate: rate, recordedPeakDb, level, ir, latencyFrames: start } }
  }

  async close(): Promise<Result<DeviceState>> {
    if (this.svc.status !== 'ready') {
      this.current = { ...CLOSED_STATE }
      return { ok: true, value: this.current }
    }
    const r = await this.call({ type: 'closeDevice' })
    if (!r.ok) return r
    this.current = parseDeviceState(r.value)
    return { ok: true, value: this.current }
  }

  async tone(on: unknown): Promise<Result<DeviceState>> {
    if (typeof on !== 'boolean') return fail('bad tone flag')
    const r = await this.call({ type: 'testTone', on })
    if (!r.ok) return r
    this.current = parseDeviceState(r.value)
    return { ok: true, value: this.current }
  }

  /** Test hook: simulates removing/re-plugging the output. The service itself refuses unless started with --test-hooks. */
  async debugUnplug(plugged: unknown): Promise<Result<DeviceState>> {
    if (typeof plugged !== 'boolean') return fail('bad plug flag')
    const r = await this.call({ type: 'debugUnplug', plugged })
    if (!r.ok) return r
    this.current = parseDeviceState(r.value)
    return { ok: true, value: this.current }
  }

  async refreshState(): Promise<DeviceState> {
    if (this.svc.status !== 'ready') return this.current
    const r = await this.call({ type: 'getDeviceState' })
    if (r.ok) this.current = parseDeviceState(r.value)
    return this.current
  }

  /**
   * Decides what to open from the saved choice and the devices that exist now (a missing device falls back to the system
   * default with a notice; the saved choice is never rewritten). Does not open anything.
   */
  async resolveSaved(saved: DeviceChoice | undefined): Promise<Result<Resolved>> {
    const b = await this.backends()
    if (!b.ok) return b
    const want = saved && b.value.find((x) => x.id === saved.backend)?.available ? saved.backend : (b.value.find((x) => x.available)?.id ?? null)
    const list = want ? await this.devices(want, true) : null
    if (list && !list.ok) return list
    const res = resolveChoice(saved, b.value, list ? list.value : null)
    this.notices = res.notices
    return { ok: true, value: res }
  }

  async diagnostics(platform: string, backendForList: DeviceList | null, privateNames: readonly string[]): Promise<string> {
    const b = this.backendCache ?? []
    return buildDiagnostics({ engine: this.engineName, engineStatus: this.svc.status, platform, backends: b, list: backendForList, state: this.current, notices: this.notices, privateNames })
  }
}
