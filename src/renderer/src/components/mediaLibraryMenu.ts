import type { MenuItem } from './Menu'
import { FILTER_LABELS, type FilterName, type MediaItem, type RenderSettings } from '../../../shared/types'
import { displayTitle } from '../../../shared/titles'
import { markedRange } from '../../../shared/montage/sourceMarks'
import { createSubclip, withSubclips, type Subclip } from '../../../shared/montage/subclip'
import { OPS_VERSION, type Batch } from '../../../shared/oplayer/types'
import { patchSelectedMedia } from './MediaItemFields'
import { enqueuePlayer } from '../store/player'
import { openSourceMonitor } from '../store/sourceMonitor'
import { applyOps } from '../store/ops'
import { librarySnapshot } from '../store/library'
import type { Selection } from '../selection'

type Handlers = {
  play: (id: string) => void
}

/** Right-click identity for "Apply detected shots…" (label may be translated). */
const applyScenesRows = new WeakSet<MenuItem>()
const applyScenesRow = (item: MenuItem): MenuItem => (applyScenesRows.add(item), item)
export const isApplyScenesRow = (item: MenuItem): boolean => applyScenesRows.has(item)

/** Scene-cut times for a project media item from the Library snapshot (NF-3; never full analysis). */
export function sceneCutsForMedia(m: MediaItem): number[] | null {
  const id = m.assetId
  if (!id) return null
  const cuts = librarySnapshot()?.assets.find((a) => a.id === id)?.sceneCuts
  return cuts?.length ? cuts : null
}

/** One undoable `scenes.apply` batch (subclips + markers). */
export function applyDetectedScenesBatch(mediaId: string, cuts: number[]): Batch {
  return {
    v: OPS_VERSION,
    label: 'Apply scenes',
    ops: [
      {
        id: 'o0',
        op: 'scenes.apply',
        args: { mediaId, mode: 'both', cuts: cuts.map((t) => String(t)) }
      }
    ]
  }
}

/** The "Create subclip from In/Out" row, recognised by identity (not its label, which may be translated). */
const subclipRows = new WeakSet<MenuItem>()
const subclipRow = (item: MenuItem): MenuItem => (subclipRows.add(item), item)
export const isSubclipRow = (item: MenuItem): boolean => subclipRows.has(item)

/** Right-click and the card's ⋯ button: panels, filter, length, remove. */
export function buildMediaLibraryMenuItems(
  ids: string[],
  media: MediaItem[],
  settings: RenderSettings,
  n: number,
  onAddToPanel: ((ids: string[], panel: number) => void) | undefined,
  onChange: (fn: (m: MediaItem[]) => MediaItem[]) => void,
  selection: Selection,
  handlers: Handlers,
  setDupNote: (note: string | null) => void
): MenuItem[] {
  const set = new Set(ids)
  const chosen = media.filter((m) => set.has(m.id))
  const many = ids.length > 1
  const who = many ? `these ${ids.length.toLocaleString()} items` : 'this item'
  const common = chosen.length && chosen.every((m) => m.filter === chosen[0].filter) ? chosen[0].filter : null
  const panels: MenuItem[] =
    onAddToPanel && !settings.autoLayout?.enabled
      ? Array.from({ length: n }, (_, i) => ({
          label: `Add to panel ${i + 1}…`,
          title: `Give ${who} to panel ${i + 1}; you choose whether the panel is rebuilt now`,
          onSelect: () => onAddToPanel(ids, i)
        }))
      : [{ label: 'Add to panel…', disabled: true, title: 'Automatic layouts share all media between their panels' }]
  const filters: MenuItem[] = [
    { label: 'Global (montage filter)', radio: true, checked: common === 'inherit', onSelect: () => patchSelectedMedia(ids, 'Change filter', { filter: 'inherit' }) },
    ...(Object.keys(FILTER_LABELS) as FilterName[]).map((f) => ({
      label: FILTER_LABELS[f],
      radio: true,
      checked: common === f,
      onSelect: () => patchSelectedMedia(ids, 'Change filter', { filter: f })
    }))
  ]
  const natural = !many && chosen[0]?.naturalDuration != null ? chosen[0].naturalDuration : null
  return [
    {
      label: 'Play in media player',
      disabled: many || !chosen[0] || !!chosen[0].missing,
      title: many ? 'Select one item to play it' : 'Play or view this item in the media player (also: double-click)',
      onSelect: () => chosen[0] && handlers.play(chosen[0].id)
    },
    {
      label: 'Open in source monitor',
      disabled: many || !chosen[0] || !!chosen[0].missing,
      title: many ? 'Select one item to open it' : 'Open this item in the source monitor to set in/out marks (also: Alt+double-click)',
      onSelect: () => chosen[0] && openSourceMonitor(chosen[0].id)
    },
    subclipRow({
      label: 'Create subclip from In/Out',
      disabled: many || !chosen[0] || !markedRange(chosen[0].marks, chosen[0].naturalDuration),
      title: many
        ? 'Select one item'
        : markedRange(chosen[0]?.marks, chosen[0]?.naturalDuration ?? null)
          ? 'Save the marked In/Out as a named subclip (same source file, non-destructive)'
          : 'Set In and Out in the source monitor first (I / O)',
      onSelect: () => {
        const m = chosen[0]
        if (!m) return
        const range = markedRange(m.marks, m.naturalDuration)
        if (!range) return
        const r = createSubclip(m.subclips as Subclip[] | undefined, { name: displayTitle(m), in: range.start, out: range.end }, m.naturalDuration)
        if (!r.ok) {
          setDupNote(r.error)
          return
        }
        onChange((list) => list.map((x) => (x.id === m.id ? withSubclips(x, r.list) : x)))
        setDupNote(`Subclip “${r.created.name}” created.`)
      }
    }),
    applyScenesRow({
      label: 'Apply detected shots…',
      disabled: many || !chosen[0] || !sceneCutsForMedia(chosen[0]!),
      title: many
        ? 'Select one item'
        : sceneCutsForMedia(chosen[0]!)
          ? 'Turn Library scene cuts into subclips and timeline markers (one undo; source file unchanged)'
          : 'Run scene detect on this Library item first',
      onSelect: () => {
        const m = chosen[0]
        if (!m) return
        const cuts = sceneCutsForMedia(m)
        if (!cuts) {
          setDupNote('No scene cuts on this Library item yet.')
          return
        }
        void applyOps(applyDetectedScenesBatch(m.id, cuts), 'user').then((r) => {
          setDupNote(r.ok ? 'Applied detected shots (subclips + markers).' : (r.error ?? 'Could not apply scenes.'))
        })
      }
    }),
    ...(['next', 'end'] as const).map((where) => ({
      label: where === 'next' ? 'Play next' : 'Add to player queue',
      disabled: !chosen.some((m) => !m.missing),
      title: where === 'next' ? 'Play after the current item in the media player' : 'Add to the end of the media player’s queue',
      onSelect: () => void enqueuePlayer(chosen.filter((m) => !m.missing).map((m) => ({ path: m.path, title: displayTitle(m) })), where).then(setDupNote)
    })),
    { label: '', separator: true },
    ...panels,
    { label: '', separator: true },
    { label: many ? 'Filter for selected…' : 'Filter…', title: `Colour filter for ${who} only; 'global' follows the montage's filter settings`, items: filters },
    {
      label: 'Use natural length',
      disabled: natural == null,
      title: natural == null ? 'Only a single GIF or video has a natural length' : "Set this item's length to the clip's own full length",
      onSelect: () => natural != null && patchSelectedMedia(ids, 'Change length', { durationOverride: Number(natural.toFixed(2)) })
    },
    { label: 'Reset length', title: `Use the panel or montage length for ${who}`, onSelect: () => patchSelectedMedia(ids, 'Change length', { durationOverride: null }) },
    { label: '', separator: true },
    {
      label: many ? `Remove ${ids.length.toLocaleString()} from project` : 'Remove from project',
      title: 'Remove from this project (the files themselves are kept)',
      onSelect: () => {
        onChange((list) => list.filter((m) => !set.has(m.id)))
        selection.clear()
      }
    }
  ]
}
