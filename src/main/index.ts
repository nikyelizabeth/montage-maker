import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  net,
  powerMonitor,
  protocol,
  shell,
  type IpcMainInvokeEvent
} from 'electron'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { importPaths, videoThumbnail } from './importer'
import { renderProject } from './render'
import {
  getSecurityState,
  initSecurity,
  isLocked,
  lock,
  lockOnMinimizeEnabled,
  newRecoveryKey,
  noteActivity,
  removeRecoveryKey,
  setEncrypted,
  setMaster,
  setOptions,
  setPolicy,
  setPrimary,
  setQuestions,
  unlock
} from './security'
import { defaultSettings, loadSettings, saveSettings } from './settings'
import {
  decryptAll,
  encryptAll,
  isThumbnailPath,
  readAppJson,
  readProjectFile,
  readThumbnail,
  updateWipeIndex,
  writeAppJson,
  writeProjectFile
} from './storage'
import { wipe } from './wipe'
import { normalizeProject } from '../shared/project'
import {
  AUDIO_EXTS,
  GIF_EXTS,
  IMAGE_EXTS,
  VIDEO_EXTS,
  type AppSettings,
  type LockMode,
  type Project,
  type RenderResult,
  type RetryPolicy,
  type SecurityOptions,
  type SessionData,
  type UnlockMethod
} from '../shared/types'

// Lets tests run against a throwaway data folder.
if (process.env['MONTAGE_USER_DATA']) app.setPath('userData', process.env['MONTAGE_USER_DATA'])

protocol.registerSchemesAsPrivileged([
  { scheme: 'media', privileges: { secure: true, standard: true, supportFetchAPI: true, stream: true, bypassCSP: true } }
])

let win: BrowserWindow | null = null
let settings: AppSettings | null = null
let renderAbort: AbortController | null = null
let pendingProjectArg = process.argv.slice(1).find((a) => a.toLowerCase().endsWith('.json')) ?? null

const strip = (exts: string[]): string[] => exts.map((e) => e.slice(1))

async function ensureSettings(): Promise<AppSettings | null> {
  if (!settings) settings = await loadSettings()
  return settings
}

async function sendPendingProject(): Promise<void> {
  if (!pendingProjectArg || isLocked() || !win) return
  const file = pendingProjectArg
  pendingProjectArg = null
  try {
    const project = normalizeProject((await readProjectFile(file)) as Partial<Project>)
    win.webContents.send('project:loaded', project)
    await updateWipeIndex({ addProjects: [file], media: project.media.map((m) => m.path) })
  } catch {
    // Not a readable project file; start empty.
  }
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: '#0f1115',
    title: 'Montage Maker',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: false
    }
  })

  win.on('minimize', () => {
    if (lockOnMinimizeEnabled()) lock()
  })
  win.webContents.once('did-finish-load', () => void sendPendingProject())

  if (process.env['ELECTRON_RENDERER_URL']) win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else win.loadFile(path.join(__dirname, '../renderer/index.html'))
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Handler = (e: IpcMainInvokeEvent, ...args: any[]) => unknown

function handle(channel: string, fn: Handler, allowWhenLocked = false): void {
  ipcMain.handle(channel, (e, ...args) => {
    if (!allowWhenLocked && isLocked()) throw new Error('Montage Maker is locked.')
    return fn(e, ...args)
  })
}

const str = (v: unknown): string => String(v ?? '')

function registerIpc(): void {
  handle('settings:get', () => (isLocked() ? null : ensureSettings()), true)
  handle('settings:set', async (_e, next: AppSettings) => {
    settings = next
    await saveSettings(next)
    await updateWipeIndex({ outputDir: next.outputDir })
  })
  handle('settings:chooseOutputDir', async () => {
    const current = (await ensureSettings()) ?? defaultSettings()
    const res = await dialog.showOpenDialog(win!, {
      title: 'Choose output folder',
      defaultPath: current.outputDir,
      properties: ['openDirectory', 'createDirectory']
    })
    if (res.canceled || !res.filePaths[0]) return null
    settings = { ...current, outputDir: res.filePaths[0] }
    await saveSettings(settings)
    await updateWipeIndex({ outputDir: settings.outputDir })
    return settings.outputDir
  })

  handle('session:get', () => readAppJson<SessionData>('session'))
  handle('session:set', async (_e, data: SessionData) => {
    await writeAppJson('session', data)
    await updateWipeIndex({ media: [...data.media.map((m) => m.path), ...data.audio.map((a) => a.path)] })
  })

  handle('security:get', () => getSecurityState(), true)
  handle('security:unlock', (_e, method: UnlockMethod, secret: string | string[]) => unlock(method, secret), true)
  handle('security:lock', () => lock(), true)
  handle('security:activity', () => noteActivity(), true)
  handle('security:loadRecoveryKeyFile', async () => {
    const res = await dialog.showOpenDialog(win!, {
      title: 'Load recovery key file',
      properties: ['openFile'],
      filters: [{ name: 'Recovery key', extensions: ['txt'] }]
    })
    if (res.canceled || !res.filePaths[0]) return null
    const text = await readFile(res.filePaths[0], 'utf8').catch(() => '')
    return /([0-9A-Z]{4}-){6}[0-9A-Z]{4}/i.exec(text)?.[0] ?? null
  }, true)
  // setPrimary is allowed during the forced reset after a recovery unlock.
  ipcMain.handle('security:setPrimary', (_e, auth: string, mode: LockMode, secret: string) =>
    setPrimary(str(auth), mode, str(secret))
  )
  handle('security:setMaster', (_e, auth: string, value: string | null) => setMaster(str(auth), value === null ? null : str(value)))
  handle('security:newRecoveryKey', (_e, auth: string) => newRecoveryKey(str(auth)))
  handle('security:removeRecoveryKey', (_e, auth: string) => removeRecoveryKey(str(auth)))
  handle('security:saveRecoveryKey', async (_e, key: string) => {
    const res = await dialog.showSaveDialog(win!, {
      title: 'Save recovery key',
      defaultPath: path.join(app.getPath('documents'), 'Montage Maker Recovery Key.txt'),
      filters: [{ name: 'Text file', extensions: ['txt'] }]
    })
    if (res.canceled || !res.filePath) return null
    const body = [
      'Montage Maker recovery key',
      '',
      str(key),
      '',
      'Use this on the lock screen (Forgot PIN/password? > Recovery key) if you lose your PIN or password.',
      'Keep it somewhere safe and private: anyone with this key can unlock Montage Maker on this computer.',
      `Created ${new Date().toLocaleString()}`
    ].join('\r\n')
    await writeFile(res.filePath, body, 'utf8')
    return res.filePath
  })
  handle('security:setQuestions', (_e, auth: string, prompts: string[] | null, answers: string[]) =>
    setQuestions(str(auth), prompts, (answers ?? []).map(str))
  )
  handle('security:setOptions', (_e, opts: SecurityOptions) => setOptions(opts))
  handle('security:setPolicy', (_e, auth: string, policy: RetryPolicy, confirm: string) =>
    setPolicy(str(auth), policy, str(confirm))
  )
  handle('security:setEncrypted', (_e, auth: string, on: boolean) => setEncrypted(str(auth), !!on))

  handle('media:pickFiles', async (_e, kind: 'media' | 'audio') => {
    const filters =
      kind === 'audio'
        ? [{ name: 'Audio', extensions: strip(AUDIO_EXTS) }]
        : [
            { name: 'Photos, GIFs and videos', extensions: strip([...IMAGE_EXTS, ...GIF_EXTS, ...VIDEO_EXTS]) },
            { name: 'All files', extensions: ['*'] }
          ]
    const res = await dialog.showOpenDialog(win!, { properties: ['openFile', 'multiSelections'], filters })
    return res.canceled ? [] : res.filePaths
  })
  handle('media:pickFolder', async () => {
    const res = await dialog.showOpenDialog(win!, { properties: ['openDirectory'] })
    return res.canceled ? [] : res.filePaths
  })
  handle('media:import', (_e, paths: string[], recursive: boolean) => importPaths(paths, recursive))
  handle('media:thumbnail', (_e, file: string) => videoThumbnail(file))

  handle('project:save', async (_e, project: Project, plain: boolean) => {
    const res = await dialog.showSaveDialog(win!, {
      title: plain ? 'Save unencrypted copy' : 'Save project',
      defaultPath: 'My Montage.montage.json',
      filters: [{ name: 'Montage project', extensions: ['json'] }]
    })
    if (res.canceled || !res.filePath) return null
    await writeProjectFile(res.filePath, project, !!plain)
    await updateWipeIndex({ addProjects: [res.filePath], media: project.media.map((m) => m.path) })
    return res.filePath
  })
  handle('project:open', async () => {
    const res = await dialog.showOpenDialog(win!, {
      title: 'Open project',
      properties: ['openFile'],
      filters: [{ name: 'Montage project', extensions: ['json'] }]
    })
    if (res.canceled || !res.filePaths[0]) return null
    const project = normalizeProject((await readProjectFile(res.filePaths[0])) as Partial<Project>)
    await updateWipeIndex({ addProjects: [res.filePaths[0]], media: project.media.map((m) => m.path) })
    return project
  })

  handle('render:start', async (e, project: Project): Promise<RenderResult> => {
    if (renderAbort) return { ok: false, error: 'A render is already running.', outputs: [] }
    const current = (await ensureSettings()) ?? defaultSettings()
    renderAbort = new AbortController()
    try {
      const result = await renderProject(
        project,
        current.outputDir,
        (p) => e.sender.send('render:progress', p),
        renderAbort.signal
      )
      await updateWipeIndex({ addOutputs: result.outputs, outputDir: current.outputDir })
      return result
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      if (message === 'cancelled') return { ok: false, cancelled: true, outputs: [] }
      return { ok: false, error: message, outputs: [] }
    } finally {
      renderAbort = null
    }
  })
  handle('render:cancel', () => renderAbort?.abort(), true)

  handle('shell:openPath', (_e, p: string) => shell.openPath(p))
  handle('shell:showItem', (_e, p: string) => shell.showItemInFolder(p))
}

app.whenReady().then(async () => {
  initSecurity({
    onChange: (state) => {
      win?.webContents.send('security:changed', state)
      if (state.locked) settings = null
      else void sendPendingProject()
    },
    onWipe: async (scope) => {
      renderAbort?.abort()
      await wipe(scope)
      app.relaunch()
      app.exit(0)
    },
    encryptAll,
    decryptAll
  })
  await ensureSettings()
  // Locking the computer or sleeping always locks the app when a lock is set.
  powerMonitor.on('lock-screen', lock)
  powerMonitor.on('suspend', lock)
  protocol.handle('media', async (req) => {
    const filePath = decodeURIComponent(new URL(req.url).pathname.slice(1))
    if (isThumbnailPath(filePath) && filePath.endsWith('.enc')) {
      if (isLocked()) return new Response(null, { status: 403 })
      const data = await readThumbnail(filePath).catch(() => null)
      return data ? new Response(new Uint8Array(data), { headers: { 'content-type': 'image/jpeg' } }) : new Response(null, { status: 404 })
    }
    return net.fetch(pathToFileURL(filePath).toString())
  })
  registerIpc()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  renderAbort?.abort()
  if (process.platform !== 'darwin') app.quit()
})
