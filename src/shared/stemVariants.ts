/**
 * Multi-format batches of one mix or stems render (R12b-stems-midi): the request's `variants` become one render request per file
 * format, and each format gets its own file names. Pure: no Node or Electron imports; main turns the plan into one job batch.
 *
 * File names: the main format keeps the chosen name (the save dialog's file, or the stem plan's names). An extra format uses the same
 * name with its own extension; when another format of the batch has that extension too, the format is added in brackets,
 * e.g. `Song (16-bit).wav` or `Mix - 01 Drums (MP3 320 kbps).mp3`.
 */
import { DEFAULT_MP3_KBPS, containerExtension, containerLabel, containerOf, planStems, type RenderRequest, type StemOptions, type StemPlanItem } from './audioRender'
import type { MusicSection } from './music/model'

/** The render requests of a batch: the main format first, then each extra format with everything else shared. None has `variants` or `stems`. */
export function renderFormatRequests(r: RenderRequest): RenderRequest[] {
  const { variants, stems: _stems, ...base } = r
  void _stems
  const out: RenderRequest[] = [base]
  for (const v of variants ?? []) {
    const { container: _c, kbps: _k, ...shared } = base
    void _c
    void _k
    out.push({
      ...shared,
      bitDepth: v.bitDepth,
      dither: v.dither ?? 'none',
      ...(v.container !== 'wav' ? { container: v.container } : {}),
      ...(v.container === 'mp3' ? { kbps: v.kbps ?? DEFAULT_MP3_KBPS } : {})
    })
  }
  return out
}

/** Short format text for file names and job titles: `16-bit`, `32-bit float`, `MP3 320 kbps`. */
export function formatTag(r: Pick<RenderRequest, 'container' | 'bitDepth' | 'kbps'>): string {
  if (containerOf(r) === 'mp3') return `MP3 ${r.kbps ?? DEFAULT_MP3_KBPS} kbps`
  return r.bitDepth === 32 ? '32-bit float' : `${r.bitDepth}-bit`
}

/** Full format text for job titles: `WAV 24-bit`, `FLAC 16-bit`, `MP3 320 kbps`. */
export function formatLabel(r: Pick<RenderRequest, 'container' | 'bitDepth' | 'kbps'>): string {
  const c = containerOf(r)
  return c === 'mp3' ? formatTag(r) : `${containerLabel(c)} ${formatTag(r)}`
}

/** For each request of a batch: '' or the bracketed format to add to its file names (the main format never gets one). */
export function formatSuffixes(reqs: readonly RenderRequest[]): string[] {
  const exts = reqs.map((r) => containerExtension(containerOf(r)))
  return reqs.map((r, i) => (i > 0 && exts.some((e, j) => j !== i && e === exts[i]) ? ` (${formatTag(r)})` : ''))
}

/** `name.ext` with the extension replaced and the suffix added before it. `name` may have no extension. */
export function withFormat(file: string, ext: string, suffix: string): string {
  const dot = file.lastIndexOf('.')
  const stem = dot > 0 ? file.slice(0, dot) : file
  return `${stem}${suffix}.${ext}`
}

/** The mix file of each format: index 0 is `file` itself (as chosen); the others sit next to it. Only the base name is returned. */
export function mixVariantFiles(file: string, reqs: readonly RenderRequest[]): string[] {
  const sfx = formatSuffixes(reqs)
  return reqs.map((r, i) => (i === 0 ? file : withFormat(file, containerExtension(containerOf(r)), sfx[i]!)))
}

export interface StemVariantItem { request: RenderRequest; stem: StemPlanItem; file: string }

/** Every stem in every format (format by format, each in stem order). Empty when nothing is audible. */
export function planStemVariants(section: MusicSection, base: string, r: RenderRequest, opts: StemOptions = {}): StemVariantItem[] {
  const reqs = renderFormatRequests(r)
  const sfx = formatSuffixes(reqs)
  const out: StemVariantItem[] = []
  reqs.forEach((req, i) => {
    const ext = containerExtension(containerOf(req))
    for (const stem of planStems(section, base, ext, opts)) out.push({ request: req, stem, file: withFormat(stem.file, ext, sfx[i]!) })
  })
  return out
}
