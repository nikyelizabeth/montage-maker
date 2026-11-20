import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { EMPTY_FILTER, type LibraryFilter } from '../../../shared/filter'
import { formatTime, itemDuration } from '../../../shared/timeline'
import { useMediaTabRequest } from '../store/panelMenu'
import { clearReveal, useRevealRequest } from '../store/revealRequest'
import { setLibraryCount } from '../store/inspectorKind'
import { FILTER_LABELS, type FilterName, type MediaItem, type RenderSettings, type ScanProgress } from '../../../shared/types'
import { displayTitle, titleTip } from '../../../shared/titles'
import type { Arrangement } from '../../../shared/montage/model'
import {
  buildUsage,
  defaultDesc,
  DEFAULT_MEDIA_ORDER,
  flattenMedia,
  MEDIA_GROUP_KEYS,
  MEDIA_SORT_KEYS,
  type LibInfo,
  type MediaGroupKey,
  type MediaOrderPrefs,
  type MediaSortKey
} from '../../../shared/mediaOrder'
import { useSelection } from '../selection'
import { useLibrary } from '../store/library'
import { endDrag, startDrag } from '../store/dragPayload'
import { useLibraryTitles } from '../store/library'
import { setLibrarySelection } from '../store/librarySelection'
import { isProtectedPath } from '../../../shared/library'
import { DEFAULT_VIEW_PREFS, MEDIA_VIEWS, normalizeViewPrefs, SIZE_MAX, SIZE_MIN, VIEW_DEFAULT_SIZE, viewMetrics, type MediaView, type MediaViewPrefs } from '../../../shared/mediaPatch'
import { patchSelectedMedia } from './MediaItemFields'
import { renameMedia } from '../store/titles'
import { moveItem } from '../util'
import { enqueuePlayer, playFromList } from '../store/player'
import { openSourceMonitor } from '../store/sourceMonitor'
import { markedRange } from '../../../shared/montage/sourceMarks'
import { createSubclip, removeSubclip, subclipTrim, withSubclips, type Subclip } from '../../../shared/montage/subclip'
import { rangeTarget } from '../../../shared/montage/edit'
import { addTrimmedClip } from '../store/clipEdits'
import { activePreview } from '../preview/active'
import { registerCommands, runCommand } from '../store/commands'
import { ContextMenu } from './ContextMenu'
import type { MenuItem } from './Menu'
import * as projectStore from '../store/project'
import { FilterBar } from './FilterBar'
import { MediaDuplicatesDialog } from './MediaDuplicatesDialog'
import { Button } from '../ui/Button'
import { Thumb } from './Thumb'
import { TitleEdit } from './TitleEdit'
import { VirtualGrid } from './VirtualGrid'
import { buildMediaLibraryMenuItems } from './mediaLibraryMenu'
import { filterMediaLibraryVisible } from './mediaLibraryVisible'
import { MediaLibraryGeneratorsToolbar, MediaLibraryImportToolbar, MediaLibraryManageToolbar } from './mediaLibraryToolbar'

type Updater = (fn: (m: MediaItem[]) => MediaItem[]) => void

interface Props {
  media: MediaItem[]
  settings: RenderSettings
  scan: ScanProgress | null
  onCancelScan: () => void
  onChange: Updater
  onImport: (paths: string[], recursive?: boolean) => void
  onShuffle: () => void
  onAssign: (ids: string[]) => void
  onRelink: (ids: string[]) => void
  onFromLibrary?: () => void
  /** "Add to panel N…" from the right-click menu (fixed layouts). */
  onAddToPanel?: (ids: string[], panel: number) => void
  /** For "where it is used" and scene/panel grouping. */
  arrangement?: Arrangement
  /** Saved sort/group choice; without it the choice lasts for this window only. */
  orderPrefs?: MediaOrderPrefs
  onOrderPrefs?: (p: MediaOrderPrefs) => void
}

type Tab = 'all' | 'shared' | number

const SORT_LABELS: Record<MediaSortKey, string> = {
  name: 'Name',
  added: 'Date added (project order)',
  created: 'Date created',
  duration: 'Duration',
  size: 'File size',
  type: 'Type',
  resolution: 'Resolution',
  favorite: 'Favorites first',
  recent: 'Recently used'
}
const GROUP_LABELS: Record<MediaGroupKey, string> = {
  none: 'No grouping',
  panel: 'Panel',
  scene: 'Scene',
  assignment: 'Assigned / unassigned',
  type: 'Type',
  collection: 'Collection',
  folder: 'Library folder',
  tag: 'Tag',
  favorite: 'Favorites'
}

const VIEW_LABELS: Record<MediaView, string> = { comfortable: 'Comfortable', compact: 'Compact', detailed: 'Detailed', list: 'List' }
const VIEW_KEY = 'mm.mediaView'

/** View and card size are remembered for this window only (sessionStorage), never in the project file. */
function loadViewPrefs(): MediaViewPrefs {
  try {
    const raw = window.sessionStorage.getItem(VIEW_KEY)
    return raw ? normalizeViewPrefs(JSON.parse(raw)) : DEFAULT_VIEW_PREFS
  } catch {
    return DEFAULT_VIEW_PREFS
  }
}

export function ScanStatus({ scan, onCancel }: { scan: ScanProgress; onCancel: () => void }): React.JSX.Element {
  return (
    <div className="busy row">
      <span>
        Reading media… {scan.probed.toLocaleString()} of {scan.found.toLocaleString()} files
        {scan.cached ? ` (${scan.cached.toLocaleString()} from cache)` : ''} · {scan.added.toLocaleString()} added
        {scan.skipped ? ` · ${scan.skipped.toLocaleString()} skipped` : ''}
      </span>
      <button className="link" title="Stop reading files; items already added stay in the project" onClick={onCancel}>
        cancel
      </button>
    </div>
  )
}

export function MediaLibrary({ media, settings, scan, onCancelScan, onChange, onImport, onShuffle, onAssign, onRelink, onFromLibrary, onAddToPanel, arrangement, orderPrefs, onOrderPrefs }: Props): React.JSX.Element {
  const [dragId, setDragId] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; ids: string[] } | null>(null)
  const [dropActive, setDropActive] = useState(false)
  const [tab, setTab] = useState<Tab>('all')
  const [filter, setFilter] = useState<LibraryFilter>(EMPTY_FILTER)
  const [recursive, setRecursive] = useState(true)
  // Advanced's narrow Library keeps the secondary tools (Manage, sort, group, view) behind "More"; other windows show them all (CSS).
  const [moreOpen, setMoreOpen] = useState(false)
  const [dupOpen, setDupOpen] = useState(false)
  const [dupNote, setDupNote] = useState<string | null>(null)
  // The merge notice describes the list as the merge left it: any later change of the list (Undo/Redo, another project) clears it.
  const dupBase = useRef(0)
  useEffect(() => {
    if (dupNote) dupBase.current = media.length
  }, [dupNote]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (dupNote && media.length !== dupBase.current) setDupNote(null)
  }, [media]) // eslint-disable-line react-hooks/exhaustive-deps
  // Automatic layouts don't use panel assignments, so the panel tabs only appear for fixed layouts.
  const n = settings.autoLayout?.enabled ? 1 : settings.layout

  const { indexOf, counts, panelCounts, sharedCount, missingIds } = useMemo(() => {
    const indexOf = new Map<string, number>()
    const counts = { image: 0, gif: 0, video: 0 }
    const panelCounts = new Array(n).fill(0)
    let sharedCount = 0
    const missingIds: string[] = []
    media.forEach((m, i) => {
      indexOf.set(m.id, i)
      counts[m.kind]++
      let shared = true
      for (const p of m.panels) if (p < n) {
        panelCounts[p]++
        shared = false
      }
      if (shared) sharedCount++
      if (m.missing) missingIds.push(m.id)
    })
    return { indexOf, counts, panelCounts, sharedCount, missingIds }
  }, [media, n])

  const visible = useMemo(() => filterMediaLibraryVisible(media, tab, n, filter), [media, tab, n, filter])

  // Sort / group (view only: the project's media order is untouched). Prefs are saved by the editor window;
  // a window without that hook (the pop-out) keeps them for its own lifetime.
  const [localOrder, setLocalOrder] = useState<MediaOrderPrefs>(DEFAULT_MEDIA_ORDER)
  const order = orderPrefs ?? localOrder
  const setOrder = (p: MediaOrderPrefs): void => (onOrderPrefs ? onOrderPrefs(p) : setLocalOrder(p))
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set())
  const [showUsage, setShowUsage] = useState(false)
  const lib = useLibrary()
  const libLookup = useMemo(() => {
    const assets = new Map<string, LibInfo>()
    const folders = new Map<string, string>()
    const cols = new Map<string, string>()
    if (lib) {
      const used = new Map(lib.recent.map((r) => [r.assetId, Date.parse(r.at)]))
      const colsOf = new Map<string, string[]>()
      for (const c of lib.collections) {
        cols.set(c.id, c.name)
        for (const a of c.assetIds) (colsOf.get(a) ?? colsOf.set(a, []).get(a)!).push(c.id)
      }
      for (const f of lib.folders) folders.set(f.id, f.name)
      for (const a of lib.assets) {
        const cm = a.captureDate ? Date.parse(a.captureDate) : NaN
        const um = used.get(a.id)
        assets.set(a.id, {
          favorite: a.favorite,
          tags: a.tags,
          folderId: a.folderId,
          createdMs: Number.isFinite(cm) ? cm : a.mtimeMs,
          collectionIds: colsOf.get(a.id),
          ...(um !== undefined && Number.isFinite(um) ? { lastUsedMs: um } : {})
        })
      }
    }
    return { assets, folders, cols }
  }, [lib])
  const usage = useMemo(() => buildUsage(arrangement), [arrangement])
  const rows = useMemo(
    () =>
      flattenMedia({
        items: visible,
        prefs: order,
        usage,
        lib: (id) => libLookup.assets.get(id),
        folderName: (id) => libLookup.folders.get(id) ?? 'Folder',
        collectionName: (id) => libLookup.cols.get(id) ?? 'Collection',
        collapsed: folded
      }),
    [visible, order, usage, libLookup, folded]
  )
  const byId = useMemo(() => new Map(visible.map((m) => [m.id, m])), [visible])
  // Selection ranges follow what is on screen (unique items, in row order).
  const shown = useMemo(() => {
    const seen = new Set<string>()
    const out: MediaItem[] = []
    for (const r of rows) {
      if (r.kind !== 'item' || seen.has(r.id)) continue
      seen.add(r.id)
      const m = byId.get(r.id)
      if (m) out.push(m)
    }
    return out
  }, [rows, byId])
  const usageText = (id: string): string | undefined => {
    if (!showUsage) return undefined
    const sc = usage.scenes.get(id) ?? []
    const ps = usage.panels.get(id) ?? []
    if (!sc.length) return 'Not used in the montage'
    const names = sc.slice(0, 3).map((s) => `Scene ${(usage.sceneOrder.get(s) ?? 0) + 1}`)
    return `${names.join(', ')}${sc.length > 3 ? ` +${sc.length - 3}` : ''} · ${ps.map((p) => `P${p + 1}`).join(' ')}`
  }

  const selection = useSelection(shown)

  // "Show in Project Media" from the media player: select the item (clearing the tab and filter if they hide it) and scroll to it.
  const revealReq = useRevealRequest('project')
  const revealed = useRef(0)
  const revealReset = useRef(0)
  const revealKey = revealReq ? (rows.find((r) => r.kind === 'item' && r.id === revealReq.id) as { rowKey: string } | undefined)?.rowKey : undefined
  useEffect(() => {
    if (!revealReq || revealReq.n === revealed.current) return
    if (shown.some((m) => m.id === revealReq.id)) {
      revealed.current = revealReq.n
      selection.set([revealReq.id])
    } else if (revealReset.current !== revealReq.n && media.some((m) => m.id === revealReq.id)) {
      revealReset.current = revealReq.n
      setTab('all')
      setFilter(EMPTY_FILTER)
    }
  }, [revealReq, shown]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (revealReq) clearReveal(revealReq) }, [revealReq])

  // The Inspector shows "Library item" while items are selected here (docked Library only; a pop-out Library has no editor link).
  useEffect(() => setLibraryCount(selection.count), [selection.count])
  // The Inspector's "Media item" section edits these items (same window only).
  const selectedIds = selection.ids()
  const selKey = selectedIds.join('|')
  useEffect(() => setLibrarySelection(selectedIds), [selKey]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => setLibrarySelection([]), [])

  const [viewPrefs, setViewPrefsState] = useState<MediaViewPrefs>(loadViewPrefs)
  const setViewPrefs = (p: MediaViewPrefs): void => {
    setViewPrefsState(p)
    try {
      window.sessionStorage.setItem(VIEW_KEY, JSON.stringify(p))
    } catch {
      /* a window without storage keeps the choice until it closes */
    }
  }
  const metrics = viewMetrics(viewPrefs, showUsage)

  useEffect(() => {
    if (typeof tab === 'number' && tab >= n) setTab('all')
  }, [tab, n])
  // "Show this panel's media in the Library" (panel menu): the list switches to that panel's tab.
  const tabReq = useMediaTabRequest()
  const seenTab = useRef(tabReq?.n ?? 0)
  useEffect(() => {
    if (!tabReq || tabReq.n === seenTab.current) return
    seenTab.current = tabReq.n
    if (tabReq.panel < n) setTab(tabReq.panel)
  }, [tabReq, n])

  // Callbacks read the latest values through refs so memoized cards don't re-render on every change.
  const live = useRef({ media, selection, dragId, shown: visible, onChange, setDupNote })
  live.current = { media, selection, dragId, shown: visible, onChange, setDupNote }
  const handlers = useMemo(
    () => ({
      patch: (id: string, p: Partial<MediaItem>) => onChange((list) => list.map((m) => (m.id === id ? { ...m, ...p } : m))),
      rename: (id: string, text: string) => renameMedia(new Map([[id, text]])),
      remove: (id: string) => onChange((list) => list.filter((m) => m.id !== id)),
      click: (e: React.MouseEvent, id: string) => live.current.selection.click(e, id),
      // Double-click plays the item in the media player (MP-1); the items shown here are its next/previous. It had no other double-click action.
      play: (id: string) => {
        const list = live.current.shown
        const m = list.find((x) => x.id === id)
        if (m && !m.missing) playFromList(list.map((x) => ({ path: x.path, title: displayTitle(x) })), m)
      },
      dragStart: (e: React.DragEvent, id: string) => {
        setDragId(id)
        // The ids also travel with the drag, so the preview can take them (spec §22).
        const s = live.current.selection
        startDrag(e.dataTransfer, 'media', s.has(id) ? s.ids() : [id])
        e.dataTransfer.effectAllowed = 'copyMove'
      },
      /** Drag a named subclip: parent media id + trim handles (MIME for a timeline drop follow-up). */
      dragSubclip: (e: React.DragEvent, mediaId: string, sc: Subclip) => {
        setDragId(mediaId)
        startDrag(e.dataTransfer, 'media', [mediaId])
        e.dataTransfer.setData('application/x-mm-subclip', JSON.stringify({ mediaId, subclipId: sc.id, in: sc.in, out: sc.out }))
        e.dataTransfer.effectAllowed = 'copy'
      },
      addSubclipToTimeline: (mediaId: string, sc: Subclip) => {
        const p = projectStore.getState().project
        const m = p.media.find((x) => x.id === mediaId)
        if (!m) return
        const trim = subclipTrim(sc, m.naturalDuration)
        if (!trim) return
        const where = rangeTarget(p.arrangement, activePreview()?.now() ?? 0, null)
        if (!where) return
        addTrimmedClip(where, m, trim.trimIn, trim.seconds)
      },
      removeSubclip: (mediaId: string, scId: string) => {
        onChange((list) =>
          list.map((m) => {
            if (m.id !== mediaId) return m
            const r = removeSubclip(m.subclips as Subclip[] | undefined, scId)
            return r.ok ? withSubclips(m, r.list) : m
          })
        )
      },
      dragEnd: () => {
        setDragId(null)
        endDrag()
      },
      menu: (e: React.MouseEvent, id: string) => {
        e.preventDefault()
        const s = live.current.selection
        setMenu({ x: e.clientX, y: e.clientY, ids: s.has(id) ? s.ids() : [id] })
      },
      drop: (targetId: string) => {
        const from = live.current.dragId
        if (from) onChange((list) => moveItem(list, from, targetId))
        setDragId(null)
      }
    }),
    [onChange]
  )

  useEffect(
    () =>
      registerCommands({
        'media.createSubclipFromInOut': {
          run: () => {
            const { media: list, selection: sel, onChange: change, setDupNote: note } = live.current
            const ids = sel.count ? sel.ids() : []
            if (ids.length !== 1) {
              note(ids.length ? 'Select one item to create a subclip' : 'Select a clip with source In/Out first')
              return
            }
            const m = list.find((x) => x.id === ids[0])
            if (!m) return
            const range = markedRange(m.marks, m.naturalDuration)
            if (!range) {
              note('Set In and Out in the source monitor first (I / O)')
              return
            }
            const r = createSubclip(m.subclips as Subclip[] | undefined, { name: displayTitle(m), in: range.start, out: range.end }, m.naturalDuration)
            if (!r.ok) {
              note(r.error)
              return
            }
            change((prev) => prev.map((x) => (x.id === m.id ? withSubclips(x, r.list) : x)))
            note(`Subclip “${r.created.name}” created.`)
          }
        }
      }),
    []
  )

  const menuItems = (ids: string[]): MenuItem[] =>
    buildMediaLibraryMenuItems(ids, media, settings, n, onAddToPanel, onChange, selection, handlers, setDupNote).map((item) =>
      item.label === 'Create subclip from In/Out'
        ? { ...item, onSelect: () => void runCommand('media.createSubclipFromInOut') }
        : item
    )

  const assignTargets = (): string[] => (selection.count ? selection.ids() : visible.map((m) => m.id))
  // The toolbar and the empty state share these, so there is one import path (it adds to the media list only, never the timeline).
  const addFiles = async (): Promise<void> => onImport(await window.api.pickFiles('media'))
  const addFolder = async (): Promise<void> => onImport(await window.api.pickFolder(), recursive)

  return (
    <div
      className={`panel library ${dropActive ? 'drop-active' : ''} ${moreOpen ? 'more-open' : ''}`}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault()
          setDropActive(true)
        }
      }}
      onDragLeave={() => setDropActive(false)}
      onDrop={(e) => {
        setDropActive(false)
        if (e.dataTransfer.files.length === 0) return
        e.preventDefault()
        onImport(Array.from(e.dataTransfer.files).map((f) => window.api.pathForFile(f)), recursive)
      }}
    >
      <div className="panel-header">
        <h2>
          Media{' '}
          <span className="muted">
            {media.length.toLocaleString()} items · {counts.image.toLocaleString()} photos · {counts.gif.toLocaleString()} gifs ·{' '}
            {counts.video.toLocaleString()} videos
          </span>
        </h2>
        <div className="media-toolbar">
          <MediaLibraryImportToolbar
            recursive={recursive}
            moreOpen={moreOpen}
            onFromLibrary={onFromLibrary}
            onToggleMore={() => setMoreOpen((o) => !o)}
            onRecursive={setRecursive}
            addFiles={() => void addFiles()}
            addFolder={() => void addFolder()}
          />
          <MediaLibraryGeneratorsToolbar />
          <MediaLibraryManageToolbar
            mediaCount={media.length}
            selectionCount={selection.count}
            onShuffle={onShuffle}
            onDuplicates={() => setDupOpen(true)}
            onRemove={() => {
              const ids = new Set(selection.ids())
              onChange((list) => (ids.size ? list.filter((m) => !ids.has(m.id)) : []))
              selection.clear()
            }}
          />
        </div>
      </div>

      {scan && <ScanStatus scan={scan} onCancel={onCancelScan} />}
      {dupNote && (
        <div className="busy row small" role="status">
          {dupNote}{' '}
          <button className="link" onClick={() => setDupNote(null)}>
            dismiss
          </button>
        </div>
      )}
      {dupOpen && (
        <MediaDuplicatesDialog
          media={media}
          arrangement={arrangement ?? projectStore.getState().project.arrangement}
          getProject={() => projectStore.getState().project}
          onNotice={setDupNote}
          onClose={() => setDupOpen(false)}
        />
      )}

      {media.length > 0 && (
        <>
          <div role="group" aria-label="Find">
          <FilterBar media={media} filter={filter} onChange={setFilter} matching={visible.length} />
          <div className="library-bar media-order more-only">
            <div className="row small">
              <span className="tool-label">Find</span>
              <label title="Order of the items shown here. 'Date added' is the project's own order (the one drag-to-reorder changes).">
                Sort by{' '}
                <select aria-label="Sort by" value={order.sort} onChange={(e) => { const sort = e.target.value as MediaSortKey; setOrder({ ...order, sort, desc: defaultDesc(sort) }) }}>
                  {MEDIA_SORT_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {SORT_LABELS[k]}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="link"
                aria-label={`Sort direction: ${order.desc ? 'descending' : 'ascending'}`}
                title={order.desc ? 'Descending: click for ascending' : 'Ascending: click for descending'}
                onClick={() => setOrder({ ...order, desc: !order.desc })}
              >
                {order.desc ? '↓ descending' : '↑ ascending'}
              </button>
              <label title="Group the items. An item that fits several groups (e.g. two panels) appears under each. Grouping never changes the project.">
                Group by{' '}
                <select
                  aria-label="Group by"
                  value={order.group}
                  onChange={(e) => {
                    setFolded(new Set())
                    setOrder({ ...order, group: e.target.value as MediaGroupKey })
                  }}
                >
                  {MEDIA_GROUP_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {GROUP_LABELS[k]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="check small" title="Show on each card which scenes and panels use it in the montage">
                <input type="checkbox" checked={showUsage} onChange={(e) => setShowUsage(e.target.checked)} />
                Where it is used
              </label>
              <label title="How the items are shown: Comfortable, Compact, Detailed (with length and size) or List. Only this window remembers it; the project is unchanged.">
                View{' '}
                <select
                  aria-label="Media view"
                  value={viewPrefs.view}
                  onChange={(e) => {
                    const view = e.target.value as MediaView
                    setViewPrefs({ view, size: VIEW_DEFAULT_SIZE[view] })
                  }}
                >
                  {MEDIA_VIEWS.map((v) => (
                    <option key={v} value={v}>
                      {VIEW_LABELS[v]}
                    </option>
                  ))}
                </select>
              </label>
              <input
                type="range"
                aria-label="Thumbnail size"
                title="Thumbnail size"
                min={SIZE_MIN}
                max={SIZE_MAX}
                step={10}
                disabled={viewPrefs.view === 'list'}
                value={viewPrefs.size}
                onChange={(e) => setViewPrefs({ ...viewPrefs, size: Number(e.target.value) })}
              />
              {order.group !== 'none' && rows.some((r) => r.kind === 'header') && (
                <>
                  <button className="link" onClick={() => setFolded(new Set())}>
                    expand all
                  </button>
                  <button className="link" onClick={() => setFolded(new Set(rows.flatMap((r) => (r.kind === 'header' ? [r.key] : []))))}>
                    collapse all
                  </button>
                </>
              )}
            </div>
          </div>
          </div>
          <div className="library-bar">
            <div className="tabs">
              <button className={tab === 'all' ? 'active' : ''} title="Show every item in the project" onClick={() => setTab('all')}>
                All {media.length.toLocaleString()}
              </button>
              {n > 1 && (
                <>
                  <button
                    className={tab === 'shared' ? 'active' : ''}
                    title="Show items not assigned to a panel; they play in panels set to Auto"
                    onClick={() => setTab('shared')}
                  >
                    Shared {sharedCount.toLocaleString()}
                  </button>
                  {n <= 8 ? (
                    Array.from({ length: n }, (_, p) => (
                      <button key={p} className={tab === p ? 'active' : ''} title={`Show items assigned to panel ${p + 1}`} onClick={() => setTab(p)}>
                        P{p + 1} {panelCounts[p].toLocaleString()}
                      </button>
                    ))
                  ) : (
                    <select
                      aria-label="Panel"
                      title="Show the items assigned to one panel"
                      className={typeof tab === 'number' ? 'active' : ''}
                      value={typeof tab === 'number' ? String(tab) : ''}
                      onChange={(e) => e.target.value !== '' && setTab(Number(e.target.value))}
                    >
                      <option value="">Panel…</option>
                      {Array.from({ length: n }, (_, p) => (
                        <option key={p} value={p}>
                          P{p + 1} ({panelCounts[p].toLocaleString()})
                        </option>
                      ))}
                    </select>
                  )}
                </>
              )}
            </div>
            <div className="row">
              <span className="muted small more-only">
                {selection.count
                  ? `${selection.count.toLocaleString()} selected`
                  : 'Click, Ctrl+click or Shift+click to select'}
              </span>
              <button className="link more-only" title="Select every item shown by the current tab and filters" onClick={selection.selectAllMatching}>
                select all {visible.length === media.length ? '' : 'matching '}({visible.length.toLocaleString()})
              </button>
              {selection.count > 0 && (
                <button className="link" title="Deselect all items" onClick={selection.clear}>
                  clear
                </button>
              )}
              {missingIds.length > 0 && (
                <button className="danger-btn" title="Find moved or renamed files and point the project at their new location" onClick={() => onRelink(missingIds)}>
                  Relink {missingIds.length.toLocaleString()} missing…
                </button>
              )}
              {n > 1 && (
                <button
                  disabled={visible.length === 0}
                  title={
                    visible.length === 0
                      ? 'No items match the current tab and filters'
                      : `Choose which panels the ${selection.count ? 'selected' : 'shown'} items can play in`
                  }
                  onClick={() => onAssign(assignTargets())}
                >
                  Assign {selection.count ? 'selected' : 'shown'} to panels…
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {media.length === 0 ? (
        <div className="empty media-empty">
          <div className="media-empty-icon" aria-hidden="true">🎞</div>
          <h3>Start with your media</h3>
          <p>Drag photos, GIFs, videos or whole folders here.</p>
          <div className="row media-empty-actions">
            <button className="primary" title="Choose photos, GIFs and videos to add to this project's media" onClick={addFiles}>
              Import Media
            </button>
            <button title="Add every photo, GIF and video in a folder" onClick={addFolder}>
              Add folder
            </button>
            {onFromLibrary && (
              <button title="Pick photos, GIFs and videos kept in the Library" onClick={onFromLibrary}>
                From Library…
              </button>
            )}
          </div>
          <span className="muted small">Audio files dropped here are added to the music list.</span>
        </div>
      ) : (
        <VirtualGrid
          items={rows}
          className={`view-${viewPrefs.view}`}
          style={{ '--thumb-h': `${metrics.thumbH}px` } as React.CSSProperties}
          minCardWidth={metrics.minWidth}
          cardHeight={metrics.cardH}
          reveal={revealReq && revealKey ? { key: revealKey, n: revealReq.n } : null}
          getKey={(r) => (r.kind === 'header' ? `h:${r.key}` : r.rowKey)}
          fullRow={(r) => r.kind === 'header'}
          renderCard={(r) => {
            if (r.kind === 'header') {
              return (
                <button
                  className="link media-group-head"
                  title={r.collapsed ? 'Show this group' : 'Fold this group (view only)'}
                  onClick={() =>
                    setFolded((s) => {
                      const next = new Set(s)
                      if (!next.delete(r.key)) next.add(r.key)
                      return next
                    })
                  }
                >
                  {r.collapsed ? '▸' : '▾'} {r.label} <span className="muted">{r.count.toLocaleString()}</span>
                </button>
              )
            }
            const item = byId.get(r.id)
            if (!item) return null
            return (
              <Card
                item={item}
                index={indexOf.get(item.id) ?? 0}
                selected={selection.has(item.id)}
                dragging={dragId === item.id}
                layout={n}
                duration={itemDuration(item, settings)}
                usageText={usageText(item.id)}
                used={(usage.scenes.get(item.id)?.length ?? 0) > 0}
                view={viewPrefs.view}
                h={handlers}
              />
            )
          }}
        />
      )}
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={menuItems(menu.ids)}
        />
      )}
    </div>
  )
}

interface CardProps {
  item: MediaItem
  index: number
  selected: boolean
  dragging: boolean
  layout: number
  duration: number
  usageText?: string
  used: boolean
  view: MediaView
  h: {
    patch: (id: string, p: Partial<MediaItem>) => void
    rename: (id: string, text: string) => void
    remove: (id: string) => void
    click: (e: React.MouseEvent, id: string) => void
    play: (id: string) => void
    dragStart: (e: React.DragEvent, id: string) => void
    dragSubclip: (e: React.DragEvent, mediaId: string, sc: Subclip) => void
    addSubclipToTimeline: (mediaId: string, sc: Subclip) => void
    removeSubclip: (mediaId: string, scId: string) => void
    dragEnd: () => void
    drop: (id: string) => void
    menu: (e: React.MouseEvent, id: string) => void
  }
}

const Card = memo(function Card({ item, index, selected, dragging, layout, duration, usageText, used, view, h }: CardProps) {
  useLibraryTitles()
  const shared = !item.panels.some((p) => p < layout)
  const locked = isProtectedPath(item.path)
  const kindName = item.kind === 'image' ? 'photo' : item.kind
  return (
    <div
      className={`card view-${view} ${dragging ? 'dragging' : ''} ${selected ? 'selected' : ''} ${item.missing ? 'is-missing' : ''}`}
      draggable
      onDragStart={(e) => h.dragStart(e, item.id)}
      onDragEnd={h.dragEnd}
      onContextMenu={(e) => h.menu(e, item.id)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        if (e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        e.stopPropagation()
        h.drop(item.id)
      }}
    >
      <div
        className="thumb"
        title="Click to select; Ctrl+click or Shift+click to select several. Double-click to play it in the media player. Drag the card to reorder, or onto a panel of the preview to replace its clip (Shift: insert). Right-click to add it to a panel." onClick={(e) => h.click(e, item.id)} onDoubleClick={(e) => (e.altKey && !item.missing ? openSourceMonitor(item.id) : h.play(item.id))}>
        <Thumb file={item.path} kind={item.kind} missing={item.missing} preview duration={item.naturalDuration ?? undefined} hdr={!!item.hdr} />
        <span className={`badge ${item.kind}`} title={item.hdr ? `HDR video (${item.hdr === 'pq' ? 'HDR10 / PQ' : 'HLG'})` : undefined}>
          {item.kind === 'image' ? 'photo' : item.kind}
          {item.hdr ? ' HDR' : ''}
        </span>
        {!!item.subclips?.length && (
          <span className="badge" title={`${item.subclips.length} named range${item.subclips.length === 1 ? '' : 's'} of this clip`} style={{ left: 'auto', right: 4, top: 22 }}>
            Subclips
          </span>
        )}
        <span className="status-badges">
          {item.missing && (
            <span className="st-missing" title="The file could not be found. Use Relink to point the project at it again.">
              ⚠
            </span>
          )}
          {locked && !item.missing && (
            <span className="st-lock" title="Protected Library item">
              🔒
            </span>
          )}
          <span className={`st-used ${used ? 'on' : ''}`} title={used ? 'Used in the montage' : 'Not used in the montage'} />
        </span>
        {/* Bottom row (flex row-reverse): length badge rightmost, panel chips to its left, clip number leftmost;
            on narrow tiles what does not fit wraps above instead of overlapping. */}
        <span className="tile-br">
          <span className="dur-badge" title="How long it plays in the montage">
            {duration.toFixed(1)}s
          </span>
          {layout > 1 && (
            <span className="panel-chips">
              {shared ? (
                <span className="chip-mini shared">shared</span>
              ) : (
                item.panels
                  .filter((p) => p < layout)
                  .map((p) => (
                    <span key={p} className="chip-mini">
                      P{p + 1}
                    </span>
                  ))
              )}
            </span>
          )}
          <span className="index">{index + 1}</span>
        </span>
        <span className="hover-actions">
          <button
            className="more"
            aria-label="More actions"
            title="Filter, length, panels and remove"
            onClick={(e) => {
              e.stopPropagation()
              h.menu(e, item.id)
            }}
          >
            ⋯
          </button>
          <button
            className="remove"
            title={item.assetId ? 'Remove from this project (it stays in the Library)' : 'Remove from this project (the file stays on disk)'}
            onClick={(e) => {
              e.stopPropagation()
              h.remove(item.id)
            }}
          >
            ✕
          </button>
        </span>
      </div>
      <div className="card-body">
        <div className="name">
          <TitleEdit shown={displayTitle(item)} title={item.title} name={item.name} tip={titleTip(item)} onRename={(t) => h.rename(item.id, t)} />
        </div>
        {!!item.subclips?.length && (
          <ul className="muted small" style={{ listStyle: 'none', margin: '4px 0 0', padding: 0 }} aria-label="Subclips">
            {(item.subclips as Subclip[]).map((sc) => (
              <li
                key={sc.id}
                draggable
                onDragStart={(e) => {
                  e.stopPropagation()
                  h.dragSubclip(e, item.id, sc)
                }}
                onDragEnd={h.dragEnd}
                title="Drag to the timeline (or use Add on timeline). Same source file; non-destructive."
                style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '2px 0' }}
              >
                <span className="badge" style={{ position: 'static', flex: 'none' }}>
                  Subclip
                </span>
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{sc.name}</span>
                <span>{formatTime(sc.in)}–{formatTime(sc.out)}</span>
                <Button
                  kind="ghost"
                  className="link"
                  title="Insert this range on the timeline at the playhead"
                  onClick={(e) => {
                    e.stopPropagation()
                    h.addSubclipToTimeline(item.id, sc)
                  }}
                >
                  Add
                </Button>
                <Button
                  kind="ghost"
                  className="link"
                  title="Remove this subclip (the file is kept)"
                  onClick={(e) => {
                    e.stopPropagation()
                    h.removeSubclip(item.id, sc.id)
                  }}
                >
                  ✕
                </Button>
              </li>
            ))}
          </ul>
        )}
        {(view === 'detailed' || view === 'list') && (
          <div className="meta muted small" title={`${item.name}\n${item.path}`}>
            {kindName}
            {item.width && item.height ? ` · ${item.width}×${item.height}` : ''}
            {item.size ? ` · ${(item.size / 1048576).toFixed(item.size >= 10485760 ? 0 : 1)} MB` : ''}
            {item.filter !== 'inherit' ? ` · ${FILTER_LABELS[item.filter]}` : ''}
          </div>
        )}
        {view === 'detailed' && (
          <div className="row small">
            <input
              type="number"
              min={0.1}
              step={0.5}
              placeholder={duration.toFixed(1)}
              value={item.durationOverride ?? ''}
              aria-label="Length in seconds"
              title="Seconds this item stays on screen (0.1 or more). Leave blank to use the panel or montage setting."
              onChange={(e) =>
                h.patch(item.id, { durationOverride: e.target.value === '' ? null : Math.max(0.1, Number(e.target.value)) })
              }
            />
            <span className="muted">s</span>
            {item.naturalDuration != null && (
              <button
                className="link"
                title="Set this item's length to the clip's own full length"
                onClick={() => h.patch(item.id, { durationOverride: Number(item.naturalDuration!.toFixed(2)) })}
              >
                natural {formatTime(item.naturalDuration)}
              </button>
            )}
          </div>
        )}
        {usageText && (
          <div className="muted small" title="Scenes and panels whose clips use this item">
            {usageText}
          </div>
        )}
      </div>
    </div>
  )
})
