/**
 * MIX-v3-monitor-cues: pure text rules for the Mix page's always-on monitoring bar (MixerV3.png / MixerV3-recording.png).
 * No React, no IPC. The bar shows what is real only: the open device as the engine reports it, the speaker set, the cue mixes
 * and talkback that main already owns (src/main/audio/monitorControl.ts).
 */
import { BACKEND_LABEL, type DeviceState } from '../../../../shared/audioDevices'
import type { MonitorTalkback } from '../../store/musicMonitor'

/** "Out 1–2" for the open stereo pair (first pair when the engine does not say). */
export const outPairLabel = (start: number | undefined): string => {
  const s = typeof start === 'number' && Number.isInteger(start) && start >= 0 ? start : 0
  return `${s + 1}–${s + 2}`
}

/**
 * Device readout for the bar. Closed: "No device open"; lost: "Device lost". Open: backend, the ASIO driver name (ASIO ids are
 * driver names; WASAPI ids are opaque and never shown), the output pair and the sample rate.
 */
export function monitorDeviceText(st: DeviceState | null): { text: string; state: 'open' | 'closed' | 'lost' } {
  if (!st || st.state === 'closed') return { text: 'No device open', state: 'closed' }
  if (st.state === 'disconnected') return { text: 'Device lost', state: 'lost' }
  const backend = st.backend ? BACKEND_LABEL[st.backend] : 'Audio'
  const name = st.backend === 'asio' && st.outputId ? st.outputId.slice(0, 40) : backend
  const rate = st.sampleRate > 0 ? ` · ${Math.round(st.sampleRate / 100) / 10} kHz` : ''
  return { text: `${name} · ${outPairLabel(st.outputChannelStart)}${rate}`, state: 'open' }
}

/** Talkback button tooltip: why it is off, or where it talks to. */
export function talkbackTitle(tb: Pick<MonitorTalkback, 'input' | 'latch' | 'cues'>, on: boolean): string {
  if (tb.input < 0) return 'Choose a talkback mic first (Tools › Monitoring › Talkback)'
  const to = tb.cues.length === 0 ? 'no cue mix yet' : `cue ${[...tb.cues].sort((a, b) => a - b).map((c) => c + 1).join(', ')}`
  const how = on ? 'Click to stop talking' : 'Click to talk; click again to stop'
  return `${how}. Input ${tb.input + 1} to ${to}`
}

/** Cue pill tooltip: where the cue goes, or that it is silent. */
export function cueTitle(index: number, outL: number, outR: number, mute: boolean): string {
  const dest = outL < 0 || outR < 0 ? 'not sent anywhere yet' : `Out ${outL + 1}/${outR + 1}`
  return `Cue ${index + 1} (headphone mix): ${dest}${mute ? ', muted' : ''}. The level slider edits this cue`
}
