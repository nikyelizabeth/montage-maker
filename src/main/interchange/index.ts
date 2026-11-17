/**
 * Timeline interchange entry point: one project → OTIO / EDL / FCP 7 XML / FCPXML text, plus the list of
 * what the format leaves out (shown to the user before the file is used). Pure: no file access.
 */
import type { Project } from '../../shared/types'
import { edlLimits, writeEdl } from './edl'
import { fcpxLimits, writeFcpx } from './fcpx'
import { fcpXmlLimits, writeFcpXml } from './fcpxml'
import { interchangeTimeline, offlineCounts, type IxTimeline } from './model'
import { writeOtio } from './otio'

export type InterchangeFormat = 'otio' | 'edl' | 'fcpxml' | 'fcpx'

export const INTERCHANGE_FORMATS: Record<InterchangeFormat, { label: string; ext: string }> = {
  otio: { label: 'OpenTimelineIO (.otio)', ext: 'otio' },
  fcpxml: { label: 'XML interchange — FCP 7 / xmeml (.xml)', ext: 'xml' },
  fcpx: { label: 'FCPXML (.fcpxml)', ext: 'fcpxml' },
  edl: { label: 'EDL — CMX 3600 (.edl)', ext: 'edl' }
}

export const isInterchangeFormat = (v: unknown): v is InterchangeFormat =>
  v === 'otio' || v === 'edl' || v === 'fcpxml' || v === 'fcpx'

/** The format a saved file name asks for (by extension); OTIO when it has none we know. */
export function formatForFile(file: string): InterchangeFormat {
  const ext = /\.([^.\\/]+)$/.exec(file)?.[1]?.toLowerCase() ?? ''
  if (ext === 'fcpxml') return 'fcpx'
  if (ext === 'xml') return 'fcpxml'
  if (ext === 'edl') return 'edl'
  if (ext === 'otio') return 'otio'
  return 'otio'
}

/** A safe default file name from the project name ("Trip.montage" from "Trip.montage.json" loses its ".montage"). */
export const defaultTimelineName = (name: unknown): string =>
  (typeof name === 'string' ? name : '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '').trim().replace(/\.montage$/i, '').trim().slice(0, 80) || 'Montage'

export interface InterchangeResult {
  text: string
  ext: string
  /** Project features this file doesn't carry. */
  notTranslated: string[]
  offline: { protected: number; missing: number; removed: number }
  tracks: { video: number; audio: number }
}

function limits(t: IxTimeline, f: InterchangeFormat): string[] {
  if (f === 'edl') return edlLimits(t)
  if (f === 'fcpxml') return fcpXmlLimits(t)
  if (f === 'fcpx') return fcpxLimits(t)
  return t.audio.some((tr) => tr.clips.some((c) => c.gainDb !== 0 || c.fadeIn || c.fadeOut))
    ? ['Sound levels and fades are kept as notes only (OTIO has no standard field)']
    : []
}

function write(t: IxTimeline, format: InterchangeFormat): string {
  if (format === 'otio') return writeOtio(t)
  if (format === 'edl') return writeEdl(t)
  if (format === 'fcpx') return writeFcpx(t)
  return writeFcpXml(t)
}

export function buildInterchange(project: Project, format: InterchangeFormat, name = 'Montage'): InterchangeResult {
  const t = interchangeTimeline(project, name)
  return {
    text: write(t, format),
    ext: INTERCHANGE_FORMATS[format].ext,
    notTranslated: [...limits(t, format), ...t.notTranslated],
    offline: offlineCounts(t),
    tracks: { video: t.video.length, audio: t.audio.length }
  }
}

export { writeOtio, writeEdl, writeFcpXml, writeFcpx }
