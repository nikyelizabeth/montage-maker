/** Pure helpers extracted from AudioDeviceSetup.tsx (ARCH-complexity-renderer-src-components-music-AudioDeviceSetup-tsx). */
import {
  BACKEND_LABEL,
  CLOSED_STATE,
  isBackendId,
  type BackendId,
  type BackendInfo,
  type DeviceChoice,
  type DeviceInfo,
  type DeviceList,
  type DeviceState
} from '../../../../shared/audioDevices'
import { type MeasuredRoundTrip } from '../../../../shared/audioRoundTrip'

export type Reply = { ok?: boolean; error?: string; [k: string]: unknown }

export const ONE_PAIR = 'This driver has one output pair.'
export const SUPPORT_LABEL = { tested: 'Tested', untested: 'Untested', 'not in this build': 'Not in this build' } as const

export const asReply = (v: unknown): Reply =>
  typeof v === 'object' && v !== null ? (v as Reply) : { ok: false, error: 'No answer from the audio engine.' }

export const toDb = (peak: number): number => (peak > 0.00001 ? 20 * Math.log10(peak) : -Infinity)

export function parseList(v: unknown): DeviceList | null {
  const r = asReply(v)
  if (r.ok === false) return null
  const val = (r['value'] ?? null) as DeviceList | null
  return val && isBackendId(val.backend) ? val : null
}

export function deviceStatusText(state: DeviceState): string {
  return state.state === 'open'
    ? `Open: ${state.sampleRate} Hz, ${state.bufferFrames} frames`
    : state.state === 'disconnected'
      ? `Disconnected${state.reason ? `: ${state.reason}` : ''}. Plug it back in or choose another device.`
      : `Closed${state.reason ? `: ${state.reason}` : ''}`
}

/** Measured > Reported > not measured (DAW-ASIO2c §5). */
export function roundTripDisplayText(
  measured: MeasuredRoundTrip | undefined,
  open: boolean,
  state: DeviceState
): string {
  if (measured) {
    return `Measured: ${Math.round((measured.samples * 10000) / measured.sampleRate) / 10} ms (${new Date(measured.measuredAt).toLocaleDateString()})`
  }
  if (open && state.inputId && state.outputLatencyMs !== null && state.inputLatencyMs !== null) {
    return `Reported: ${Math.round((state.outputLatencyMs + state.inputLatencyMs) * 10) / 10} ms`
  }
  return 'not measured'
}

/** Note under Actual buffer when the open size differs from the requested size. */
export function actualBufferNote(backend: BackendId | undefined, openFrames: number, requestedFrames: number): string | null {
  if (openFrames === requestedFrames) return null
  return backend === 'wasapi-shared'
    ? '(the driver chose this; shared mode fixes the buffer size)'
    : '(the driver chose this)'
}

export function driverSelectOptions(backends: BackendInfo[]): { value: BackendId; label: string; disabled: boolean }[] {
  const list = backends.length ? backends : [{ id: 'wasapi-shared' as const, label: BACKEND_LABEL['wasapi-shared'], available: true }]
  return list.map((b) => ({
    value: b.id,
    label: `${b.label}${b.available ? '' : ` (${b.reason ?? 'not available'})`}`,
    disabled: !b.available
  }))
}

export function outputSelectOptions(list: DeviceList | null): { value: string; label: string }[] {
  if (!list || list.outputs.length === 0) return [{ value: '', label: 'No output devices' }]
  return list.outputs.map((d) => ({ value: d.id, label: `${d.name}${d.isDefault ? ' (system default)' : ''}` }))
}

export function inputSelectOptions(list: DeviceList | null): { value: string; label: string }[] {
  return [{ value: '', label: 'None' }, ...(list?.inputs.map((d) => ({ value: d.id, label: `${d.name}${d.isDefault ? ' (system default)' : ''}` })) ?? [])]
}

/** Replace-or-append a measured round-trip row for the same backend/driver/buffer/rate. */
export function mergeMeasuredRoundTrip(list: MeasuredRoundTrip[], row: MeasuredRoundTrip): MeasuredRoundTrip[] {
  return [
    ...list.filter(
      (x) =>
        !(x.backend === row.backend && x.driver === row.driver && x.bufferFrames === row.bufferFrames && x.sampleRate === row.sampleRate)
    ),
    row
  ]
}

/** Build DeviceChoice from the current field state (+ optional override). */
export function buildDeviceChoice(
  base: {
    backend: BackendId
    outputId: string
    inputId: string
    sampleRate: number
    bufferFrames: number
    outStart: number
  },
  over: Partial<DeviceChoice> = {}
): DeviceChoice {
  return {
    backend: base.backend,
    outputId: base.outputId,
    ...(base.inputId ? { inputId: base.inputId } : {}),
    sampleRate: base.sampleRate,
    bufferFrames: base.bufferFrames,
    ...(base.backend === 'asio' && base.outStart > 0 ? { outputChannelStart: base.outStart } : {}),
    ...over
  }
}

export type PreviewAsioFixture = {
  driver: string
  backends: (bs: BackendInfo[]) => BackendInfo[]
  list: DeviceList
  state: DeviceState
}

/** Test-hooks-only ASIO open preview (DAW-ASIO2b cp4); nothing is sent to the engine. */
export function previewAsioFixture(): PreviewAsioFixture {
  const drv = 'Focusrite USB ASIO'
  const dev = (channelNames: string[]): DeviceInfo => ({
    id: drv,
    name: drv,
    isDefault: false,
    channels: 2,
    sampleRates: [44100, 48000, 96000],
    bufferSizes: [64, 128, 256, 512, 1024],
    channelNames
  })
  return {
    driver: drv,
    backends: (bs) => bs.map((b) => (b.id === 'asio' ? { id: b.id, label: b.label, available: true } : b)),
    list: { backend: 'asio', outputs: [dev(['Output 1', 'Output 2'])], inputs: [dev(['Input 1', 'Input 2'])] },
    state: {
      ...CLOSED_STATE,
      state: 'open',
      backend: 'asio',
      outputId: drv,
      inputId: drv,
      sampleRate: 44100,
      bufferFrames: 512,
      outputLatencyMs: 24.1,
      inputLatencyMs: 24.1,
      controlPanel: true,
      asioFallback: `The ASIO driver "${drv}" could not be opened, so WASAPI (shared) is used for now. ASIO stays your choice and is tried again next time.`
    }
  }
}

/** Test-hooks-only measured round-trip row on top of an open device. */
export function previewMeasuredRow(state: DeviceState, measuredAt: string): MeasuredRoundTrip | null {
  if (state.state !== 'open' || !state.backend || !state.outputId) return null
  return {
    backend: state.backend,
    driver: state.outputId,
    bufferFrames: state.bufferFrames,
    sampleRate: state.sampleRate,
    samples: Math.round(state.sampleRate * 0.0112),
    measuredAt
  }
}

/** Keep the first matching pair start, else 0. */
export function selectedOutputPairStart(pairs: readonly { start: number }[], outStart: number): number {
  return pairs.some((x) => x.start === outStart) ? outStart : 0
}
