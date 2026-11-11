/**
 * IPC for timeline interchange (FEATURE-timeline-interchange-otio-send-to). The window never names a
 * path: the save dialog runs here (the in-app harness answers it with MM_TEST_SAVE_TIMELINE, honoured
 * only with the test hooks).
 *  - `interchange:export` (project, protectedBy, name): asks where to save; the chosen extension
 *    (.otio / .xml / .edl) picks the format. Refused for password-protected projects and while app
 *    encryption is on (the file is plain text and lists file names), as for MIDI export.
 */
import { writeFile } from 'node:fs/promises'
import { app, BrowserWindow, dialog } from 'electron'
import { normalizeProject } from '../../shared/montage/migrate'
import { testHooksOn } from '../../shared/testHooks'
import type { Project } from '../../shared/types'
import { activeAudioProtectionDomain } from '../audioIpc'
import { INTERCHANGE_FORMATS, buildInterchange, defaultTimelineName, formatForFile, isInterchangeFormat, type InterchangeFormat } from './index'

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any
const hooks = (): boolean => testHooksOn(process.env, app.isPackaged)
const win = (e: unknown): BrowserWindow | undefined => BrowserWindow.fromWebContents((e as { sender: Electron.WebContents }).sender) ?? undefined

export const PROTECTED_TIMELINE_REFUSAL =
  "Timelines can't be exported from a protected project or while encryption is on: the file isn't encrypted and lists your file names."

export interface TimelineExportReply {
  ok?: boolean
  cancelled?: boolean
  error?: string
  file?: string
  format?: InterchangeFormat
  notTranslated?: string[]
  offline?: { protected: number; missing: number; removed: number }
  tracks?: { video: number; audio: number }
}

export function registerInterchangeIpc(handle: Handle): void {
  handle('interchange:export', async (e, raw: unknown, protectedBy: unknown, name: unknown, preferred: unknown): Promise<TimelineExportReply> => {
    if (protectedBy || activeAudioProtectionDomain()) return { ok: false, error: PROTECTED_TIMELINE_REFUSAL }
    let project: Project
    try {
      project = normalizeProject(raw as Project)
    } catch {
      return { ok: false, error: "This project couldn't be read." }
    }
    if (!project.arrangement?.scenes?.length) return { ok: false, error: 'There is no timeline to export yet.' }
    const base = defaultTimelineName(name)
    const first: InterchangeFormat = isInterchangeFormat(preferred) ? preferred : 'otio'
    const order = [first, ...(Object.keys(INTERCHANGE_FORMATS) as InterchangeFormat[]).filter((f) => f !== first)]
    let file: string | null
    if (hooks() && process.env['MM_TEST_SAVE_TIMELINE']) file = process.env['MM_TEST_SAVE_TIMELINE']
    else {
      const res = await dialog.showSaveDialog(win(e)!, {
        title: 'Export timeline for other editors',
        defaultPath: `${base}.${INTERCHANGE_FORMATS[first].ext}`,
        filters: order.map((f) => ({ name: INTERCHANGE_FORMATS[f].label, extensions: [INTERCHANGE_FORMATS[f].ext] }))
      })
      file = res.canceled || !res.filePath ? null : res.filePath
    }
    if (!file) return { cancelled: true }
    // Re-check after the (modal) dialog: protection may have started meanwhile.
    if (activeAudioProtectionDomain()) return { ok: false, error: PROTECTED_TIMELINE_REFUSAL }
    const format = formatForFile(file)
    const r = buildInterchange(project, format, base)
    try {
      await writeFile(file, r.text, 'utf8')
    } catch (err) {
      return { ok: false, error: `The timeline couldn't be saved: ${(err as Error).message}` }
    }
    return { ok: true, file, format, notTranslated: r.notTranslated, offline: r.offline, tracks: r.tracks }
  })
}
