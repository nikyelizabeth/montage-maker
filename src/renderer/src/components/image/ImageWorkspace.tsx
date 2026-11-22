/**
 * Image page (IMG-core, dark behind `imageStudio`). A slim shell: open a still through the shared decoder, look at it, export a
 * NEW file (PNG / JPEG / WebP). The original is never changed. Layers, adjustments and AI stay out of this slice.
 */
import { useEffect, useState } from 'react'
import { Button, ErrorNotice, Notice, Select, Slider } from '../../ui'
import { imageStudioClient } from '../../store/imageStudioClient'
import { takeImageHandoff, usePendingImageHandoff } from '../../store/imageHandoff'
import { DEFAULT_IMAGE_EXPORT, IMAGE_STUDIO_EXPORT_FORMATS, type ImageExportFormat } from '../../../../shared/imageStudio'

interface Opened { path: string; width: number; height: number; preview: string }

const LABEL: Record<ImageExportFormat, string> = { png: 'PNG (lossless)', jpeg: 'JPEG', webp: 'WebP' }

export function ImageWorkspace(): React.JSX.Element {
  const [opened, setOpened] = useState<Opened | null>(null)
  const [format, setFormat] = useState<ImageExportFormat>(DEFAULT_IMAGE_EXPORT.format)
  const [quality, setQuality] = useState<number>(DEFAULT_IMAGE_EXPORT.quality)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const asked = usePendingImageHandoff()

  const load = async (file: string): Promise<void> => {
    setBusy(true); setError(null); setSaved(null)
    const r = await imageStudioClient.open(file)
    setBusy(false)
    if (r.ok) setOpened({ path: file, width: r.width, height: r.height, preview: r.preview })
    else setError(r.reason)
  }

  // Edit in Image Studio (from Library / Player / Capture): open what was asked for, once.
  useEffect(() => {
    if (!asked) return
    const p = takeImageHandoff()
    if (p) void load(p)
  }, [asked])

  const pick = async (): Promise<void> => {
    const file = await imageStudioClient.pick()
    if (file) await load(file)
  }

  const exportNew = async (): Promise<void> => {
    if (!opened) return
    setBusy(true); setError(null); setSaved(null)
    const r = await imageStudioClient.export(opened.path, { format, quality })
    setBusy(false)
    if (r.ok) setSaved(r.path)
    else if (r.reason !== 'Export cancelled.') setError(r.reason)
  }

  return (
    <section className="image-workspace" aria-label="Image" data-testid="image-workspace">
      <div className="image-toolbar">
        <Button kind="primary" onClick={() => void pick()} loading={busy} data-testid="image-open">Open picture</Button>
        <Select<ImageExportFormat>
          label="Export as"
          value={format}
          options={IMAGE_STUDIO_EXPORT_FORMATS.map((f) => ({ value: f, label: LABEL[f] }))}
          onChange={setFormat}
          testId="image-format"
        />
        {format !== 'png' ? <Slider label="Quality" value={quality} min={1} max={100} reset={DEFAULT_IMAGE_EXPORT.quality} onChange={setQuality} /> : null}
        <Button onClick={() => void exportNew()} disabled={!opened || busy} data-testid="image-export">Export as new file</Button>
      </div>
      {error ? <ErrorNotice title="Image">{error}</ErrorNotice> : null}
      {saved ? <Notice tone="accent" testId="image-saved">Saved a new file: {saved}. The original was not changed.</Notice> : null}
      {opened ? (
        <figure className="image-stage">
          <img src={opened.preview} alt="The open picture" className="image-preview" data-testid="image-preview" />
          <figcaption className="ui-hint">{opened.width} × {opened.height} px. The original stays untouched; export makes a new file.</figcaption>
        </figure>
      ) : (
        <p className="ui-hint" data-testid="image-empty">Open a picture to look at it and export a copy.</p>
      )}
    </section>
  )
}
