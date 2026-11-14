/**
 * Memory locations and markers: pure list helpers for the Music Studio panel.
 * Data lives on `MusicSection.markers` (`kind: 'memory' | 'marker'`); this module never mutates the project.
 */
import type { MarkerKind, MusicCommand, MusicMarker } from './model'

export type LocationFilter = 'all' | 'memory' | 'marker'

/** Markers matching the filter, sorted by sample position. */
export function filterLocations(markers: readonly MusicMarker[], filter: LocationFilter): MusicMarker[] {
  const list = markers.filter((m) => {
    const kind: MarkerKind = m.kind === 'memory' ? 'memory' : 'marker'
    if (filter === 'all') return true
    return kind === filter
  })
  return [...list].sort((a, b) => a.sample - b.sample || a.name.localeCompare(b.name))
}

/** Smallest free "Memory n" name among existing markers. */
export function nextMemoryName(markers: readonly MusicMarker[]): string {
  const used = new Set(markers.map((m) => m.name))
  let n = 1
  while (used.has(`Memory ${n}`)) n += 1
  return `Memory ${n}`
}

/** Sample position of a location, or null when missing. */
export function recallLocationSample(markers: readonly MusicMarker[], id: string): number | null {
  const m = markers.find((x) => x.id === id)
  return m ? m.sample : null
}

/** One undoable command: add a memory location at `sample`. */
export function addMemoryLocationCommand(id: string, sample: number, name: string): MusicCommand {
  return { op: 'addMarker', id, sample: Math.max(0, Math.round(sample)), name, kind: 'memory' }
}
