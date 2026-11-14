/**
 * ST6c cp2: applies main's timecode chase steps ('timecodeSync:step', editor window only) through the existing transport
 * paths: the music transport via audio:transport (locate / play / stop; main's handler includes the live-instruments
 * path) and the video player (seek / play / pause, plus a small speed trim only when resolve = varispeed). The native
 * audio engine has no varispeed: the music transport always resolves by jumping (docs/spec/timecode-sync.md).
 * Steps are validated here (numbers only) and throttled so a burst can never flood the transport.
 */
import { locateMusic, musicPlaying } from './musicTransport'
import { activePreview } from '../preview/active'
import { isViewWindow } from './project'

export type FollowCommand = { kind: 'none' } | { kind: 'locate'; sec: number; play: boolean } | { kind: 'stop' }
export interface FollowStep { state: 'idle' | 'locking' | 'locked' | 'freewheel'; targetSec: number; ratio: number; command: FollowCommand; sampleRate: number }

const STATES = ['idle', 'locking', 'locked', 'freewheel'] as const
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const MAX_SEC = 86400 * 2

/** Validates a step from main; null when malformed. */
export function parseFollowStep(v: unknown): FollowStep | null {
  if (typeof v !== 'object' || v === null) return null
  const o = v as Record<string, unknown>
  if (!STATES.includes(o['state'] as never) || !fin(o['targetSec']) || !fin(o['ratio']) || o['ratio'] < 0.5 || o['ratio'] > 2) return null
  const sampleRate = fin(o['sampleRate']) && o['sampleRate'] >= 8000 && o['sampleRate'] <= 384000 ? o['sampleRate'] : 0
  const c = o['command'] as Record<string, unknown> | null
  if (typeof c !== 'object' || c === null) return null
  let command: FollowCommand
  if (c['kind'] === 'none') command = { kind: 'none' }
  else if (c['kind'] === 'stop') command = { kind: 'stop' }
  else if (c['kind'] === 'locate' && fin(c['sec']) && c['sec'] >= 0 && c['sec'] <= MAX_SEC && typeof c['play'] === 'boolean') command = { kind: 'locate', sec: c['sec'], play: c['play'] }
  else return null
  return { state: o['state'] as FollowStep['state'], targetSec: o['targetSec'], ratio: o['ratio'], command, sampleRate }
}

export interface VideoFollowTarget { seek(t: number): void; play(): Promise<void> | void; pause(): void; setSyncRate(r: number): void; readonly rate: number }

export interface TimecodeFollowDeps {
  locate(samples: number): Promise<unknown>
  play(): Promise<unknown>
  stop(): Promise<unknown>
  playing(): boolean
  video(): VideoFollowTarget | null
  now(): number
}

/** Same command kind again within this time is dropped (the chase already settles 250 ms after a locate). */
export const FOLLOW_MIN_INTERVAL_MS = 100
/** Speed-trim updates to the video player at most this often, and only when they change by more than RATIO_EPS. */
export const RATIO_INTERVAL_MS = 100
const RATIO_EPS = 0.0005

export function createTimecodeFollower(deps: TimecodeFollowDeps): (raw: unknown) => void {
  let lastKind = ''
  let lastAt = -Infinity
  let lastRatioAt = -Infinity
  let busy = false
  const trim = (r: number): void => {
    const v = deps.video()
    if (!v) return
    const now = deps.now()
    const target = Math.max(0.9, Math.min(1.1, r))
    if (Math.abs(target - v.rate) <= RATIO_EPS || (target !== 1 && now - lastRatioAt < RATIO_INTERVAL_MS)) return
    lastRatioAt = now
    v.setSyncRate(target)
  }
  return (raw: unknown): void => {
    const step = parseFollowStep(raw)
    if (!step) return
    const c = step.command
    if (c.kind === 'none') { trim(step.state === 'idle' ? 1 : step.ratio); return }
    const now = deps.now()
    if (busy || (c.kind === lastKind && now - lastAt < FOLLOW_MIN_INTERVAL_MS)) return
    lastKind = c.kind; lastAt = now
    const v = deps.video()
    if (c.kind === 'stop') {
      v?.pause(); v?.setSyncRate(1)
      if (deps.playing()) { busy = true; void deps.stop().finally(() => { busy = false }) }
      return
    }
    if (v) { v.seek(c.sec); trim(step.ratio); if (c.play) void v.play(); else v.pause() }
    if (!(step.sampleRate > 0)) return
    busy = true
    void (async () => {
      try {
        await deps.locate(Math.round(c.sec * step.sampleRate))
        if (c.play && !deps.playing()) await deps.play()
        else if (!c.play && deps.playing()) await deps.stop()
      } finally { busy = false }
    })()
  }
}

/** Subscribes to main's chase steps. Editor window only; returns the unsubscribe. */
export function startTimecodeFollow(): () => void {
  const bridge = window.api.audio?.timecodeSync
  if (!bridge || isViewWindow()) return () => {}
  const transport = (action: 'play' | 'stop'): Promise<unknown> => window.api.audio.playback.transport({ action })
  const follow = createTimecodeFollower({
    locate: locateMusic, play: () => transport('play'), stop: () => transport('stop'), playing: musicPlaying,
    video: () => activePreview(), now: () => performance.now(),
  })
  return bridge.onStep(follow)
}
