/**
 * R12b-hardware-inserts cp2: pure model of the hardware insert editor (send / return pickers, round trip readout, ping reply).
 * Parameter layout (src/shared/audioInserts.ts `hardware`): 0 send output, 1 return input (1-based first channel), 2 round trip
 * in samples (0 = not measured), 3 send level dB, 4 return level dB, 5 channels (0 stereo, 1 mono), 6 measured-at rate Hz.
 */
import { HW_INSERT_CHANNELS, HW_INSERT_MAX_LATENCY } from '../../../../../shared/audioInserts'

export const HW_SEND = 0
export const HW_RETURN = 1
export const HW_LATENCY = 2
export const HW_MONO = 5
export const HW_RATE = 6

/** Picker choices: stereo = pairs 1-2, 3-4 … 31-32; mono = single channels 1 … 32. A stored value off that grid stays listed. */
export function channelChoices(kind: 'out' | 'in', mono: boolean, current: number): { value: string; label: string }[] {
  const word = kind === 'out' ? 'Output' : 'Input'
  const label = (c: number): string => (mono ? `${word} ${c}` : `${word}s ${c}-${c + 1}`)
  const list: number[] = []
  for (let c = 1; c <= HW_INSERT_CHANNELS - (mono ? 0 : 1); c += mono ? 1 : 2) list.push(c)
  const cur = Math.round(current)
  if (Number.isInteger(cur) && cur >= 1 && cur <= HW_INSERT_CHANNELS && !list.includes(cur)) list.push(cur)
  return list.sort((a, b) => a - b).map((c) => ({ value: String(c), label: label(c) }))
}

/** Field note under the send picker: outputs 1-2 also carry the main mix (the send is added to your speakers). */
export function sendHint(send: number, mono: boolean): string | undefined {
  const last = mono ? send : send + 1
  return send <= 2 || last <= 2 ? 'Also your speaker outputs: the send plays there too.' : undefined
}

const khz = (rate: number): string => `${Number((rate / 1000).toFixed(1))} kHz`

/** Round trip readout: "812 samples (16.9 ms at 48 kHz)" or "Not measured". */
export function roundTripText(samples: number, rate: number): string {
  if (!(samples >= 1)) return 'Not measured'
  const s = Math.round(samples)
  return rate > 0 ? `${s} samples (${((s / rate) * 1000).toFixed(1)} ms at ${khz(rate)})` : `${s} samples`
}

/** Warning when the round trip is missing or was measured at another device rate (`deviceRate` 0 = unknown: no rate check). */
export function roundTripWarning(samples: number, measuredRate: number, deviceRate: number): string | undefined {
  if (!(samples >= 1)) return 'Not compensated: press Ping with the device connected.'
  if (deviceRate > 0 && measuredRate > 0 && measuredRate !== deviceRate) return `Measured at ${khz(measuredRate)}; the device runs at ${khz(deviceRate)}. Ping again.`
  return undefined
}

export type PingResult = { ok: true; samples: number; sampleRate: number; backend?: string } | { ok: false; error: string }

/** 3715c1a: WASAPI shared mode can lose or shift the return between pings (Scarlett evidence), so the ping row warns there. */
export const SHARED_MODE_PING_WARNING = 'Shared mode can shift the round trip; exclusive or ASIO recommended'

/** The warning for the open backend ('' / unknown = none). Only WASAPI shared is warned; exclusive and ASIO are sample-exact. */
export function sharedModeWarning(backend: string | undefined): string | undefined {
  return backend === 'wasapi-shared' ? SHARED_MODE_PING_WARNING : undefined
}

/** The main process reply of audio:pingHardwareInsert (untrusted shape: anything else is an error). */
export function parsePingReply(r: unknown): PingResult {
  const o = r as { ok?: unknown; value?: { samples?: unknown; sampleRate?: unknown; backend?: unknown }; error?: unknown } | null
  if (o && o.ok === true && o.value) {
    const { samples, sampleRate, backend } = o.value
    if (typeof samples === 'number' && Number.isInteger(samples) && samples >= 0 && samples <= HW_INSERT_MAX_LATENCY && typeof sampleRate === 'number' && sampleRate > 0)
      return typeof backend === 'string' && backend ? { ok: true, samples, sampleRate, backend: backend.slice(0, 40) } : { ok: true, samples, sampleRate }
  }
  if (o && o.ok === false && typeof o.error === 'string' && o.error) return { ok: false, error: o.error }
  return { ok: false, error: 'The ping could not be read. Try again.' }
}

/** The bridge the editor pings through (window.api.audio.pingHardwareInsert); null = not available (tests, pop-outs). */
export type HardwarePing = (sendOutput: number, returnInput: number) => Promise<PingResult>

export function defaultHardwarePing(): HardwarePing | null {
  const api = (globalThis as { window?: { api?: { audio?: { pingHardwareInsert?: (s: number, r: number) => Promise<unknown> } } } }).window?.api?.audio
  const fn = api?.pingHardwareInsert
  return fn ? async (s, r) => parsePingReply(await fn(s, r)) : null
}
