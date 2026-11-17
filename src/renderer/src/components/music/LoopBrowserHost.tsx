import { useEffect, useMemo, useState } from 'react'
import { assetTitle, type AssetView } from '../../../../shared/library'
import type { LoopEntry } from '../../../../shared/music/loopBrowser'
import { mergeLoopCatalogues } from '../../../../shared/music/packLoopFeed'
import { SAMPLE_PREVIEW_LABS_ID } from '../../../../shared/music/samplePreview'
import { mediaUrl } from '../../util'
import { useLibrary } from '../../store/library'
import { setLoopCatalogue } from '../../store/loopCatalogue'
import { fetchInstalledPackLoops, onSoundPackFeedChange } from '../../store/soundPackFeed'
import { registerCommands } from '../../store/commands'
import { Button, Dialog } from '../../ui'
import { LoopBrowser } from './loopBrowser'
import { SamplePreviewControls, useSamplePreviewAudition } from './SamplePreview'
import { labsFlagEnabled } from '../LabsSettingsSection'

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
  const [pickedId, setPickedId] = useState<string | null>(null)
  const syncedPreview = labsFlagEnabled(SAMPLE_PREVIEW_LABS_ID)
  const audition = useSamplePreviewAudition(syncedPreview ? mediaUrl : undefined)

  const libraryLoops = useMemo(() => (lib ? loopsFromLibraryAudio(lib.assets) : []), [lib])
  const loops = useMemo(() => mergeLoopCatalogues(libraryLoops, packLoops), [libraryLoops, packLoops])
  const pickedLoop = pickedId ? loops.find((L) => L.id === pickedId) ?? null : null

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
        'music.loopBrowser': { run: () => setOpen(true) },
        'labs.syncedSamplePreview': {
          run: () => {
            if (!labsFlagEnabled(SAMPLE_PREVIEW_LABS_ID)) {
              window.dispatchEvent(
                new CustomEvent('mm-notice', {
                  detail: 'Enable Synced sample preview in Settings → Labs first.'
                })
              )
              return
            }
            setOpen(true)
          }
        }
      }),
    []
  )

  // In-app check hook (MM_TEST_HOOKS): open Loop browser without pixel-clicking Tools.
  useEffect(() => {
    const w = window as unknown as { __mmLoopBrowser?: { open: () => void; close: () => void } }
    w.__mmLoopBrowser = { open: () => setOpen(true), close: () => setOpen(false) }
    return () => {
      delete w.__mmLoopBrowser
    }
  }, [])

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
      <LoopBrowser
        loops={loops}
        mediaUrl={mediaUrl}
        emptyHint={emptyHint}
        onPick={setPickedId}
        audition={syncedPreview ? {
          toggle: (loop, play) => audition.toggle(loop, play),
          stop: () => audition.stop()
        } : undefined}
        auditionExtras={syncedPreview ? <SamplePreviewControls loop={pickedLoop} /> : null}
      />
    </Dialog>
  )
}
