/**
 * "Use low-latency buffer while recording": reopens the device at the Recording-preset size while a track is armed or monitoring,
 * and back at the normal size afterwards (task AUDIO-recording-preset-wiring). Electron-free; the decisions come from the pure
 * `planRecordingBuffer` (src/shared/audioDevices.ts).
 *
 * Safety: a reopen closes the device, so nothing is ever switched while a take is open (`takeActive`, evaluated when the job
 * runs, not when it was queued). Jobs run one at a time and `whenIdle()` lets a take start wait for a reopen in progress.
 * Only a switch this class made is undone; a buffer size the person picked in Audio Device Setup is never overwritten, and the
 * saved device choice is never rewritten here.
 */
import { planRecordingBuffer, xrunsSince, type DeviceChoice, type DeviceState, type RecordingPreset } from '../shared/audioDevices'

export interface BufferDevices {
  readonly state: DeviceState
  /** Sizes the open output device reports (undefined = unknown). */
  reportedSizes(): readonly number[] | undefined
  open(choice: DeviceChoice): Promise<{ ok: true; value: DeviceState } | { ok: false; error: string }>
}

export interface SwitchContext {
  armedOrMonitoring: boolean
  takeActive: boolean
}

export interface SwitchReport {
  /** The size the device was reopened at, or null when nothing changed. */
  switchedTo: number | null
  notice?: string
  error?: string
}

/**
 * Dropouts (xruns) of the current take: the device counter at take start is remembered and the take reports the difference.
 * A reopened device restarts its counter at 0, so `reopened()` moves the remembered start to 0 (never a negative count).
 */
export class TakeXruns {
  private base: number | null = null
  start(deviceXruns: number): void {
    this.base = deviceXruns
  }
  reopened(): void {
    if (this.base !== null) this.base = 0
  }
  /** Xruns since the take started, or null when no take is being counted. */
  read(deviceXruns: number): number | null {
    return this.base === null ? null : xrunsSince(this.base, deviceXruns)
  }
  /** Final count for the take; counting stops. */
  end(deviceXruns: number): number | null {
    const n = this.read(deviceXruns)
    this.base = null
    return n
  }
}

export class RecordingBufferSwitcher {
  private chain: Promise<unknown> = Promise.resolve()
  /** The normal size to return to; set only while this class holds the device at the preset size. */
  private restoreTo: number | null = null
  private requested: number | null = null
  /** Last notice for the Audio Device Setup dialog (a fallback size was used). */
  lastNotice: string | null = null

  private readonly devices: BufferDevices
  private readonly loadPreset: () => Promise<RecordingPreset>
  private readonly loadNormal: () => Promise<number | undefined>

  constructor(devices: BufferDevices, loadPreset: () => Promise<RecordingPreset>, loadNormal: () => Promise<number | undefined>) {
    this.devices = devices
    this.loadPreset = loadPreset
    this.loadNormal = loadNormal
  }

  private starting = false
  private ctxNow: () => SwitchContext = () => ({ armedOrMonitoring: false, takeActive: false })

  /** Set synchronously when a take starts to start (before any await) so a queued switch cannot reopen under it. Release with `endStart()`. */
  beginStart(): void {
    this.starting = true
  }
  endStart(): void {
    this.starting = false
  }

  /** Resolves when every queued switch has finished. */
  whenIdle(): Promise<void> {
    return this.chain.then(() => undefined, () => undefined)
  }

  /** Forget a switch (the device was closed or changed by the person): nothing is restored afterwards. */
  reset(): void {
    this.restoreTo = null
    this.requested = null
  }

  sync(ctx: () => SwitchContext): Promise<SwitchReport> {
    const job = this.chain.then(() => this.run(ctx), () => this.run(ctx))
    this.chain = job.catch(() => undefined)
    return job
  }

  private async run(getCtx: () => SwitchContext): Promise<SwitchReport> {
    const none: SwitchReport = { switchedTo: null }
    this.ctxNow = getCtx
    const ctx = getCtx()
    const st = this.devices.state
    if (this.starting || ctx.takeActive || st.state !== 'open' || !st.backend || !st.outputId) return none
    const preset = await this.loadPreset()
    const holding = this.restoreTo !== null
    if (!holding && !(preset.enabled && ctx.armedOrMonitoring)) return none // only a switch made here is ever undone
    const normal = holding ? this.restoreTo! : ((await this.loadNormal()) ?? st.bufferFrames)
    const reported = this.devices.reportedSizes()
    // While holding the preset size the driver may have given a different size than asked (shared mode); do not reopen again for that.
    if (holding && ctx.armedOrMonitoring && preset.enabled && this.requested !== null) {
      const plan = planRecordingBuffer({ preset, armedOrMonitoring: true, takeActive: false, normal, current: this.requested, ...(reported ? { reported } : {}) })
      if (plan.frames === null) return none
    }
    const plan = planRecordingBuffer({ preset, armedOrMonitoring: ctx.armedOrMonitoring && preset.enabled, takeActive: false, normal, current: st.bufferFrames, ...(reported ? { reported } : {}) })
    if (plan.frames === null) {
      if (!ctx.armedOrMonitoring || !preset.enabled) this.reset()
      return plan.notice ? { switchedTo: null, notice: plan.notice } : none
    }
    const frames = plan.frames
    const choice: DeviceChoice = {
      backend: st.backend,
      outputId: st.outputId,
      ...(st.inputId ? { inputId: st.inputId } : {}),
      sampleRate: st.sampleRate,
      bufferFrames: frames
    }
    const before = st.bufferFrames
    // Last look right before the reopen (the preset reads above awaited): a take that started meanwhile wins.
    if (this.starting || this.ctxNow().takeActive) return none
    const r = await this.devices.open(choice)
    if (!r.ok) {
      // The failed open closed the device: put it back at the size it had, so a bad preset never leaves the person without audio.
      const back = await this.devices.open({ ...choice, bufferFrames: before })
      this.reset()
      const error = `The recording buffer of ${frames} frames could not be used (${r.error}).`
      this.lastNotice = back.ok ? error : `${error} The audio device could not be reopened; choose it again in Audio Device Setup.`
      return { switchedTo: null, error: this.lastNotice }
    }
    const entering = ctx.armedOrMonitoring && preset.enabled
    if (entering) {
      this.restoreTo ??= normal
      this.requested = frames
    } else this.reset()
    const got = r.value.bufferFrames
    const notice = plan.notice ?? (entering && got !== frames ? `The driver used ${got} frames instead of ${frames}.` : undefined)
    this.lastNotice = notice ?? null
    return { switchedTo: frames, ...(notice ? { notice } : {}) }
  }
}
