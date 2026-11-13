/**
 * DAW-G2: multi-output instruments. A hosted plugin instrument with several output buses plays bus 0 on its own track; each
 * extra bus the user activates plays on a linked AUX channel (`MusicTrack.instrumentOutput`), with its own fader, pan,
 * inserts, sends and output. Pure: no Node, Electron or React imports.
 *
 * - `linkedOutputs` lists the active outputs of an instrument track (the channels whose link points at it).
 * - `setOutputsCommand` builds ONE undo step that activates/deactivates outputs: new aux channels named after the track and
 *   the bus ("Keys Output 2") linked to their bus, or the linked channels removed. An aux channel never holds clips, so
 *   deactivating never deletes recorded audio; sends other tracks made into it are dropped with it (same as removing an aux).
 * - `wireOutputs` / `slotOutputs` are what main sends to the audio service (instrumentPrepare/renderOffline `outputs`,
 *   pluginSlotAdd `outputs`, protocol 21).
 */
import { MAX_INSTRUMENT_OUTPUT_BUS, type MusicCommand, type MusicSection } from './model'

export interface LinkedOutput { bus: number; trackId: string; name: string }

/** Output buses a plugin offers (largest layout from its scan record), capped at main + 7; 1 = single-output. */
export function availableOutputBuses(layouts: ReadonlyArray<{ outputs: readonly number[] }> | undefined): number {
  let n = 1
  for (const l of layouts ?? []) n = Math.max(n, l.outputs.length)
  return Math.min(n, MAX_INSTRUMENT_OUTPUT_BUS + 1)
}

/** Display name of output bus `bus` (0-based: the main bus is "Output 1"). */
export const outputBusName = (bus: number): string => `Output ${bus + 1}`

/** The aux channels linked to `trackId`'s instrument, by bus (only channels that still are aux tracks). */
export function linkedOutputs(section: MusicSection | null | undefined, trackId: string): LinkedOutput[] {
  const out: LinkedOutput[] = []
  for (const t of section?.tracks ?? []) {
    const o = t.instrumentOutput
    if (t.type === 'aux' && o && o.track === trackId) out.push({ bus: o.bus, trackId: t.id, name: t.name })
  }
  return out.sort((a, b) => a.bus - b.bus)
}

/**
 * One batch that makes exactly `buses` (1..7) the active extra outputs of `trackId`: missing ones get a new linked aux
 * channel (`newId()` per channel), the others' channels are removed. Null when nothing changes or the track is unknown.
 */
export function setOutputsCommand(section: MusicSection, trackId: string, buses: readonly number[], newId: () => string): MusicCommand | null {
  const track = section.tracks.find((t) => t.id === trackId)
  if (!track) return null
  const want = new Set(buses.filter((b) => Number.isInteger(b) && b >= 1 && b <= MAX_INSTRUMENT_OUTPUT_BUS))
  const have = linkedOutputs(section, trackId)
  const commands: MusicCommand[] = []
  for (const l of have) if (!want.has(l.bus)) commands.push({ op: 'removeTrack', id: l.trackId })
  for (const bus of [...want].sort((a, b) => a - b)) {
    if (have.some((l) => l.bus === bus)) continue
    const id = newId()
    commands.push({ op: 'addTrack', id, name: `${track.name} ${outputBusName(bus)}`.slice(0, 200), type: 'aux' })
    commands.push({ op: 'setInstrumentOutput', id, output: { track: trackId, bus } })
  }
  if (commands.length === 0) return null
  const adding = commands.some((c) => c.op === 'addTrack')
  const removing = commands.some((c) => c.op === 'removeTrack')
  return { op: 'batch', label: adding && removing ? 'Change instrument outputs' : adding ? 'Activate outputs' : 'Deactivate outputs', commands }
}

/** Protocol 21 instrument track `outputs` (graph track ids of the linked channels); undefined when none. */
export function wireOutputs(section: MusicSection | null | undefined, trackId: string): Array<{ id: string; bus: number }> | undefined {
  const l = linkedOutputs(section, trackId)
  return l.length > 0 ? l.map((o) => ({ id: o.trackId, bus: o.bus })) : undefined
}

/** Protocol 21 instrument slot `outputs`: 1 + the highest linked bus (undefined = 1, field omitted for older services). */
export function slotOutputs(section: MusicSection | null | undefined, trackId: string): number | undefined {
  const l = linkedOutputs(section, trackId)
  return l.length > 0 ? 1 + Math.max(...l.map((o) => o.bus)) : undefined
}
