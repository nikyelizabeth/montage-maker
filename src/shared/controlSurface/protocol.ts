/**
 * DAW-G1 cp1: pure Mackie Control (MCU) and HUI protocol layer (own implementation, no I/O, no Electron).
 * Decode: raw MIDI message bytes from a surface -> neutral SurfaceEvent. Encode: neutral feedback -> raw MIDI bytes.
 * Mapping to the project, device setup and dispatch are separate (cp2/cp3). Banks are 8 strips; strip 8 on MCU is the master fader.
 * Malformed or unknown messages decode to null and are never thrown on.
 */

export type SurfaceStripButton = 'recArm' | 'solo' | 'mute' | 'select' | 'vpotPush'
export type SurfaceTransport = 'rewind' | 'ffwd' | 'stop' | 'play' | 'record' | 'cycle'
export type SurfaceNav = 'bankLeft' | 'bankRight' | 'channelLeft' | 'channelRight'

export type SurfaceEvent =
  | { kind: 'fader'; strip: number; value: number } // value 0..16383 (14 bit)
  | { kind: 'touch'; strip: number; down: boolean }
  | { kind: 'button'; control: SurfaceStripButton; strip: number; down: boolean }
  | { kind: 'transport'; action: SurfaceTransport; down: boolean }
  | { kind: 'nav'; action: SurfaceNav; down: boolean }
  | { kind: 'vpot'; strip: number; delta: number } // signed ticks, positive = clockwise
  | { kind: 'jog'; delta: number }
  | { kind: 'ping' } // HUI host ping; answer with encodeHuiPingReply

export type SurfaceLed =
  | { control: SurfaceStripButton | 'touch'; strip: number; state: 'off' | 'on' | 'flash' }
  | { control: SurfaceTransport; state: 'off' | 'on' | 'flash' }

const validBytes = (bytes: readonly number[]): boolean => bytes.length > 0 && bytes.every(b => Number.isInteger(b) && b >= 0 && b <= 255)
/** Rotary encoding shared by MCU and HUI: bit 6 = counter-clockwise, bits 0-5 = ticks. Zero ticks is ignored. */
const rotaryDelta = (v: number): number => { const n = v & 0x3f; return n === 0 ? 0 : (v & 0x40) ? -n : n }
const clampStrip = (strip: number, max: number): number => Math.max(0, Math.min(max, Math.trunc(strip)))
const ledVelocity = (s: 'off' | 'on' | 'flash'): number => s === 'on' ? 127 : s === 'flash' ? 1 : 0

// ---------------------------------------------------------------- Mackie Control

export const MCU_STRIPS = 8
const MCU_STRIP_BUTTON_BASE: Record<SurfaceStripButton, number> = { recArm: 0x00, solo: 0x08, mute: 0x10, select: 0x18, vpotPush: 0x20 }
const MCU_TRANSPORT_NOTE: Record<SurfaceTransport, number> = { cycle: 0x56, rewind: 0x5b, ffwd: 0x5c, stop: 0x5d, play: 0x5e, record: 0x5f }
const MCU_NAV_NOTE: Record<SurfaceNav, number> = { bankLeft: 0x2e, bankRight: 0x2f, channelLeft: 0x30, channelRight: 0x31 }
const MCU_TOUCH_BASE = 0x68 // 0x68..0x6f strips, 0x70 master
const MCU_JOG_CC = 0x3c
const MCU_VPOT_CC = 0x10
const MCU_RING_CC = 0x30
export const MCU_SYSEX_HEADER = [0xf0, 0x00, 0x00, 0x66] as const

/** Decode one MCU message sent by the surface (3-byte channel message). */
export function decodeMcu(bytes: readonly number[]): SurfaceEvent | null {
  if (!validBytes(bytes) || bytes.length !== 3) return null
  const [status, d1, d2] = bytes
  if (status < 0x80 || d1 > 127 || d2 > 127) return null
  const type = status & 0xf0
  const channel = status & 0x0f
  if (type === 0xe0) return channel <= MCU_STRIPS ? { kind: 'fader', strip: channel, value: d1 | (d2 << 7) } : null
  if (type === 0xb0) {
    if (d1 >= MCU_VPOT_CC && d1 < MCU_VPOT_CC + MCU_STRIPS) { const delta = rotaryDelta(d2); return delta ? { kind: 'vpot', strip: d1 - MCU_VPOT_CC, delta } : null }
    if (d1 === MCU_JOG_CC) { const delta = rotaryDelta(d2); return delta ? { kind: 'jog', delta } : null }
    return null
  }
  if (type !== 0x90) return null
  const down = d2 > 0
  if (d1 >= MCU_TOUCH_BASE && d1 <= MCU_TOUCH_BASE + MCU_STRIPS) return { kind: 'touch', strip: d1 - MCU_TOUCH_BASE, down }
  for (const control of Object.keys(MCU_STRIP_BUTTON_BASE) as SurfaceStripButton[]) {
    const base = MCU_STRIP_BUTTON_BASE[control]
    if (d1 >= base && d1 < base + MCU_STRIPS) return { kind: 'button', control, strip: d1 - base, down }
  }
  for (const action of Object.keys(MCU_TRANSPORT_NOTE) as SurfaceTransport[]) if (MCU_TRANSPORT_NOTE[action] === d1) return { kind: 'transport', action, down }
  for (const action of Object.keys(MCU_NAV_NOTE) as SurfaceNav[]) if (MCU_NAV_NOTE[action] === d1) return { kind: 'nav', action, down }
  return null
}

/** Motor fader position, value 0..16383, strip 0-7 (8 = master). */
export function encodeMcuFader(strip: number, value: number): number[] {
  const v = Math.max(0, Math.min(16383, Math.round(value)))
  return [0xe0 | clampStrip(strip, MCU_STRIPS), v & 0x7f, v >> 7]
}

/** Button LED. Touch has no LED on MCU, so it is rejected (null). */
export function encodeMcuLed(led: SurfaceLed): number[] | null {
  const vel = ledVelocity(led.state)
  if ('strip' in led) {
    if (led.control === 'touch') return null
    return [0x90, MCU_STRIP_BUTTON_BASE[led.control] + clampStrip(led.strip, MCU_STRIPS - 1), vel]
  }
  return [0x90, MCU_TRANSPORT_NOTE[led.control], vel]
}

export type McuRingMode = 'dot' | 'boost' | 'wrap' | 'spread'
const RING_MODE: Record<McuRingMode, number> = { dot: 0, boost: 1, wrap: 2, spread: 3 }
/** V-pot LED ring. position 0-11 (0 = all off in dot mode), centre LED optional. */
export function encodeMcuVpotRing(strip: number, mode: McuRingMode, position: number, centerLed = false): number[] {
  const pos = Math.max(0, Math.min(11, Math.round(position)))
  return [0xb0, MCU_RING_CC + clampStrip(strip, MCU_STRIPS - 1), pos | (RING_MODE[mode] << 4) | (centerLed ? 0x40 : 0)]
}

/** Channel meter level 0..1 for a strip (0-7) as channel pressure; 0xE is the top of the scale, 0xF is clip reset. */
export function encodeMcuMeter(strip: number, level: number): number[] {
  const l = Math.max(0, Math.min(0xe, Math.round(level * 0xe)))
  return [0xd0, (clampStrip(strip, MCU_STRIPS - 1) << 4) | l]
}

/** Scribble strip / LCD text. `offset` 0-111 over the 2x56 display; text is limited to printable ASCII. `extender` addresses an MCU XT (id 0x15). */
export function encodeMcuLcd(offset: number, text: string, extender = false): number[] {
  const ascii = Array.from(text).map(ch => { const c = ch.charCodeAt(0); return c >= 0x20 && c <= 0x7e ? c : 0x3f })
  const start = Math.max(0, Math.min(111, Math.trunc(offset)))
  return [...MCU_SYSEX_HEADER, extender ? 0x15 : 0x14, 0x12, start, ...ascii.slice(0, 112 - start), 0xf7]
}

/** Decode an LCD SysEx back into { offset, text } (used by tests and by an emulated surface). */
export function decodeMcuLcd(bytes: readonly number[]): { offset: number; text: string; extender: boolean } | null {
  if (!validBytes(bytes) || bytes.length < 8 || bytes[bytes.length - 1] !== 0xf7) return null
  if (!MCU_SYSEX_HEADER.every((b, i) => bytes[i] === b) || (bytes[4] !== 0x14 && bytes[4] !== 0x15) || bytes[5] !== 0x12) return null
  const body = bytes.slice(7, -1)
  if (body.some(b => b > 0x7f)) return null
  return { offset: bytes[6], text: String.fromCharCode(...body), extender: bytes[4] === 0x15 }
}

// ---------------------------------------------------------------------- HUI

export const HUI_STRIPS = 8
const HUI_ZONE_CC = 0x0f
const HUI_PORT_CC = 0x2f
const HUI_JOG_CC = 0x0d
const HUI_VPOT_CC = 0x10
const HUI_FADER_LSB_OFFSET = 0x20
const HUI_TRANSPORT_ZONE = 0x0e
/** Strip zone ports (zone = strip 0-7): 0 fader touch, 1 select, 2 mute, 3 solo, 7 record ready. */
const HUI_STRIP_PORT: Partial<Record<SurfaceStripButton | 'touch', number>> = { touch: 0, select: 1, mute: 2, solo: 3, recArm: 7, vpotPush: 5 }
const HUI_TRANSPORT_PORT: Record<SurfaceTransport, number> = { rewind: 0, ffwd: 1, stop: 2, play: 3, record: 4, cycle: 5 }

/** HUI is stateful: a zone-select CC precedes the port CC, and fader MSB precedes LSB. Create one decoder per input port. */
export class HuiDecoder {
  private zone = -1
  private readonly faderMsb: number[] = new Array(HUI_STRIPS).fill(0)

  decode(bytes: readonly number[]): SurfaceEvent | null {
    if (!validBytes(bytes) || bytes.length !== 3) return null
    const [status, d1, d2] = bytes
    if (status < 0x80 || d1 > 127 || d2 > 127) return null
    if (status === 0x90 && d1 === 0x00 && d2 === 0x00) return { kind: 'ping' }
    if (status !== 0xb0) return null
    if (d1 === HUI_ZONE_CC) { this.zone = d2; return null }
    if (d1 === HUI_PORT_CC) {
      const zone = this.zone
      this.zone = -1
      if (zone < 0) return null
      const port = d2 & 0x0f
      const down = (d2 & 0x40) !== 0
      if (zone < HUI_STRIPS) {
        for (const control of Object.keys(HUI_STRIP_PORT) as (SurfaceStripButton | 'touch')[]) {
          if (HUI_STRIP_PORT[control] !== port) continue
          return control === 'touch' ? { kind: 'touch', strip: zone, down } : { kind: 'button', control, strip: zone, down }
        }
        return null
      }
      if (zone === HUI_TRANSPORT_ZONE) {
        for (const action of Object.keys(HUI_TRANSPORT_PORT) as SurfaceTransport[]) if (HUI_TRANSPORT_PORT[action] === port) return { kind: 'transport', action, down }
      }
      return null
    }
    if (d1 < HUI_STRIPS) { this.faderMsb[d1] = d2; return null }
    if (d1 >= HUI_FADER_LSB_OFFSET && d1 < HUI_FADER_LSB_OFFSET + HUI_STRIPS) {
      const strip = d1 - HUI_FADER_LSB_OFFSET
      return { kind: 'fader', strip, value: (this.faderMsb[strip] << 7) | d2 }
    }
    if (d1 >= HUI_VPOT_CC && d1 < HUI_VPOT_CC + HUI_STRIPS) { const delta = rotaryDelta(d2); return delta ? { kind: 'vpot', strip: d1 - HUI_VPOT_CC, delta } : null }
    if (d1 === HUI_JOG_CC) { const delta = rotaryDelta(d2); return delta ? { kind: 'jog', delta } : null }
    return null
  }
}

/** Fader position as the two HUI CCs (MSB then LSB). */
export function encodeHuiFader(strip: number, value: number): number[][] {
  const s = clampStrip(strip, HUI_STRIPS - 1)
  const v = Math.max(0, Math.min(16383, Math.round(value)))
  return [[0xb0, s, v >> 7], [0xb0, HUI_FADER_LSB_OFFSET + s, v & 0x7f]]
}

/** LED/state for a port: zone select then port+state. HUI has no flashing LED, so 'flash' is sent as on. */
export function encodeHuiLed(led: SurfaceLed): number[][] | null {
  const on = led.state !== 'off' ? 0x40 : 0
  if ('strip' in led) {
    const port = HUI_STRIP_PORT[led.control]
    return port === undefined ? null : [[0xb0, HUI_ZONE_CC, clampStrip(led.strip, HUI_STRIPS - 1)], [0xb0, HUI_PORT_CC, on | port]]
  }
  return [[0xb0, HUI_ZONE_CC, HUI_TRANSPORT_ZONE], [0xb0, HUI_PORT_CC, on | HUI_TRANSPORT_PORT[led.control]]]
}

/** The host pings with note 0 velocity 0; the surface answers velocity 0x7f. A host that gets no reply treats the surface as gone. */
export const encodeHuiPing = (): number[] => [0x90, 0x00, 0x00]
export const encodeHuiPingReply = (): number[] => [0x90, 0x00, 0x7f]
