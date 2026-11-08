/**
 * On-screen keyboard note path (`audio:midi:screenNote`). Renderer-origin only; goes through the same engine input
 * queue as hardware MIDI via the fixed virtual device below (never the test id). The native side repeats these checks.
 */
export const SCREEN_KEYBOARD_DEVICE_ID = 'mm-screen-keyboard'
export const SCREEN_NOTE_MAX_EVENTS = 16

export type ScreenNoteEvent =
  | { kind: 'on' | 'off'; note: number; velocity: number; channel?: number }
  | { kind: 'bend'; value: number; channel?: number }
  | { kind: 'cc'; controller: 1; value: number; channel?: number }

const int = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi

/** Returns raw MIDI messages, or null when anything is malformed (the whole request is then refused). */
export function screenNoteToMessages(events: unknown): number[][] | null {
  if (!Array.isArray(events) || events.length < 1 || events.length > SCREEN_NOTE_MAX_EVENTS) return null
  const out: number[][] = []
  for (const e of events) {
    if (typeof e !== 'object' || e === null || Array.isArray(e)) return null
    const o = e as Record<string, unknown>
    const channel = o['channel'] === undefined ? 0 : o['channel']
    if (!int(channel, 0, 15)) return null
    const note = o['note'], velocity = o['velocity'], value = o['value']
    switch (o['kind']) {
      case 'on': case 'off':
        if (!int(note, 0, 127)) return null
        if (!int(velocity, o['kind'] === 'on' ? 1 : 0, 127)) return null
        out.push([(o['kind'] === 'on' ? 0x90 : 0x80) | channel, note, velocity])
        break
      case 'bend':
        if (!int(value, 0, 16383)) return null
        out.push([0xe0 | channel, value & 0x7f, value >> 7])
        break
      case 'cc':
        if (o['controller'] !== 1 || !int(value, 0, 127)) return null
        out.push([0xb0 | channel, 1, value])
        break
      default: return null
    }
  }
  return out
}

/** Maps a keyboard UI note event to the validated channel payload. */
export function noteEventToScreen(e: { kind: 'noteOn' | 'noteOff'; pitch: number; velocity: number }): ScreenNoteEvent {
  return { kind: e.kind === 'noteOn' ? 'on' : 'off', note: e.pitch, velocity: e.kind === 'noteOn' ? Math.max(1, e.velocity) : 0 }
}

/** Token bucket: events (not calls) per second. Pure so it is testable with a fake clock. */
export class ScreenNoteLimiter {
  private tokens: number
  private last: number
  private readonly perSecond: number
  private readonly burst: number
  constructor(perSecond = 200, burst = 64) { this.perSecond = perSecond; this.burst = burst; this.tokens = burst; this.last = 0 }
  allow(count: number, nowMs: number): boolean {
    if (this.last === 0) this.last = nowMs
    this.tokens = Math.min(this.burst, this.tokens + ((nowMs - this.last) / 1000) * this.perSecond)
    this.last = nowMs
    if (this.tokens < count) return false
    this.tokens -= count
    return true
  }
}
