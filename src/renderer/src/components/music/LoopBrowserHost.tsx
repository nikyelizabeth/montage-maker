import { useEffect, useMemo, useState } from 'react'
import { assetTitle, type AssetView } from '../../../../shared/library'
import type { LoopEntry } from '../../../../shared/music/loopBrowser'
import { mergeLoopCatalogues } from '../../../../shared/music/packLoopFeed'
import { mediaUrl } from '../../util'
import { useLibrary } from '../../store/library'
import { setLoopCatalogue } from '../../store/loopCatalogue'
import { fetchInstalledPackLoops, onSoundPackFeedChange } from '../../store/soundPackFeed'
import { registerCommands } from '../../store/commands'
import { Button, Dialog } from '../../ui'
import { LoopBrowser } from './loopBrowser'

/** Library audio → loop catalogue rows. */
export function loopsFromLibraryAudio(assets: readonly AssetView[]): LoopEntry[] {
  return assets
    .filter((a) => a.kind === 'audio')
    .map((a) => ({
      id: a.id,
      title: assetTitle(a),
      src: a.src,
      tags: a.tags,
      durationSec: a.duration ?? undefined
    }))
}

/**
 * Mounts LoopBrowser in Music / Music Video: Tools › Loop browser… and Ctrl K (`music.loopBrowser`).
 * Catalogue = open Library audio ∪ installed pack loops (`soundPacks:listLoops`). Remote pack download stays dark.
 */
export function LoopBrowserHost(): React.JSX.Element | null {
  const lib = useLibrary()
  const [open, setOpen] = useState(false)
  const [packLoops, setPackLoops] = useState<LoopEntry[]>([])

  const libraryLoops = useMemo(() => (lib ? loopsFromLibraryAudio(lib.assets) : []), [lib])
  const loops = useMemo(() => mergeLoopCatalogues(libraryLoops, packLoops), [libraryLoops, packLoops])

  useEffect(() => {
    setLoopCatalogue(loops)
  }, [loops])

  useEffect(() => {
    let cancelled = false
    const refresh = (): void => {
      void fetchInstalledPackLoops().then((rows) => {
        if (!cancelled) setPackLoops(rows)
      })
    }
    refresh()
    const off = onSoundPackFeedChange(refresh)
    return () => {
      cancelled = true
      off()
    }
  }, [])

  useEffect(() => {
    if (!open) return
    void fetchInstalledPackLoops().then(setPackLoops)
  }, [open])

  useEffect(
    () =>
      registerCommands({
        'music.loopBrowser': { run: () => setOpen(true) }
      }),
    []
  )

  if (!open) return null

  const emptyHint = lib
    ? 'No loops yet. Import audio into the Library, or install a licensed sound pack into your sound library folder.'
    : 'The Library is locked or not open. Open the Library to browse its audio, or use loops from an installed sound pack.'

  return (
    <Dialog
      title="Loop browser"
      size="L"
      onClose={() => setOpen(false)}
      className="loop-browser-dialog"
      actions={<Button data-testid="loop-browser-close" onClick={() => setOpen(false)}>Close</Button>}
    >
      <LoopBrowser loops={loops} mediaUrl={mediaUrl} emptyHint={emptyHint} />
    </Dialog>
  )
}
