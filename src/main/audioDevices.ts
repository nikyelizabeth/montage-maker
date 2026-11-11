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
import type { AudioRequest } from '../shared/audioProtocol'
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

export function parseDeviceList(v: unknown): DeviceList | null {
  if (!isPlain(v) || !isBackendId(v['backend'])) return null
  const each = (x: unknown): DeviceInfo[] => (Array.isArray(x) ? x.map(parseDevice).filter((d): d is DeviceInfo => d !== null).slice(0, 64) : [])
  return { backend: v['backend'], outputs: each(v['outputs']), inputs: each(v['inputs']) }
}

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
    const { backend, outputId, inputId, sampleRate, bufferFrames } = c.value
    // A driver that crashed the engine in this session is not loaded again (the service restarts after a crash).
    if (backend === 'asio' && this.crashedAsio.has(outputId)) {
      const fb = await this.fallbackFromAsio(c.value, 'this ASIO driver stopped the audio engine earlier in this session')
      if (fb) return fb
      return fail('This ASIO driver stopped the audio engine earlier in this session; choose another driver or WASAPI.')
    }
    const r = await this.call({ type: 'openDevice', backend, outputId, ...(inputId ? { inputId } : {}), sampleRate, bufferFrames })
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

  private async fallbackFromAsio(failed: DeviceChoice, reason: string): Promise<Result<DeviceState> | null> {
    const list = await this.devices('wasapi-shared', true)
    if (!list.ok) return null
    const plan = asioFallbackChoice(failed, this.lastWasapi, list.value)
    if (!plan) return null
    const { backend, outputId, inputId, sampleRate, bufferFrames } = plan.choice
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
