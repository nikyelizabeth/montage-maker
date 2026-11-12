import type { MediaItem } from '../../../shared/types'
import type { LibraryFilter } from '../../../shared/filter'
import { makeMatcher } from '../../../shared/filter'

type Tab = 'all' | 'shared' | number

export function filterMediaLibraryVisible(media: MediaItem[], tab: Tab, n: number, filter: LibraryFilter): MediaItem[] {
  const match = makeMatcher(filter)
  return media.filter((m) => match(m) && (tab === 'all' ? true : tab === 'shared' ? !m.panels.some((p) => p < n) : m.panels.includes(tab)))
}
