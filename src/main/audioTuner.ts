// MU-7b tuner tap, main-process side (analysis only). Switches the service's input ring on, reads the newest mono frames of device input
// channel 0 and runs detectPitch (src/shared/music/tuner.ts) on them. Nothing is monitored or stored: the service never mixes the tap into
// the output, and the blocks live only in the returned arrays. Video-only projects never reach this (the audio service is not started).
import { MAX_TUNER_READ_FRAMES } from '../shared/audioProtocol'
import { detectPitch, type DetectOptions, type PitchResult } from '../shared/music/tuner'
import type { AudioService } from './audioService'

export interface TunerReading {
  /** null for silence, noise or no input yet. */
  pitch: PitchResult | null
  /** Peak |sample| of the analysed block, 0..1+. */
  level: number
  sampleRate: number
  frames: number
}

/** Frames the tuner analyses: ~85 ms at 48 kHz, enough for YIN down to 50 Hz. */
export const TUNER_BLOCK_FRAMES = 4096

/** Decodes a base64 little-endian float32 mono block (the `tunerRead` reply). Bad data gives an empty array. */
export function decodeTunerBlock(data: unknown, frames: number): Float32Array {
  if (typeof data !== 'string' || !Number.isInteger(frames) || frames < 0 || frames > MAX_TUNER_READ_FRAMES) return new Float32Array(0)
  const bytes = Buffer.from(data, 'base64')
  if (bytes.length !== frames * 4) return new Float32Array(0)
  const out = new Float32Array(frames)
  for (let i = 0; i < frames; i++) out[i] = bytes.readFloatLE(i * 4)
  return out
}

export class TunerTap {
  private on = false
  private readonly service: Pick<AudioService, 'request'>
  private readonly options: DetectOptions
  constructor(service: Pick<AudioService, 'request'>, options: DetectOptions = {}) {
    this.service = service
    this.options = options
  }

  get active(): boolean { return this.on }

  async start(): Promise<boolean> {
    const r = await this.service.request({ type: 'tunerTap', on: true })
    this.on = r.ok
    return r.ok
  }

  async stop(): Promise<void> {
    if (!this.on) return
    this.on = false
    await this.service.request({ type: 'tunerTap', on: false }).catch(() => undefined)
  }

  /** One reading from the newest frames; null when the tap is off or the service refused. */
  async read(): Promise<TunerReading | null> {
    if (!this.on) return null
    const r = await this.service.request({ type: 'tunerRead', frames: TUNER_BLOCK_FRAMES })
    if (!r.ok) return null
    const res = r.result
    const frames = typeof res['frames'] === 'number' ? res['frames'] : 0
    const sampleRate = typeof res['sampleRate'] === 'number' ? res['sampleRate'] : 0
    const block = decodeTunerBlock(res['data'], frames)
    if (block.length === 0 || !(sampleRate >= 8000 && sampleRate <= 192000)) return { pitch: null, level: 0, sampleRate, frames: 0 }
    let level = 0
    for (const v of block) level = Math.max(level, Math.abs(v))
    return { pitch: detectPitch(block, sampleRate, this.options), level, sampleRate, frames: block.length }
  }
}
