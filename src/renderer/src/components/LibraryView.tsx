import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ASSET_COLOR_LABELS,
  DEFAULT_QUERY,
  PREP_POLICIES,
  PROTECTION_STATE_LABEL,
  assetColorLabel,
  assetFlag,
  assetRating,
  assetTitle,
  captureOf,
  compareCullSlots,
  folderPath,
  LIBRARY_GROUPS,
  queryAssets,
  sourceText,
  usesOf,
  type AssetColorLabel,
  type AssetFlag,
  type AssetFlagFilter,
  type AssetKind,
  type AssetRating,
  type AssetView,
  type DuplicateGroup,
  type Folder,
  type LibraryCompareMode,
  type LibraryGroupBy,
  type LibraryOp,
  type LibraryPlace,
  type LibraryQuery,
  type LibrarySnapshot,
  defaultLibraryDesc,
  isFinishedExportAsset,
  type LibrarySort,
  type ProtectedArea
} from '../../../shared/library'
import { LIBRARY_BANNER, breadcrumbs, emptyState, sourceBadge, statusBadges } from '../../../shared/libraryUi'
import { getBinding, registerCommands } from '../store/commands'
import { ConformDialog } from './ConformDialog'
import type { LibraryConformPreview } from '../../../shared/ingest/conform'
import { requestEditInImageStudio } from '../store/imageHandoff'
import { addCaptionsFromAsset } from '../store/texts'
import { useImageStudioFlag } from '../store/imageStudioFlag'
import { redactedPageAddress } from '../../../shared/redactUrl'
import { formatTime } from '../../../shared/timeline'
import { Badge, Button, Dialog, SearchField, SegmentedControl, Switch } from '../ui'
import type { LibraryPrefs } from '../../../shared/types'
import { useSelection } from '../selection'
import { ASSET_DRAG, endDrag, startDrag } from '../store/dragPayload'
import { EmptyState } from './EmptyState'
import { LIBRARY_NONE, libraryFirstModel, libraryNonePhase } from '../../../shared/emptyStates'
import {
  clearLastImport,
  libraryConformPreview,
  libraryConformUndo,
  refreshLibrary,
  useImports,
  useLibrary,
  useLibraryUnavailable
} from '../store/library'
import { enqueuePlayer, playFromList } from '../store/player'
import { clearReveal, useRevealRequest } from '../store/revealRequest'
import { LibraryCopyDialog, type CopyKind } from './LibraryBackup'
import { formatBytes } from './StorageDialog'
import { InfoTip } from './InfoTip'
import { SmartSection, SuggestionsDialog } from './SmartPanel'
import { CollectionAddDialog, EncryptLibraryDialog, LeaveEncryptedDialog, SaveCopiesDialog, TransferDialog } from './LibraryTransfer'
import { Menu, type MenuItem } from './Menu'
import { ContextMenu } from './ContextMenu'
import {
  ChangePasswordDialog,
  InterruptedImport,
  NewProtectedFolderDialog,
  NewRecoveryKeyDialog,
  ProtectionSection,
  ProtectSetupDialog,
  ProtectUnlockDialog
} from './ProtectionDialogs'
import { Thumb, refreshThumb } from './Thumb'
import { lastCapture } from '../preview/capture'
import { openThumbnailDialog } from '../store/thumbDialog'
import { TitleEdit } from './TitleEdit'
import { VirtualGrid } from './VirtualGrid'
import {
  areaOfFolder,
  browserFiltered,
  browserHeadTitle,
  buildBrowserEntries,
  collectionAddNeedsConfirm,
  filterExactAssets,
  isBrowserCapture,
  moveNeedsTransfer,
  placeKey,
  prioritizePrepIds,
  rankSimilarAssets,
  smartIdOf,
  type DateChip,
  type ResChip,
  type SideExtra
} from './libraryViewComplexityHelpers'
import {
  explainSf4Match,
  mergeSf4Chips,
  matchesSf4Attributes,
  parseSf4SearchQuery,
  sf4HonestyLine,
  sf4QueryHasAttributes,
  type Sf4SearchQuery
} from './librarySf4Search'

export interface LibraryPicker {
  title: string
  /** Which assets can be picked (others are shown dimmed). */
  accept?: (a: AssetView) => boolean
  multiple: boolean
  onPick: (assets: AssetView[]) => void
  onCancel: () => void
}

interface Props {
  prefs: LibraryPrefs
  onPrefs: (p: LibraryPrefs) => void
  onAddToProject?: (assets: AssetView[]) => void
  /** Panels of the open project's fixed layout ("Add to panel N…"); 0 hides it. */
  panelCount?: number
  onAddToPanel?: (assets: AssetView[], panel: number) => void
  onNotice: (msg: string) => void
  picker?: LibraryPicker
  /** Paths of the files the open project uses (for finding identical ones). */
  projectFiles?: () => string[]
  /** Points the project's items at one file for each set of identical files (keys are lower-case paths). */
  onUseOneFile?: (to: Record<string, string>) => void
  /** Favourite source folders from setup: import shortcuts only. */
  favorites?: string[]
}

type Entry = { type: 'head'; id: string; label: string; count: number } | { type: 'asset'; id: string; a: AssetView }

const KIND_LABEL: Record<AssetKind, string> = { image: 'Image', gif: 'GIF', video: 'Video', audio: 'Audio', model3d: '3D model' }
const KIND_SIDE: { kind: AssetKind; label: string }[] = [
  { kind: 'video', label: 'Video' },
  { kind: 'audio', label: 'Audio' },
  { kind: 'image', label: 'Images' },
  { kind: 'gif', label: 'GIFs' },
  { kind: 'model3d', label: '3D models' }
]

/** Inspector rows from real AssetView fields only (no licence — model has none yet). */
function inspectorRows(a: AssetView, collectionNames: string[], projectNames: string[]): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = []
  if (a.duration) rows.push({ label: 'Duration', value: formatTime(a.duration) })
  const formatBits = [
    a.codec || null,
    a.width && a.height ? `${a.width}×${a.height}` : null,
    a.fps ? `${Math.round(a.fps * 100) / 100} fps` : null
  ].filter(Boolean)
  if (formatBits.length) rows.push({ label: 'Format', value: formatBits.join(' · ') })
  if (a.color) {
    const transfer = a.color.transfer === 'sdr' ? 'SDR' : a.color.transfer.toUpperCase()
    const gamut = a.color.wide ? 'BT.2020' : 'Rec.709'
    rows.push({ label: 'Colour', value: `${gamut} · ${a.color.bits}-bit · ${transfer}` })
  }
  if (a.size > 0) rows.push({ label: 'Size', value: formatBytes(a.size) })
  if (a.captureDate) {
    rows.push({
      label: 'Shot',
      value: new Date(a.captureDate).toLocaleString([], { dateStyle: 'medium', timeStyle: undefined })
    })
  }
  const stored = sourceBadge(a)
  rows.push({ label: 'Stored as', value: stored.label === 'Linked' ? 'Linked (file stays where it is)' : stored.label === 'Encrypted' ? 'Encrypted copy' : stored.warn ? 'Unencrypted copy of encrypted item' : 'Copied into the Library' })
  if (a.path && a.storage.type === 'reference') rows.push({ label: 'Path', value: a.path })
  const used = [...projectNames, ...collectionNames.map((n) => `collection “${n}”`)]
  if (used.length) rows.push({ label: 'Used in', value: used.join(', ') })
  return rows
}
const SORT_LABEL: Record<LibrarySort, string> = {
  title: 'Title',
  name: 'Original file name',
  imported: 'Date imported',
  captured: 'Date taken',
  modified: 'File date',
  type: 'Type',
  duration: 'Length',
  dimensions: 'Dimensions',
  size: 'File size',
  prep: 'Preparation state',
  favorite: 'Favourites',
  rating: 'Star rating',
  recent: 'Recently used'
}
const FLAG_FILTER_LABEL: Record<AssetFlagFilter, string> = {
  all: 'Any flag',
  pick: 'Picks',
  reject: 'Rejects',
  unflagged: 'Unflagged',
  noReject: 'Hide rejects'
}
const COLOR_LABEL_NAME: Record<AssetColorLabel, string> = {
  none: 'No colour',
  red: 'Red',
  orange: 'Orange',
  yellow: 'Yellow',
  green: 'Green',
  blue: 'Blue',
  purple: 'Purple'
}
const GROUP_LABEL: Record<LibraryGroupBy, string> = { none: 'No grouping', month: 'Group: month', type: 'Group: type', folder: 'Group: folder', favorites: 'Group: favourites', tag: 'Group: tag' }
const PREP_LABEL = { queued: 'Queued', processing: 'Processing', ready: 'Ready', attention: 'Needs attention' } as const
const DRAG_TYPE = ASSET_DRAG

type AreaAction = 'unlock' | 'change' | 'recovery'
type NewProtectedParent = { id: string; name: string; protectedAlready: boolean } | null
type ProtectDlg = { type: 'setup' } | { type: AreaAction; area: ProtectedArea; name?: string } | { type: 'newFolder'; parent: NewProtectedParent }
const errText = (err: unknown): string => ((err as Error)?.message ?? String(err)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

/** "Where": inside the Library, or the original file's location. */
const whereOf = (a: AssetView): string =>
  a.storage.type === 'object' ? (a.storage.encrypted ? 'Encrypted copy in the Library' : a.plainCopy ? 'Unencrypted copy in the Library' : 'Copy in the Library') : a.storage.path

function askText(title: string, initial = ''): Promise<string | null> {
  return new Promise((resolve) => setPromptState({ title, initial, resolve }))
}
let setPromptState: (s: PromptState | null) => void = () => {}
interface PromptState {
  title: string
  initial: string
  resolve: (v: string | null) => void
}

export function LibraryView({ prefs, onPrefs, onAddToProject, panelCount, onAddToPanel, onNotice, picker, projectFiles, onUseOneFile, favorites = [] }: Props): React.JSX.Element {
  const lib = useLibrary()
  const unavailable = useLibraryUnavailable()
  const { running, last } = useImports()
  const [promptState, setPrompt] = useState<PromptState | null>(null)
  setPromptState = setPrompt

  useEffect(() => {
    if (lib?.exists) void window.api.library.checkMissing()
    // Only when the tab opens (or a Library appears), not on every change.
  }, [lib?.exists, lib?.root])

  useEffect(() => {
    if (!last || picker) return
    const parts = [`${last.cancelled ? 'Import stopped. ' : ''}Imported ${last.added.toLocaleString()} file${last.added === 1 ? '' : 's'}`]
    if (last.already) parts.push(`${last.already.toLocaleString()} already in the Library`)
    if (last.duplicates) parts.push(`${last.duplicates.toLocaleString()} exact duplicate${last.duplicates === 1 ? '' : 's'} of items already there skipped`)
    if (last.skipped) parts.push(`${last.skipped.toLocaleString()} not supported or unreadable`)
    if (last.failed) parts.push(`${last.failed.toLocaleString()} failed`)
    onNotice(parts.join(', ') + (last.error ? `. ${last.error}` : '.'))
    if (!last.failed) clearLastImport()
  }, [last, onNotice, picker])

  if (!lib && unavailable) return <div className="library-ws library-empty"><p className="muted">Nothing in the Library yet.</p></div>
  if (!lib) return <div className="library-ws loading">Loading the Library…</div>
  if (!lib.exists) return <NoLibrary lib={lib} />
  return (
    <>
      <Browser
        lib={lib}
        prefs={prefs}
        onPrefs={onPrefs}
        onAddToProject={onAddToProject}
        panelCount={panelCount}
        onAddToPanel={onAddToPanel}
        onNotice={onNotice}
        picker={picker}
        running={running}
        last={last}
        projectFiles={projectFiles}
        onUseOneFile={onUseOneFile}
        favorites={favorites}
      />
      {promptState && (
        <PromptDialog
          {...promptState}
          onDone={(v) => {
            promptState.resolve(v)
            setPrompt(null)
          }}
        />
      )}
    </>
  )
}

/** The Library as a media picker (Montage, music, Split / Trim). */
export function LibraryPickerDialog({ picker, ...rest }: Omit<Props, 'picker' | 'onAddToProject'> & { picker: LibraryPicker }): React.JSX.Element {
  return (
    <Dialog title={picker.title} width={1200} onClose={picker.onCancel}>
      <div className="lib-picker-modal">
        <LibraryView {...rest} picker={picker} />
      </div>
    </Dialog>
  )
}

function NoLibrary({ lib }: { lib: LibrarySnapshot }): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const phase = libraryNonePhase(lib) ?? 'create'
  const missing = phase === 'missing'
  return (
    <div className="library-ws library-empty">
      <div className="library-intro">
        <div className="panel-header lib-head">
          <LibrarySwitcher lib={lib} onNotice={() => undefined} />
        </div>
        <EmptyState
          model={LIBRARY_NONE}
          disabled={busy}
          handlers={{
            'library.create': async () => {
              setBusy(true)
              try {
                await window.api.library.create()
                await refreshLibrary()
              } finally {
                setBusy(false)
              }
            },
            'library.chooseDir': async () => {
              await window.api.library.chooseDir()
              await refreshLibrary()
            }
          }}
        >
          <div className="field">
            <span>{missing ? 'Library folder not found' : 'Library folder'}</span>
            <code className="path">{lib.root}</code>
            {missing && (
              <span className="muted small" role="status">
                Library folder not found: {lib.root}. It is still remembered; reconnect the drive, or use Choose folder to locate it or pick another.
              </span>
            )}
            {lib.free != null && <span className="muted small">{formatBytes(lib.free)} free on this drive</span>}
          </div>
          <p className="muted small">Files can stay where they are (the Library just remembers them) or be copied in. Everything stays on this computer.</p>
        </EmptyState>
      </div>
    </div>
  )
}

interface BrowserProps extends Omit<Props, 'onNotice'> {
  lib: LibrarySnapshot
  onNotice: (msg: string) => void
  running: ReturnType<typeof useImports>['running']
  last: ReturnType<typeof useImports>['last']
}

/** Member ids of a smart collection (null while loading). Re-asked when the library's assets or protected areas change. */
function useSmartMembers(smartId: string | null, ...deps: unknown[]): Set<string> | null {
  const [ids, setIds] = useState<Set<string> | null>(null)
  useEffect(() => {
    setIds(null)
    if (!smartId) return
    let stale = false
    const t = setTimeout(() => {
      window.api.library
        .smartMembers(smartId)
        .then((found) => !stale && setIds(new Set(Array.isArray(found) ? found : [])))
        .catch(() => !stale && setIds(new Set()))
    }, 150)
    return () => {
      stale = true
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [smartId, ...deps])
  return ids
}

/** Breadcrumbs for the current place (extracted from Browser for complexity). */
function placeBreadcrumbs(lib: LibrarySnapshot, place: LibraryPlace): ReturnType<typeof breadcrumbs> {
  return breadcrumbs(lib.folders, place, {
    collection: place.type === 'collection' ? lib.collections.find((c) => c.id === place.id)?.name : undefined,
    smart: place.type === 'smart' ? lib.smartCollections.find((c) => c.id === place.id)?.name : undefined
  })
}

/** The folder the place points at, with its display name (null when the place is not a folder). */
function placeFolder(lib: LibrarySnapshot, place: LibraryPlace): { folderId: string | null; folderName: string | null } {
  const folderId = place.type === 'folder' ? place.id : null
  const folderName = folderId ? (lib.folders.find((f) => f.id === folderId)?.name ?? 'folder') : null
  return { folderId, folderName }
}

/** Debounced "search by meaning" ids for the free words (extracted from Browser for complexity). */
function useMeaningMatches(words: string, areas: unknown): { words: string; ids: string[] } {
  const [meaning, setMeaning] = useState<{ words: string; ids: string[] }>({ words: '', ids: [] })
  useEffect(() => {
    if (words.length < 2) return
    let stale = false
    const t = setTimeout(() => {
      window.api.library
        .similar(words)
        .then((ids) => !stale && setMeaning({ words, ids: Array.isArray(ids) ? ids : [] }))
        .catch(() => !stale && setMeaning({ words, ids: [] }))
    }, 350)
    return () => {
      stale = true
      clearTimeout(t)
    }
  }, [words, areas])
  return meaning
}

function Browser({ lib, prefs, onPrefs, onAddToProject, panelCount = 0, onAddToPanel, onNotice, picker, running, last, projectFiles, onUseOneFile, favorites = [] }: BrowserProps): React.JSX.Element {
  const [query, setQuery] = useState<LibraryQuery>({ ...DEFAULT_QUERY, sort: prefs.sort, desc: prefs.desc })
  const imageStudioOn = useImageStudioFlag()
  const [dupOpen, setDupOpen] = useState<DupScope | null>(null)
  const [importAsk, setImportAsk] = useState<{ paths: string[]; recursive: boolean } | null>(null)
  const [removeAsk, setRemoveAsk] = useState<AssetView[] | null>(null)
  const [protectDlg, setProtectDlg] = useState<ProtectDlg | null>(null)
  const onArea = (type: AreaAction, domain: string, name?: string): void => {
    const area = lib.protection.areas.find((a) => a.id === domain)
    if (area) setProtectDlg({ type, area, name })
  }
  const [dropActive, setDropActive] = useState(false)
  const [recursive, setRecursive] = useState(true)
  const [sideExtra, setSideExtra] = useState<SideExtra>(null)
  const [dateChip, setDateChip] = useState<DateChip>('all')
  const [resChip, setResChip] = useState<ResChip>('all')
  const [compareMode, setCompareMode] = useState<LibraryCompareMode>('off')
  // SF-4 attribute chips (Library smart search); typed tokens in the box are merged in.
  const [sf4Colour, setSf4Colour] = useState<'all' | 'dark' | 'bright'>('all')
  const [sf4Motion, setSf4Motion] = useState<'all' | 'calm' | 'busy' | 'moderate'>('all')
  const [sf4Scenes, setSf4Scenes] = useState(false)
  const [sf4Shot, setSf4Shot] = useState(false)
  const [sf4Speech, setSf4Speech] = useState(false)
  const [sf4Face, setSf4Face] = useState('')
  const [sf4FiltersOpen, setSf4FiltersOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement | null>(null)
  const place = query.place
  const setPlace = (p: LibraryPlace): void => {
    setSideExtra(null)
    setQuery((q) => ({ ...q, place: p.type === 'folder' ? { ...p, deep: prefs.deep } : p }))
  }

  useEffect(() => setQuery((q) => ({ ...q, sort: prefs.sort, desc: prefs.desc, place: q.place.type === 'folder' ? { ...q.place, deep: prefs.deep } : q.place })), [prefs.sort, prefs.desc, prefs.deep])

  // A folder or collection that disappeared (removed, or its area locked) falls back to All media.
  useEffect(() => {
    if (place.type === 'folder' && !lib.folders.some((f) => f.id === place.id)) setPlace({ type: 'all' })
    if (place.type === 'collection' && !lib.collections.some((c) => c.id === place.id)) setPlace({ type: 'all' })
    if (place.type === 'smart' && !lib.smartCollections.some((c) => c.id === place.id)) setPlace({ type: 'all' })
  })

  // Drop a project place whose reference vanished after a library refresh.
  useEffect(() => {
    if (sideExtra?.type === 'project' && !lib.references.some((r) => r.path === sideExtra.path)) setSideExtra(null)
  }, [lib.references, sideExtra])

  // A smart collection's members are worked out by the main process (it holds the analysis and vectors); only ids come back.
  const smartId = smartIdOf(place)
  const smartIds = useSmartMembers(smartId, lib.assets, lib.protection.areas)

  const sf4Query: Sf4SearchQuery = useMemo(
    () =>
      mergeSf4Chips(parseSf4SearchQuery(query.words), {
        colour: sf4Colour,
        motion: sf4Motion,
        scenes: sf4Scenes,
        shot: sf4Shot,
        speech: sf4Speech,
        faceGroup: sf4Face
      }),
    [query.words, sf4Colour, sf4Motion, sf4Scenes, sf4Shot, sf4Speech, sf4Face]
  )
  const sf4Active = sf4QueryHasAttributes(sf4Query) || !!sf4Query.words.trim() || !!query.words.trim()
  const honesty = useMemo(() => (sf4Active ? sf4HonestyLine() : null), [sf4Active])

  const pickerAccept = picker?.accept
  const exact = useMemo(() => {
    const projectAssetIds =
      sideExtra?.type === 'project' ? (lib.references.find((r) => r.path === sideExtra.path)?.assetIds ?? []) : []
    // Strip attribute tokens so colour:dark does not fail as a literal substring; attributes filter below.
    const wordsForExact = sf4Query.words
    const qForExact: LibraryQuery =
      sf4QueryHasAttributes(sf4Query) || wordsForExact !== query.words.trim()
        ? { ...query, words: wordsForExact }
        : query
    // Attribute-only: start from the unfiltered place view, then apply SF-4 attributes.
    const base =
      sf4QueryHasAttributes(sf4Query) && !wordsForExact
        ? queryAssets(lib, { ...query, words: '' })
        : queryAssets(lib, qForExact)
    return filterExactAssets({
      found: base.filter((a) => matchesSf4Attributes(a, sf4Query)),
      smartId,
      smartIds,
      sideExtra,
      projectAssetIds,
      dateChip,
      resChip,
      pickerAccept
    })
  }, [lib, query, pickerAccept, smartId, smartIds, sideExtra, dateChip, resChip, sf4Query])

  // Suggestions panel and the Undo bar for an accepted batch or an automatic sort (AI plan S2).
  const [sugOpen, setSugOpen] = useState(false)
  const [undoBar, setUndoBar] = useState<string | null>(null)
  useEffect(() => window.api.library.onSorted((n) => setUndoBar(`Sorted ${n} new item${n === 1 ? '' : 's'}.`)), [])
  const undoSuggestions = async (): Promise<void> => {
    setUndoBar(null)
    const r = await window.api.library.suggestUndo().catch((e: unknown) => ({ restored: 0, error: e instanceof Error ? e.message : String(e) }))
    onNotice(r.error ? r.error : `Undone: ${r.restored} change${r.restored === 1 ? '' : 's'} restored.`)
  }

  // Search by meaning (AI plan S1): free NL words only (attribute tokens stripped); shown after word matches.
  const words = sf4Query.words.trim()
  const meaning = useMeaningMatches(words, lib.protection.areas)
  const similar = useMemo(() => {
    if (meaning.words !== words || !meaning.ids.length) return []
    return rankSimilarAssets({
      meaningIds: meaning.ids,
      exactIds: new Set(exact.map((a) => a.id)),
      candidates: queryAssets(lib, { ...query, words: '' }).filter((a) => matchesSf4Attributes(a, sf4Query)),
      pickerAccept
    })
  }, [meaning, words, exact, lib, query, pickerAccept, sf4Query])
  const list = useMemo(() => (similar.length ? [...exact, ...similar] : exact), [exact, similar])
  const whyById = useMemo(() => {
    if (!sf4Active) return new Map<string, string[]>()
    const exactIds = new Set(exact.map((a) => a.id))
    const similarIds = new Set(similar.map((a) => a.id))
    const m = new Map<string, string[]>()
    for (const a of list) {
      m.set(
        a.id,
        explainSf4Match(a, sf4Query, {
          titleHit: exactIds.has(a.id),
          meaningHit: similarIds.has(a.id)
        })
      )
    }
    return m
  }, [sf4Active, exact, similar, list, sf4Query])
  const clearSf4 = (): void => {
    setSf4Colour('all')
    setSf4Motion('all')
    setSf4Scenes(false)
    setSf4Shot(false)
    setSf4Speech(false)
    setSf4Face('')
  }
  const selection = useSelection(list)

  // "Show in Library" from the media player: select the item (clearing search and filters if they hide it) and scroll to it.
  const revealReq = useRevealRequest('library')
  const revealed = useRef(0)
  const revealReset = useRef(0)
  useEffect(() => {
    if (!revealReq || picker || revealReq.n === revealed.current) return
    if (list.some((a) => a.id === revealReq.id)) {
      revealed.current = revealReq.n
      selection.set([revealReq.id])
    } else if (revealReset.current !== revealReq.n) {
      revealReset.current = revealReq.n
      setQuery((q) => ({ ...DEFAULT_QUERY, sort: q.sort, desc: q.desc }))
    }
  }, [revealReq, list, picker]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (revealReq) clearReveal(revealReq) }, [revealReq])

  // What's on screen first: preparation does the top of the current list before the rest.
  useEffect(() => {
    if (picker) return
    const t = setTimeout(() => {
      const ids = prioritizePrepIds(list)
      if (ids.length) void window.api.library.prioritize(ids)
    }, 400)
    return () => clearTimeout(t)
  }, [list, picker])

  const sel = (): AssetView[] => {
    const ids = new Set(selection.ids())
    return list.filter((a) => ids.has(a.id))
  }
  const entries = useMemo<Entry[]>(
    () =>
      buildBrowserEntries({
        exact,
        similar,
        groupBy: prefs.groupBy,
        sort: query.sort,
        placeType: place.type,
        folders: lib.folders
      }),
    [exact, similar, prefs.groupBy, query.sort, place.type, lib.folders]
  )

  const filtered =
    browserFiltered({
      words: query.words,
      kindsLen: query.kinds.length,
      status: query.status,
      protection: query.protection,
      tag: query.tag,
      favorites: query.favorites,
      ratingMin: query.ratingMin,
      flag: query.flag,
      colorLabel: query.colorLabel,
      sideExtra,
      dateChip,
      resChip
    }) || sf4QueryHasAttributes(sf4Query)
  const empty = emptyState({ totalAssets: lib.assets.length, place, filtered })
  const allFav = selection.count > 0 && sel().every((a) => a.favorite)
  const missing = useMemo(() => lib.assets.filter((a) => a.missing), [lib.assets])
  const tags = useMemo(() => [...new Set(lib.assets.flatMap((a) => a.tags))].sort(), [lib.assets])
  const crumbs = placeBreadcrumbs(lib, place)
  const selectLinks = (
    <>
      <button
        className="link"
        title={list.length ? 'Select every item in the current list, including ones scrolled out of view' : 'Nothing in the current list to select'}
        onClick={selection.selectAllMatching}
        disabled={!list.length}
      >
        select all ({list.length.toLocaleString()})
      </button>
      {selection.count > 0 && (
        <button className="link" title="Deselect everything (the items are not changed)" onClick={selection.clear}>
          clear
        </button>
      )}
    </>
  )
  const headTitle = browserHeadTitle({
    sideExtra,
    projectName: sideExtra?.type === 'project' ? lib.references.find((r) => r.path === sideExtra.path)?.name : undefined,
    placeTitle: placeTitle(lib, place)
  })
  const { folderId, folderName } = placeFolder(lib, place)
  const sharedId = lib.protection.areas.find((a) => a.kind === 'shared')?.id ?? null
  /** The area a folder's items are stored in (null = unencrypted). */
  const areaOf = (id: string | null): string | null =>
    areaOfFolder({ folderId: id, folders: lib.folders, mode: lib.mode, sharedId })
  const intoProtected = !!areaOf(folderId)
  const [transfer, setTransfer] = useState<{ ids: string[]; folderId: string | null; kind: 'move' | 'copy' } | null>(null)
  const [saveCopies, setSaveCopies] = useState<AssetView[] | null>(null)
  const [colAdd, setColAdd] = useState<{ id: string; name: string; ids: string[] } | null>(null)
  const [modeDlg, setModeDlg] = useState<'encrypt' | 'leave' | null>(null)

  const op = useCallback(
    async (o: LibraryOp): Promise<boolean> => {
      // A move into a differently protected folder is a separate, confirmed step.
      if (o.op === 'moveAssets') {
        const to = areaOf(o.folderId)
        if (moveNeedsTransfer({ assets: lib.assets, ids: o.ids, targetDomain: to })) {
          setTransfer({ ids: o.ids, folderId: o.folderId, kind: 'move' })
          return false
        }
      }
      if (o.op === 'addToCollection') {
        const c = lib.collections.find((x) => x.id === o.id)
        if (c && collectionAddNeedsConfirm({ collectionDomain: c.domain, assets: lib.assets, assetIds: o.assetIds })) {
          setColAdd({ id: c.id, name: c.name, ids: o.assetIds })
          return false
        }
      }
      const r = await window.api.library.op(o)
      if (r.error) onNotice(r.error)
      return !r.error
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onNotice, lib]
  )

  const compareItems = compareCullSlots(compareMode, sel(), list)
  const rateSel = useCallback(
    (rating: AssetRating) => {
      const ids = selection.ids()
      if (ids.length) void op({ op: 'setRating', ids, rating })
    },
    [op, selection]
  )
  const flagSel = useCallback(
    (flag: AssetFlag) => {
      const ids = selection.ids()
      if (ids.length) void op({ op: 'setFlag', ids, flag })
    },
    [op, selection]
  )
  const colorSel = useCallback(
    (colorLabel: AssetColorLabel) => {
      const ids = selection.ids()
      if (ids.length) void op({ op: 'setColorLabel', ids, colorLabel })
    },
    [op, selection]
  )

  // Conform to originals (CF-conform-b): the main process asks for the folder, scans and plans; nothing changes until Apply.
  const [conform, setConform] = useState<LibraryConformPreview | null>(null)
  const [canUndoConform, setCanUndoConform] = useState(false)
  async function startConform(): Promise<void> {
    const ids = sel().filter((a) => a.storage.type === 'reference').map((a) => a.id)
    const p = await libraryConformPreview(ids)
    if (p) setConform(p)
  }

  // Registry bindings (UX audit F15): act on the current Library selection, same calls as the action bar buttons.
  const libCmd = useRef({
    sel,
    op,
    onAddToProject,
    allFav,
    searchRef,
    setSf4FiltersOpen,
    rateSel,
    flagSel,
    colorSel,
    setCompareMode,
    setQuery,
    startConform
  })
  libCmd.current = { sel, op, onAddToProject, allFav, searchRef, setSf4FiltersOpen, rateSel, flagSel, colorSel, setCompareMode, setQuery, startConform }
  useEffect(() => {
    if (picker) return
    return registerCommands({
      'library.conform': { run: () => void libCmd.current.startConform() },
      'library.addToProject': {
        run: () => {
          const c = libCmd.current
          const items = c.sel()
          if (!c.onAddToProject || !items.length) return
          c.onAddToProject(items)
          void c.op({ op: 'touch', ids: items.map((a) => a.id) })
        }
      },
      'library.favorite': {
        run: () => {
          const c = libCmd.current
          const items = c.sel()
          if (items.length) void c.op({ op: 'setFavorite', ids: items.map((a) => a.id), favorite: !c.allFav })
        }
      },
      'library.rateNone': { run: () => libCmd.current.rateSel(0) },
      'library.rateOne': { run: () => libCmd.current.rateSel(1) },
      'library.rateTwo': { run: () => libCmd.current.rateSel(2) },
      'library.rateThree': { run: () => libCmd.current.rateSel(3) },
      'library.rateFour': { run: () => libCmd.current.rateSel(4) },
      'library.rateFive': { run: () => libCmd.current.rateSel(5) },
      'library.flagPick': { run: () => libCmd.current.flagSel('pick') },
      'library.flagReject': { run: () => libCmd.current.flagSel('reject') },
      'library.flagClear': { run: () => libCmd.current.flagSel('none') },
      'library.colorNone': { run: () => libCmd.current.colorSel('none') },
      'library.colorRed': { run: () => libCmd.current.colorSel('red') },
      'library.colorOrange': { run: () => libCmd.current.colorSel('orange') },
      'library.colorYellow': { run: () => libCmd.current.colorSel('yellow') },
      'library.colorGreen': { run: () => libCmd.current.colorSel('green') },
      'library.colorBlue': { run: () => libCmd.current.colorSel('blue') },
      'library.colorPurple': { run: () => libCmd.current.colorSel('purple') },
      'library.compareTwo': { run: () => libCmd.current.setCompareMode('2up') },
      'library.compareFour': { run: () => libCmd.current.setCompareMode('4up') },
      'library.compareOff': { run: () => libCmd.current.setCompareMode('off') },
      'library.hideRejects': {
        run: () =>
          libCmd.current.setQuery((q) => ({
            ...q,
            flag: q.flag === 'noReject' ? 'all' : 'noReject'
          }))
      },
      'library.smartSearch': {
        run: () => {
          cSearchFocus(libCmd.current.searchRef)
        }
      },
      'library.smartSearchFilters': {
        run: () => {
          libCmd.current.setSf4FiltersOpen(true)
          cSearchFocus(libCmd.current.searchRef)
        }
      }
    })
  }, [picker])
  const live = useRef({ selection, list })
  live.current = { selection, list }
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; assets: AssetView[] } | null>(null)
  const canPanel = !picker && !!onAddToPanel && panelCount > 0
  const handlers = useMemo(
    () => ({
      menu: (e: React.MouseEvent, id: string) => {
        if (!canPanel && !onAddToProject) return
        e.preventDefault()
        const s = live.current.selection
        const ids = new Set(s.has(id) ? s.ids() : [id])
        setCtxMenu({ x: e.clientX, y: e.clientY, assets: live.current.list.filter((a) => ids.has(a.id)) })
      },
      click: (e: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }, id: string) => live.current.selection.click(e, id),
      rename: (id: string, text: string) => void op({ op: 'setTitle', ids: [id], title: text }),
      favorite: (id: string, on: boolean) => void op({ op: 'setFavorite', ids: [id], favorite: on }),
      dragStart: (e: React.DragEvent, id: string) => {
        const s = live.current.selection
        const ids = s.has(id) ? s.ids() : [id]
        startDrag(e.dataTransfer, 'assets', ids)
        e.dataTransfer.effectAllowed = 'copyMove'
      },
      open: (a: AssetView) => {
        if (picker) return
        // Double-click plays the item in the media player (MP-1); the next and previous items are its neighbours in this list.
        // "Show in File Explorer" stays a separate command in the right-click menu.
        // `src` is the file, or the protected reference of an encrypted item (its `path` is null); a locked item has none.
        playFromList(live.current.list.map((x) => ({ path: x.src, title: assetTitle(x) })), { path: a.src })
      }
    }),
    [op, picker, canPanel, onAddToProject]
  )

  /** "Add to panel N…" for some Library items (locked items are refused in the dialog). */
  const panelItems = (assets: () => AssetView[]): MenuItem[] =>
    Array.from({ length: panelCount }, (_, i) => ({
      label: `Panel ${i + 1}…`,
      title: `Give these items to panel ${i + 1} of the open project; you choose whether the panel is rebuilt now. Locked items can't be added.`,
      onSelect: () => {
        const a = assets()
        if (a.length) onAddToPanel!(a, i)
      }
    }))

  const startImport = async (paths: string[], how: 'reference' | 'copy', rec: boolean, dupes: 'skip' | 'keep', removeOriginal: 'off' | 'trash' | 'delete' = 'off'): Promise<void> => {
    if (!paths.length) return
    try {
      await window.api.library.import(paths, how, folderId, rec, dupes, removeOriginal)
    } catch (err) {
      onNotice(errText(err))
    }
  }

  /** Custom thumbnails for the selected items (locked items and protection rules are enforced in the main process). */
  const setThumbs = async (how: 'capture' | 'file' | 'reset'): Promise<void> => {
    const items = sel().filter((a) => a.src)
    if (!items.length) return onNotice('Nothing to change: the selected items are locked.')
    const cap = lastCapture()
    if (how === 'capture' && !cap) return onNotice('Capture a frame first: use the camera button under the preview.')
    let done = 0
    try {
      for (const a of items) {
        if (how === 'capture') await window.api.setThumbnail(a.src, cap!.png, cap!.sourceProtected)
        else if (how === 'reset') await window.api.resetThumbnail(a.src)
        else if (!(await window.api.setThumbnailFromFile(a.src))) return
        refreshThumb(a.src)
        done++
      }
      onNotice(how === 'reset' ? 'Thumbnail reset.' : `Thumbnail set for ${done} item${done === 1 ? '' : 's'}.`)
    } catch (err) {
      if (done) onNotice(`Thumbnail set for ${done}, then: ${errText(err)}`)
      else onNotice(errText(err))
    }
  }

  const accept = picker?.accept ?? (() => true)
  const pickable = (): AssetView[] => sel().filter(accept)

  const selectionItems: MenuItem[] = [
    ...(canPanel ? [{ label: 'Add to panel', items: panelItems(sel) }, { separator: true, label: '' }] : []),
    { label: 'Add to favourites', onSelect: () => void op({ op: 'setFavorite', ids: selection.ids(), favorite: true }) },
    { label: 'Remove from favourites', onSelect: () => void op({ op: 'setFavorite', ids: selection.ids(), favorite: false }) },
    {
      label: 'Star rating',
      title: 'Set stars 0–5 on the selection (keys 0–5). Independent of favourites.',
      items: ([0, 1, 2, 3, 4, 5] as AssetRating[]).map((r) => ({
        label: r === 0 ? 'Clear stars (0)' : `${r} star${r === 1 ? '' : 's'}`,
        onSelect: () => rateSel(r)
      }))
    },
    {
      label: 'Flag',
      title: 'Pick or reject. Reject hides via filters; Remove still asks before deleting.',
      items: [
        { label: 'Pick (P)', onSelect: () => flagSel('pick') },
        { label: 'Reject (X)', onSelect: () => flagSel('reject') },
        { label: 'Clear flag (U)', onSelect: () => flagSel('none') }
      ]
    },
    {
      label: 'Colour label',
      title: 'Colour label on the selection (keys 6–9 for red/yellow/green/blue)',
      items: ASSET_COLOR_LABELS.map((c) => ({ label: COLOR_LABEL_NAME[c], onSelect: () => colorSel(c) }))
    },
    {
      label: 'Compare',
      title: '2-up or 4-up compare (no AI best-shot). Cycle with C.',
      items: [
        { label: '2-up', onSelect: () => setCompareMode('2up') },
        { label: '4-up', onSelect: () => setCompareMode('4up') },
        { label: 'Exit compare', onSelect: () => setCompareMode('off') }
      ]
    },
    {
      label: 'Add tags…',
      title: 'Add one or more tags to every selected item (used by search and the tag filter)',
      onSelect: async () => {
        const t = await askText('Tags to add (separate with commas)')
        if (t) void op({ op: 'addTags', ids: selection.ids(), tags: t.split(',') })
      }
    },
    ...(tags.length
      ? [{ label: 'Remove tag', items: tags.map((t) => ({ label: t, onSelect: () => void op({ op: 'removeTags', ids: selection.ids(), tags: [t] }) })) }]
      : []),
    {
      label: 'Set Library title…',
      title: 'The title every project shows unless it gives its own. The file keeps its name.',
      onSelect: async () => {
        const t = await askText('Library title (empty shows the file name)', selection.count === 1 ? (sel()[0]?.title ?? '') : '')
        if (t !== null) void op({ op: 'setTitle', ids: selection.ids(), title: t })
      }
    },
    ...(selection.count === 1
      ? [
          {
            label: sel()[0]?.source ? 'Edit or remove download source…' : 'Add download source…',
            title: 'Where this item was downloaded from (the page address without its query, shown in the details). In an encrypted folder it stays inside the protected index of that folder. Removing it does not touch the file.',
            onSelect: async () => {
              const a = sel()[0]
              if (!a) return
              const page = await askText('Page address it came from. Only the site and a shortened path are kept: the part after ? or #, and long or token-like parts of the path (shown as …), are never stored. Empty removes the source.', a.source ? (redactedPageAddress(a.source.page) ?? '') : '')
              if (page === null) return
              const title = page.trim() ? await askText('Page title (optional)', a.source?.title ?? '') : ''
              if (title === null) return
              void op({ op: 'setSource', ids: [a.id], page, title })
            }
          }
        ]
      : []),
    {
      label: 'Thumbnail',
      title: 'Choose the picture this item shows in the Library (the file itself and other apps are not affected)',
      items: [
        {
          label: 'Use captured preview frame',
          title: 'Uses the frame captured with the camera button under the preview. Frames from protected media only go to protected items.',
          onSelect: () => void setThumbs('capture')
        },
        {
          label: 'Choose, frame and crop…',
          title: 'Pick a frame from the captured preview, project media or a file (a video lets you choose the frame), crop and reposition it, then apply',
          disabled: !sel().some((a) => a.src),
          onSelect: () => openThumbnailDialog({ target: { kind: 'items', files: sel().filter((a) => a.src).map((a) => a.src) } })
        },
        { label: 'Choose a picture or video frame…', title: 'Pick a photo, GIF or video; a video or GIF gives its first frame', onSelect: () => void setThumbs('file') },
        { label: 'Reset to automatic thumbnail', onSelect: () => void setThumbs('reset') }
      ]
    },
    { separator: true, label: '' },
    {
      label: 'Move to folder',
      title: 'A folder protected differently asks first: the items are stored again with its protection',
      items: [
        { label: 'No folder (unfiled)', onSelect: () => void op({ op: 'moveAssets', ids: selection.ids(), folderId: null }) },
        ...lib.folders.map((f) => ({ label: folderPath(lib.folders, f.id).map((x) => x.name).join(' / '), onSelect: () => void op({ op: 'moveAssets', ids: selection.ids(), folderId: f.id }) }))
      ]
    },
    {
      label: 'Copy to folder',
      title: 'New Library copies in that folder, stored with its protection (the originals stay)',
      items: [
        { label: 'No folder (unfiled)', onSelect: () => setTransfer({ ids: selection.ids(), folderId: null, kind: 'copy' }) },
        ...lib.folders.map((f) => ({ label: folderPath(lib.folders, f.id).map((x) => x.name).join(' / '), onSelect: () => setTransfer({ ids: selection.ids(), folderId: f.id, kind: 'copy' }) }))
      ]
    },
    {
      label: 'Save unencrypted copy…',
      title: 'Writes copies to a normal folder outside the Library (not added to the Library)',
      onSelect: () => setSaveCopies(sel())
    },
    {
      label: 'Add to collection',
      items: [
        ...lib.collections.map((c) => ({ label: c.name, onSelect: () => void op({ op: 'addToCollection', id: c.id, assetIds: selection.ids() }) })),
        {
          label: 'New collection…',
          onSelect: async () => {
            const name = await askText('Name of the new collection')
            if (name) void op({ op: 'createCollection', name, assetIds: selection.ids() })
          }
        }
      ]
    },
    ...(place.type === 'collection'
      ? [{ label: 'Take out of this collection', title: 'The files stay in the Library', onSelect: () => void op({ op: 'removeFromCollection', id: place.id, assetIds: selection.ids() }) }]
      : []),
    { separator: true, label: '' },
    {
      label: 'Play in media player',
      disabled: selection.count !== 1 || !sel()[0]?.path,
      title: selection.count !== 1 ? 'Select exactly one item to play it' : 'Play or view this item in the media player (also: double-click)',
      onSelect: () => {
        const a = sel()[0]
        if (a) handlers.open(a)
      }
    },
    ...(imageStudioOn && selection.count === 1 && sel()[0]?.kind === 'image'
      ? [{
          label: 'Edit in Image Studio',
          disabled: !sel()[0]?.path,
          title: !sel()[0]?.path ? 'This picture has no file that can be opened here (for example, an encrypted copy)' : 'Open this picture on the Image page; the original is not changed',
          onSelect: () => {
            const why = requestEditInImageStudio(sel()[0]?.path)
            if (why) onNotice?.(why)
            else getBinding('image.editIn')?.run()
          }
        }]
      : []),
    {
      label: 'Add captions to the montage',
      disabled: selection.count !== 1 || (sel()[0]?.kind !== 'video' && sel()[0]?.kind !== 'audio'),
      title:
        selection.count !== 1
          ? 'Select exactly one video or sound to caption it'
          : 'Adds the speech of this item as editable subtitles over the montage (needs speech analysis; one undo step)',
      onSelect: () => {
        const a = sel()[0]
        if (a) void addCaptionsFromAsset(a.id).then((err) => onNotice?.(err ?? 'Captions added. Edit them under Text.'))
      }
    },
    {
      label: 'Show in Explorer',
      disabled: selection.count !== 1 || !sel()[0]?.path,
      title:
        selection.count !== 1
          ? 'Select exactly one item to show its file'
          : !sel()[0]?.path
            ? 'This item has no file that can be shown (for example, an encrypted copy)'
            : 'Open the folder holding this file, with the file highlighted',
      onSelect: () => sel()[0]?.path && void window.api.showItem(sel()[0].path!) },
    {
      label: 'Prepare again now',
      disabled: lib.prep.policy === 'pause',
      title:
        lib.prep.policy === 'pause'
          ? 'Background preparation is paused; choose another setting first'
          : 'Reads the files again and remakes what the preparation setting asks for (also retries items that need attention)',
      onSelect: () => void window.api.library.prepareNow(selection.ids())
    },
    {
      label: 'Analyse again now',
      disabled: !lib.prep.indexing || lib.prep.policy === 'pause',
      title: 'Reads these items again for scene changes, brightness and sound. Turn analysis on in Storage and cache if it is off.',
      onSelect: () => void window.api.library.analyseNow(selection.ids())
    },
    {
      label: 'Find exact duplicates of these…',
      title: 'Look for files with exactly the same content as the selected items. Nothing is removed unless you choose to.',
      onSelect: () => setDupOpen({ type: 'ids', ids: selection.ids(), label: `The ${selection.count.toLocaleString()} selected item${selection.count === 1 ? '' : 's'}` })
    },
    { separator: true, label: '' },
    {
      label: 'Remove from Library…',
      title: 'Asks first. Files outside the Library stay where they are; copies inside it go to its “removed” folder until you empty it.',
      onSelect: () => setRemoveAsk(sel())
    }
  ]

  const detailAsset = !picker && selection.count === 1 ? sel()[0] : null
  const detailCollections = detailAsset
    ? lib.collections.filter((c) => c.assetIds.includes(detailAsset.id)).map((c) => c.name)
    : []
  const projectUses = detailAsset ? usesOf(lib, [detailAsset.id]).map((r) => r.name) : []

  function browserShellSidebar(): React.JSX.Element {
    return (
        <Sidebar
          lib={lib}
          place={place}
          sideExtra={sideExtra}
          onPlace={(p) => {
            setPlace(p)
            setQuery((q) => ({ ...q, kinds: [], tag: null }))
          }}
          onSideExtra={(extra) => {
            setSideExtra(extra)
            setQuery((q) => ({ ...q, place: { type: 'all' }, kinds: [], tag: null }))
          }}
          kinds={query.kinds}
          tag={query.tag}
          tags={tags}
          onKinds={(kinds) => {
            setSideExtra(null)
            setQuery((q) => ({ ...q, place: { type: 'all' }, kinds, tag: null }))
          }}
          onTag={(tag) => {
            setSideExtra(null)
            setQuery((q) => ({ ...q, place: { type: 'all' }, tag, kinds: [] }))
          }}
          onNotice={onNotice}
          op={op}
          protection={
            picker ? null : (
              <ProtectionSection
                lib={lib}
                onNotice={onNotice}
                onSetup={() => setProtectDlg({ type: 'setup' })}
                onUnlock={(area) => setProtectDlg({ type: 'unlock', area })}
                onNewFolder={() => setProtectDlg({ type: 'newFolder', parent: null })}
                onChangePassword={(area) => setProtectDlg({ type: 'change', area })}
                onNewRecoveryKey={(area) => setProtectDlg({ type: 'recovery', area })}
                onEncryptLibrary={() => setModeDlg('encrypt')}
                onLeaveEncrypted={() => setModeDlg('leave')}
              />
            )
          }
          onArea={picker ? undefined : onArea}
          onNewProtected={picker ? undefined : (parent) => setProtectDlg({ type: 'newFolder', parent })}
        />
    )
  }
  /** Import files / folder, favourite folders, Suggestions… and the subfolders switch (shown outside a picker). */
  function importControls(): React.JSX.Element {
    return (
      <div className="row">
        <button title="Choose photos, GIFs, videos or sound files to add; you will be asked whether to leave them where they are or copy them in" onClick={async () => setImportAsk({ paths: await window.api.pickFiles('media'), recursive: false })}>
          Import files
        </button>
        <button title="Choose a folder whose media to add (with its subfolders if “include subfolders” is ticked); you will be asked how to keep them" onClick={async () => setImportAsk({ paths: await window.api.pickFolder(), recursive })}>
          Import folder
        </button>
        {favorites.length > 0 && (
          <select
            aria-label="Import from a favourite folder"
            title="Favourite source folders (chosen in setup). Picking one asks how to import it, like Import folder."
            value=""
            onChange={(e) => e.target.value && setImportAsk({ paths: [e.target.value], recursive })}
          >
            <option value="">Favourite folders…</option>
            {favorites.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        )}
        <button title="Folder and title suggestions from the search model. Nothing changes until you accept, and you can undo it." onClick={() => setSugOpen(true)}>
          Suggestions…
        </button>
        <label className="check small" title="Also import files inside subfolders">
          <input type="checkbox" checked={recursive} onChange={(e) => setRecursive(e.target.checked)} />
          include subfolders
        </label>
      </div>
    )
  }
  const onCullKey = (e: React.KeyboardEvent): void => {
    if (picker) return
    const t = e.target as HTMLElement | null
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
    if (k >= '0' && k <= '5') {
      e.preventDefault()
      rateSel(Number(k) as AssetRating)
      return
    }
    if (k === 'p') {
      e.preventDefault()
      flagSel('pick')
      return
    }
    if (k === 'x') {
      e.preventDefault()
      flagSel('reject')
      return
    }
    if (k === 'u') {
      e.preventDefault()
      flagSel('none')
      return
    }
    if (k === '6') {
      e.preventDefault()
      colorSel('red')
      return
    }
    if (k === '7') {
      e.preventDefault()
      colorSel('yellow')
      return
    }
    if (k === '8') {
      e.preventDefault()
      colorSel('green')
      return
    }
    if (k === '9') {
      e.preventDefault()
      colorSel('blue')
      return
    }
    if (k === 'c' && !e.shiftKey) {
      e.preventDefault()
      setCompareMode((m) => (m === 'off' ? '2up' : m === '2up' ? '4up' : 'off'))
    }
  }

  function libraryBar(): React.JSX.Element {
    return (
      <div className="library-bar">
        {(picker || selection.count === 0) && (
          <>
            <span className="muted small">
              {selection.count ? `${selection.count.toLocaleString()} selected` : 'Click, Ctrl+click or Shift+click to select'}
            </span>
            {selectLinks}
          </>
        )}
        <div className="topbar-spacer" />
        {!picker && canUndoConform && (
          <Button
            title="Put the items you just conformed back at their previous locations"
            onClick={async () => {
              const ok = await libraryConformUndo()
              setCanUndoConform(false)
              onNotice(ok ? 'Conform undone.' : 'Nothing to undo.')
            }}
          >
            Undo conform
          </Button>
        )}
        {!picker && (
          <Button title="Point offline or moved items at the original files in a folder you choose. Matches by content, reel and timecode, then name; refuses anything unclear." onClick={() => void startConform()}>
            Conform to originals…
          </Button>
        )}
        {!picker && missing.length > 0 && (
          <button
            className="danger-btn"
            title="Look for moved files in a folder (same name and size first)"
            onClick={async () => {
              const r = await window.api.library.relink(missing.map((a) => a.id))
              if (r) onNotice(`Found ${r.found.toLocaleString()} of ${r.total.toLocaleString()} missing files.`)
            }}
          >
            Relink {missing.length.toLocaleString()} missing…
          </button>
        )}
        {picker ? (
          <>
            <button onClick={picker.onCancel}>Cancel</button>
            <button
              className="primary"
              disabled={!pickable().length || (!picker.multiple && pickable().length !== 1)}
              title={
                !pickable().length
                  ? 'Select an item that can be used here first (dimmed items can’t)'
                  : !picker.multiple && pickable().length !== 1
                    ? 'Select just one item'
                    : `Use the selected item${pickable().length === 1 ? '' : 's'}`
              }
              onClick={() => picker.onPick(pickable())}
            >
              {picker.title}
              {picker.multiple && pickable().length ? ` (${pickable().length.toLocaleString()})` : ''}
            </button>
          </>
        ) : (
          <button title="Find files whose content is exactly the same (across the Library, a folder, or the open project)" onClick={() => setDupOpen({ type: 'all' })}>
            Find duplicates…
          </button>
        )}
      </div>
    )
  }

  function browserShellMain(): React.JSX.Element {
    return (
        <section className="lib-main" aria-label="Library items" tabIndex={-1} onKeyDown={onCullKey} data-testid="lib-main">
          <div className="panel-header lib-head">
            {!picker && <LibrarySwitcher lib={lib} onNotice={onNotice} />}
            <h2>
              {headTitle} <span className="muted">{list.length.toLocaleString()} item{list.length === 1 ? '' : 's'}</span>{' '}
              <InfoTip topic="the Library"><span data-testid="lib-banner">{LIBRARY_BANNER}</span></InfoTip>
            </h2>
            {!picker && importControls()}
          </div>
          {crumbs.length > 1 && (
          <nav className="lib-crumbs small" aria-label="Current location in the Library">
            {crumbs.map((c, i, all) => (
              <span key={i}>
                {i > 0 && <span className="muted" aria-hidden> › </span>}
                {i === all.length - 1 ? (
                  <strong aria-current="page">{c.label}</strong>
                ) : (
                  <button className="link" onClick={() => { setPlace(c.place); setQuery((q) => ({ ...q, kinds: [], tag: null })) }}>{c.label}</button>
                )}
              </span>
            ))}
          </nav>
          )}
          {undoBar && !picker && (
            <div className="notice-bar row" role="status">
              <span>{undoBar}</span>
              <button className="link" onClick={() => void undoSuggestions()} title="Put the items back where they were">
                Undo
              </button>
              <button className="link" onClick={() => setUndoBar(null)} aria-label="Dismiss">
                ✕
              </button>
            </div>
          )}
          <ImportStatus running={running} last={picker ? null : last} onRetry={(paths) => setImportAsk({ paths, recursive: false })} />
          {!picker && <InterruptedImport lib={lib} onNotice={onNotice} />}
          <Toolbar
            lib={lib}
            query={query}
            setQuery={setQuery}
            prefs={prefs}
            onPrefs={onPrefs}
            tags={tags}
            dateChip={dateChip}
            onDateChip={setDateChip}
            resChip={resChip}
            onResChip={setResChip}
            compareMode={compareMode}
            onCompareMode={setCompareMode}
            searchRef={searchRef}
            sf4={{
              open: sf4FiltersOpen,
              setOpen: setSf4FiltersOpen,
              colour: sf4Colour,
              setColour: setSf4Colour,
              motion: sf4Motion,
              setMotion: setSf4Motion,
              scenes: sf4Scenes,
              setScenes: setSf4Scenes,
              shot: sf4Shot,
              setShot: setSf4Shot,
              speech: sf4Speech,
              setSpeech: setSf4Speech,
              face: sf4Face,
              setFace: setSf4Face,
              honesty
            }}
          />
          {libraryBar()}
          {!picker && selection.count > 0 && (
            <div className="lib-actionbar row" role="toolbar" aria-label={`Actions for ${selection.count.toLocaleString()} selected`} data-testid="lib-actionbar">
              <strong className="small">{selection.count.toLocaleString()} selected</strong>
              {selectLinks}
              {onAddToProject && (
                <button
                  title="Add the selected items to the open project (the Library title shows unless the project gives its own)"
                  onClick={() => {
                    const items = sel()
                    onAddToProject(items)
                    void op({ op: 'touch', ids: items.map((a) => a.id) })
                  }}
                >
                  Add to project
                </button>
              )}
              <button
                title={allFav ? 'Take the selected items out of the favourites' : 'Mark the selected items as favourites (★)'}
                onClick={() => void op({ op: 'setFavorite', ids: selection.ids(), favorite: !allFav })}
              >
                {allFav ? '★ Unfavourite' : '☆ Favourite'}
              </button>
              <Menu
                label="Rate ▾"
                title="Star rating 0–5 (keys 0–5). Independent of favourites."
                items={([0, 1, 2, 3, 4, 5] as AssetRating[]).map((r) => ({
                  label: r === 0 ? 'Clear stars' : `${'★'.repeat(r)}`,
                  onSelect: () => rateSel(r)
                }))}
              />
              <Menu
                label="Flag ▾"
                title="Pick or reject. Reject ≠ delete (Remove still asks first)."
                items={[
                  { label: 'Pick', onSelect: () => flagSel('pick') },
                  { label: 'Reject', onSelect: () => flagSel('reject') },
                  { label: 'Clear flag', onSelect: () => flagSel('none') }
                ]}
              />
              <Menu
                label="Colour ▾"
                title="Colour label (keys 6–9 for red/yellow/green/blue)"
                items={ASSET_COLOR_LABELS.map((c) => ({ label: COLOR_LABEL_NAME[c], onSelect: () => colorSel(c) }))}
              />
              <Menu
                label="Compare ▾"
                title="Compare 2-up or 4-up for culling. No AI best-shot."
                items={[
                  { label: '2-up', onSelect: () => setCompareMode('2up') },
                  { label: '4-up', onSelect: () => setCompareMode('4up') },
                  { label: 'Exit compare', onSelect: () => setCompareMode('off') }
                ]}
              />
              <button
                title="Add one or more tags to every selected item (used by search and the tag filter)"
                onClick={async () => {
                  const t = await askText('Tags to add (separate with commas)')
                  if (t) void op({ op: 'addTags', ids: selection.ids(), tags: t.split(',') })
                }}
              >
                Tag…
              </button>
              <Menu
                label="Move to ▾"
                title="Move the selected items to a folder. A folder protected differently asks first."
                items={[
                  { label: 'No folder (unfiled)', onSelect: () => void op({ op: 'moveAssets', ids: selection.ids(), folderId: null }) },
                  ...lib.folders.map((f) => ({ label: folderPath(lib.folders, f.id).map((x) => x.name).join(' / '), onSelect: () => void op({ op: 'moveAssets', ids: selection.ids(), folderId: f.id }) }))
                ]}
              />
              <button className="danger-btn" title="Asks first. Files outside the Library stay where they are; copies inside it go to its “removed” folder until you empty it." onClick={() => setRemoveAsk(sel())}>
                Remove…
              </button>
              <Menu label="More ▾" title="Collections, titles, thumbnails, copies, analysis and everything else for the selection" items={selectionItems} align="right" />
            </div>
          )}
          {compareMode !== 'off' && (
            <div className={`lib-compare lib-compare-${compareMode}`} data-testid="lib-compare" role="region" aria-label={`Compare ${compareMode === '2up' ? 'two' : 'four'} items`}>
              <div className="lib-compare-bar">
                <strong>{compareMode === '2up' ? 'Compare 2-up' : 'Compare 4-up'}</strong>
                <span className="muted small">Selection first, then neighbours. No AI ranking.</span>
                <button type="button" className="link" /* qa-ui-allow: Library compare exit */ onClick={() => setCompareMode('off')}>
                  Exit compare
                </button>
              </div>
              <div className="lib-compare-grid">
                {compareItems.map((a) => (
                  <button /* qa-ui-allow: Library compare slot */
                    key={a.id}
                    type="button"
                    className={`lib-compare-slot ${selection.has(a.id) ? 'selected' : ''}`}
                    onClick={(e) => selection.click(e, a.id)}
                    onDoubleClick={() => handlers.open(a)}
                    title={tipOf(a)}
                  >
                    <div className="thumb">
                      {!a.src ? <div className="thumb-placeholder">🔒</div> : <Thumb file={a.src} kind={a.kind} missing={a.missing} preview duration={a.duration ?? undefined} hdr={!!a.color && a.color.transfer !== 'sdr'} />}
                      <CullBadges a={a} />
                    </div>
                    <span className="lib-compare-title">{assetTitle(a)}</span>
                  </button>
                ))}
                {compareItems.length === 0 && <p className="muted">Select items to compare, or open compare with items in the list.</p>}
              </div>
            </div>
          )}
          {list.length === 0 ? (
            <div className="empty lib-empty" data-testid="lib-empty">
              {lib.assets.length === 0 ? (
                <EmptyState
                  model={libraryFirstModel(empty.title, empty.hint)}
                  handlers={{
                    'library.importFiles': async () => setImportAsk({ paths: await window.api.pickFiles('media'), recursive: false }),
                    'library.importFolder': async () => setImportAsk({ paths: await window.api.pickFolder(), recursive })
                  }}
                />
              ) : (
                <>
                  <strong>{empty.title}</strong>
                  <span className="muted">{empty.hint}</span>
                  {empty.title === 'No results' && (
                    <button
                      onClick={() => {
                        setSideExtra(null)
                        setDateChip('all')
                        setResChip('all')
                        clearSf4()
                        setQuery((q) => ({ ...DEFAULT_QUERY, place: q.place, sort: q.sort, desc: q.desc }))
                      }}
                    >
                      Clear search and filters
                    </button>
                  )}
                </>
              )}
            </div>
          ) : compareMode !== 'off' ? null : prefs.view === 'grid' ? (
            <VirtualGrid
              items={entries}
              minCardWidth={prefs.thumb}
              cardHeight={Math.round(prefs.thumb * 0.62) + 76 + (sf4Active ? 18 : 0)}
              reveal={revealReq && { key: revealReq.id, n: revealReq.n }}
              getKey={(e) => e.id}
              fullRow={(e) => e.type === 'head'}
              renderCard={(e) =>
                e.type === 'head' ? (
                  <GroupHead label={e.label} count={e.count} />
                ) : (
                  <Card a={e.a} selected={selection.has(e.id)} dim={!accept(e.a)} h={handlers} why={whyById.get(e.a.id)} />
                )
              }
            />
          ) : (
            <div className={`lib-rows ${prefs.view}`}>
              {prefs.view === 'table' && (
                <div className="lib-row lib-row-head" role="row">
                  <span>Title</span>
                  <span>Original file</span>
                  <span>Type</span>
                  <span>Length</span>
                  <span>Size (px)</span>
                  <span>File size</span>
                  <span>Taken</span>
                  <span>State</span>
                  <span>Where</span>
                </div>
              )}
              <VirtualGrid
                items={entries}
                minCardWidth={100000}
                cardHeight={prefs.view === 'table' ? 30 : 24}
                gap={2}
                overscan={10}
                reveal={revealReq && { key: revealReq.id, n: revealReq.n }}
                getKey={(e) => e.id}
                fullRow={(e) => e.type === 'head'}
                renderCard={(e) =>
                  e.type === 'head' ? (
                    <GroupHead label={e.label} count={e.count} />
                  ) : (
                    <Row a={e.a} table={prefs.view === 'table'} selected={selection.has(e.id)} dim={!accept(e.a)} h={handlers} why={whyById.get(e.a.id)} />
                  )
                }
              />
            </div>
          )}
          {!picker && <PrepLine lib={lib} onShowAttention={() => setQuery((q) => ({ ...q, status: 'attention' }))} />}
          {!picker && <StorageLine lib={lib} onNotice={onNotice} />}
        </section>
    )
  }
  function browserShellInspector(): React.JSX.Element | null {
    if (picker) return null
    return (
      <aside className="lib-inspector" aria-label="Item details" {...(detailAsset ? { 'data-testid': 'lib-details' } : {})}>
        {!detailAsset ? (
          <p className="muted small lib-inspector-empty">Select an item to see preview and details. Drag any item into a studio.</p>
        ) : (
          <>
            <div className="lib-inspector-preview">
              <button /* qa-ui-allow: LibraryV1 inspector preview play */
                type="button"
                className="lib-inspector-thumb"
                title={detailAsset.src ? 'Play in the media player' : 'Locked or unavailable'}
                disabled={!detailAsset.src}
                onClick={() => handlers.open(detailAsset)}
              >
                {!detailAsset.src ? (
                  <div className="thumb-placeholder">🔒</div>
                ) : (
                  <Thumb
                    file={detailAsset.src}
                    kind={detailAsset.kind}
                    missing={detailAsset.missing}
                    preview
                    hdr={!!detailAsset.color && detailAsset.color.transfer !== 'sdr'}
                  />
                )}
                {detailAsset.src && <span className="lib-inspector-play" aria-hidden />}
              </button>
              <span className={`badge ${detailAsset.kind}`}>{KIND_LABEL[detailAsset.kind]}</span>
            </div>
            <h3 className="lib-inspector-title">{assetTitle(detailAsset)}</h3>
            <dl className="lib-details small">
              {inspectorRows(detailAsset, detailCollections, projectUses).map((r) => (
                <Fragment key={r.label}>
                  <dt>{r.label}</dt>
                  <dd>{r.value}</dd>
                </Fragment>
              ))}
            </dl>
            <div className="lib-inspector-tags" aria-label="Tags">
              {detailAsset.tags.length === 0 ? (
                <span className="muted small">No tags</span>
              ) : (
                detailAsset.tags.map((t) => (
                  <button /* qa-ui-allow: LibraryV1 inspector tag chip */
                    key={t}
                    type="button"
                    className="lib-tag-chip"
                    title={`Show items tagged “${t}”`}
                    onClick={() => setQuery((q) => ({ ...q, place: { type: 'all' }, tag: t, kinds: [] }))}
                  >
                    {t}
                  </button>
                ))
              )}
              <button /* qa-ui-allow: LibraryV1 add tag chip */
                type="button"
                className="lib-tag-chip add"
                title="Add tags to this item"
                onClick={async () => {
                  const t = await askText('Tags to add (separate with commas)')
                  if (t) void op({ op: 'addTags', ids: [detailAsset.id], tags: t.split(',') })
                }}
              >
                +
              </button>
            </div>
            <div className="lib-inspector-actions">
              <Button kind="primary" disabled={!detailAsset.src} title="Play in the media player" onClick={() => handlers.open(detailAsset)}>
                Play
              </Button>
              {onAddToProject && (
                <Button
                  title="Add this item to the open project"
                  onClick={() => {
                    onAddToProject([detailAsset])
                    void op({ op: 'touch', ids: [detailAsset.id] })
                  }}
                >
                  Add to project
                </Button>
              )}
              <Menu
                label="Send to ▾"
                ariaLabel="Send to"
                title="Player queue or a project panel"
                items={[
                  {
                    label: 'Play next',
                    disabled: !detailAsset.src,
                    onSelect: () => void enqueuePlayer([{ path: detailAsset.src, title: assetTitle(detailAsset) }], 'next').then(onNotice)
                  },
                  {
                    label: 'Add to player queue',
                    disabled: !detailAsset.src,
                    onSelect: () => void enqueuePlayer([{ path: detailAsset.src, title: assetTitle(detailAsset) }], 'end').then(onNotice)
                  },
                  ...panelItems(() => [detailAsset])
                ]}
              />
            </div>
          </>
        )}
      </aside>
    )
  }
  function browserShellDialogs(): React.JSX.Element {
    return (
      <>
        {dupOpen && (
          <DuplicatesDialog
            lib={lib}
            initial={dupOpen}
            place={place.type === 'folder' || place.type === 'collection' ? { type: 'ids', ids: list.map((a) => a.id), label: `“${placeTitle(lib, place)}”` } : null}
            projectFiles={projectFiles}
            onUseOneFile={onUseOneFile}
            onNotice={onNotice}
            onClose={() => setDupOpen(null)}
          />
        )}
        {importAsk && importAsk.paths.length > 0 && (
          <ImportDialog
            count={importAsk.paths.length}
            folder={folderName}
            protectedTarget={intoProtected}
            lib={lib}
            onChoose={(how, dupes, removeOriginal) => {
              const { paths, recursive: rec } = importAsk
              setImportAsk(null)
              void startImport(paths, how, rec, dupes, removeOriginal)
            }}
            onCancel={() => setImportAsk(null)}
          />
        )}
        {protectDlg?.type === 'setup' && (
          <ProtectSetupDialog
            onCancel={() => setProtectDlg(null)}
            onDone={() => {
              setProtectDlg(null)
              onNotice('Protected folders are set up and unlocked. Use “+ New protected folder” to make one.')
            }}
          />
        )}
        {protectDlg?.type === 'unlock' && <ProtectUnlockDialog area={protectDlg.area} onCancel={() => setProtectDlg(null)} onDone={() => setProtectDlg(null)} />}
        {protectDlg?.type === 'change' && (
          <ChangePasswordDialog
            area={protectDlg.area}
            name={protectDlg.name}
            onCancel={() => setProtectDlg(null)}
            onDone={() => {
              setProtectDlg(null)
              onNotice('Password changed.')
            }}
          />
        )}
        {protectDlg?.type === 'recovery' && <NewRecoveryKeyDialog area={protectDlg.area} name={protectDlg.name} onCancel={() => setProtectDlg(null)} onDone={() => setProtectDlg(null)} />}
        {protectDlg?.type === 'newFolder' && (
          <NewProtectedFolderDialog
            lib={lib}
            parent={protectDlg.parent}
            onCancel={() => setProtectDlg(null)}
            onDone={async (id) => {
              setProtectDlg(null)
              await refreshLibrary()
              setPlace({ type: 'folder', id, deep: prefs.deep })
            }}
          />
        )}
        {conform && (
          <ConformDialog
            preview={conform}
            onClose={() => setConform(null)}
            onApplied={(n) => {
              setConform(null)
              setCanUndoConform(true)
              onNotice(`Conformed ${n.toLocaleString()} item${n === 1 ? '' : 's'} to originals. Use "Undo conform" in the Library bar to restore.`)
            }}
          />
        )}
        {removeAsk && (
          <RemoveDialog
            assets={removeAsk}
            lib={lib}
            onConfirm={async () => {
              const ids = removeAsk.map((a) => a.id)
              setRemoveAsk(null)
              if (await op({ op: 'remove', ids })) {
                selection.clear()
                onNotice(`Removed ${ids.length.toLocaleString()} item${ids.length === 1 ? '' : 's'} from the Library.`)
              }
            }}
            onCancel={() => setRemoveAsk(null)}
          />
        )}
        {transfer && <TransferDialog lib={lib} {...transfer} onNotice={onNotice} onClose={() => setTransfer(null)} />}
        {saveCopies && <SaveCopiesDialog items={saveCopies} onNotice={onNotice} onClose={() => setSaveCopies(null)} />}
        {ctxMenu && (
          <ContextMenu
            x={ctxMenu.x}
            y={ctxMenu.y}
            onClose={() => setCtxMenu(null)}
            items={[
              ...(picker
                ? []
                : (['next', 'end'] as const).map((where) => ({
                    label: where === 'next' ? 'Play next' : 'Add to player queue',
                    disabled: !ctxMenu.assets.some((a) => a.src),
                    title: where === 'next' ? 'Play after the current item in the media player' : 'Add to the end of the media player’s queue',
                    onSelect: () => void enqueuePlayer(ctxMenu.assets.map((a) => ({ path: a.src, title: assetTitle(a) })), where).then(onNotice)
                  }))),
              ...(onAddToProject && !picker
                ? [{ label: 'Add to project', title: 'Add these items to the open project', onSelect: () => onAddToProject(ctxMenu.assets) }]
                : []),
              ...panelItems(() => ctxMenu.assets).map((it, i) => ({ ...it, label: `Add to panel ${i + 1}…` }))
            ]}
          />
        )}
        {colAdd && (
          <CollectionAddDialog
            name={colAdd.name}
            onCancel={() => setColAdd(null)}
            onConfirm={async () => {
              const { id, ids } = colAdd
              setColAdd(null)
              const r = await window.api.library.op({ op: 'addToCollection', id, assetIds: ids })
              if (r.error) onNotice(r.error)
            }}
          />
        )}
        {sugOpen && (
          <SuggestionsDialog
            lib={lib}
            onClose={() => setSugOpen(false)}
            onDone={(msg) => {
              setSugOpen(false)
              setUndoBar(msg.split('.')[0] + '.')
              onNotice(msg)
            }}
          />
        )}
        {modeDlg === 'encrypt' && <EncryptLibraryDialog onNotice={onNotice} onClose={() => setModeDlg(null)} />}
        {modeDlg === 'leave' && <LeaveEncryptedDialog onNotice={onNotice} onClose={() => setModeDlg(null)} />}
      </>
    )
  }

  return (
    <div
      className={`library-ws ${dropActive ? 'drop-active' : ''} ${picker ? 'is-picker' : 'has-inspector'}`}
      onDragOver={(e) => {
        if (!picker && e.dataTransfer.types.includes('Files')) {
          e.preventDefault()
          setDropActive(true)
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropActive(false)
      }}
      onDrop={(e) => {
        setDropActive(false)
        if (picker || !e.dataTransfer.files.length) return
        e.preventDefault()
        setImportAsk({ paths: Array.from(e.dataTransfer.files).map((f) => window.api.pathForFile(f)), recursive })
      }}
    >
      {browserShellSidebar()}
      {browserShellMain()}
      {browserShellInspector()}
      {browserShellDialogs()}
    </div>
  )

}

function placeTitle(lib: LibrarySnapshot, p: LibraryPlace): string {
  switch (p.type) {
    case 'all':
      return 'All media'
    case 'favorites':
      return 'Favourites'
    case 'recent':
      return 'Recently used'
    case 'exports':
      return 'Finished exports'
    case 'unfiled':
      return 'Not in a folder'
    case 'folder':
      return folderPath(lib.folders, p.id).map((f) => f.name).join(' / ') || 'Folder'
    case 'collection':
      return lib.collections.find((c) => c.id === p.id)?.name ?? 'Collection'
    case 'smart':
      return lib.smartCollections.find((c) => c.id === p.id)?.name ?? 'Smart collection'
  }
}

/** One folder glyph for every folder; protected ones carry a small lock badge (separate-password ones a key). */
function FolderIcon({ kind }: { kind: 'plain' | 'protected' | 'separate' | 'locked' }): React.JSX.Element {
  const label = { plain: 'Folder', protected: 'Protected folder', separate: 'Folder with its own password', locked: 'Locked folder' }[kind]
  return (
    <span className={`lib-ficon ${kind}`} role="img" aria-label={label}>
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden>
        <path d="M1.5 4a1 1 0 0 1 1-1h3.6l1.4 1.5h6a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z" fill="currentColor" opacity="0.85" />
      </svg>
      {kind !== 'plain' && <span className="lib-ficon-badge" aria-hidden>{kind === 'separate' ? '🔑' : '🔒'}</span>}
    </span>
  )
}

function Sidebar({
  lib,
  place,
  sideExtra,
  onPlace,
  onSideExtra,
  kinds,
  tag,
  tags,
  onKinds,
  onTag,
  op,
  protection,
  onArea,
  onNewProtected,
  onNotice
}: {
  lib: LibrarySnapshot
  place: LibraryPlace
  sideExtra: SideExtra
  onPlace: (p: LibraryPlace) => void
  onSideExtra: (extra: SideExtra) => void
  kinds: AssetKind[]
  tag: string | null
  tags: string[]
  onKinds: (kinds: AssetKind[]) => void
  onTag: (tag: string | null) => void
  onNotice: (msg: string) => void
  op: (o: LibraryOp) => Promise<boolean>
  protection: React.ReactNode
  onArea?: (type: AreaAction, domain: string, name?: string) => void
  onNewProtected?: (parent: NewProtectedParent) => void
}): React.JSX.Element {
  const [dropOn, setDropOn] = useState<string | null>(null)
  // Folders the user folded away (remembered for this window only; nothing about it is stored with the Library).
  const [folded, setFolded] = useState<Set<string>>(() => new Set())
  const toggleFold = (id: string, to?: boolean): void =>
    setFolded((s) => {
      const n = new Set(s)
      if (to === undefined ? n.has(id) : !to) n.delete(id)
      else n.add(id)
      return n
    })
  // Arrow keys move between the places; Left/Right fold or unfold a folder (data-fold-id on its row).
  const onTreeKey = (e: React.KeyboardEvent<HTMLElement>): void => {
    const el = e.target as HTMLElement
    if (!el.closest('.lib-place')) return
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>('button.lib-place:not(:disabled)')]
    const i = all.indexOf(el.closest('.lib-place') as HTMLElement)
    const row = el.closest<HTMLElement>('[data-fold-id]')
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      all[Math.max(0, Math.min(all.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus()
    } else if (e.key === 'ArrowLeft' && row?.dataset.foldId) {
      e.preventDefault()
      toggleFold(row.dataset.foldId, false)
    } else if (e.key === 'ArrowRight' && row?.dataset.foldId) {
      e.preventDefault()
      toggleFold(row.dataset.foldId, true)
    }
  }
  const children = useMemo(() => {
    const m = new Map<string | null, Folder[]>()
    for (const f of lib.folders) m.set(f.parent ?? null, [...(m.get(f.parent ?? null) ?? []), f])
    for (const list of m.values()) list.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    return m
  }, [lib.folders])
  const counts = useMemo(() => {
    const c = { fav: 0, exports: 0, unfiled: 0, recent: 0, video: 0, audio: 0, image: 0, gif: 0, model3d: 0, captures: 0 }
    // Recents count only items that are visible now (an item in a locked area is not in lib.assets).
    const ids = new Set(lib.assets.map((a) => a.id))
    c.recent = new Set(lib.recent.filter((r) => ids.has(r.assetId)).map((r) => r.assetId)).size
    for (const a of lib.assets) {
      if (a.favorite) c.fav++
      if (isFinishedExportAsset(a)) c.exports++
      if (!a.folderId) c.unfiled++
      if (isBrowserCapture(a)) c.captures++
      c[a.kind]++
    }
    return c
  }, [lib.assets, lib.recent])
  const projects = useMemo(() => {
    const byPath = new Map<string, { path: string; name: string; count: number; seenAt: string }>()
    const visible = new Set(lib.assets.map((a) => a.id))
    for (const r of lib.references) {
      const count = r.assetIds.reduce((n, id) => n + (visible.has(id) ? 1 : 0), 0)
      if (!count) continue
      const prev = byPath.get(r.path.toLowerCase())
      if (!prev || Date.parse(r.seenAt) > Date.parse(prev.seenAt)) {
        byPath.set(r.path.toLowerCase(), { path: r.path, name: r.name, count, seenAt: r.seenAt })
      }
    }
    return [...byPath.values()].sort((a, b) => Date.parse(b.seenAt) - Date.parse(a.seenAt) || a.name.localeCompare(b.name))
  }, [lib.references, lib.assets])
  const key = placeKey(place)
  const kindActive = (k: AssetKind): boolean => !sideExtra && place.type === 'all' && kinds.length === 1 && kinds[0] === k && !tag
  const allActive = !sideExtra && place.type === 'all' && kinds.length === 0 && !tag
  // Folder picture (spec 25): the first picture-bearing, present item filed directly in each folder. Protected items
  // follow the usual rules (the Thumb shows nothing while their area is locked, and never plain pictures of them).
  const folderPic = useMemo(() => {
    const m = new Map<string, AssetView>()
    for (const a of lib.assets) if (a.folderId && !a.missing && (a.kind === 'image' || a.kind === 'video' || a.kind === 'gif') && !m.has(a.folderId)) m.set(a.folderId, a)
    return m
  }, [lib.assets])

  const dropProps = (target: string, onIds: (ids: string[]) => void): React.HTMLAttributes<HTMLElement> => ({
    onDragOver: (e) => {
      if (!e.dataTransfer.types.includes(DRAG_TYPE)) return
      e.preventDefault()
      setDropOn(target)
    },
    onDragLeave: () => setDropOn((d) => (d === target ? null : d)),
    onDrop: (e) => {
      const raw = e.dataTransfer.getData(DRAG_TYPE)
      setDropOn(null)
      if (!raw) return
      e.preventDefault()
      e.stopPropagation()
      onIds(JSON.parse(raw) as string[])
    }
  })

  const item = (p: LibraryPlace, label: React.ReactNode, count: number | null, extra?: React.HTMLAttributes<HTMLElement>, tip?: string, pic?: AssetView): React.JSX.Element => (
    <button
      key={placeKey(p)}
      className={`lib-place ${key === placeKey(p) ? 'active' : ''} ${dropOn === placeKey(p) ? 'drop-on' : ''}`}
      aria-current={key === placeKey(p) ? 'true' : undefined}
      title={tip}
      onClick={() => onPlace(p)}
      {...extra}
    >
      {pic && (
        <span className="lib-folder-pic" aria-hidden>
          <Thumb file={pic.src} kind={pic.kind === 'audio' ? 'image' : pic.kind} />
        </span>
      )}
      <span className="lib-place-label">{label}</span>
      {count != null && <span className="muted small">{count.toLocaleString()}</span>}
    </button>
  )

  const lockedDomains = new Set(lib.locked.map((l) => l.id))
  const separate = (f: Folder): boolean => f.protection === 'separate'
  const lockedTip = (domain: string): string => {
    const kind = lib.protection.areas.find((a) => a.id === domain)?.kind
    const state = kind === 'separate' ? PROTECTION_STATE_LABEL.needsPassword : PROTECTION_STATE_LABEL.locked
    return `${state}. Its contents, names and thumbnails are hidden until it is unlocked.${onArea ? ' Click to unlock.' : ''}`
  }
  const tree = (parent: string | null, depth: number): React.ReactNode =>
    (children.get(parent) ?? []).map((f) =>
      f.domain && lockedDomains.has(f.domain) ? (
        // A locked protected folder: only its neutral label is known.
        <div key={f.id} style={{ paddingLeft: depth * 12 }}>
          <button className="lib-place locked" title={lockedTip(f.domain)} onClick={() => onArea?.('unlock', f.domain!)} disabled={!onArea}>
            <FolderIcon kind="locked" />
            <span className="lib-place-label">{f.name}</span>
          </button>
        </div>
      ) : (
      <div key={f.id} style={{ paddingLeft: depth * 12 }}>
        <div className="lib-folder-row" data-fold-id={children.get(f.id)?.length ? f.id : undefined}>
          {children.get(f.id)?.length ? (
            <button
              className="lib-fold"
              aria-label={`${folded.has(f.id) ? 'Expand' : 'Collapse'} folder ${f.name}`}
              aria-expanded={!folded.has(f.id)}
              tabIndex={-1}
              onClick={() => toggleFold(f.id)}
            >
              {folded.has(f.id) ? '▸' : '▾'}
            </button>
          ) : (
            <span className="lib-fold" aria-hidden />
          )}
          {item(
            { type: 'folder', id: f.id, deep: true },
            <>
              <FolderIcon kind={separate(f) ? 'separate' : f.domain ? 'protected' : 'plain'} /> {f.name}
            </>,
            null,
            dropProps(`folder:${f.id}`, (ids) => void op({ op: 'moveAssets', ids, folderId: f.id })),
            separate(f)
              ? `${PROTECTION_STATE_LABEL.unlocked}, with its own password: files imported here are kept as encrypted copies`
              : f.domain
                ? `${f.protection === 'inherit' ? PROTECTION_STATE_LABEL.inherited : PROTECTION_STATE_LABEL.unlocked}: files imported here are kept as encrypted copies`
                : 'Drop items here to move them into this folder',
            folderPic.get(f.id)
          )}
          <Menu
            label="⋯"
            ariaLabel={`Folder ${f.name}`}
            title="New subfolder, rename, move or remove this folder"
            className="lib-folder-menu"
            items={[
              ...(separate(f) && onArea
                ? [
                    {
                      label: 'Lock',
                      title: 'Hide this folder’s contents, names and thumbnails until its password is entered again',
                      onSelect: () => void window.api.library.protectLock([f.domain!])
                    },
                    { label: 'Change password…', onSelect: () => onArea('change', f.domain!, f.name) },
                    {
                      label: 'Recovery key…',
                      title: 'Make a new recovery key for this folder; it opens only this folder’s protected area',
                      onSelect: () => onArea('recovery', f.domain!, f.name)
                    }
                  ]
                : []),
              {
                label: 'New subfolder…',
                onSelect: async () => {
                  const name = await askText('Name of the new folder')
                  if (name) void op({ op: 'createFolder', name, parent: f.id })
                }
              },
              ...(onNewProtected
                ? [{ label: 'New protected folder inside…', onSelect: () => onNewProtected({ id: f.id, name: f.name, protectedAlready: !!f.domain }) }]
                : []),
              {
                label: 'Rename…',
                onSelect: async () => {
                  const name = await askText('Folder name', f.name)
                  if (name) void op({ op: 'renameFolder', id: f.id, name })
                }
              },
              {
                label: 'Move to',
                items: [
                  { label: 'Top level', onSelect: () => void op({ op: 'moveFolder', id: f.id, parent: null }) },
                  ...lib.folders
                    .filter((o) => o.id !== f.id)
                    .map((o) => ({ label: folderPath(lib.folders, o.id).map((x) => x.name).join(' / '), onSelect: () => void op({ op: 'moveFolder', id: f.id, parent: o.id }) }))
                ]
              },
              {
                label: 'Remove (empty folders only)',
                title: 'Removes the folder only if it holds no items or subfolders; move them out first',
                onSelect: () => void op({ op: 'deleteFolder', id: f.id })
              }
            ]}
          />
        </div>
        {!folded.has(f.id) && tree(f.id, depth + 1)}
      </div>
      )
    )

  return (
    <nav className="lib-side" aria-label="Library places" onKeyDown={onTreeKey}>
      <button /* qa-ui-allow: LibraryV1 All media place */
        className={`lib-place ${allActive ? 'active' : ''}`}
        aria-current={allActive ? 'true' : undefined}
        title="Show every unlocked item in the Library, in any folder"
        onClick={() => onPlace({ type: 'all' })}
      >
        <span className="lib-place-label">All media</span>
        <span className="muted small">{lib.assets.length.toLocaleString()}</span>
      </button>
      {KIND_SIDE.map(({ kind, label }) => (
        <button /* qa-ui-allow: LibraryV1 kind filter place */
          key={kind}
          className={`lib-place lib-place-child ${kindActive(kind) ? 'active' : ''}`}
          aria-current={kindActive(kind) ? 'true' : undefined}
          title={`Show only ${label.toLowerCase()} in the Library`}
          onClick={() => onKinds([kind])}
        >
          <span className="lib-place-label">{label}</span>
          <span className="muted small">{counts[kind].toLocaleString()}</span>
        </button>
      ))}
      {projects.length > 0 && (
        <>
          <div className="lib-side-head">
            <span>Projects</span>
          </div>
          {projects.map((p) => {
            const active = sideExtra?.type === 'project' && sideExtra.path === p.path
            return (
              <button /* qa-ui-allow: LibraryV1 project place */
                key={p.path}
                className={`lib-place ${active ? 'active' : ''}`}
                aria-current={active ? 'true' : undefined}
                title={`Show Library items used in “${p.name}” (from project references)`}
                onClick={() => onSideExtra({ type: 'project', path: p.path })}
              >
                <span className="lib-place-label">{p.name}</span>
                <span className="muted small">{p.count.toLocaleString()}</span>
              </button>
            )
          })}
        </>
      )}
      {item(
        { type: 'favorites' },
        '★ Favourites',
        counts.fav,
        dropProps('favorites', (ids) => void op({ op: 'setFavorite', ids, favorite: true })),
        'Show items marked as favourites. Drop items here to mark them as favourites.'
      )}
      {item({ type: 'recent' }, 'Recently used', counts.recent, undefined, 'Show items recently added to a project, most recent first')}
      {item({ type: 'exports' }, 'Finished exports', counts.exports, undefined, 'Videos made by Export (listed here automatically; the files stay where they were saved)')}
      {item(
        { type: 'unfiled' },
        'Not in a folder',
        counts.unfiled,
        dropProps('unfiled', (ids) => void op({ op: 'moveAssets', ids, folderId: null })),
        'Show items that are in no folder. Drop items here to take them out of their folder.'
      )}
      <div className="lib-side-head">
        <span>Folders</span>
        <button
          className="link small"
          title="New top-level folder"
          onClick={async () => {
            const name = await askText('Name of the new folder')
            if (name) void op({ op: 'createFolder', name, parent: null })
          }}
        >
          + New
        </button>
      </div>
      {tree(null, 0)}
      {lib.locked
        // Areas inside a locked one aren't listed at all; the shared area is unlocked from the section below.
        .filter((l) => (!l.folderId || !lib.folders.some((f) => f.id === l.folderId)) && !(l.parent && lockedDomains.has(l.parent)) && l.id !== lib.protection.areas.find((a) => a.kind === 'shared')?.id)
        .map((l) => (
          <button key={l.id} className="lib-place locked" title={lockedTip(l.id)} onClick={() => onArea?.('unlock', l.id)} disabled={!onArea}>
            <FolderIcon kind="locked" />
            <span className="lib-place-label">{l.label}</span>
          </button>
        ))}
      {protection}
      <div className="lib-side-head">
        <span>Collections</span>
        <InfoTip topic="collections">Collections group items from anywhere in the Library without copying them or changing their protection. Removing an item from a collection keeps it in the Library.</InfoTip>
        <button
          className="link small"
          title="New collection"
          onClick={async () => {
            const name = await askText('Name of the new collection')
            if (name) void op({ op: 'createCollection', name, assetIds: [] })
          }}
        >
          + New
        </button>
      </div>
      {lib.collections.map((c) => (
        <div key={c.id} className="lib-folder-row">
          {item({ type: 'collection', id: c.id }, c.name, c.assetIds.length, dropProps(`collection:${c.id}`, (ids) => void op({ op: 'addToCollection', id: c.id, assetIds: ids })), 'Drop items here to add them')}
          <Menu
            label="⋯"
            ariaLabel={`Collection ${c.name}`}
            title="Rename or remove this collection"
            className="lib-folder-menu"
            items={[
              {
                label: 'Rename…',
                onSelect: async () => {
                  const name = await askText('Collection name', c.name)
                  if (name) void op({ op: 'renameCollection', id: c.id, name })
                }
              },
              { label: 'Remove collection (items stay in the Library)', onSelect: () => void op({ op: 'deleteCollection', id: c.id }) }
            ]}
          />
        </div>
      ))}
      <SmartSection lib={lib} askText={askText} onNotice={onNotice} renderItem={(id, label, tip) => item({ type: 'smart', id }, label, null, undefined, tip)} />
      {tags.length > 0 && (
        <>
          <div className="lib-side-head">
            <span>Tags</span>
          </div>
          {tags.map((t) => {
            const n = lib.assets.reduce((c, a) => c + (a.tags.includes(t) ? 1 : 0), 0)
            return (
              <button /* qa-ui-allow: LibraryV1 tag place */
                key={t}
                className={`lib-place ${!sideExtra && tag === t ? 'active' : ''}`}
                aria-current={!sideExtra && tag === t ? 'true' : undefined}
                title={`Show items tagged “${t}”`}
                onClick={() => onTag(t)}
              >
                <span className="lib-place-label">{t}</span>
                <span className="muted small">{n.toLocaleString()}</span>
              </button>
            )
          })}
        </>
      )}
      <div className="lib-side-head">
        <span>Captures</span>
      </div>
      <button /* qa-ui-allow: LibraryV1 captures place */
        className={`lib-place ${sideExtra?.type === 'captures' ? 'active' : ''}`}
        aria-current={sideExtra?.type === 'captures' ? 'true' : undefined}
        title="Items saved from Browser downloads (origin download or a recorded download source)"
        onClick={() => onSideExtra({ type: 'captures' })}
      >
        <span className="lib-place-label">Captures (Browser)</span>
        <span className="muted small">{counts.captures.toLocaleString()}</span>
      </button>
    </nav>
  )
}

function cSearchFocus(ref: React.RefObject<HTMLInputElement | null>): void {
  const el = ref.current
  if (!el) return
  el.focus()
  el.select()
}

type Sf4Toolbar = {
  open: boolean
  setOpen: (v: boolean) => void
  colour: 'all' | 'dark' | 'bright'
  setColour: (v: 'all' | 'dark' | 'bright') => void
  motion: 'all' | 'calm' | 'busy' | 'moderate'
  setMotion: (v: 'all' | 'calm' | 'busy' | 'moderate') => void
  scenes: boolean
  setScenes: (v: boolean) => void
  shot: boolean
  setShot: (v: boolean) => void
  speech: boolean
  setSpeech: (v: boolean) => void
  face: string
  setFace: (v: string) => void
  honesty: string | null
}

function Toolbar({
  lib,
  query,
  setQuery,
  prefs,
  onPrefs,
  tags,
  dateChip,
  onDateChip,
  resChip,
  onResChip,
  compareMode,
  onCompareMode,
  searchRef,
  sf4
}: {
  lib: LibrarySnapshot
  query: LibraryQuery
  setQuery: React.Dispatch<React.SetStateAction<LibraryQuery>>
  prefs: LibraryPrefs
  onPrefs: (p: LibraryPrefs) => void
  tags: string[]
  dateChip: DateChip
  onDateChip: (v: DateChip) => void
  resChip: ResChip
  onResChip: (v: ResChip) => void
  compareMode: LibraryCompareMode
  onCompareMode: (m: LibraryCompareMode) => void
  searchRef: React.RefObject<HTMLInputElement | null>
  sf4: Sf4Toolbar
}): React.JSX.Element {
  const set = (patch: Partial<LibraryQuery>): void => setQuery((q) => ({ ...q, ...patch }))
  const dateSort = query.sort === 'imported' || query.sort === 'captured' || query.sort === 'modified'
  const [more, setMore] = useState(false)
  const typeChip = (query.kinds[0] ?? 'all') as 'all' | AssetKind
  return (
    <div className="lib-toolbar" role="toolbar" aria-label="Search, filter, sort and view">
      <div className="lib-filter-chips" role="group" aria-label="Type, date, resolution, tags and rating">
        <div className="lib-filter-chip" data-testid="lib-filter-type">
          <span className="lib-filter-chip-label">Type</span>
          <SegmentedControl
            label="Type filter"
            value={typeChip}
            onChange={(id) => set({ kinds: id === 'all' ? [] : [id] })}
            items={[
              { id: 'all', label: 'All', title: 'All types' },
              { id: 'video', label: 'Video', title: 'Videos only' },
              { id: 'audio', label: 'Audio', title: 'Sound only' },
              { id: 'image', label: 'Images', title: 'Photos only' },
              { id: 'gif', label: 'GIFs', title: 'GIFs only' }
            ]}
          />
        </div>
        <div className="lib-filter-chip" data-testid="lib-filter-date">
          <span className="lib-filter-chip-label">Date</span>
          <SegmentedControl
            label="Date filter"
            value={dateChip}
            onChange={onDateChip}
            items={[
              { id: 'all', label: 'Any', title: 'Any import or capture date' },
              { id: 'week', label: 'Week', title: 'Imported or shot in the last 7 days' },
              { id: 'month', label: 'Month', title: 'Imported or shot in the last 31 days' }
            ]}
          />
        </div>
        <div className="lib-filter-chip" data-testid="lib-filter-resolution">
          <span className="lib-filter-chip-label">Resolution</span>
          <SegmentedControl
            label="Resolution filter"
            value={resChip}
            onChange={onResChip}
            items={[
              { id: 'all', label: 'Any', title: 'Any resolution' },
              { id: 'hd', label: 'HD+', title: '1280×720 or larger' },
              { id: 'uhd', label: '4K+', title: '3840×2160 or larger' }
            ]}
          />
        </div>
        <label className="lib-filter-chip" data-testid="lib-filter-tags">
          <span className="lib-filter-chip-label">Tags</span>
          <select /* qa-ui-allow: LibraryV1 Tags filter chip */
            aria-label="Tag chip"
            title="Show only items with this tag"
            value={query.tag ?? ''}
            onChange={(e) => set({ tag: e.target.value || null })}
          >
            <option value="">Any tag</option>
            {tags.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <div className="lib-filter-chip" data-testid="lib-filter-rating">
          <span className="lib-filter-chip-label">Favourites</span>
          <SegmentedControl
            label="Favourites filter"
            value={query.favorites ? 'fav' : 'all'}
            onChange={(id) => set({ favorites: id === 'fav' })}
            items={[
              { id: 'all', label: 'Any', title: 'Favourites and others' },
              { id: 'fav', label: '★', title: 'Favourites only' }
            ]}
          />
        </div>
        <label className="lib-filter-chip" data-testid="lib-filter-stars">
          <span className="lib-filter-chip-label">Stars</span>
          <select /* qa-ui-allow: Library cull Stars filter chip */
            aria-label="Minimum star rating"
            title="Show items with at least this many stars (0 = any)"
            value={String(query.ratingMin)}
            onChange={(e) => set({ ratingMin: Number(e.target.value) as AssetRating })}
          >
            <option value="0">Any stars</option>
            <option value="1">★+</option>
            <option value="2">★★+</option>
            <option value="3">★★★+</option>
            <option value="4">★★★★+</option>
            <option value="5">★★★★★</option>
          </select>
        </label>
        <label className="lib-filter-chip" data-testid="lib-filter-flag">
          <span className="lib-filter-chip-label">Flag</span>
          <select /* qa-ui-allow: Library cull Flag filter chip */
            aria-label="Flag filter"
            title="Filter by pick/reject. Hide rejects does not delete files."
            value={query.flag}
            onChange={(e) => set({ flag: e.target.value as AssetFlagFilter })}
          >
            {(Object.keys(FLAG_FILTER_LABEL) as AssetFlagFilter[]).map((f) => (
              <option key={f} value={f}>
                {FLAG_FILTER_LABEL[f]}
              </option>
            ))}
          </select>
        </label>
        <label className="lib-filter-chip" data-testid="lib-filter-color-label">
          <span className="lib-filter-chip-label">Colour</span>
          <select /* qa-ui-allow: Library cull Colour filter chip */
            aria-label="Colour label filter"
            title="Show only items with this colour label"
            value={query.colorLabel ?? ''}
            onChange={(e) => set({ colorLabel: (e.target.value || null) as AssetColorLabel | null })}
          >
            <option value="">Any colour</option>
            {ASSET_COLOR_LABELS.filter((c) => c !== 'none').map((c) => (
              <option key={c} value={c}>
                {COLOR_LABEL_NAME[c]}
              </option>
            ))}
            <option value="none">No colour</option>
          </select>
        </label>
      </div>
      <div className="lib-toolbar-row" aria-label="Search and filters" role="group">
      <input
        ref={searchRef}
        type="search"
        data-testid="lib-smart-search"
        placeholder="Search words, colour:dark, motion:calm, face:Name…"
        aria-label="Smart search the Library"
        title="Words match titles, file names, tags and analysis. Add colour:dark, motion:calm, face:Name, scenes or speech. Similar items follow when search by meaning is on. Locked folders never appear."
        value={query.words}
        onChange={(e) => set({ words: e.target.value })}
      />
      <button
        type="button"
        className="lib-toolbar-toggle small"
        data-testid="lib-smart-filters-toggle"
        aria-expanded={sf4.open}
        title="Show colour, motion, scenes, shots, speech and face-group filters"
        onClick={() => sf4.setOpen(!sf4.open)}
      >
        Attributes ▾
      </button>
      <select aria-label="State" title="Preparation state, missing files and exact duplicates" value={query.status} onChange={(e) => set({ status: e.target.value as LibraryQuery['status'] })}>
        <option value="all">Any state</option>
        <option value="pending">Being prepared</option>
        <option value="attention">Needs attention</option>
        <option value="missing">Missing files</option>
        <option value="duplicates">Exact duplicates</option>
      </select>
      {lib.mode !== 'plain' && (
        <select aria-label="Protection" title="Unencrypted or encrypted items (locked areas never appear)" value={query.protection} onChange={(e) => set({ protection: e.target.value as LibraryQuery['protection'] })}>
          <option value="all">Any protection</option>
          <option value="plain">Unencrypted</option>
          <option value="protected">Encrypted</option>
        </select>
      )}
      <div className="seg" role="radiogroup" aria-label="View">
        {(['grid', 'table', 'list'] as const).map((v) => (
          <button key={v} role="radio" aria-checked={prefs.view === v} className={prefs.view === v ? 'active' : ''} aria-label={{ grid: 'Thumbnails', table: 'Details table', list: 'Compact list' }[v]}
            title={{ grid: 'Show items as thumbnails', table: 'Show items as a table with type, length, size, date, state and location', list: 'Show items as a compact one-line list' }[v]} onClick={() => onPrefs({ ...prefs, view: v })}>
            {{ grid: '▦', table: '☰', list: '≡' }[v]}
          </button>
        ))}
      </div>
      <div className="lib-filter-chip" data-testid="lib-compare-toggle">
        <span className="lib-filter-chip-label">Compare</span>
        <SegmentedControl
          label="Compare layout"
          value={compareMode}
          onChange={(id) => onCompareMode(id as LibraryCompareMode)}
          items={[
            { id: 'off', label: 'Off', title: 'Leave compare and use the normal grid or list' },
            { id: '2up', label: '2↑', title: 'Compare two items side by side' },
            { id: '4up', label: '4↑', title: 'Compare four items' }
          ]}
        />
      </div>
      <button
        className="lib-toolbar-toggle small"
        aria-expanded={more}
        title="Show or hide sort, group, subfolders and thumbnail size"
        onClick={() => setMore((v) => !v)}
      >
        Sort ▾
      </button>
      </div>
      {sf4.open && (
        <div className="lib-filter-chips lib-sf4-chips" role="group" aria-label="Smart search attributes" data-testid="lib-smart-filters">
          <div className="lib-filter-chip" data-testid="lib-sf4-colour">
            <span className="lib-filter-chip-label">Colour</span>
            <SegmentedControl
              label="Colour attribute"
              value={sf4.colour}
              onChange={(id) => sf4.setColour(id as 'all' | 'dark' | 'bright')}
              items={[
                { id: 'all', label: 'Any', title: 'Any colour analysis' },
                { id: 'dark', label: 'Dark', title: 'Dark / underexposed look' },
                { id: 'bright', label: 'Bright', title: 'Bright look' }
              ]}
            />
          </div>
          <div className="lib-filter-chip" data-testid="lib-sf4-motion">
            <span className="lib-filter-chip-label">Motion</span>
            <SegmentedControl
              label="Motion attribute"
              value={sf4.motion}
              onChange={(id) => sf4.setMotion(id as 'all' | 'calm' | 'busy' | 'moderate')}
              items={[
                { id: 'all', label: 'Any', title: 'Any motion / pace' },
                { id: 'calm', label: 'Calm', title: 'Calm / slow pace' },
                { id: 'moderate', label: 'Mid', title: 'Moderate pace' },
                { id: 'busy', label: 'Busy', title: 'Busy / fast cuts' }
              ]}
            />
          </div>
          <div className="lib-filter-chip" data-testid="lib-sf4-scenes">
            <span className="lib-filter-chip-label">Scenes</span>
            <Switch label="Has scene changes" checked={sf4.scenes} onChange={sf4.setScenes} title="Only items with scene-change analysis" />
          </div>
          <div className="lib-filter-chip" data-testid="lib-sf4-shot">
            <span className="lib-filter-chip-label">Shots</span>
            <Switch
              label="Has shot boundaries"
              checked={sf4.shot}
              onChange={sf4.setShot}
              title="Only items with shot / scene-boundary analysis (including single-shot)"
            />
          </div>
          <div className="lib-filter-chip" data-testid="lib-sf4-speech">
            <span className="lib-filter-chip-label">Speech</span>
            <Switch label="Has speech transcript" checked={sf4.speech} onChange={sf4.setSpeech} title="Only items with a speech transcript (when a speech engine is registered)" />
          </div>
          <div className="lib-filter-chip" data-testid="lib-sf4-face">
            <SearchField
              label="Face group"
              value={sf4.face}
              onChange={sf4.setFace}
              placeholder="Name…"
              testId="lib-sf4-face-input"
            />
          </div>
        </div>
      )}
      {sf4.honesty && (
        <p className="muted small lib-sf4-honesty" data-testid="lib-sf4-honesty" role="note">
          {sf4.honesty}
        </p>
      )}
      <div className={`lib-toolbar-row lib-toolbar-more${more ? ' open' : ''}`} aria-label="Sort, group and view" role="group">
      <select aria-label="Sort by" title="What the list is sorted by. Remembered for the Library view; doesn't change any item." value={prefs.sort} onChange={(e) => { const sort = e.target.value as LibrarySort; onPrefs({ ...prefs, sort, desc: defaultLibraryDesc(sort) }) }}>
        {(Object.keys(SORT_LABEL) as LibrarySort[]).map((s) => (
          <option key={s} value={s}>
            {SORT_LABEL[s]}
          </option>
        ))}
      </select>
      <button className="icon-btn" aria-label={prefs.desc ? 'Descending' : 'Ascending'} title={prefs.desc ? 'Newest, largest or last first (click to reverse)' : 'Oldest, smallest or first first (click to reverse)'} onClick={() => onPrefs({ ...prefs, desc: !prefs.desc })}>
        {prefs.desc ? '↓' : '↑'}
      </button>
      <select aria-label="Group by" title="Split the list into headed groups. Only changes how the list is shown; doesn't change any item. By month needs a date sort." value={prefs.groupBy} onChange={(e) => onPrefs({ ...prefs, groupBy: e.target.value as LibraryGroupBy })}>
        {LIBRARY_GROUPS.map((g) => (
          <option key={g} value={g} disabled={g === 'month' && !dateSort}>
            {GROUP_LABEL[g]}
          </option>
        ))}
      </select>
      <label className="check small" title="Folders also show what is in their subfolders">
        <input type="checkbox" checked={prefs.deep} onChange={(e) => onPrefs({ ...prefs, deep: e.target.checked })} />
        subfolders
      </label>
      {prefs.view === 'grid' && (
        <input
          type="range"
          min={90}
          max={320}
          step={10}
          value={prefs.thumb}
          aria-label="Thumbnail size"
          title={`Thumbnail size: ${prefs.thumb} px (90–320 px). Changes only how big thumbnails are shown here.`}
          onChange={(e) => onPrefs({ ...prefs, thumb: Number(e.target.value) })}
        />
      )}
      </div>
    </div>
  )
}

const GroupHead = ({ label, count }: { label: string; count: number }): React.JSX.Element => (
  <div className="lib-group-head">
    {label} <span className="muted small">{count.toLocaleString()}</span>
  </div>
)

/**
 * Keyboard path for a Library card or row (UI11): Enter opens, Space selects (Ctrl/Shift extend like the mouse), arrows move
 * the focus to the neighbouring item that is currently drawn (the list is virtualised), Shift+F10 / the menu key opens the menu.
 */
function itemKey(e: React.KeyboardEvent<HTMLElement>, a: AssetView, h: ItemHandlers): void {
  if (e.target !== e.currentTarget) return
  const el = e.currentTarget
  if (e.key === 'Enter') {
    e.preventDefault()
    h.open(a)
  } else if (e.key === ' ') {
    e.preventDefault()
    h.click(e, a.id)
  } else if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
    e.preventDefault()
    const r = el.getBoundingClientRect()
    h.menu({ preventDefault() {}, stopPropagation() {}, clientX: r.left + 12, clientY: r.top + 12 } as unknown as React.MouseEvent, a.id)
  } else if (e.key.startsWith('Arrow')) {
    const all = [...document.querySelectorAll<HTMLElement>('[data-lib-item]')]
    const i = all.indexOf(el)
    if (i < 0) return
    let to: HTMLElement | undefined
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') to = all[i + (e.key === 'ArrowRight' ? 1 : -1)]
    else {
      const r = el.getBoundingClientRect()
      const down = e.key === 'ArrowDown'
      const cand = down ? all.slice(i + 1) : all.slice(0, i).reverse()
      to = cand.find((c) => {
        const b = c.getBoundingClientRect()
        return (down ? b.top > r.top + 2 : b.top < r.top - 2) && Math.abs(b.left - r.left) < 4
      })
    }
    if (to) {
      e.preventDefault()
      to.focus()
      to.scrollIntoView({ block: 'nearest' })
    }
  }
}

interface ItemHandlers {
  menu: (e: React.MouseEvent, id: string) => void
  click: (e: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }, id: string) => void
  rename: (id: string, text: string) => void
  favorite: (id: string, on: boolean) => void
  dragStart: (e: React.DragEvent, id: string) => void
  open: (a: AssetView) => void
}

const tipOf = (a: AssetView): string =>
  [assetTitle(a), `File: ${a.originalName}`, whereOf(a), sourceText(a.source), a.tags.length ? `Tags: ${a.tags.join(', ')}` : ''].filter(Boolean).join('\n')

function SourceChip({ a }: { a: AssetView }): React.JSX.Element {
  const b = sourceBadge(a)
  return (
    <span className={`lib-chip lib-src ${b.warn ? 'warn-chip' : ''}`} title={b.tip}>
      {b.label === 'Encrypted' ? '🔐 ' : ''}
      {b.warn ? 'Unencrypted copy' : b.label}
    </span>
  )
}

/** Stars, pick/reject flag and colour label overlays (IG-2). */
function CullBadges({ a }: { a: AssetView }): React.JSX.Element | null {
  const stars = assetRating(a)
  const flag = assetFlag(a)
  const color = assetColorLabel(a)
  if (!stars && flag === 'none' && color === 'none') return null
  return (
    <div className="lib-cull" data-testid="lib-cull-badges">
      {color !== 'none' && (
        <span className="lib-color-dot" data-color={color} title={`Colour: ${COLOR_LABEL_NAME[color]}`} aria-label={`Colour ${COLOR_LABEL_NAME[color]}`}>
          ●
        </span>
      )}
      {flag !== 'none' && (
        <span className={`lib-flag lib-flag-${flag}`} title={flag === 'pick' ? 'Pick' : 'Reject (hidden when filtered; not deleted)'}>
          {flag === 'pick' ? '⚑' : '✘'}
        </span>
      )}
      {stars > 0 && (
        <span className="lib-stars" title={`${stars} star${stars === 1 ? '' : 's'}`} aria-label={`${stars} stars`}>
          {'★'.repeat(stars)}
        </span>
      )}
    </div>
  )
}

const Card = memo(function Card({ a, selected, dim, h, why }: { a: AssetView; selected: boolean; dim: boolean; h: ItemHandlers; why?: string[] }) {
  const whyLine = why?.length ? why.join(' · ') : ''
  return (
    <div
      className={`card lib-card ${selected ? 'selected' : ''} ${a.missing ? 'is-missing' : ''} ${dim ? 'dim' : ''}`}
      tabIndex={0}
      data-lib-item=""
      role="group"
      aria-label={assetTitle(a)}
      onKeyDown={(e) => itemKey(e, a, h)}
      draggable
      onDragStart={(e) => h.dragStart(e, a.id)}
      onDragEnd={endDrag}
      onDoubleClick={() => h.open(a)}
      onContextMenu={(e) => h.menu(e, a.id)}
    >
      <div className="thumb" onClick={(e) => h.click(e, a.id)} title={tipOf(a)}>
        {!a.src ? (
          <div className="thumb-placeholder">🔒</div>
        ) : (
          <Thumb file={a.src} kind={a.kind} missing={a.missing} preview duration={a.duration ?? undefined} hdr={!!a.color && a.color.transfer !== 'sdr'} />
        )}
        <span className={`badge ${a.kind}`}>{KIND_LABEL[a.kind]}</span>
        <SourceChip a={a} />
        {a.prep !== 'ready' && <span className="lib-chip prep" title={a.prepError ?? PREP_LABEL[a.prep]}>{PREP_LABEL[a.prep]}</span>}
        <button
          className={`lib-fav ${a.favorite ? 'on' : ''}`}
          aria-pressed={a.favorite}
          aria-label={a.favorite ? 'Remove from favourites' : 'Add to favourites'}
          title={a.favorite ? 'Remove from favourites' : 'Add to favourites'}
          onClick={(e) => {
            e.stopPropagation()
            h.favorite(a.id, !a.favorite)
          }}
        >
          ★
        </button>
        <CullBadges a={a} />
      </div>
      <div className="card-body">
        <div className="name">
          <TitleEdit shown={assetTitle(a)} title={a.title} name={a.originalName} tip={tipOf(a)} onRename={(t) => h.rename(a.id, t)} />
        </div>
        <div className="muted small lib-meta">
          {[
            a.duration ? formatTime(a.duration) : null,
            a.width && a.height ? (a.width >= 3840 ? '4K' : a.width >= 1920 ? '1080p' : `${a.width}×${a.height}`) : null,
            a.fps ? `${Math.round(a.fps)} fps` : null,
            a.kind === 'audio' && !a.duration ? formatBytes(a.size) : null
          ]
            .filter(Boolean)
            .join(' · ')}
        </div>
        {whyLine ? (
          <div className="muted small lib-why" data-testid="lib-why-matched" title={whyLine}>
            {whyLine}
          </div>
        ) : null}
        <div className="lib-status" aria-label="Status">
          {statusBadges(a)
            .filter((b) => b.label !== 'Preparing' && b.label !== 'Prep failed') // the thumbnail already carries the preparation chip
            .map((b) => (
              <span key={b.label} title={b.tip}>
                <Badge tone={b.tone}>{b.label}</Badge>
              </span>
            ))}
        </div>
      </div>
    </div>
  )
})

const Row = memo(function Row({ a, table, selected, dim, h, why }: { a: AssetView; table: boolean; selected: boolean; dim: boolean; h: ItemHandlers; why?: string[] }) {
  const taken = captureOf(a)
  const whyLine = why?.length ? why.join(' · ') : ''
  return (
    <div
      role="row"
      className={`lib-row ${selected ? 'selected' : ''} ${a.missing ? 'is-missing' : ''} ${dim ? 'dim' : ''}`}
      tabIndex={0}
      data-lib-item=""
      aria-selected={selected}
      onKeyDown={(e) => itemKey(e, a, h)}
      draggable
      onDragStart={(e) => h.dragStart(e, a.id)}
      onDragEnd={endDrag}
      onClick={(e) => h.click(e, a.id)}
      onDoubleClick={() => h.open(a)}
      onContextMenu={(e) => h.menu(e, a.id)}
      title={[tipOf(a), whyLine].filter(Boolean).join('\n')}
    >
      <span className="lib-row-title">
        {a.favorite ? '★ ' : ''}
        {assetFlag(a) === 'pick' ? '⚑ ' : assetFlag(a) === 'reject' ? '✘ ' : ''}
        {assetRating(a) > 0 ? `${'★'.repeat(assetRating(a))} ` : ''}
        {assetColorLabel(a) !== 'none' ? `● ` : ''}
        {assetTitle(a)}
      </span>
      {table ? (
        <>
          <span>{a.originalName}</span>
          <span>{KIND_LABEL[a.kind]}</span>
          <span>{a.duration ? formatTime(a.duration) : ''}</span>
          <span>{a.width ? `${a.width}×${a.height}` : ''}</span>
          <span>{formatBytes(a.size)}</span>
          <span title={a.captureDate ? 'Date taken (from the file)' : 'No date taken in the file; this is the file date'}>
            {new Date(taken).toLocaleDateString()}
            {a.captureDate ? '' : ' (file)'}
          </span>
          <span>{a.missing ? 'Missing' : PREP_LABEL[a.prep]}</span>
          <span className="lib-row-where" title={[sourceBadge(a).tip, sourceText(a.source), whyLine].filter(Boolean).join('\n')}>{sourceBadge(a).label} · {whereOf(a)}</span>
        </>
      ) : (
        <span className="muted small" data-testid={whyLine ? 'lib-why-matched' : undefined}>
          {KIND_LABEL[a.kind]} {a.duration ? formatTime(a.duration) : ''} {a.missing ? '· missing' : ''} · {sourceBadge(a).label}
          {whyLine ? ` · ${whyLine}` : ''}
          {a.plainCopy ? ' · unencrypted copy' : ''}
        </span>
      )}
    </div>
  )
})

function ImportStatus({ running, last, onRetry }: { running: BrowserProps['running']; last: BrowserProps['last']; onRetry: (paths: string[]) => void }): React.JSX.Element | null {
  if (!running.length && !(last && last.failed)) return null
  return (
    <div className="busy column">
      {running.map((p) => (
        <div key={p.id} className="row">
          <span>
            {p.phase === 'scanning' ? 'Looking through files…' : 'Copying and checking…'} {p.found.toLocaleString()} found · {p.added.toLocaleString()} imported
            {p.bytesTotal ? ` · ${formatBytes(p.bytesDone)} of ${formatBytes(p.bytesTotal)}` : ''}
            {p.already ? ` · ${p.already.toLocaleString()} already in the Library` : ''}
            {p.duplicates ? ` · ${p.duplicates.toLocaleString()} exact duplicates skipped` : ''}
            {p.failed ? ` · ${p.failed.toLocaleString()} failed` : ''}
          </span>
          {p.bytesTotal > 0 && <progress max={p.bytesTotal} value={p.bytesDone} aria-label="Copy progress" />}
          <button
            className="link"
            title="Stop this import. Files already imported stay in the Library; nothing partial is kept."
            onClick={() => void window.api.library.cancelImport(p.id)}
          >
            cancel
          </button>
        </div>
      ))}
      {last && last.failed > 0 && (
        <div className="row">
          <span className="warn">
            {last.failed.toLocaleString()} file{last.failed === 1 ? '' : 's'} could not be imported (unreadable, gone, or the disk is full). Nothing partial was kept.
          </span>
          {last.failedPaths.length > 0 && (
            <button
              title="Try importing the files that failed again (you'll be asked how to keep them)"
              onClick={() => {
                const paths = last.failedPaths
                clearLastImport()
                onRetry(paths)
              }}
            >
              Retry
            </button>
          )}
          <button className="link" title="Hide this message. The failed files are not retried." onClick={clearLastImport}>
            dismiss
          </button>
        </div>
      )}
    </div>
  )
}

/** Active library name ▾ — known libraries, open another, new, close, and combine (files on disk are never deleted on close). */
function LibrarySwitcher({ lib, onNotice }: { lib: LibrarySnapshot; onNotice: (m: string) => void }): React.JSX.Element {
  type KnownRow = Awaited<ReturnType<typeof window.api.library.known>>[number]
  const [known, setKnown] = useState<KnownRow[]>([])
  const [closeAsk, setCloseAsk] = useState<KnownRow | null>(null)
  const [combineAsk, setCombineAsk] = useState<KnownRow | null>(null)
  const [combineHow, setCombineHow] = useState<'copy' | 'reference'>('copy')
  const [combineClose, setCombineClose] = useState(false)
  const reload = useCallback(() => {
    void window.api.library
      .known()
      .then((rows) => setKnown(Array.isArray(rows) ? rows : []))
      .catch(() => setKnown([]))
  }, [])
  useEffect(() => {
    reload()
  }, [lib.root, lib.exists, lib.assets.length, reload])

  const active = known.find((k) => k.active) ?? known[0]
  const others = known.filter((k) => !k.active && !k.missing)
  const label = active ? `${active.name} ▾` : lib.exists ? `${lib.root.split(/[\\/]/).filter(Boolean).pop() ?? 'Library'} ▾` : 'Libraries ▾'

  const items: MenuItem[] = [
    ...known.map((k) => {
      const count = k.itemCount !== undefined ? ` (${k.itemCount.toLocaleString()})` : ''
      const suffix = k.missing ? ' — not found' : ''
      if (k.missing) {
        return {
          label: `${k.name}${count}${suffix}`,
          title: k.path,
          items: [
            {
              label: 'Locate…',
              title: 'Choose the folder that holds this Library',
              onSelect: () => {
                void window.api.library.locate(k.path).then(async (d) => {
                  if (d) {
                    await refreshLibrary()
                    reload()
                  }
                })
              }
            },
            {
              label: 'Remove from list',
              title: 'Forget this path. Files on disk are not deleted.',
              onSelect: () => void window.api.library.removeKnown(k.path).then(reload)
            }
          ]
        }
      }
      return {
        label: `${k.name}${count}${suffix}`,
        title: k.path,
        checked: k.active,
        radio: true,
        disabled: k.active,
        onSelect: () => {
          if (k.active) return
          void window.api.library.switchTo(k.path).then(async () => {
            await refreshLibrary()
            reload()
          })
        }
      }
    }),
    ...(known.length > 0 ? [{ separator: true as const, label: '' }] : []),
    {
      label: 'Open another library folder…',
      title: 'Pick a folder. A Library already there is opened; nothing is moved.',
      onSelect: () => {
        void window.api.library.chooseDir().then(async (d) => {
          if (d) {
            await refreshLibrary()
            reload()
          }
        })
      }
    },
    {
      label: 'New library…',
      title: 'Pick a folder and create an empty Library there.',
      onSelect: () => {
        void window.api.library.newLibrary().then(async (d) => {
          if (d) {
            await refreshLibrary()
            reload()
          }
        })
      }
    },
    ...(others.length > 0
      ? [
          { separator: true as const, label: '' },
          {
            label: 'Combine into…',
            title: 'Merge another Library into this one (Jobs page). Protected Libraries are refused.',
            items: others.map((k) => ({
              label: k.name,
              title: k.path,
              onSelect: () => {
                setCombineHow('copy')
                setCombineClose(false)
                setCombineAsk(k)
              }
            }))
          }
        ]
      : []),
    ...(active && !active.missing
      ? [
          { separator: true as const, label: '' },
          {
            label: 'Close library…',
            title: 'Remove this Library from the list. Files on disk are not deleted.',
            onSelect: () => setCloseAsk(active)
          }
        ]
      : [])
  ]

  return (
    <>
      <Menu
        label={label}
        ariaLabel={`${label.replace(/\s*▾$/, '')} – Library switcher`}
        title={active?.path ?? lib.root}
        className="library-switcher"
        items={items}
      />
      {closeAsk && (
        <Dialog
          title={`Close “${closeAsk.name}”?`}
          onClose={() => setCloseAsk(null)}
          actions={
            <>
              <button
                className="danger-btn"
                title="Remove this Library from the remembered list. Files on disk are not deleted."
                onClick={() => {
                  const path = closeAsk.path
                  setCloseAsk(null)
                  void window.api.library.close(path).then(() => {
                    onNotice('Library closed. Files on disk were not deleted.')
                    return refreshLibrary().then(reload)
                  })
                }}
              >
                Close library
              </button>
              <button onClick={() => setCloseAsk(null)} autoFocus>
                Cancel
              </button>
            </>
          }
        >
          <p>
            This removes “{closeAsk.name}” from your list of libraries. The files in{' '}
            <code className="path">{closeAsk.path}</code> stay where they are.
          </p>
        </Dialog>
      )}
      {combineAsk && (
        <Dialog
          title={`Combine “${combineAsk.name}” into this Library?`}
          onClose={() => setCombineAsk(null)}
          actions={
            <>
              <button
                className="primary"
                title="Start a Jobs-page combine. The source Library is left unchanged unless Close source is ticked."
                onClick={() => {
                  const src = combineAsk.path
                  const how = combineHow
                  const closeSrc = combineClose
                  setCombineAsk(null)
                  void window.api.library.combine(src, how, closeSrc).then((r) => {
                    if (!r.ok) {
                      onNotice(r.error)
                      return
                    }
                    onNotice('Combine started — see the Jobs page. You can cancel it there.')
                    void refreshLibrary().then(reload)
                  })
                }}
              >
                Combine
              </button>
              <button onClick={() => setCombineAsk(null)} autoFocus>
                Cancel
              </button>
            </>
          }
        >
          <p>
            Items from <code className="path">{combineAsk.path}</code> are added to this Library. The source folder is not
            changed unless you tick the option below.
          </p>
          <label className="check">
            <input type="radio" name="combine-how" checked={combineHow === 'copy'} onChange={() => setCombineHow('copy')} />
            Copy files into this Library
          </label>
          <label className="check">
            <input type="radio" name="combine-how" checked={combineHow === 'reference'} onChange={() => setCombineHow('reference')} />
            Keep references where possible (leave files where they are)
          </label>
          <label className="check">
            <input type="checkbox" checked={combineClose} onChange={(e) => setCombineClose(e.target.checked)} />
            Close the source library afterwards (files stay on disk)
          </label>
          <p className="muted small">Protected Libraries are refused. Progress and cancel are on the Jobs page.</p>
        </Dialog>
      )}
    </>
  )
}

function StorageLine({ lib, onNotice }: { lib: LibrarySnapshot; onNotice: (m: string) => void }): React.JSX.Element {
  const [confirmEmpty, setConfirmEmpty] = useState(false)
  const [copy, setCopy] = useState<CopyKind | null>(null)
  const copies = `cop${lib.removedCount === 1 ? 'y' : 'ies'}`
  return (
    <div className="lib-storage muted small row">
      <span title={lib.root}>Library folder: {lib.root}</span>
      <span>· {formatBytes(lib.stored)} kept inside</span>
      {lib.free != null && <span>· {formatBytes(lib.free)} free</span>}
      <button
        className="link small"
        title="Use another folder. A Library already there is opened; this one stays where it is (nothing is moved). Same as Open another in the library switcher."
        onClick={async () => {
          if (await window.api.library.chooseDir()) await refreshLibrary()
        }}
      >
        change…
      </button>
      <button className="link small" title="Copy the Library to a new folder, check it, then open it from there. The current folder is kept." onClick={() => setCopy('move')}>
        move…
      </button>
      <button className="link small" title="A checked copy of the whole Library; encrypted folders stay encrypted" onClick={() => setCopy('backup')}>
        back up…
      </button>
      <button className="link small" title="Check a backup and restore it into a new folder (the current Library is not replaced)" onClick={() => setCopy('restore')}>
        restore…
      </button>
      {copy && <LibraryCopyDialog key={copy} kind={copy} onClose={() => setCopy(null)} onNotice={onNotice} />}
      {lib.removedCount > 0 && (
        <button
          className="link small"
          title="Copies removed from the Library are kept in its “removed” folder until you empty it. Asks before deleting them."
          onClick={() => setConfirmEmpty(true)}
        >
          empty removed items ({lib.removedCount.toLocaleString()})
        </button>
      )}
      {confirmEmpty && (
        <Dialog
          title={`Permanently delete ${lib.removedCount.toLocaleString()} removed Library ${copies}?`}
          onClose={() => setConfirmEmpty(false)}
          actions={
            <>
              <button
                className="danger-btn"
                title="Delete the removed copies from the Library folder. This can't be undone, and it is an ordinary delete, not secure erasure. Originals outside the Library are untouched."
                onClick={async () => {
                  setConfirmEmpty(false)
                  const n = await window.api.library.emptyRemoved()
                  onNotice(`Deleted ${n.toLocaleString()} removed cop${n === 1 ? 'y' : 'ies'}.`)
                }}
              >
                Delete permanently
              </button>
              <button onClick={() => setConfirmEmpty(false)} autoFocus>
                Cancel
              </button>
            </>
          }
        >
          <p>These are the Library's own copies of items you removed. Originals outside the Library are not affected.</p>
        </Dialog>
      )}
    </div>
  )
}

function ImportDialog({
  count,
  folder,
  protectedTarget,
  lib,
  onChoose,
  onCancel
}: {
  count: number
  folder: string | null
  protectedTarget: boolean
  lib: LibrarySnapshot
  onChoose: (how: 'reference' | 'copy', dupes: 'skip' | 'keep', removeOriginal: 'off' | 'trash' | 'delete') => void
  onCancel: () => void
}): React.JSX.Element {
  const [dupes, setDupes] = useState<'skip' | 'keep'>('skip')
  const [removeOn, setRemoveOn] = useState(false)
  const [removeHow, setRemoveHow] = useState<'trash' | 'delete'>('trash')
  const removal = removeOn ? removeHow : 'off'
  const choose = (how: 'reference' | 'copy'): void => onChoose(how, dupes, how === 'copy' ? removal : 'off')
  return (
    <Dialog
      title={`Import ${count.toLocaleString()} ${count === 1 ? 'item' : 'items'} ${folder ? `into “${folder}”` : 'into the Library'}`}
      onClose={onCancel}
      width={640}
      actions={
        <button onClick={onCancel} autoFocus>
          Cancel
        </button>
      }
    >
      <>
        {protectedTarget ? (
          <>
            <p>This is a protected folder: the files are copied into the Library and the copies are encrypted.</p>
            <div className="choice-grid">
              <button className="choice" title="Start importing: encrypted copies are written inside the Library; the originals are not changed" onClick={() => choose('copy')}>
                <strong>Copy and encrypt</strong>
                <span className="muted small">
                  Each encrypted copy is checked against its original before it's listed. Needs about as much free space as the files
                  {lib.free != null ? ` (${formatBytes(lib.free)} free)` : ''}.
                </span>
              </button>
            </div>
            <p className="warn small">
              {removeOn
                ? 'Each original is removed only after its encrypted copy is verified (see Originals below).'
                : 'The originals stay where they are, unencrypted. Unless you choose to remove them below, they are never changed, moved or deleted by the app; remove them yourself if you no longer want unencrypted copies.'}
            </p>
          </>
        ) : (
          <p>How should the Library keep them?</p>
        )}
        {!protectedTarget && (
          <div className="choice-grid">
            <button className="choice" title="Start importing without copying: the Library records where each file is" onClick={() => choose('reference')}>
              <strong>Leave them where they are</strong>
              <span className="muted small">The Library remembers where the files are. Uses no extra space. If the files are moved or deleted, they show as missing (Relink finds them).</span>
            </button>
            <button className="choice" title="Start importing: each file is copied into the Library folder and checked; the originals are not changed" onClick={() => choose('copy')}>
              <strong>Copy them into the Library</strong>
              <span className="muted small">
                Copies go into {lib.root} and are checked against the originals before they're listed. Needs about as much free space as the files
                {lib.free != null ? ` (${formatBytes(lib.free)} free)` : ''}.
              </span>
            </button>
          </div>
        )}
        <fieldset className="lib-dupes">
          <legend>{protectedTarget ? 'Files whose exact content is already in this protected area' : 'Files whose exact content is already in the Library'}</legend>
          <label className="check small">
            <input
              type="radio"
              name="lib-dupes"
              checked={dupes === 'skip'}
              title="Files identical byte for byte to an item already there are not imported again"
              onChange={() => setDupes('skip')}
            />
            Skip them (the item already there is kept)
          </label>
          <label className="check small">
            <input
              type="radio"
              name="lib-dupes"
              checked={dupes === 'keep'}
              title="Import identical files as separate items too (Find duplicates can list them later)"
              onChange={() => setDupes('keep')}
            />
            Import them anyway (keep both)
          </label>
          <span className="muted small">Only files the same size as something already there are read to compare.</span>
        </fieldset>
        <fieldset className="lib-dupes">
          <legend>Originals (only when the files are copied)</legend>
          <label className="check small">
            <input type="checkbox" checked={removeOn} onChange={(e) => setRemoveOn(e.target.checked)} />
            Import and remove the original after its copy is verified
          </label>
          {removeOn && (
            <>
              <label className="check small">
                <input type="radio" name="lib-remove" checked={removeHow === 'trash'} onChange={() => setRemoveHow('trash')} />
                Move it to the Recycle Bin
              </label>
              <label className="check small">
                <input type="radio" name="lib-remove" checked={removeHow === 'delete'} onChange={() => setRemoveHow('delete')} />
                Delete it
              </label>
              <p className="warn small">
                This is a normal delete: the original may remain recoverable, especially on SSDs. Turn on BitLocker / device encryption to protect free space. An original is only removed after its copy is checked byte for byte; if the check fails it stays.
              </p>
            </>
          )}
        </fieldset>
        {!protectedTarget && !removeOn && <p className="muted small">Originals are only read: never changed, moved or deleted. Unencrypted folders store files unencrypted.</p>}
      </>
    </Dialog>
  )
}

function RemoveDialog({ assets, lib, onConfirm, onCancel }: { assets: AssetView[]; lib: LibrarySnapshot; onConfirm: () => void; onCancel: () => void }): React.JSX.Element {
  const copies = assets.filter((a) => a.storage.type === 'object')
  const refs = assets.length - copies.length
  const uses = usesOf(lib, assets.map((a) => a.id))
  return (
    <Dialog
      title={`Remove ${assets.length.toLocaleString()} item${assets.length === 1 ? '' : 's'} from the Library?`}
      onClose={onCancel}
      width={640}
      actions={
        <>
          <button
            className="danger-btn"
            title="Take these items out of the Library and its collections. Copies inside it go to the “removed” folder; files outside it are not deleted."
            onClick={onConfirm}
          >
            Remove from Library
          </button>
          <button onClick={onCancel} autoFocus>
            Cancel
          </button>
        </>
      }
    >
      <>
        <ul>
          {refs > 0 && <li>{refs.toLocaleString()} only listed here: the files themselves stay where they are.</li>}
          {copies.length > 0 && (
            <li>
              {copies.length.toLocaleString()} cop{copies.length === 1 ? 'y' : 'ies'} kept inside the Library: moved to its “removed” folder and kept until you empty it.
            </li>
          )}
          <li>They also leave any collections. Projects keep their own clips until you change them.</li>
        </ul>
        {uses.length > 0 ? (
          <>
            <p className="warn">Used in {uses.length.toLocaleString()} known project{uses.length === 1 ? '' : 's'}:</p>
            <ul className="lib-uses">
              {uses.slice(0, 12).map((u) => (
                <li key={u.path} title={u.path}>
                  {u.name} ({u.assetIds.length.toLocaleString()} item{u.assetIds.length === 1 ? '' : 's'})
                </li>
              ))}
              {uses.length > 12 && <li>…and {(uses.length - 12).toLocaleString()} more</li>}
            </ul>
            {uses.some((u) => u.assetIds.some((id) => copies.some((c) => c.id === id))) && (
              <p className="muted small">Those projects will show removed copies as missing until they're restored or relinked.</p>
            )}
          </>
        ) : (
          <p className="muted small">No known project uses them.</p>
        )}
        <p className="muted small">
          Only projects saved or opened since the Library was set up are known here; others may still use these files. Encrypted projects are never listed against unencrypted items, so
          their names stay private.
        </p>
      </>
    </Dialog>
  )
}

function PrepLine({ lib, onShowAttention }: { lib: LibrarySnapshot; onShowAttention: () => void }): React.JSX.Element {
  const counts = useMemo(() => {
    const c = { queued: 0, processing: 0, attention: 0 }
    for (const a of lib.assets) if (a.prep !== 'ready') c[a.prep]++
    return c
  }, [lib.assets])
  const left = counts.queued + counts.processing
  const { policy, paused } = lib.prep
  const status =
    policy === 'pause'
      ? left
        ? `Paused: ${left.toLocaleString()} waiting.`
        : 'Paused.'
      : !left
        ? 'Everything is prepared.'
        : paused === 'job'
          ? `Waiting while a job runs: ${left.toLocaleString()} to prepare.`
          : paused === 'bench'
            ? `Waiting while speed is measured: ${left.toLocaleString()} to prepare.`
            : paused === 'playing'
              ? `Waiting while the preview plays: ${left.toLocaleString()} to prepare.`
              : `Preparing in the background: ${left.toLocaleString()} left.`
  return (
    <div className="lib-prep muted small row" aria-live="off">
      <label className="row" title={PREP_POLICIES.find((p) => p.id === policy)?.help}>
        Preparation
        <select
          value={policy}
          title={`How much the Library prepares in the background, for every item. Now: ${PREP_POLICIES.find((p) => p.id === policy)?.help ?? ''}`}
          onChange={(e) => void window.api.library.setPolicy(e.target.value as typeof policy)}
          aria-label="Background preparation"
        >
          {PREP_POLICIES.map((p) => (
            <option key={p.id} value={p.id} title={p.help}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <InfoTip topic="library-preparation">
        Items are read in the background so the Library can show their details, thumbnails and sound outlines (and, with “Prepare for editing”, the small preview copies). It
        waits while an export, conversion or split runs and while the preview plays. Items can be used in projects before they're prepared.{' '}
        {PREP_POLICIES.map((p) => `${p.label}: ${p.help}`).join(' ')}
      </InfoTip>
      <span>{status}</span>
      {counts.attention > 0 && (
        <button className="link small warn" onClick={onShowAttention} title="Show the items that could not be prepared">
          {counts.attention.toLocaleString()} need{counts.attention === 1 ? 's' : ''} attention
        </button>
      )}
    </div>
  )
}

type DupScope = { type: 'all' } | { type: 'ids'; ids: string[]; label: string } | { type: 'project' }

function DuplicatesDialog({
  lib,
  initial,
  place,
  projectFiles,
  onUseOneFile,
  onNotice,
  onClose
}: {
  lib: LibrarySnapshot
  initial: DupScope
  place: Extract<DupScope, { type: 'ids' }> | null
  projectFiles?: () => string[]
  onUseOneFile?: (to: Record<string, string>) => void
  onNotice: (m: string) => void
  onClose: () => void
}): React.JSX.Element {
  const scopes: { key: string; label: string; scope: DupScope }[] = [
    { key: 'all', label: 'Everything in the Library that is unlocked', scope: { type: 'all' } },
    ...(place ? [{ key: 'place', label: `Items in ${place.label}`, scope: place }] : []),
    ...(initial.type === 'ids' && initial !== place ? [{ key: 'selected', label: initial.label, scope: initial }] : []),
    ...(projectFiles && onUseOneFile ? [{ key: 'project', label: 'Files the open project uses', scope: { type: 'project' } as DupScope }] : [])
  ]
  const [key, setKey] = useState(initial.type === 'ids' ? (initial === place ? 'place' : 'selected') : initial.type)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [groups, setGroups] = useState<DuplicateGroup[] | null>(null)
  const [fileGroups, setFileGroups] = useState<string[][] | null>(null)
  const [keep, setKeep] = useState<Record<number, string>>({})
  const [confirm, setConfirm] = useState<number | null>(null)
  const byId = useMemo(() => new Map(lib.assets.map((a) => [a.id, a])), [lib.assets])

  useEffect(() => window.api.library.onDuplicateProgress(setProgress), [])
  useEffect(() => () => void window.api.library.cancelDuplicates(), [])

  const run = async (): Promise<void> => {
    const scope = scopes.find((s) => s.key === key)?.scope ?? { type: 'all' }
    setBusy(true)
    setGroups(null)
    setFileGroups(null)
    setKeep({})
    setProgress(null)
    try {
      if (scope.type === 'project') setFileGroups(await window.api.library.pathDuplicates(projectFiles?.() ?? []))
      else setGroups(await window.api.library.findDuplicates(scope.type === 'ids' ? scope.ids : null))
    } finally {
      setBusy(false)
    }
  }

  // Items that left the Library (merged, removed, locked) drop out of the results.
  const shown = (groups ?? []).map((g, i) => ({ g, i, members: g.ids.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : [])) })).filter((x) => x.members.length > 1 && !x.members.every((a) => a.keepDuplicate))
  const reclaimable = (members: AssetView[], kept: string): number => members.reduce((n, a) => n + (a.id !== kept && a.storage.type === 'object' ? a.size : 0), 0)
  const total = shown.reduce((n, x) => n + reclaimable(x.members, keep[x.i] ?? x.members[0].id), 0)

  const merge = async (i: number, members: AssetView[]): Promise<void> => {
    const kept = keep[i] ?? members[0].id
    const r = await window.api.library.op({ op: 'consolidate', keep: kept, remove: members.filter((a) => a.id !== kept).map((a) => a.id) })
    setConfirm(null)
    if (r.error) onNotice(r.error)
    else onNotice(`Kept one item; ${(members.length - 1).toLocaleString()} taken out of the Library.`)
  }

  return (
    <Dialog
      title="Find exact duplicates"
      onClose={onClose}
      width={820}
      actions={
        <button onClick={onClose} autoFocus={!groups && !fileGroups}>
          Close
        </button>
      }
    >
      <div className="lib-dup-modal">
        <p className="muted small">
          Files count as duplicates only when their content is byte-for-byte the same (same size, same SHA-256). Using one file several times in a timeline is not a
          duplicate. Locked areas are not searched. Nothing is removed unless you choose to.
        </p>
        <div className="row">
          <label className="row">
            Look in
            <select
              value={key}
              title={busy ? 'Wait for the current search to finish, or cancel it' : 'Which items to compare. Locked areas are never searched.'}
              onChange={(e) => setKey(e.target.value)}
              disabled={busy}
            >
              {scopes.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <button
            className="primary"
            title={busy ? 'Comparing files; progress is shown below' : 'Compare the chosen items. Only files that share a size are read; nothing is changed.'}
            onClick={() => void run()}
            disabled={busy}
          >
            {busy ? 'Comparing…' : 'Find'}
          </button>
          {busy && (
            <button className="link" title="Stop comparing. Nothing has been changed." onClick={() => void window.api.library.cancelDuplicates()}>
              cancel
            </button>
          )}
        </div>
        {busy && progress && progress.total > 0 && (
          <div className="row small">
            <progress max={progress.total} value={progress.done} aria-label="Reading files to compare" />
            {formatBytes(progress.done)} of {formatBytes(progress.total)} read (only files that share a size are read)
          </div>
        )}
        {groups && (
          <div className="lib-dup-list">
            {shown.length === 0 ? (
              <p>No exact duplicates found.</p>
            ) : (
              <p>
                {shown.length.toLocaleString()} set{shown.length === 1 ? '' : 's'} of identical files. Keeping one of each frees {formatBytes(total)} inside the Library (files outside it
                are only taken off the list; they stay where they are).
              </p>
            )}
            {shown.map(({ g, i, members }) => {
              const kept = keep[i] ?? members[0].id
              const others = members.filter((a) => a.id !== kept)
              const uses = usesOf(lib, others.map((a) => a.id))
              const domains = new Set(members.map((a) => a.domain))
              return (
                <div key={i} className="lib-dup-group">
                  <div className="row">
                    <strong>
                      {members.length} identical files · {formatBytes(g.size)} each
                    </strong>
                    <span className="muted small">frees {formatBytes(reclaimable(members, kept))}</span>
                  </div>
                  <table className="lib-dup-table">
                    <tbody>
                      {members.map((a) => (
                        <tr key={a.id}>
                          <td>
                            <label className="check small">
                              <input
                                type="radio"
                                name={`dup-${i}`}
                                checked={kept === a.id}
                                title="Choose this one as the item to keep if you use Keep one… (nothing changes yet)"
                                onChange={() => setKeep((k) => ({ ...k, [i]: a.id }))}
                              />
                              keep
                            </label>
                          </td>
                          <td title={a.originalName}>
                            {assetTitle(a)}
                            {a.title && <span className="muted small"> ({a.originalName})</span>}
                          </td>
                          <td className="muted small" title={[whereOf(a), sourceText(a.source)].filter(Boolean).join(' · ')}>
                            {whereOf(a)}
                          </td>
                          <td className="muted small">{a.domain ? 'Protected' : 'Unencrypted'}</td>
                          <td className="muted small">{usesOf(lib, [a.id]).length ? `in ${usesOf(lib, [a.id]).length} known project(s)` : ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {confirm === i ? (
                    <div className="danger-box" role="alertdialog" aria-label="Take the others out">
                      Keep “{assetTitle(byId.get(kept)!)}” and take {others.length.toLocaleString()} out of the Library? Their favourite mark, tags, title and collections move to
                      the one kept.
                      Copies inside the Library move to its “removed” folder until you empty it; files outside it stay where they are.
                      {uses.length > 0 && (
                        <div className="warn">
                          Known projects use the ones taken out: {uses.map((u) => u.name).join(', ')}. They keep working while those files exist
                          {others.some((a) => a.storage.type === 'object') ? ', but copies moved to “removed” show as missing there until restored' : ''}.
                        </div>
                      )}
                      <div className="row" style={{ marginTop: 8 }}>
                        <button
                          className="danger"
                          title="Keep the chosen item and take the others out of the Library. Copies inside it go to “removed”; files outside it are not deleted."
                          onClick={() => void merge(i, members)}
                        >
                          Keep one, take the others out
                        </button>
                        <button onClick={() => setConfirm(null)} autoFocus>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="row">
                      <button
                        onClick={() => void window.api.library.op({ op: 'keepDuplicates', ids: members.map((a) => a.id), keep: true })}
                        title="They're meant to be separate; stop listing them as duplicates"
                      >
                        Keep all
                      </button>
                      <button
                        disabled={domains.size > 1}
                        title={domains.size > 1 ? 'They are in different protection areas, which are never merged' : 'Keep the chosen one; the others leave the Library'}
                        onClick={() => setConfirm(i)}
                      >
                        Keep one…
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
        {fileGroups && (
          <ProjectDuplicates
            groups={fileGroups}
            onUse={(to) => {
              onUseOneFile?.(to)
              onNotice('The project now uses one file for each set of identical files (Undo brings the old paths back).')
              setFileGroups(null)
            }}
          />
        )}
      </div>
    </Dialog>
  )
}

function ProjectDuplicates({ groups, onUse }: { groups: string[][]; onUse: (to: Record<string, string>) => void }): React.JSX.Element {
  const [choice, setChoice] = useState<Record<number, string>>({})
  if (!groups.length) return <p>No identical files among the files this project uses.</p>
  return (
    <div className="lib-dup-list">
      <p>
        The project uses {groups.length.toLocaleString()} set{groups.length === 1 ? '' : 's'} of identical files. You can point every use at one file of each set (no file
        is moved or deleted; clips, timing and titles stay as they are).
      </p>
      {groups.map((g, i) => (
        <div key={i} className="lib-dup-group">
          {g.map((p) => (
            <label key={p} className="check small" title={p}>
              <input type="radio" name={`pdup-${i}`} checked={(choice[i] ?? g[0]) === p} onChange={() => setChoice((c) => ({ ...c, [i]: p }))} />
              {p}
            </label>
          ))}
        </div>
      ))}
      <button
        title="Point every use of an identical file in the open project at the chosen one. No file is moved or deleted; Undo restores the old paths."
        onClick={() => {
          const to: Record<string, string> = {}
          groups.forEach((g, i) => {
            const target = choice[i] ?? g[0]
            for (const p of g) if (p !== target) to[p.toLowerCase()] = target
          })
          onUse(to)
        }}
      >
        Use the chosen file for each set
      </button>
    </div>
  )
}

function PromptDialog({ title, initial, onDone }: { title: string; initial: string; onDone: (v: string | null) => void }): React.JSX.Element {
  const [text, setText] = useState(initial)
  return (
    <Dialog
      title={title}
      onClose={() => onDone(null)}
      width={440}
      actions={
        <>
          <button type="button" onClick={() => onDone(null)}>
            Cancel
          </button>
          <button className="primary" type="submit" form="lib-prompt-form">
            OK
          </button>
        </>
      }
    >
      <form
        id="lib-prompt-form"
        onSubmit={(e) => {
          e.preventDefault()
          onDone(text)
        }}
      >
        <input autoFocus aria-label={title} value={text} onChange={(e) => setText(e.target.value)} onFocus={(e) => e.target.select()} />
      </form>
    </Dialog>
  )
}
