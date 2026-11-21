/**
 * Real microphone input for Live (LIVE-scenes-sources-ui cp3). getUserMedia -> AnalyserNode, polled on a timer: no audio callback
 * waits on IPC, disk or React. Each poll copies one block into `LiveAudioInputs` (drop-on-full tap + peak meter). Audio stays in
 * memory only. The user must click to start (the OS permission prompt follows); nothing opens the mic by itself.
 */
import { LiveAudioInputs } from '../../../shared/live/audioInput'
import type { TapSettings } from '../../../shared/live/audioTap'

export const liveInputs = new LiveAudioInputs()

interface Running { stream: MediaStream; ctx: AudioContext; timer: ReturnType<typeof setInterval> }
const running = new Map<string, Running>()

export const isMicRunning = (sourceId: string): boolean => running.has(sourceId)

export async function startMic(sourceId: string, settings: Partial<TapSettings>): Promise<string | null> {
  if (running.has(sourceId)) return null
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false })
    const ctx = new AudioContext()
    void ctx.resume().catch(() => {}) // never leave the meter on a suspended context
    const an = ctx.createAnalyser()
    an.fftSize = 1024
    ctx.createMediaStreamSource(stream).connect(an)
    liveInputs.setSettings(sourceId, settings)
    const buf = new Float32Array(an.fftSize)
    const timer = setInterval(() => {
      an.getFloatTimeDomainData(buf)
      liveInputs.feed(sourceId, 'mic', buf.slice(), ctx.sampleRate)
      while (liveInputs.tap(sourceId).pop()) { /* meter-only until the encoder consumes the tap */ }
    }, 50)
    running.set(sourceId, { stream, ctx, timer })
    return null
  } catch (e) {
    return e instanceof Error && e.name === 'NotAllowedError' ? 'Microphone access was not allowed.' : 'No microphone could be opened.'
  }
}

export function stopAllMics(): void { for (const id of [...running.keys()]) stopMic(id) }

export function stopMic(sourceId: string): void {
  const r = running.get(sourceId)
  if (!r) return
  clearInterval(r.timer)
  r.stream.getTracks().forEach((t) => t.stop())
  void r.ctx.close()
  running.delete(sourceId)
  liveInputs.remove(sourceId)
}
