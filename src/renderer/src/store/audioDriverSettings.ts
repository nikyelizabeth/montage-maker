import { normalizeRoundTrips, type MeasuredRoundTrip } from '../../../shared/audioRoundTrip'

/**
 * DAW-ASIO2 (docs/spec/2026-11-09-asio-integration.md §7): opens the open ASIO driver's own settings window through main.
 * Model layer, so the Audio Device Setup view does not call IPC directly. Main refuses it while a take is open or when the
 * open device is not ASIO; the reply carries the re-read device state.
 */
export const openAsioDriverSettings = (): Promise<unknown> => window.api.audio.controlPanel()

/** DAW-MC2b "Processing threads": { value: 'auto' | 0..15, logicalCores, active } (active = workers the running engine uses). */
export const loadEngineWorkers = (): Promise<unknown> => window.api.audio.engineWorkersGet()
/** Saves the setting; the service applies it at the next device open. */
export const saveEngineWorkers = (value: 'auto' | number): Promise<unknown> => window.api.audio.engineWorkersSet(value)
/** R12b "Sampler memory": { budgetMb } (MiB); applies the next time the audio engine starts. */
export const loadSampleStreamBudget = (): Promise<unknown> => window.api.audio.sampleStreamGet()
export const saveSampleStreamBudget = (budgetMb: number): Promise<unknown> => window.api.audio.sampleStreamSet(budgetMb)

const roundTripListeners = new Set<() => void>()

/** DAW-ASIO2d: called after a measurement so open views (the Record panel) re-read the stored round trip. Returns an unsubscribe. */
export function onRoundTripChanged(cb: () => void): () => void {
  roundTripListeners.add(cb)
  return () => { roundTripListeners.delete(cb) }
}

/** DAW-ASIO2c §5: "Measure round trip…" (main refuses it during a take; the reply carries the stored measurement). */
export async function measureRoundTrip(inputChannel = 1): Promise<unknown> {
  const r = await window.api.audio.measureRoundTrip(inputChannel)
  for (const cb of [...roundTripListeners]) cb()
  return r
}

/** DAW-ASIO2d: the stored measurement in a `audio:measuredRoundTrip` reply, or undefined (no row, no open device, bad reply). */
export function measuredFromReply(raw: unknown): MeasuredRoundTrip | undefined {
  if (!raw || typeof raw !== 'object' || (raw as { ok?: unknown }).ok !== true) return undefined
  return normalizeRoundTrips([(raw as { value?: unknown }).value])[0]
}

/** DAW-ASIO2d: the stored round trip for the open backend + driver + buffer + rate (looked up in main), or undefined. */
export const measuredRoundTripNow = async (): Promise<MeasuredRoundTrip | undefined> =>
  measuredFromReply(await window.api.audio.measuredRoundTrip().catch(() => null))

/**
 * DAW-ASIO2d: keeps a view told about the stored round trip for the open setup. Reads it now, again whenever the device state
 * changes (open / close / buffer or rate switch) and after a measurement. Older replies never overwrite newer ones.
 */
export function watchMeasuredRoundTrip(cb: (m: MeasuredRoundTrip | undefined) => void): () => void {
  let seq = 0, alive = true
  const read = (): void => {
    const mine = ++seq
    void measuredRoundTripNow().then((m) => { if (alive && mine === seq) cb(m) })
  }
  read()
  const offState = window.api.audio.onState(read)
  const offMeasure = onRoundTripChanged(read)
  return () => { alive = false; offState(); offMeasure() }
}
