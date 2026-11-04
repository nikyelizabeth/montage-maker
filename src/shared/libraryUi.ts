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
