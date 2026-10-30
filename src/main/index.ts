import { app, BrowserWindow, dialog, ipcMain, net, protocol, shell } from 'electron'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { importPaths, videoThumbnail } from './importer'
import { renderProject } from './render'
import { loadSettings, saveSettings } from './settings'
import { normalizeProject } from '../shared/project'
import {
  AUDIO_EXTS,
  GIF_EXTS,
  IMAGE_EXTS,
  VIDEO_EXTS,
  type AppSettings,
  type Project,
  type RenderResult
} from '../shared/types'

protocol.registerSchemesAsPrivileged([
  { scheme: 'media', privileges: { secure: true, standard: true, supportFetchAPI: true, stream: true, bypassCSP: true } }
])

let win: BrowserWindow | null = null
let settings: AppSettings
let renderAbort: AbortController | null = null

const strip = (exts: string[]): string[] => exts.map((e) => e.slice(1))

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

  if (process.env['ELECTRON_RENDERER_URL']) win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else win.loadFile(path.join(__dirname, '../renderer/index.html'))

  const projectArg = process.argv.slice(1).find((a) => a.toLowerCase().endsWith('.json'))
  if (projectArg) {
    win.webContents.once('did-finish-load', async () => {
      try {
        const project = normalizeProject(JSON.parse(await readFile(projectArg, 'utf8')))
        win?.webContents.send('project:loaded', project)
      } catch {
        // Not a readable project file; start empty.
      }
    })
  }
}

function registerIpc(): void {
  ipcMain.handle('settings:get', () => settings)
  ipcMain.handle('settings:set', async (_e, next: AppSettings) => {
    settings = next
    await saveSettings(settings)
  })
  ipcMain.handle('settings:chooseOutputDir', async () => {
    const res = await dialog.showOpenDialog(win!, {
      title: 'Choose output folder',
      defaultPath: settings.outputDir,
      properties: ['openDirectory', 'createDirectory']
    })
    if (res.canceled || !res.filePaths[0]) return null
    settings = { ...settings, outputDir: res.filePaths[0] }
    await saveSettings(settings)
    return settings.outputDir
  })

  ipcMain.handle('media:pickFiles', async (_e, kind: 'media' | 'audio') => {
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
  ipcMain.handle('media:pickFolder', async () => {
    const res = await dialog.showOpenDialog(win!, { properties: ['openDirectory'] })
    return res.canceled ? [] : res.filePaths
  })
  ipcMain.handle('media:import', (_e, paths: string[], recursive: boolean) => importPaths(paths, recursive))
  ipcMain.handle('media:thumbnail', (_e, file: string) => videoThumbnail(file))

  ipcMain.handle('project:save', async (_e, project: Project) => {
    const res = await dialog.showSaveDialog(win!, {
      title: 'Save project',
      defaultPath: 'My Montage.montage.json',
      filters: [{ name: 'Montage project', extensions: ['json'] }]
    })
    if (res.canceled || !res.filePath) return null
    await writeFile(res.filePath, JSON.stringify(project, null, 2), 'utf8')
    return res.filePath
  })
  ipcMain.handle('project:open', async () => {
    const res = await dialog.showOpenDialog(win!, {
      title: 'Open project',
      properties: ['openFile'],
      filters: [{ name: 'Montage project', extensions: ['json'] }]
    })
    if (res.canceled || !res.filePaths[0]) return null
    return normalizeProject(JSON.parse(await readFile(res.filePaths[0], 'utf8')))
  })

  ipcMain.handle('render:start', async (e, project: Project): Promise<RenderResult> => {
    if (renderAbort) return { ok: false, error: 'A render is already running.', outputs: [] }
    renderAbort = new AbortController()
    try {
      return await renderProject(project, settings.outputDir, (p) => e.sender.send('render:progress', p), renderAbort.signal)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      if (message === 'cancelled') return { ok: false, cancelled: true, outputs: [] }
      return { ok: false, error: message, outputs: [] }
    } finally {
      renderAbort = null
    }
  })
  ipcMain.handle('render:cancel', () => renderAbort?.abort())

  ipcMain.handle('shell:openPath', (_e, p: string) => shell.openPath(p))
  ipcMain.handle('shell:showItem', (_e, p: string) => shell.showItemInFolder(p))
}

app.whenReady().then(() => {
  settings = loadSettings()
  protocol.handle('media', (req) => {
    const filePath = decodeURIComponent(new URL(req.url).pathname.slice(1))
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
