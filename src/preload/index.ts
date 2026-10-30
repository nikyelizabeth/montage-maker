import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { AppSettings, ImportResult, Project, RenderProgress, RenderResult } from '../shared/types'

const api = {
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
  setSettings: (s: AppSettings): Promise<void> => ipcRenderer.invoke('settings:set', s),
  chooseOutputDir: (): Promise<string | null> => ipcRenderer.invoke('settings:chooseOutputDir'),

  pickFiles: (kind: 'media' | 'audio'): Promise<string[]> => ipcRenderer.invoke('media:pickFiles', kind),
  pickFolder: (): Promise<string[]> => ipcRenderer.invoke('media:pickFolder'),
  importPaths: (paths: string[], recursive: boolean): Promise<ImportResult> =>
    ipcRenderer.invoke('media:import', paths, recursive),
  thumbnail: (file: string): Promise<string | null> => ipcRenderer.invoke('media:thumbnail', file),
  pathForFile: (file: File): string => webUtils.getPathForFile(file),

  saveProject: (p: Project): Promise<string | null> => ipcRenderer.invoke('project:save', p),
  openProject: (): Promise<Project | null> => ipcRenderer.invoke('project:open'),
  onProjectLoaded: (cb: (p: Project) => void): (() => void) => {
    const listener = (_e: unknown, p: Project): void => cb(p)
    ipcRenderer.on('project:loaded', listener)
    return () => ipcRenderer.removeListener('project:loaded', listener)
  },

  startRender: (p: Project): Promise<RenderResult> => ipcRenderer.invoke('render:start', p),
  cancelRender: (): Promise<void> => ipcRenderer.invoke('render:cancel'),
  onRenderProgress: (cb: (p: RenderProgress) => void): (() => void) => {
    const listener = (_e: unknown, p: RenderProgress): void => cb(p)
    ipcRenderer.on('render:progress', listener)
    return () => ipcRenderer.removeListener('render:progress', listener)
  },

  openPath: (p: string): Promise<string> => ipcRenderer.invoke('shell:openPath', p),
  showItem: (p: string): Promise<void> => ipcRenderer.invoke('shell:showItem', p)
}

export type Api = typeof api

contextBridge.exposeInMainWorld('api', api)
