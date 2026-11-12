/**
 * DAW-D16b: the start/stop half of a real-time bounce (Electron-free, so tests drive it with fakes or the real service).
 * `start`: stop the transport, locate to the range, arm the engine capture for the latency-shifted range, seed the live instrument
 * host (instrument tracks), then play. `stop`: stop the transport and the host, disarm. The capture itself is drained by
 * `AudioRenderJobs` (`bounceRead`).
 */
import type { RealtimeCapture } from './audioRender'
import { captureWindow } from '../shared/music/realtimeBounce'
import type { MusicSection } from '../shared/music/model'

type Reply = { ok: true; result?: unknown } | { ok: false; error: string }

export interface RealtimeDeps {
  transport: (a: { action: 'play'; atSample?: number } | { action: 'stop' } | { action: 'locate'; position: number }) => Promise<Reply>
  request: (r: { type: 'bounceArm'; startSample: number; lengthSamples: number }) => Promise<Reply>
  /** The live instrument host when the bounced section has instrument clips (null = audio only). */
  instruments: { start: (section: MusicSection, position: number) => Promise<{ ok: boolean; error?: string }>; stop: () => Promise<void>; readonly startClock: number | null } | null
  section: MusicSection
  startSample: number
  lengthSamples: number
  latency: number
}

const err = (r: Reply, fallback: string): string => (!r.ok && r.error ? r.error : fallback)

export function realtimeCapture(d: RealtimeDeps): RealtimeCapture {
  return {
    start: async () => {
      const stopped = await d.transport({ action: 'stop' })
      if (!stopped.ok) return { ok: false, error: err(stopped, 'The transport could not be stopped.') }
      const located = await d.transport({ action: 'locate', position: d.startSample })
      if (!located.ok) return { ok: false, error: err(located, 'The transport could not move to the bounce.') }
      const win = captureWindow(d.startSample, d.lengthSamples, d.latency)
      const armed = await d.request({ type: 'bounceArm', startSample: win.startSample, lengthSamples: win.lengthSamples })
      if (!armed.ok) return { ok: false, error: err(armed, 'The audio engine could not start the real-time bounce.') }
      let atSample: number | null = null
      if (d.instruments) {
        const seeded = await d.instruments.start(d.section, d.startSample)
        if (!seeded.ok) return { ok: false, error: seeded.error ?? 'The instrument could not start.' }
        atSample = d.instruments.startClock
      }
      const played = await d.transport(atSample === null ? { action: 'play' } : { action: 'play', atSample })
      return played.ok ? { ok: true } : { ok: false, error: err(played, 'The transport could not start.') }
    },
    stop: async () => {
      await d.transport({ action: 'stop' }).catch(() => undefined)
      await d.instruments?.stop().catch(() => undefined)
      await d.request({ type: 'bounceArm', startSample: 0, lengthSamples: 0 }).catch(() => undefined)
    }
  }
}
