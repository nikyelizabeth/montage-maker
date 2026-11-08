import { folderPath, type AssetView, type Folder, type LibraryPlace } from './library'

/** Persistent one-line statement of what the Library is (and that Project media only points here). */
export const LIBRARY_BANNER = 'Your Library: kept on this computer, shared by all projects. Project media only points here.'

export interface SourceBadge {
  label: 'Copied' | 'Encrypted' | 'Linked'
  /** Longer explanation, including the path for linked items (never for encrypted ones). */
  tip: string
  warn?: boolean
}

/** Copied into the Library, encrypted inside it, or a link to a file elsewhere. */
export function sourceBadge(a: Pick<AssetView, 'storage' | 'path' | 'plainCopy'>): SourceBadge {
  if (a.storage.type === 'reference') {
    return { label: 'Linked', tip: `Linked: the file stays where it is${a.path ? ` (${a.path})` : ''}. The Library only remembers it.` }
  }
  if (a.storage.encrypted) return { label: 'Encrypted', tip: 'Encrypted copy kept inside the Library (protected folder)' }
  if (a.plainCopy) {
    return { label: 'Copied', warn: true, tip: 'Unencrypted copy of an item that was encrypted: anyone who can open the Library folder can read it' }
  }
  return { label: 'Copied', tip: 'Copied: kept inside the Library folder' }
}

export interface StatusBadge {
  label: 'Audio' | 'No audio' | 'Offline' | 'Preparing' | 'Prep failed'
  tone: 'neutral' | 'ok' | 'warn' | 'error'
  tip: string
}

/** Small status badges for an item (audio present, offline, preparation); text is always present, never colour alone. */
export function statusBadges(a: Pick<AssetView, 'kind' | 'hasAudio' | 'missing' | 'prep'>): StatusBadge[] {
  const out: StatusBadge[] = []
  if (a.missing) out.push({ label: 'Offline', tone: 'error', tip: 'The file cannot be found. Relink it or restore the drive it was on.' })
  if (a.kind === 'video') {
    out.push(a.hasAudio ? { label: 'Audio', tone: 'ok', tip: 'This video has a sound track' } : { label: 'No audio', tone: 'neutral', tip: 'This video has no sound track' })
  }
  if (a.prep === 'attention') out.push({ label: 'Prep failed', tone: 'error', tip: 'Preparing this item (thumbnail, waveform) needs attention' })
  else if (a.prep !== 'ready') out.push({ label: 'Preparing', tone: 'warn', tip: 'Thumbnails and waveforms are still being prepared' })
  return out
}

export interface EmptyState {
  title: string
  hint: string
}

/** What to say when the list is empty: nothing imported yet, an empty folder/collection, or a search/filter with no hits. */
export function emptyState(i: { totalAssets: number; place: LibraryPlace; filtered: boolean }): EmptyState {
  if (i.totalAssets === 0) {
    return { title: 'Your Library is empty', hint: 'Drop photos, GIFs, videos, sound files or whole folders here, or use Import. You will be asked whether to leave the files where they are or copy them into the Library.' }
  }
  if (i.filtered) return { title: 'No results', hint: 'Nothing matches the search or filters. Clear the search words or set the filters back to “All” to see this place again.' }
  switch (i.place.type) {
    case 'folder':
      return { title: 'This folder is empty', hint: 'Import into it, or drag items here from another place to move them in.' }
    case 'collection':
      return { title: 'This collection is empty', hint: 'Select items and use Selected ▾ > Add to collection, or drag them onto the collection in the sidebar.' }
    case 'smart':
      return { title: 'No items match this smart collection', hint: 'Its rules found nothing right now. It updates by itself when new items arrive.' }
    case 'favorites':
      return { title: 'No favourites yet', hint: 'Click the ★ on an item to keep it here.' }
    case 'recent':
      return { title: 'Nothing used recently', hint: 'Items you add to a project show up here.' }
    case 'exports':
      return { title: 'No finished exports yet', hint: 'Videos made by Export are listed here automatically.' }
    case 'unfiled':
      return { title: 'Everything is in a folder', hint: 'Items that are in no folder would show here.' }
    default:
      return { title: 'Nothing here', hint: 'There are no items in this place.' }
  }
}

export interface DetailRow {
  label: string
  value: string
}

/**
 * Rows for the item details panel. The file path is shown only when the item has one (linked files and
 * unencrypted copies); encrypted items never reveal a path.
 */
export function assetDetails(a: AssetView, collectionNames: string[], recentlyUsed: boolean): DetailRow[] {
  const b = sourceBadge(a)
  const rows: DetailRow[] = [
    { label: 'Original file', value: a.originalName },
    { label: 'Stored as', value: b.label === 'Linked' ? 'Linked (the file stays where it is)' : b.label === 'Encrypted' ? 'Encrypted copy inside the Library' : b.warn ? 'Unencrypted copy of an encrypted item' : 'Copied into the Library' }
  ]
  if (a.path && a.storage.type === 'reference') rows.push({ label: 'Path', value: a.path })
  rows.push({ label: 'Tags', value: a.tags.length ? a.tags.join(', ') : 'none' })
  rows.push({ label: 'Used', value: [recentlyUsed ? 'recently added to a project' : 'not used recently', collectionNames.length ? `in ${collectionNames.join(', ')}` : ''].filter(Boolean).join('; ') })
  return rows
}

export interface Crumb {
  label: string
  place: LibraryPlace
}

const SECTION: Partial<Record<LibraryPlace['type'], string>> = {
  all: 'All media',
  favorites: 'Favourites',
  recent: 'Recently used',
  exports: 'Finished exports',
  unfiled: 'Not in a folder'
}

/**
 * Breadcrumb trail: Library > section (or Folders > a > b). Only folders in `visible` are used, so
 * locked or hidden folders (which the snapshot lists elsewhere, without names) can never appear.
 */
export function breadcrumbs(visible: Folder[], place: LibraryPlace, names: { collection?: string; smart?: string } = {}): Crumb[] {
  const root: Crumb = { label: 'Library', place: { type: 'all' } }
  switch (place.type) {
    case 'folder': {
      const path = folderPath(visible, place.id)
      return [root, ...path.map((f) => ({ label: f.name, place: { type: 'folder', id: f.id, deep: place.deep } as LibraryPlace }))]
    }
    case 'collection':
      return [root, { label: 'Collections', place: { type: 'all' } }, { label: names.collection ?? 'Collection', place }]
    case 'smart':
      return [root, { label: 'Smart collections', place: { type: 'all' } }, { label: names.smart ?? 'Smart collection', place }]
    case 'all':
      return [root]
    default:
      return [root, { label: SECTION[place.type] ?? '', place }]
  }
}
