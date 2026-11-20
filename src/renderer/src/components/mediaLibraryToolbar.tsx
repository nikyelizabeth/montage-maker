import type { MenuItem } from './Menu'
import { Button } from '../ui/Button'
import { InfoTip } from './InfoTip'
import { GENERATOR_PRESETS, insertGeneratorAtPlayhead } from '../store/generators'
import { useState } from 'react'

export function MediaLibraryImportToolbar({
  recursive,
  moreOpen,
  onFromLibrary,
  onToggleMore,
  onRecursive,
  addFiles,
  addFolder
}: {
  recursive: boolean
  moreOpen: boolean
  onFromLibrary?: () => void
  onToggleMore: () => void
  onRecursive: (v: boolean) => void
  addFiles: () => void
  addFolder: () => void
}): React.JSX.Element {
  return (
    <div className="tool-group" role="group" aria-label="Import">
      <span className="tool-label">Import</span>
      <button aria-label="Add files" title="Choose photos, GIFs and videos to add to the end of this project's media" onClick={addFiles}>
        <span className="ico" aria-hidden="true">＋</span>
        <span className="lbl">Add files</span>
      </button>
      <button
        aria-label="Add folder"
        title={`Add every photo, GIF and video in a folder${recursive ? ', including its subfolders' : ' (not its subfolders)'}`}
        onClick={addFolder}
      >
        <span className="ico" aria-hidden="true">▤</span>
        <span className="lbl">Add folder</span>
      </button>
      {onFromLibrary && (
        <button aria-label="From Library" title="Pick photos, GIFs and videos kept in the Library (their Library titles show unless you rename them here)" onClick={onFromLibrary}>
          <span className="ico" aria-hidden="true">◫</span>
          <span className="lbl">From Library…</span>
        </button>
      )}
      <Button kind="ghost" className="more-toggle" aria-expanded={moreOpen} aria-label="More library tools" title="More: subfolders, randomize, remove duplicates, sort, group and view" onClick={onToggleMore}>
        More {moreOpen ? '▴' : '▾'}
      </Button>
      <label className="check small more-only" title="When adding or dropping a folder, also add the files inside its subfolders">
        <input type="checkbox" checked={recursive} onChange={(e) => onRecursive(e.target.checked)} />
        subfolders
      </label>
    </div>
  )
}

/** Library › Generators: place built-in mattes / bars / countdown (no media file). */
export function MediaLibraryGeneratorsToolbar(): React.JSX.Element {
  const [note, setNote] = useState<string | null>(null)
  return (
    <div className="tool-group" role="group" aria-label="Generators">
      <span className="tool-label">Generators</span>
      <InfoTip topic="Generators">
        Each button places a clip on the timeline at the playhead. There is no media file: the picture (and the tone of bars and countdown) is generated.
      </InfoTip>
      {GENERATOR_PRESETS.map((p) => (
        <Button key={p.id} title={`Place at the playhead (${p.seconds}s)`} onClick={() => setNote(insertGeneratorAtPlayhead(p.generator, p.seconds))}>
          {p.label}
        </Button>
      ))}
      {note && (
        <span className="muted small" role="status">
          {note}
        </span>
      )}
    </div>
  )
}

export function MediaLibraryManageToolbar({
  mediaCount,
  selectionCount,
  onShuffle,
  onDuplicates,
  onRemove
}: {
  mediaCount: number
  selectionCount: number
  onShuffle: () => void
  onDuplicates: () => void
  onRemove: () => void
}): React.JSX.Element {
  let clearTitle = 'Remove every item from this project (the files themselves are kept)'
  if (mediaCount === 0) clearTitle = 'No media to remove'
  else if (selectionCount) clearTitle = 'Remove the selected items from this project (the files themselves are kept)'
  return (
    <div className="tool-group more-only" role="group" aria-label="Manage">
      <span className="tool-label">Manage</span>
      <button disabled={mediaCount < 2} title={mediaCount < 2 ? 'Add at least two items to shuffle' : 'Shuffle the order of all items in this project (can be undone)'} onClick={onShuffle}>
        🔀 Randomize
      </button>
      <button
        disabled={mediaCount < 2}
        title={mediaCount < 2 ? 'Add at least two items to look for duplicates' : 'Find entries that are the same file or have identical content and merge them (your files are kept; can be undone)'}
        onClick={onDuplicates}
      >
        Remove duplicates…
      </button>
      <button disabled={mediaCount === 0} title={clearTitle} onClick={onRemove}>
        {selectionCount ? `Remove ${selectionCount.toLocaleString()}` : 'Clear'}
      </button>
    </div>
  )
}

export function recentProjectMenuItems(recent: string[], recentCovers: Record<string, string | undefined>, openRecent: (f: string) => void): MenuItem[] {
  if (!recent.length) return [{ label: 'No recent projects', disabled: true }]
  return recent.map((f) => ({ label: f.split(/[\\/]/).pop()!, title: f, picture: recentCovers[f], onSelect: () => openRecent(f) }))
}
