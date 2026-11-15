import type { MenuItem } from './Menu'
import { FILTER_LABELS, type FilterName, type MediaItem, type RenderSettings } from '../../../shared/types'
import { displayTitle } from '../../../shared/titles'
import { patchSelectedMedia } from './MediaItemFields'
import { enqueuePlayer } from '../store/player'
import { openSourceMonitor } from '../store/sourceMonitor'
import type { Selection } from '../selection'

type Handlers = {
  play: (id: string) => void
}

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
