/**
 * Timeline interchange entry point: one project → one OTIO / EDL / FCP 7 XML text, plus the list of
 * what the format leaves out (shown to the user before the file is used). Pure: no file access.
 */
import type { Project } from '../../shared/types'
import { edlLimits, writeEdl } from './edl'
import { fcpXmlLimits, writeFcpXml } from './fcpxml'
import { interchangeTimeline, offlineCounts, type IxTimeline } from './model'
import { writeOtio } from './otio'

export type InterchangeFormat = 'otio' | 'edl' | 'fcpxml'

export const INTERCHANGE_FORMATS: Record<InterchangeFormat, { label: string; ext: string }> = {
  otio: { label: 'OpenTimelineIO', ext: 'otio' },
  fcpxml: { label: 'Final Cut Pro 7 XML (Premiere, Resolve)', ext: 'xml' },
  edl: { label: 'EDL (CMX 3600)', ext: 'edl' }
}

export const isInterchangeFormat = (v: unknown): v is InterchangeFormat => v === 'otio' || v === 'edl' || v === 'fcpxml'

/** The format a saved file name asks for (by extension); OTIO when it has none we know. */
export function formatForFile(file: string): InterchangeFormat {
  const ext = /\.([^.\\/]+)$/.exec(file)?.[1]?.toLowerCase() ?? ''
  const hit = (Object.keys(INTERCHANGE_FORMATS) as InterchangeFormat[]).find((f) => INTERCHANGE_FORMATS[f].ext === ext)
  return hit ?? 'otio'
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
  return t.audio.some((tr) => tr.clips.some((c) => c.gainDb !== 0 || c.fadeIn || c.fadeOut))
    ? ['Sound levels and fades are kept as notes only (OTIO has no standard field)']
    : []
}

export function buildInterchange(project: Project, format: InterchangeFormat, name = 'Montage'): InterchangeResult {
  const t = interchangeTimeline(project, name)
  const text = format === 'otio' ? writeOtio(t) : format === 'edl' ? writeEdl(t) : writeFcpXml(t)
  return {
    text,
    ext: INTERCHANGE_FORMATS[format].ext,
    notTranslated: [...limits(t, format), ...t.notTranslated],
    offline: offlineCounts(t),
    tracks: { video: t.video.length, audio: t.audio.length }
  }
}
