/**
 * Combined preview follows the audio master (R13; spec docs/spec/2026-11-04-timing-model.md sections 2, 2a, 2b).
 *
 * The preview engine calls `tick` once per displayed frame. When the Music Video studio's linked timeline is on screen,
 * this engine is the active preview and the audio service is reporting (`decideAuthority` -> master 'audio-service'),
 * the picture is driven by the service's `transportState` reports through `TransportFollower`: it starts and stops with
 * the music, seeks after a loop or locate, and evens out small differences with a speed trim of at most 5 %.
 * Otherwise nothing changes: the preview clock stays master. Video-only playback never gets here (no reports; this
 * module never starts the audio service).
 *
 * Behind TRANSPORT_FOLLOW (docs/FLAGS.md); a window can override it with `window.__mmTransportFollow = true | false`.
 * Only in the Advanced view of the Music Video studio, where the linked timeline is (`combinedLinkActive`).
 */
import { validateTransportState, type TransportState } from '../../../shared/audioProtocol'
import { readMusic } from '../../../shared/music/model'
import { TempoMap, defaultSync, fpsToRational, validateSync } from '../../../shared/music/timebase'
import { decideAuthority, deviceHealthFrom } from '../../../shared/music/transportAuthority'
import type { Project } from '../../../shared/types'
import { combinedLinkActive } from '../store/combinedPlayheadLink'
import { activePreview } from './active'
import { TransportFollower, type FollowContext } from './follower'

/** Feature flag: the combined preview follows the audio master (on since the null-device harness check passed). */
export const TRANSPORT_FOLLOW = true

/** The flag, unless this window overrides it (`window.__mmTransportFollow = true | false`, harness and diagnosis). */
export function transportFollowOn(): boolean {
  const o = typeof window !== 'undefined' ? (window as unknown as { __mmTransportFollow?: unknown }).__mmTransportFollow : undefined
  return typeof o === 'boolean' ? o : TRANSPORT_FOLLOW
}

/** What the follower drives on the preview engine. Times in seconds of video time. */
export interface FollowTarget {
  now(): number
  /** The picture is playing (or waiting for frames while playing). */
  playing(): boolean
  /** The clock's current rate multiplier. */
  rate(): number
  durationSec(): number
  followSeek(t: number): void
  followPlay(): void
  followPause(): void
  /** Speed trim 1 +- 5 %; the preview's own sound keeps playing. */
  followRate(r: number): void
  /** The person chose a play speed other than 1 or reverse (J/K/L shuttle). The follower yields while it lasts. */
  userSpeed?(): boolean
}

export interface TransportFollow {
  /** Once per displayed frame, before the frame reads the clock. `nowMs` = performance.now(). */
  tick(nowMs: number): void
  dispose(): void
}

/** Rate trims smaller than this are not applied (each one re-anchors the clock and the video elements). */
const RATE_EPS = 0.0005
/** No report for this long: the service is not counted as ready. */
const READY_MS = 1000

/** Tempo map + sync + fps of a project with a readable music section, or null. Memoized per music section + fps. */
const contexts = new WeakMap<object, { fps: number; ctx: Omit<FollowContext, 'durationSec'> | null }>()
function contextOf(p: Project): Omit<FollowContext, 'durationSec'> | null {
  const raw = (p as { music?: unknown }).music
  if (!raw || typeof raw !== 'object') return null
  const fpsNum = p.render.fps
  const hit = contexts.get(raw)
  if (hit && hit.fps === fpsNum) return hit.ctx
  let ctx: Omit<FollowContext, 'durationSec'> | null = null
  try {
    const r = readMusic(raw)
    const fps = fpsToRational(fpsNum)
    if (r.status === 'ok' && r.section.tracks.length > 0 && fps) {
      const s = r.section
      ctx = { tempo: new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate), sync: s.sync ? validateSync(s.sync) : defaultSync(), fps }
    }
  } catch {
    ctx = null
  }
  contexts.set(raw, { fps: fpsNum, ctx })
  return ctx
}

/**
 * Wires one preview engine. `owner` is the engine itself (it follows only while it is the active preview), `project`
 * returns its current project. Returns null where no audio bridge exists.
 */
export function attachTransportFollow(owner: object, target: FollowTarget, project: () => Project | null): TransportFollow | null {
  const bridge = typeof window !== 'undefined' ? window.api?.audio?.playback?.onTransportState : undefined
  if (!bridge) return null
  const follower = new TransportFollower()
  let last: TransportState | null = null
  let lastAt = -Infinity
  let everHadDevice = false
  let trimmed = false
  let engaged = false
  const off = bridge((raw) => {
    const v = validateTransportState(raw)
    if (!v.ok) return
    const now = performance.now()
    last = v.value
    lastAt = now
    if (v.value.clockSource === 'device') everHadDevice = true
    follower.onReport(v.value, now)
  })
  /** Back to the preview clock: normal speed, no memory of old reports (a stale report never drives a later start). */
  const release = (): void => {
    if (trimmed) target.followRate(1)
    trimmed = false
    engaged = false
    follower.reset()
  }
  const active = (nowMs: number): FollowContext | null => {
    if (!transportFollowOn() || !combinedLinkActive() || (activePreview() as unknown) !== owner || !last) return null
    const p = project()
    const base = p ? contextOf(p) : null
    if (!base) return null
    const auth = decideAuthority({
      kind: 'combined',
      service: nowMs - lastAt <= READY_MS ? 'ready' : 'starting',
      device: deviceHealthFrom(last, everHadDevice),
    })
    return auth.master === 'audio-service' ? { ...base, durationSec: target.durationSec() } : null
  }
  return {
    tick(nowMs: number): void {
      // A user shuttle speed wins: the drift path would seek almost every frame (REVIEW-1.6.15 L2). Back to following once
      // the speed returns to 1 forward.
      const ctx = target.userSpeed?.() ? null : active(nowMs)
      if (!ctx) {
        if (engaged) release()
        return
      }
      engaged = true
      const s = follower.step(nowMs, target.now(), target.playing(), ctx)
      switch (s.kind) {
        case 'start':
          target.followSeek(s.seekSec)
          target.followPlay()
          return
        case 'stop':
          target.followPause()
          target.followSeek(s.seekSec)
          if (trimmed) target.followRate(1)
          trimmed = false
          return
        case 'seek':
          target.followSeek(s.seekSec)
          if (trimmed) target.followRate(1)
          trimmed = false
          return
        case 'rate':
          if (Math.abs(s.rate - target.rate()) > RATE_EPS || (s.rate === 1 && target.rate() !== 1)) {
            target.followRate(s.rate)
            trimmed = s.rate !== 1
          }
          return
        default:
          return
      }
    },
    dispose(): void {
      off()
      release()
    },
  }
}
