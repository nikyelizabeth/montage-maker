/**
 * DAW-G1 cp2: pure mapping between a control surface (neutral SurfaceEvent / SurfaceLed from protocol.ts) and the Mirage mixer.
 * No I/O, no Electron. The caller supplies the ordered track list and applies the returned actions through the same
 * store functions the on-screen controls use (see src/renderer/src/store/midiControl.ts), then sends the feedback bytes.
 * Banks are 8 strips; bank/channel moves follow track order and clamp at the ends.
 */
import { MAX_GAIN_DB, MIN_GAIN_DB } from '../music/model'
import { MCU_STRIPS, encodeMcuFader, encodeMcuLed, encodeHuiFader, encodeHuiLed } from './protocol'
import type { SurfaceEvent, SurfaceLed, SurfaceTransport } from './protocol'

export interface SurfaceTrack { id: string; gainDb: number; pan: number; mute: boolean; solo: boolean; armed?: boolean }

export type SurfaceAction =
  | { kind: 'setTrack'; trackId: string; gainDb?: number; pan?: number; mute?: boolean; solo?: boolean }
  | { kind: 'arm'; trackId: string; armed: boolean }
  | { kind: 'select'; trackId: string }
  | { kind: 'transport'; action: 'play' | 'stop' | 'loop' | 'record' | 'rewind' | 'ffwd' }

/** Fader position 0..1: 0 = minimum, 0.75 = unity, 1 = maximum (same curve as the on-screen fader / MIDI learn). */
export function positionToDb(position: number): number {
  const p = Number.isFinite(position) ? Math.max(0, Math.min(1, position)) : 0
  return p <= 0.75 ? MIN_GAIN_DB + (p / 0.75) * (0 - MIN_GAIN_DB) : ((p - 0.75) / 0.25) * MAX_GAIN_DB
}
export function dbToPosition(db: number): number {
  const d = Number.isFinite(db) ? Math.max(MIN_GAIN_DB, Math.min(MAX_GAIN_DB, db)) : MIN_GAIN_DB
  return d <= 0 ? ((d - MIN_GAIN_DB) / (0 - MIN_GAIN_DB)) * 0.75 : 0.75 + (d / MAX_GAIN_DB) * 0.25
}

const PAN_PER_TICK = 1 / 32
const TRANSPORT: Partial<Record<SurfaceTransport, Extract<SurfaceAction, { kind: 'transport' }>['action']>> = {
  play: 'play', stop: 'stop', cycle: 'loop', record: 'record', rewind: 'rewind', ffwd: 'ffwd'
}

export type SurfaceProtocol = 'mcu' | 'hui'

export class SurfaceMapper {
  private bank = 0
  private readonly touched = new Set<number>()
  private readonly deps: { tracks(): SurfaceTrack[]; selectedId(): string | null }
  private readonly base: number
  /** `base` = strips owned by earlier devices (8 x position, see devices.ts surfaceStripOffset); an extender continues after them. */
  constructor(deps: { tracks(): SurfaceTrack[]; selectedId(): string | null }, base = 0) { this.deps = deps; this.base = Math.max(0, Math.floor(base)) }

  get bankOffset(): number { return this.bank }

  private trackAt(strip: number): SurfaceTrack | null {
    return this.deps.tracks()[this.base + this.bank + strip] ?? null
  }

  private moveBank(delta: number): void {
    const max = Math.max(0, this.deps.tracks().length - 1 - this.base)
    this.bank = Math.max(0, Math.min(max, this.bank + delta))
  }

  /** One surface event -> the model actions it causes (empty for unmapped strips, extra strips and pure state changes). */
  handle(event: SurfaceEvent): SurfaceAction[] {
    switch (event.kind) {
      case 'fader': {
        const t = this.trackAt(event.strip)
        return t ? [{ kind: 'setTrack', trackId: t.id, gainDb: positionToDb(event.value / 16383) }] : []
      }
      case 'touch':
        if (event.down) this.touched.add(event.strip); else this.touched.delete(event.strip)
        return []
      case 'vpot': {
        const t = this.trackAt(event.strip)
        if (!t) return []
        return [{ kind: 'setTrack', trackId: t.id, pan: Math.max(-1, Math.min(1, t.pan + event.delta * PAN_PER_TICK)) }]
      }
      case 'button': {
        if (!event.down) return []
        const t = this.trackAt(event.strip)
        if (!t) return []
        if (event.control === 'mute') return [{ kind: 'setTrack', trackId: t.id, mute: !t.mute }]
        if (event.control === 'solo') return [{ kind: 'setTrack', trackId: t.id, solo: !t.solo }]
        if (event.control === 'recArm') return [{ kind: 'arm', trackId: t.id, armed: !t.armed }]
        if (event.control === 'select') return [{ kind: 'select', trackId: t.id }]
        return [{ kind: 'setTrack', trackId: t.id, pan: 0 }] // V-pot push centres the pan
      }
      case 'transport': {
        const action = event.down ? TRANSPORT[event.action] : undefined
        return action ? [{ kind: 'transport', action }] : []
      }
      case 'nav': {
        if (!event.down) return []
        this.moveBank(event.action === 'bankLeft' ? -MCU_STRIPS : event.action === 'bankRight' ? MCU_STRIPS : event.action === 'channelLeft' ? -1 : 1)
        return []
      }
      default:
        return [] // jog and ping are handled by the device layer
    }
  }

  /**
   * Feedback for the whole bank from the current model: fader position (not on a touched strip, so the motor never fights a
   * hand), mute/solo/select/arm LEDs. Strips past the last track are zeroed. Re-sent in full on every model change; the surface ignores no-ops.
   */
  feedback(protocol: SurfaceProtocol): number[][] {
    const out: number[][] = []
    const selected = this.deps.selectedId()
    const led = (l: SurfaceLed): void => {
      if (protocol === 'mcu') { const m = encodeMcuLed(l); if (m) out.push(m) } else out.push(...(encodeHuiLed(l) ?? []))
    }
    for (let strip = 0; strip < MCU_STRIPS; strip++) {
      const t = this.trackAt(strip)
      if (!this.touched.has(strip)) {
        const v = t ? Math.round(dbToPosition(t.gainDb) * 16383) : 0
        if (protocol === 'mcu') out.push(encodeMcuFader(strip, v)); else out.push(...encodeHuiFader(strip, v))
      }
      led({ control: 'mute', strip, state: t?.mute ? 'on' : 'off' })
      led({ control: 'solo', strip, state: t?.solo ? 'on' : 'off' })
      led({ control: 'recArm', strip, state: t?.armed ? 'on' : 'off' })
      led({ control: 'select', strip, state: t && t.id === selected ? 'on' : 'off' })
    }
    return out
  }
}
