/**
 * Who is the playback clock (ARCH-1; contract in docs/spec/2026-11-04-timing-model.md). Pure: no Electron, no timers.
 *
 *  - video-only / silent video: the preview clock is master; the audio service is NOT started (video-only startup never starts it).
 *  - music / combined, service ready, device working: the service clock is master; video follows the reported position.
 *  - music / combined, service ready but the device is lost or absent: the service runs its null device (fixed-rate silent
 *    clock) and stays master; the user sees a notice. Playback never stops or hangs because a device went away.
 *  - music / combined, service unavailable (no binary, crashed too often): the preview clock takes over, silently, with a notice.
 */
import { audiblePositionAt, type TransportState } from '../audioProtocol'
import { musicSampleToVideoFrame, type Fps, type SyncModel } from './timebase'

export type PlaybackKind = 'video-only' | 'silent-video' | 'music' | 'combined'
export type ServiceHealth = 'idle' | 'starting' | 'ready' | 'restarting' | 'unavailable' | 'stopped'
export type DeviceHealth = 'ok' | 'lost' | 'none'

export interface AuthorityInput {
  kind: PlaybackKind
  service: ServiceHealth
  device: DeviceHealth
}

export interface Authority {
  master: 'audio-service' | 'preview-clock'
  clockSource: 'device' | 'null' | 'preview'
  /** The caller should start the service now (music/combined while it is still idle). Never true for video-only. */
  startService: boolean
  /** Playback is silent only because audio cannot play (not for silent video). */
  silent: boolean
  /** A visible one-line notice, or null. */
  notice: string | null
}

export const NOTICE_NO_DEVICE = 'No audio device is available. Playing silently until one is connected.'
export const NOTICE_DEVICE_LOST = 'The audio device was disconnected. Playing silently; sound returns when it is reconnected.'
export const NOTICE_NO_SERVICE = 'The audio engine is not available. Playing silently.'

export function decideAuthority(i: AuthorityInput): Authority {
  if (i.kind === 'video-only' || i.kind === 'silent-video') {
    return { master: 'preview-clock', clockSource: 'preview', startService: false, silent: i.kind === 'silent-video', notice: null }
  }
  if (i.service === 'ready') {
    if (i.device === 'ok') return { master: 'audio-service', clockSource: 'device', startService: false, silent: false, notice: null }
    return { master: 'audio-service', clockSource: 'null', startService: false, silent: true, notice: i.device === 'lost' ? NOTICE_DEVICE_LOST : NOTICE_NO_DEVICE }
  }
  if (i.service === 'idle') return { master: 'preview-clock', clockSource: 'preview', startService: true, silent: true, notice: null }
  if (i.service === 'starting' || i.service === 'restarting') return { master: 'preview-clock', clockSource: 'preview', startService: false, silent: true, notice: null }
  return { master: 'preview-clock', clockSource: 'preview', startService: false, silent: true, notice: NOTICE_NO_SERVICE }
}

/** The device health implied by the latest service report (a transportState or a deviceLost/deviceRestored event). */
export function deviceHealthFrom(s: Pick<TransportState, 'clockSource'>, everHadDevice: boolean): DeviceHealth {
  if (s.clockSource === 'device') return 'ok'
  return everHadDevice ? 'lost' : 'none'
}

/**
 * The video frame a follower should show at `nowNs` (the service's monotonic clock, same base as `hostTimeNs`): the heard
 * position (output latency removed) mapped through the sync offset. Never moves backwards past frame 0.
 */
export function followerFrame(s: TransportState, nowNs: number, sync: SyncModel, fps: Fps): number {
  return musicSampleToVideoFrame(audiblePositionAt(s, nowNs), sync, s.sampleRate, fps)
}

/** Drift of a follower's own clock against the master in samples (positive = the follower is ahead). Used to decide re-seek vs slew. */
export function driftSamples(followerSample: number, s: TransportState, nowNs: number): number {
  return Math.round(followerSample - audiblePositionAt(s, nowNs))
}

/** Beyond this the follower seeks to the master position instead of slewing (about 2 video frames at 25 fps). */
export const RESEEK_THRESHOLD_SAMPLES = (sampleRate: number): number => Math.round(sampleRate * 0.08)
