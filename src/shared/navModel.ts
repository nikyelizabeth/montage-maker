/**
 * Context-aware navigation (SH-2). Pure. Primary navigation = the destinations that are always reachable (Library, Convert,
 * Jobs, Browser) + the ones of the active workspace (Video / Music / Combined Studio) + user-pinned destinations. Destinations
 * of another workspace, or of a feature whose flag is off, are not drawn at all (video-only users see no DAW items); the ones
 * of another workspace that are available stay reachable through `overflow` (the header's menu), never lost.
 * Music destinations are registered now and hidden behind the `musicStudio` flag until the DAW releases ship them.
 */
import type { WorkspaceMode } from './workspaceMode'

export interface NavFlags {
  musicStudio: boolean
  /** Dev flag: the Live page (scenes and sources). Unset = dark. */
  liveStudio?: boolean
  /** Dev flag: the Image page (open a picture, export a new file). Unset = dark. */
  imageStudio?: boolean
}

export interface NavDest {
  id: string
  /** `universal`: reachable in every workspace. `context`: only in the workspaces listed. */
  kind: 'universal' | 'context'
  studios?: readonly WorkspaceMode[]
  /** Hidden while this flag is off. */
  flag?: keyof NavFlags
}

/** In tab order. The first six are today's tabs, in today's order. */
export const NAV_DESTS: readonly NavDest[] = [
  { id: 'montage', kind: 'context', studios: ['video', 'combined'] },
  { id: 'library', kind: 'universal' },
  { id: 'convert', kind: 'universal' },
  { id: 'split', kind: 'context', studios: ['video', 'combined'] },
  { id: 'jobs', kind: 'universal' },
  { id: 'documents', kind: 'universal' },
  { id: 'browser', kind: 'universal' },
  // DAW destinations (1.6.5 and later): registered, not drawn while the flag is off.
  { id: 'arrange', kind: 'context', studios: ['music', 'combined'], flag: 'musicStudio' },
  { id: 'pianoRoll', kind: 'context', studios: ['music', 'combined'], flag: 'musicStudio' },
  { id: 'musicMixer', kind: 'context', studios: ['music', 'combined'], flag: 'musicStudio' },
  // Live Studio (LIVE-scenes-sources-ui-finish): a page of every studio, drawn only while the dev flag is on.
  { id: 'live', kind: 'universal', flag: 'liveStudio' },
  // Image Studio (IMG-core): a page of every studio, drawn only while the dev flag is on.
  { id: 'image', kind: 'universal', flag: 'imageStudio' }
]

export interface NavInput {
  studio: WorkspaceMode
  flags: NavFlags
  /** Destinations the user pinned to the bar (any available one). */
  pinned?: readonly string[]
}

export interface NavResult {
  /** Drawn in the bar, in order. */
  tabs: string[]
  /** Available destinations of other workspaces that are not pinned: in the menu only. */
  overflow: string[]
}

const available = (d: NavDest, flags: NavFlags): boolean => !d.flag || flags[d.flag] === true

export function navFor(inp: NavInput): NavResult {
  const pinned = new Set(inp.pinned ?? [])
  const tabs: string[] = []
  const overflow: string[] = []
  for (const d of NAV_DESTS) {
    if (!available(d, inp.flags)) continue
    if (d.kind === 'universal' || d.studios?.includes(inp.studio) || pinned.has(d.id)) tabs.push(d.id)
    else overflow.push(d.id)
  }
  return { tabs, overflow }
}

/** Only ids from the registry may be pinned; duplicates and unknowns are dropped (a stored list is not trusted). */
export function parsePinned(v: unknown): string[] {
  if (!Array.isArray(v)) return []
  const ids = new Set(NAV_DESTS.map((d) => d.id))
  return [...new Set(v.filter((x): x is string => typeof x === 'string' && ids.has(x)))]
}
