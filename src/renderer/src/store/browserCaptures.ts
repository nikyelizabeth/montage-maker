/**
 * Browser Captures box: Library items saved from Browser downloads (provenance).
 * Same filter as Library "Captures (Browser)". Views must not call window.api for these
 * (docs/ARCHITECTURE-UI.md) — use useLibrary().
 */

import { useLibrary } from './library'
import type { AssetView } from '../../../shared/library'
import { sourceText } from '../../../shared/library'

/** Same predicate as Library `isBrowserCapture` (download origin or recorded page source). */
export function isBrowserCaptureAsset(a: Pick<AssetView, 'origin' | 'source'>): boolean {
  return a.origin === 'download' || !!a.source
}

/** Browser-provenance Library assets, newest import first. */
export function browserCaptureAssets(assets: readonly AssetView[]): AssetView[] {
  return assets
    .filter(isBrowserCaptureAsset)
    .slice()
    .sort((a, b) => {
      const tb = Date.parse(b.importedAt)
      const ta = Date.parse(a.importedAt)
      if (Number.isFinite(tb) && Number.isFinite(ta) && tb !== ta) return tb - ta
      return a.id.localeCompare(b.id)
    })
}

/** Live list for the Browser Captures box. */
export function useBrowserCaptures(): AssetView[] {
  const lib = useLibrary()
  return browserCaptureAssets(lib?.assets ?? [])
}

export function captureTitle(a: Pick<AssetView, 'title' | 'originalName'>): string {
  return (a.title && a.title.trim()) || a.originalName
}

/** One-line provenance under the title. */
export function captureMeta(a: Pick<AssetView, 'origin' | 'source' | 'kind'>): string {
  const from = sourceText(a.source)
  if (from) return from
  if (a.origin === 'download') return 'Saved from a Browser download'
  return a.kind
}
