/**
 * IPC for verified card offload. The window never names a path to copy: folders are chosen in dialogs run
 * here, and `ingest:run` refuses any path that was not handed out by `ingest:pick` this session (grants.ts) (harness: MM_TEST_INGEST_SOURCE / MM_TEST_INGEST_DEST with test hooks; MM_TEST_INGEST_EJECT=ok|fail
 * replaces the real OS eject). The last report is kept here, and eject is judged from THAT report only.
 *  - `ingest:pick`   — choose the card (source) or a destination folder
 *  - `ingest:run`    — copy + verify + report (source read-only, never deleted)
 *  - `ingest:cancel` — stop; our partial copies are removed
 *  - `ingest:eject`  — only after a fully verified run
 */
import { app, BrowserWindow, dialog } from 'electron'
import { testHooksOn } from '../../shared/testHooks'
import type { OffloadReport, OrganiseMode } from '../../shared/ingest/types'
import { activeAudioProtectionDomain } from '../audioIpc'
import { ejectAfterVerify, type Ejector } from './eject'
import { runOffload, scanSource } from './offload'
import { PathGrants } from './grants'
import { basename } from 'node:path'
import { summariseSync, type SyncResult } from '../../shared/ingest/sync'
import { defaultDeps, runSync } from './syncWorker'

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any
const hooks = (): boolean => testHooksOn(process.env, app.isPackaged)
const win = (e: unknown): BrowserWindow | undefined => BrowserWindow.fromWebContents((e as { sender: Electron.WebContents }).sender) ?? undefined

let current: AbortController | null = null
let lastReport: OffloadReport | null = null
const grants = new PathGrants()

const MODES: OrganiseMode[] = ['none', 'day', 'camera-day-reel']

let syncRun: AbortController | null = null
const syncPicked: Record<'video' | 'recorder', { id: string; name: string; file: string }[]> = { video: [], recorder: [] }

export interface IngestSyncPickReply { cancelled?: boolean; items: { id: string; name: string }[] }
export interface IngestSyncReply { error?: string; results: SyncResult[]; report?: string }

export interface IngestPickReply {
  cancelled?: boolean
  path?: string
  files?: number
  bytes?: number
  error?: string
}

export function registerIngestIpc(handle: Handle): void {
  handle('ingest:pick', async (e, kind: unknown): Promise<IngestPickReply> => {
    const isSource = kind === 'source'
    const queue = process.env[isSource ? 'MM_TEST_INGEST_SOURCE' : 'MM_TEST_INGEST_DEST']
    let path: string | null
    if (hooks() && queue) {
      const parts = queue.split(';').filter(Boolean)
      const idx = Number(process.env['MM_TEST_INGEST_PICK_INDEX'] ?? 0)
      path = parts[isSource ? 0 : Math.min(idx, parts.length - 1)] ?? null
      if (!isSource) process.env['MM_TEST_INGEST_PICK_INDEX'] = String(idx + 1)
    } else {
      const res = await dialog.showOpenDialog(win(e)!, {
        title: isSource ? 'Choose the card or folder to copy from' : 'Choose a destination folder',
        properties: ['openDirectory', ...(isSource ? [] : (['createDirectory'] as const))]
      })
      path = res.canceled || !res.filePaths[0] ? null : res.filePaths[0]
    }
    if (!path) return { cancelled: true }
    if (!isSource) {
      grants.grantDestination(path)
      return { path }
    }
    grants.grantSource(path)
    try {
      const m = await scanSource(path)
      return { path, files: m.files.length, bytes: m.totalBytes }
    } catch (err) {
      return { error: `The card couldn't be read: ${(err as Error).message}` }
    }
  })

  handle('ingest:run', async (e, req: { source: string; destinations: string[]; organise?: string; camera?: string | null }, protectedBy: unknown): Promise<OffloadReport> => {
    if (current) return { ...(await refuse(req, 'An offload is already running.')) }
    const notPicked = grants.check(req)
    if (notPicked) return refuse(req, notPicked)
    const ac = new AbortController()
    current = ac
    const sender = (e as { sender: Electron.WebContents }).sender
    try {
      const report = await runOffload({
        source: String(req.source),
        destinations: (req.destinations ?? []).map(String),
        organise: MODES.includes(req.organise as OrganiseMode) ? (req.organise as OrganiseMode) : 'none',
        camera: typeof req.camera === 'string' && req.camera.trim() ? req.camera.trim().slice(0, 60) : null,
        // MM_TEST_INGEST_PROTECTED=1 (test hooks only): lets the harness show the real refusal without protecting a project.
        protectedActive: Boolean(protectedBy) || Boolean(activeAudioProtectionDomain()) || (hooks() && process.env['MM_TEST_INGEST_PROTECTED'] === '1'),
        signal: ac.signal,
        onProgress: (p) => {
          if (!sender.isDestroyed()) sender.send('ingest:progress', p)
        }
      })
      lastReport = report
      return report
    } finally {
      current = null
    }
  })

  handle('ingest:cancel', () => {
    current?.abort()
  })

  // Clip sync: paths are chosen in dialogs run here; the window only sees ids + names and asks to analyse the picked sets.
  handle('ingest:syncPick', async (e, kind: unknown): Promise<IngestSyncPickReply> => {
    const k = kind === 'recorder' ? 'recorder' : 'video'
    const queue = process.env[k === 'video' ? 'MM_TEST_INGEST_SYNC_VIDEOS' : 'MM_TEST_INGEST_SYNC_RECORDERS']
    let paths: string[]
    if (hooks() && queue) paths = queue.split(';').filter(Boolean)
    else {
      const res = await dialog.showOpenDialog(win(e)!, {
        title: k === 'video' ? 'Choose the camera clips' : 'Choose the recorder audio files',
        properties: ['openFile', 'multiSelections'],
        filters: k === 'video' ? [{ name: 'Video', extensions: ['mp4', 'mov', 'mxf', 'mkv', 'avi', 'mts', 'm2ts'] }] : [{ name: 'Audio', extensions: ['wav', 'bwf', 'flac', 'mp3', 'm4a', 'aif', 'aiff'] }]
      })
      paths = res.canceled ? [] : res.filePaths
    }
    if (!paths.length) return { cancelled: true, items: [] }
    const items = paths.slice(0, 200).map((file, i) => ({ id: `${k[0]}${i + 1}`, name: basename(file), file }))
    syncPicked[k] = items
    return { items: items.map(({ id, name }) => ({ id, name })) }
  })

  handle('ingest:sync', async (): Promise<IngestSyncReply> => {
    if (syncRun) return { error: 'A sync analysis is already running.', results: [] }
    if (!syncPicked.video.length || !syncPicked.recorder.length) return { error: 'Choose camera clips and recorder files first.', results: [] }
    const ac = new AbortController()
    syncRun = ac
    try {
      const results = await runSync({ videos: syncPicked.video, recorders: syncPicked.recorder }, defaultDeps, ac.signal)
      return { results, report: summariseSync(results) }
    } catch (err) {
      return { error: (err as Error).message === 'cancelled' ? 'Cancelled.' : `The analysis failed: ${(err as Error).message}`, results: [] }
    } finally {
      syncRun = null
    }
  })

  handle('ingest:syncCancel', () => {
    syncRun?.abort()
  })

  handle('ingest:eject', async (): Promise<{ ok: boolean; error?: string }> => {
    if (!lastReport) return { ok: false, error: 'There is no finished offload to eject.' }
    const fake = hooks() ? process.env['MM_TEST_INGEST_EJECT'] : undefined
    const ejector: Ejector | undefined = fake ? async () => (fake === 'ok' ? { ok: true } : { ok: false, detail: 'test' }) : undefined
    return ejectAfterVerify(lastReport, ejector)
  })
}

async function refuse(req: { source: string; destinations: string[] }, why: string): Promise<OffloadReport> {
  const now = new Date().toISOString()
  return {
    version: 1, source: String(req.source), destinations: req.destinations ?? [], startedAt: now, finishedAt: now, organise: 'none', camera: null,
    cancelled: false, refused: why, files: [], totals: { files: 0, bytes: 0, verified: 0, failed: 0, cancelled: 0 }, allVerified: false, sourceUntouched: true
  }
}
