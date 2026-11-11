import type { MidiFileOutcome } from './midiFiles'
import { getState } from './project'

/**
 * File > Export > Timeline for other editors… (FEATURE-timeline-interchange). Main shows the save
 * dialog, picks OTIO / FCP 7 XML / EDL from the chosen extension and writes the file; this lists what
 * the format doesn't carry so nothing is dropped silently. `null` = cancelled.
 */
type Reply = {
  ok?: boolean
  cancelled?: boolean
  error?: string
  file?: string
  notTranslated?: string[]
  offline?: { protected: number; missing: number; removed: number }
  tracks?: { video: number; audio: number }
}

const plural = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`

export async function exportTimelineFile(): Promise<MidiFileOutcome | null> {
  const { project, protection, filePath } = getState()
  const name = (filePath ?? '').split(/[\\/]/).pop()?.replace(/\.[^.]+$/, '') || 'Montage'
  const r = (await window.api.exportTimeline(project, protection?.id ?? null, name)) as Reply | undefined
  if (r?.cancelled) return null
  if (!r?.ok) return { ok: false, message: r?.error ?? "The timeline couldn't be saved.", warnings: [] }
  const warnings = [...(r.notTranslated ?? [])]
  const off = r.offline
  if (off?.protected) warnings.push(`${plural(off.protected, 'protected clip')} left out (protected files are never named outside the app)`)
  if (off?.missing) warnings.push(`${plural(off.missing, 'clip')} with a missing file (relink it in the other editor)`)
  if (off?.removed) warnings.push(`${plural(off.removed, 'clip')} whose file was removed from the project`)
  const file = (r.file ?? '').split(/[\\/]/).pop()
  const t = r.tracks
  return {
    ok: true,
    message: `Saved ${file}${t ? ` (${plural(t.video, 'video track')}, ${plural(t.audio, 'sound track')})` : ''}. Open it in your editor; the media files are linked where they are now.`,
    warnings
  }
}
