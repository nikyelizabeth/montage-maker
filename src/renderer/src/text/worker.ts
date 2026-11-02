import { drawPreset } from '../../../shared/montage/overlayPresets'
import type { OverlayJob, TextJob, TextJobResult } from '../../../shared/types'
import { drawScrollBlock, drawTextBlock } from './draw'
import { addFontFace, fontAvailable } from './fonts'

/**
 * The export's drawing window: a hidden window that draws text blocks into PNGs, and overlay
 * presets into raw frames, with the same code as the preview. The main process sends the blocks
 * and the font files' bytes; nothing is logged.
 */
export function startTextWorker(): void {
  window.api.textWorker.onOverlay((job: OverlayJob) => {
    try {
      const c = new OffscreenCanvas(job.w, job.h)
      const g = c.getContext('2d', { willReadFrequently: true })!
      const frames: Uint8Array[] = []
      for (let i = 0; i < job.count; i++) {
        g.clearRect(0, 0, job.w, job.h)
        drawPreset(g, job.preset, job.w, job.h, (job.from + i) / job.n)
        const d = g.getImageData(0, 0, job.w, job.h).data
        frames.push(new Uint8Array(d.buffer, d.byteOffset, d.byteLength))
      }
      window.api.textWorker.overlayDone({ id: job.id, frames })
    } catch (err) {
      window.api.textWorker.overlayDone({ id: job.id, error: (err as Error).message || 'Overlay drawing failed.' })
    }
  })
  const loadedFonts = new Set<string>()
  window.api.textWorker.onJob(async (job: TextJob) => {
    const reply = (r: Omit<TextJobResult, 'id'>): void => window.api.textWorker.done({ id: job.id, ...r })
    try {
      for (const f of job.fonts) {
        const key = `${f.family}|${f.size}`
        if (loadedFonts.has(key)) continue
        if (await addFontFace(f.family, f.data)) loadedFonts.add(key)
      }
      await document.fonts.ready
      const missing = job.families.filter((f) => !fontAvailable(f))
      if (missing.length) return reply({ missing })
      const images: { key: string; png: Uint8Array }[] = []
      for (const it of job.items) {
        let c: HTMLCanvasElement
        if (it.scroll) c = drawScrollBlock(it.text, it.style, it.w, it.h, it.scale, it.scroll)
        else {
          c = document.createElement('canvas')
          c.width = it.w
          c.height = it.h
          drawTextBlock(c.getContext('2d')!, it.text, it.style, it.w, it.h, it.scale)
        }
        const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'))
        if (!blob) throw new Error('A text image could not be made.')
        images.push({ key: it.key, png: new Uint8Array(await blob.arrayBuffer()) })
      }
      reply({ images })
    } catch (err) {
      reply({ error: (err as Error).message || 'Text drawing failed.' })
    }
  })
  window.api.textWorker.ready()
}
