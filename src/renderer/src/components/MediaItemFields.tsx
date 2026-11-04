import { useMemo } from 'react'
import { commonValue, patchMedia, type MediaItemPatch } from '../../../shared/mediaPatch'
import { displayTitle } from '../../../shared/titles'
import { formatTime } from '../../../shared/timeline'
import { FILTER_LABELS, type FilterName } from '../../../shared/types'
import { useLibrarySelectionIds } from '../store/librarySelection'
import * as projectStore from '../store/project'
import { editMedia } from '../store/renderEdits'

/** Applies a per-item setting to the given media ids as one undoable edit. */
export function patchSelectedMedia(ids: readonly string[], label: string, patch: MediaItemPatch): void {
  const set = new Set(ids)
  editMedia(label, (list) => patchMedia(list, set, patch), { coalesce: `media:${label}:${[...set].join(',')}` })
}

/**
 * Inspector "Media item" (UI-3): the per-item filter and length that used to sit on every Library card. Edits the items
 * selected in the Library (one or several); the same `filter` and `durationOverride` fields as before.
 */
export function MediaItemFields(): React.JSX.Element {
  const ids = useLibrarySelectionIds()
  const { project } = projectStore.useProjectState()
  const items = useMemo(() => {
    const set = new Set(ids)
    return project.media.filter((m) => set.has(m.id))
  }, [ids, project.media])
  if (!items.length) return <p className="muted">Select photos, GIFs or videos in the Media list to set their length and colour filter here.</p>
  const one = items.length === 1 ? items[0] : null
  const filter = commonValue(items, 'filter')
  const dur = commonValue(items, 'durationOverride')
  const target = items.map((m) => m.id)
  return (
    <div className="settings media-item-fields">
      <p>
        <strong>{one ? displayTitle(one) : `${items.length.toLocaleString()} items selected`}</strong>
        {one && <span className="muted small"> · {one.kind === 'image' ? 'photo' : one.kind}</span>}
      </p>
      <label title="Colour filter for the selected item(s) only, in the preview and export; 'global' follows the montage's filter settings">
        Filter{' '}
        <select
          aria-label="Filter"
          value={filter === 'mixed' || filter === undefined ? '' : filter}
          onChange={(e) => e.target.value !== '' && patchSelectedMedia(target, 'Change filter', { filter: e.target.value as FilterName | 'inherit' })}
        >
          {filter === 'mixed' && <option value="">Mixed</option>}
          <option value="inherit">Filter: global</option>
          {(Object.keys(FILTER_LABELS) as FilterName[]).map((f) => (
            <option key={f} value={f}>
              {FILTER_LABELS[f]}
            </option>
          ))}
        </select>
      </label>
      <label title="Seconds each selected item stays on screen (0.1 or more). Leave blank to use the panel or montage setting.">
        Length (s){' '}
        <input
          type="number"
          min={0.1}
          step={0.5}
          aria-label="Length in seconds"
          placeholder={dur === 'mixed' ? 'mixed' : 'default'}
          value={dur === 'mixed' || dur == null ? '' : dur}
          onChange={(e) => patchSelectedMedia(target, 'Change length', { durationOverride: e.target.value === '' ? null : Math.max(0.1, Number(e.target.value)) })}
        />
      </label>
      {one?.naturalDuration != null && (
        <button
          title="Set this item's length to the clip's own full length"
          onClick={() => patchSelectedMedia(target, 'Change length', { durationOverride: Number(one.naturalDuration!.toFixed(2)) })}
        >
          Use natural length ({formatTime(one.naturalDuration)})
        </button>
      )}
    </div>
  )
}
