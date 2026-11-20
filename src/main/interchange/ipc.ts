/**
 * IPC for timeline interchange. The window never names a path: save/open dialogs run here
 * (harness: MM_TEST_SAVE_TIMELINE / MM_TEST_OPEN_TIMELINE with test hooks).
 *  - `interchange:export` — save .otio / .xml / .fcpxml / .edl; refused while protected/encrypted.
 *  - `interchange:import` — open a timeline file, parse, apply onto the project (media stay linked).
 */
import { spawn } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { readFile, stat, writeFile } from 'node:fs/promises'
import { app, BrowserWindow, dialog, shell } from 'electron'
import { applyInterchange, formatFromImportName, parseInterchange } from '../../shared/interchange'
import { normalizeProject } from '../../shared/montage/migrate'
import { testHooksOn } from '../../shared/testHooks'
import type { Project } from '../../shared/types'
import { activeAudioProtectionDomain } from '../audioIpc'
import { findSendApps, isSendAppId, type SendApp } from './sendTo'
import { INTERCHANGE_FORMATS, buildInterchange, defaultTimelineName, formatForFile, isInterchangeFormat, type InterchangeFormat } from './index'

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any
const hooks = (): boolean => testHooksOn(process.env, app.isPackaged)
const win = (e: unknown): BrowserWindow | undefined => BrowserWindow.fromWebContents((e as { sender: Electron.WebContents }).sender) ?? undefined

const MAX_TIMELINE_IMPORT_BYTES = 64 * 1024 * 1024

export const PROTECTED_TIMELINE_REFUSAL =
  "Timelines can't be exported from a protected project or while encryption is on: the file isn't encrypted and lists your file names."

export const PROTECTED_TIMELINE_IMPORT_REFUSAL =
  "Timelines can't be imported into a protected project or while encryption is on."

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

export interface TimelineImportReply {
  ok?: boolean
  cancelled?: boolean
  error?: string
  file?: string
  format?: InterchangeFormat
  project?: Project
  missingMedia?: string[]
  warnings?: string[]
  tracks?: { video: number; audio: number }
}

/** Installed apps, looked up once per run (installs rarely change while the app is open). */
let apps: SendApp[] | null = null
function sendApps(): SendApp[] {
  apps ??= findSendApps(process.env, {
    exists: (p) => existsSync(p),
    list: (dir) => {
      try {
        return readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
      } catch {
        return []
      }
    }
  })
  return apps
}

async function saveTimeline(e: unknown, raw: unknown, protectedBy: unknown, name: unknown, preferred: unknown, title: string): Promise<TimelineExportReply> {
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
        title,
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
}

async function openTimeline(e: unknown, raw: unknown, protectedBy: unknown): Promise<TimelineImportReply> {
  if (protectedBy || activeAudioProtectionDomain()) return { ok: false, error: PROTECTED_TIMELINE_IMPORT_REFUSAL }
  let project: Project
  try {
    project = normalizeProject(structuredClone(raw) as Project)
  } catch {
    return { ok: false, error: "This project couldn't be read." }
  }
  let file: string | null
  if (hooks() && process.env['MM_TEST_OPEN_TIMELINE']) file = process.env['MM_TEST_OPEN_TIMELINE']
  else {
    const res = await dialog.showOpenDialog(win(e)!, {
      title: 'Import timeline from another editor',
      properties: ['openFile'],
      filters: [
        { name: 'Timeline interchange', extensions: ['otio', 'xml', 'fcpxml', 'edl'] },
        ...Object.values(INTERCHANGE_FORMATS).map((f) => ({ name: f.label, extensions: [f.ext] }))
      ]
    })
    file = res.canceled || !res.filePaths[0] ? null : res.filePaths[0]!
  }
  if (!file) return { cancelled: true }
  if (activeAudioProtectionDomain()) return { ok: false, error: PROTECTED_TIMELINE_IMPORT_REFUSAL }
  let text: string
  try {
    // A timeline is text: refuse anything unreasonably large before it is read into memory.
    if ((await stat(file)).size > MAX_TIMELINE_IMPORT_BYTES) return { ok: false, error: 'That timeline file is too large to import (over 64 MB).' }
    text = await readFile(file, 'utf8')
  } catch (err) {
    return { ok: false, error: `The timeline couldn't be opened: ${(err as Error).message}` }
  }
  const format = formatFromImportName(file) as InterchangeFormat
  const parsed = parseInterchange(text, format === 'fcpx' ? 'fcpx' : format, file, { exists: (p) => existsSync(p) })
  if (parsed.warnings.some((w) => /could not be read|Not an |No sequence|No editable/i.test(w)) && !parsed.timeline.video.length && !parsed.timeline.audio.length) {
    return { ok: false, error: parsed.warnings[0] ?? "This timeline file couldn't be read.", file, format }
  }
  const applied = applyInterchange(project, parsed.timeline, parsed.missingMedia)
  return {
    ok: true,
    file,
    format,
    project: applied.project,
    missingMedia: applied.missingMedia,
    warnings: [...parsed.warnings, ...parsed.timeline.notTranslated],
    tracks: { video: applied.trackCounts.video, audio: applied.trackCounts.audio }
  }
}

export function registerInterchangeIpc(handle: Handle): void {
  handle('interchange:export', (e, raw: unknown, protectedBy: unknown, name: unknown, preferred: unknown) =>
    saveTimeline(e, raw, protectedBy, name, preferred, 'Export timeline for other editors')
  )
  handle('interchange:import', (e, raw: unknown, protectedBy: unknown) => openTimeline(e, raw, protectedBy))
  /** Editors found on this computer: ids and names only (the program paths stay here). */
  handle('interchange:apps', () =>
    sendApps()
      .filter((a) => a.kind === 'editor')
      .map((a) => ({ id: a.id, name: a.name, format: a.format, importHint: a.importHint }))
  )
  /** Saves the timeline in the editor's best format, starts the editor and shows the file in Explorer. */
  handle('interchange:send', async (e, raw: unknown, protectedBy: unknown, name: unknown, appId: unknown): Promise<TimelineExportReply & { app?: string; importHint?: string }> => {
    const target = isSendAppId(appId) ? sendApps().find((a) => a.id === appId && a.kind === 'editor') : undefined
    if (!target) return { ok: false, error: "That editor wasn't found on this computer." }
    const r = await saveTimeline(e, raw, protectedBy, name, target.format, `Save the timeline for ${target.name}`)
    if (!r.ok || !r.file) return r
    // The in-app harness never starts other programs or opens Explorer.
    if (hooks()) return { ...r, app: target.name, importHint: target.importHint }
    const started = await new Promise<string | null>((resolve) => {
      try {
        // Started with no arguments: these editors import a timeline from their own menu, not from the command line.
        const child = spawn(target.exe, [], { detached: true, stdio: 'ignore' })
        child.once('error', (err) => resolve(err.message))
        child.once('spawn', () => {
          child.unref()
          resolve(null)
        })
      } catch (err) {
        resolve((err as Error).message)
      }
    })
    shell.showItemInFolder(r.file)
    if (started) return { ...r, ok: false, error: `The timeline was saved, but ${target.name} couldn't be started: ${started}` }
    return { ...r, app: target.name, importHint: target.importHint }
  })
}
