/**
 * Live virtual camera (ST-7 / LIVE-virtual-cam). Pure, no I/O, no Electron, no network.
 *
 * Licence-clean scope: this module defines the sink interface, per-platform capability honesty and
 * the safety coupling (every frame passes the privacy curtain gate; Stop / lock / device loss revoke
 * output). A real OS-level adapter plugs in as a `VirtualCameraSink`. Where an OS needs a signed
 * kernel driver, a paid SDK or a purchase, the platform is reported `unavailable` with the reason
 * (see planning/replan/proposed-tasks/1.7.0-next/90-DEFERRED.md); nothing is installed or signed here.
 */
import type { LivePictureFrame } from './compositor'
import {
  authorizeLiveOutput,
  LiveOutputFrameQueue,
  type LivePrivacyCurtainState
} from './privacyCurtain'

export type VirtualCameraPlatform = 'win32' | 'darwin' | 'linux'

export type VirtualCameraAvailability =
  | 'available' // an approved user-mode adapter is registered and usable
  | 'unavailable' // no licence-clean user-mode path (deferred) — never faked
  | 'permission-denied' // adapter exists but the OS/user refused
  | 'device-lost' // adapter was running and the device went away

export interface VirtualCameraCapability {
  platform: VirtualCameraPlatform
  availability: VirtualCameraAvailability
  /** Plain-language reason shown in Live and the help page. */
  reason: string
  /** True when a signed driver, paid SDK or purchase is the blocker (listed for the owner only). */
  needsOwnerDecision: boolean
}

/** Honest default matrix: no adapter is bundled, so real platforms report unavailable. */
export const DEFAULT_VCAM_CAPABILITIES: Readonly<Record<VirtualCameraPlatform, VirtualCameraCapability>> = {
  win32: {
    platform: 'win32',
    availability: 'unavailable',
    reason:
      'Virtual camera output needs a camera device registered with Windows. No licence-clean user-mode adapter is bundled yet.',
    needsOwnerDecision: true
  },
  darwin: {
    platform: 'darwin',
    availability: 'unavailable',
    reason: 'Virtual camera output on macOS needs a signed camera extension. Not bundled; macOS is untested.',
    needsOwnerDecision: true
  },
  linux: {
    platform: 'linux',
    availability: 'unavailable',
    reason: 'Virtual camera output on Linux needs a loopback kernel module. Not bundled; Linux is untested.',
    needsOwnerDecision: true
  }
}

export function virtualCameraCapability(
  platform: string,
  adapter?: VirtualCameraSink | null
): VirtualCameraCapability {
  const p = (platform === 'win32' || platform === 'darwin' || platform === 'linux' ? platform : 'linux') as VirtualCameraPlatform
  if (adapter) {
    return { platform: p, availability: 'available', reason: `${adapter.label} is ready.`, needsOwnerDecision: false }
  }
  return { ...DEFAULT_VCAM_CAPABILITIES[p] }
}

export type VirtualCameraSinkErrorCode = 'permission-denied' | 'device-lost' | 'unavailable' | 'failed'

export class VirtualCameraSinkError extends Error {
  readonly code: VirtualCameraSinkErrorCode
  constructor(code: VirtualCameraSinkErrorCode, message: string) {
    super(message)
    this.name = 'VirtualCameraSinkError'
    this.code = code
  }
}

/** What a platform adapter implements. `write` must not block; `close` must be idempotent. */
export interface VirtualCameraSink {
  readonly label: string
  open(width: number, height: number, fps: number): void
  write(frame: LivePictureFrame): void
  close(): void
}

/** CI / dev sink: records what would have been sent, never touches a device. */
export class NullVirtualCameraSink implements VirtualCameraSink {
  readonly label = 'Null virtual camera'
  opened = false
  closeCount = 0
  readonly frames: LivePictureFrame[] = []
  /** Test hooks to inject faults. */
  failOpenWith: VirtualCameraSinkError | null = null
  failWriteWith: VirtualCameraSinkError | null = null

  open(): void {
    if (this.failOpenWith) throw this.failOpenWith
    this.opened = true
  }
  write(frame: LivePictureFrame): void {
    if (!this.opened) throw new VirtualCameraSinkError('failed', 'sink not open')
    if (this.failWriteWith) throw this.failWriteWith
    this.frames.push(frame)
  }
  close(): void {
    if (this.opened) this.closeCount++
    this.opened = false
  }
}

export type VirtualCameraState = 'off' | 'starting' | 'on' | 'error'
export type VirtualCameraStopReason = 'user' | 'stop' | 'lock' | 'error'

export interface VirtualCameraStatus {
  state: VirtualCameraState
  /** Always-visible indicator copy source: true only while frames may reach the sink. */
  outputActive: boolean
  availability: VirtualCameraAvailability
  message: string
  framesSent: number
  /** Frames dropped because the curtain was up (slate sent instead) or output was off. */
  framesHidden: number
}

export interface VirtualCameraController {
  status(): VirtualCameraStatus
  /** Explicit user start. Never auto-starts. Returns the resulting status. */
  start(opts: { width: number; height: number; fps?: number }): VirtualCameraStatus
  /** Explicit user stop, Live Stop, or lock: output is revoked and the sink closed. */
  stop(reason?: VirtualCameraStopReason): VirtualCameraStatus
  /**
   * Offer program frames. They pass the privacy gate: with the curtain up only the safe slate
   * reaches the sink. When output is off nothing is sent (frames counted hidden).
   */
  push(
    curtain: LivePrivacyCurtainState,
    frames: readonly LivePictureFrame[],
    opts: { nowMs: number; width?: number; height?: number }
  ): VirtualCameraStatus
}

const IDLE_OFF = (availability: VirtualCameraAvailability, message: string): VirtualCameraStatus => ({
  state: 'off',
  outputActive: false,
  availability,
  message,
  framesSent: 0,
  framesHidden: 0
})

export function createVirtualCameraController(opts: {
  platform: string
  sink?: VirtualCameraSink | null
}): VirtualCameraController {
  const queue = new LiveOutputFrameQueue()
  const cap = virtualCameraCapability(opts.platform, opts.sink ?? null)
  let st: VirtualCameraStatus = IDLE_OFF(cap.availability, cap.reason)

  const failTo = (e: unknown): VirtualCameraStatus => {
    const code: VirtualCameraSinkErrorCode = e instanceof VirtualCameraSinkError ? e.code : 'failed'
    try {
      opts.sink?.close()
    } catch {
      /* close must never mask the original error */
    }
    const availability: VirtualCameraAvailability =
      code === 'permission-denied' ? 'permission-denied' : code === 'device-lost' ? 'device-lost' : cap.availability
    const message =
      code === 'permission-denied'
        ? 'The system refused camera output. Output is off.'
        : code === 'device-lost'
          ? 'The virtual camera device was lost. Output is off.'
          : 'Virtual camera output failed. Output is off.'
    st = { ...st, state: 'error', outputActive: false, availability, message }
    return st
  }

  return {
    status: () => ({ ...st }),

    start({ width, height, fps = 30 }) {
      if (st.state === 'on' || st.state === 'starting') return { ...st }
      const sink = opts.sink
      if (!sink || cap.availability !== 'available') {
        st = { ...IDLE_OFF(cap.availability, cap.reason) }
        return { ...st }
      }
      st = { ...st, state: 'starting', outputActive: false, framesSent: 0, framesHidden: 0 }
      try {
        sink.open(width, height, fps)
      } catch (e) {
        return failTo(e)
      }
      st = { ...st, state: 'on', outputActive: true, availability: 'available', message: 'Virtual camera is on.' }
      return { ...st }
    },

    stop(reason = 'user') {
      queue.clear()
      try {
        opts.sink?.close()
      } catch {
        /* revoke regardless */
      }
      const message =
        reason === 'lock'
          ? 'Locked: virtual camera output stopped.'
          : reason === 'stop'
            ? 'Live stopped: virtual camera output stopped.'
            : 'Virtual camera is off.'
      st = { ...st, state: 'off', outputActive: false, message }
      return { ...st }
    },

    push(curtain, frames, o) {
      if (st.state !== 'on' || !opts.sink) {
        // Never queue frames for a sink that is off: nothing may drain later.
        st = { ...st, framesHidden: st.framesHidden + frames.length }
        return { ...st }
      }
      const auth = authorizeLiveOutput(curtain, queue, frames, o)
      if (auth.curtain) st = { ...st, framesHidden: st.framesHidden + auth.dropped }
      try {
        for (const f of auth.frames) {
          opts.sink.write(f)
          st = { ...st, framesSent: st.framesSent + 1 }
        }
      } catch (e) {
        queue.clear()
        return failTo(e)
      }
      return { ...st }
    }
  }
}
