import type { Project } from '../../../shared/types'
import type { MidiFileOutcome } from './midiFiles'
import * as store from './project'
import { getState } from './project'

/**
 * File › Import/Export › Timeline interchange (OTIO / FCP 7 XML / FCPXML / EDL).
 * Main shows the dialogs; this applies the result and lists missing media / not-translated notes.
 */
type Reply = {
  ok?: boolean
  cancelled?: boolean
  error?: string
  file?: string
  notTranslated?: string[]
  offline?: { protected: number; missing: number; removed: number }
  tracks?: { video: number; audio: number }
  app?: string
  importHint?: string
}

type ImportReply = {
  ok?: boolean
  cancelled?: boolean
  error?: string
  file?: string
  project?: Project
  missingMedia?: string[]
  warnings?: string[]
  tracks?: { video: number; audio: number }
}

export interface TimelineApp {
  id: string
  name: string
  /** The timeline format written for this editor (`interchange:apps`). */
  format?: 'otio' | 'fcpxml' | 'edl' | 'fcpx'
  importHint?: string
}

const FORMAT_LABEL: Record<NonNullable<TimelineApp['format']>, string> = {
  otio: 'OTIO file',
  fcpxml: 'FCP 7 XML file',
  fcpx: 'FCPXML file',
  edl: 'EDL file'
}

/** Secondary line of a Send to row: what picking it writes and that it starts the editor. */
export function timelineAppDetail(app: TimelineApp): string {
  const file = app.format ? FORMAT_LABEL[app.format] : 'Timeline file'
  return `${file} · starts ${app.name}`
}

/** Shown in Send to when neither supported editor is installed. */
export const NO_TIMELINE_APPS_TEXT =
  'No supported editor was found (DaVinci Resolve or Adobe Premiere Pro). Use File › Export › Timeline for other editors… to save a file for any editor.'

const plural = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`

function current(): { project: ReturnType<typeof getState>['project']; protectedBy: string | null; name: string } {
  const { project, protection, filePath } = getState()
  const name = (filePath ?? '').split(/[\\/]/).pop()?.replace(/\.[^.]+$/, '') || 'Montage'
  return { project, protectedBy: protection?.id ?? null, name }
}

function outcome(r: Reply | undefined): MidiFileOutcome | null {
  if (r?.cancelled) return null
  if (!r?.ok) return { ok: false, message: r?.error ?? "The timeline couldn't be saved.", warnings: [] }
  const warnings = [...(r.notTranslated ?? [])]
  const off = r.offline
  if (off?.protected) warnings.push(`${plural(off.protected, 'protected clip')} left out (protected files are never named outside the app)`)
  if (off?.missing) warnings.push(`${plural(off.missing, 'clip')} with a missing file (relink it in the other editor)`)
  if (off?.removed) warnings.push(`${plural(off.removed, 'clip')} whose file was removed from the project`)
  const file = (r.file ?? '').split(/[\\/]/).pop()
  const t = r.tracks
  const saved = `Saved ${file}${t ? ` (${plural(t.video, 'video track')}, ${plural(t.audio, 'sound track')})` : ''}.`
  const next = r.app
    ? ` ${r.app} is starting: choose ${r.importHint ?? 'Import'} there and pick this file (it is shown in Explorer).`
    : ' Import it in your editor (DaVinci Resolve: File › Import › Timeline…; Premiere Pro: File › Import…). The media files are linked where they are now.'
  return { ok: true, message: saved + next, warnings }
}

export async function exportTimelineFile(): Promise<MidiFileOutcome | null> {
  const c = current()
  return outcome((await window.api.exportTimeline(c.project, c.protectedBy, c.name)) as Reply | undefined)
}

export async function importTimelineFile(): Promise<MidiFileOutcome | null> {
  const c = current()
  const r = (await window.api.importTimeline(c.project, c.protectedBy)) as ImportReply | undefined
  if (r?.cancelled) return null
  if (!r?.ok || !r.project) return { ok: false, message: r?.error ?? "The timeline couldn't be imported.", warnings: [] }
  const imported = r.project
  store.edit('Import timeline', (d) => {
    d.media = imported.media as typeof d.media
    d.audio = imported.audio as typeof d.audio
    d.arrangement = imported.arrangement as typeof d.arrangement
    d.render = { ...d.render, fps: imported.render.fps, resolution: imported.render.resolution }
  })
  const warnings = [...(r.warnings ?? [])]
  const missing = r.missingMedia ?? []
  if (missing.length) warnings.push(`Missing media (${missing.length}): ${missing.slice(0, 8).map((p) => p.split(/[\\/]/).pop()).join(', ')}${missing.length > 8 ? '…' : ''}`)
  const file = (r.file ?? '').split(/[\\/]/).pop()
  const t = r.tracks
  return {
    ok: true,
    message: `Imported ${file}${t ? ` (${plural(t.video, 'video track')}, ${plural(t.audio, 'sound track')})` : ''}. Media stay linked where they are.`,
    warnings
  }
}

export async function timelineApps(): Promise<TimelineApp[]> {
  const list = (await window.api.timelineApps()) as unknown
  return Array.isArray(list) ? (list as TimelineApp[]).filter((a) => a && typeof a.id === 'string' && typeof a.name === 'string') : []
}

export async function sendTimelineTo(appId: string): Promise<MidiFileOutcome | null> {
  const c = current()
  return outcome((await window.api.sendTimeline(c.project, c.protectedBy, c.name, appId)) as Reply | undefined)
}
