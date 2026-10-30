import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type {
  AppSettings,
  ImportResult,
  LockMode,
  Project,
  RenderProgress,
  RenderResult,
  RetryPolicy,
  SecurityOptions,
  SecurityResult,
  SecurityState,
  SessionData,
  UnlockMethod,
  UnlockResult
} from '../shared/types'

const api = {
  /** Null while the settings are encrypted and the app is locked. */
  getSettings: (): Promise<AppSettings | null> => ipcRenderer.invoke('settings:get'),
  setSettings: (s: AppSettings): Promise<void> => ipcRenderer.invoke('settings:set', s),
  chooseOutputDir: (): Promise<string | null> => ipcRenderer.invoke('settings:chooseOutputDir'),

  getSession: (): Promise<SessionData | null> => ipcRenderer.invoke('session:get'),
  setSession: (s: SessionData): Promise<void> => ipcRenderer.invoke('session:set', s),

  pickFiles: (kind: 'media' | 'audio'): Promise<string[]> => ipcRenderer.invoke('media:pickFiles', kind),
  pickFolder: (): Promise<string[]> => ipcRenderer.invoke('media:pickFolder'),
  importPaths: (paths: string[], recursive: boolean): Promise<ImportResult> =>
    ipcRenderer.invoke('media:import', paths, recursive),
  thumbnail: (file: string): Promise<string | null> => ipcRenderer.invoke('media:thumbnail', file),
  pathForFile: (file: File): string => webUtils.getPathForFile(file),

  saveProject: (p: Project, plain = false): Promise<string | null> => ipcRenderer.invoke('project:save', p, plain),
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

  security: {
    get: (): Promise<SecurityState> => ipcRenderer.invoke('security:get'),
    unlock: (method: UnlockMethod, secret: string | string[]): Promise<UnlockResult> =>
      ipcRenderer.invoke('security:unlock', method, secret),
    lock: (): Promise<void> => ipcRenderer.invoke('security:lock'),
    activity: (): Promise<void> => ipcRenderer.invoke('security:activity'),
    loadRecoveryKeyFile: (): Promise<string | null> => ipcRenderer.invoke('security:loadRecoveryKeyFile'),
    setPrimary: (auth: string, mode: LockMode, secret: string): Promise<SecurityResult> =>
      ipcRenderer.invoke('security:setPrimary', auth, mode, secret),
    setMaster: (auth: string, value: string | null): Promise<SecurityResult> =>
      ipcRenderer.invoke('security:setMaster', auth, value),
    newRecoveryKey: (auth: string): Promise<SecurityResult> => ipcRenderer.invoke('security:newRecoveryKey', auth),
    removeRecoveryKey: (auth: string): Promise<SecurityResult> => ipcRenderer.invoke('security:removeRecoveryKey', auth),
    saveRecoveryKey: (key: string): Promise<string | null> => ipcRenderer.invoke('security:saveRecoveryKey', key),
    setQuestions: (auth: string, prompts: string[] | null, answers: string[]): Promise<SecurityResult> =>
      ipcRenderer.invoke('security:setQuestions', auth, prompts, answers),
    setOptions: (opts: SecurityOptions): Promise<void> => ipcRenderer.invoke('security:setOptions', opts),
    setPolicy: (auth: string, policy: RetryPolicy, confirm: string): Promise<SecurityResult> =>
      ipcRenderer.invoke('security:setPolicy', auth, policy, confirm),
    setEncrypted: (auth: string, on: boolean): Promise<SecurityResult> =>
      ipcRenderer.invoke('security:setEncrypted', auth, on),
    onChanged: (cb: (s: SecurityState) => void): (() => void) => {
      const listener = (_e: unknown, s: SecurityState): void => cb(s)
      ipcRenderer.on('security:changed', listener)
      return () => ipcRenderer.removeListener('security:changed', listener)
    }
  },

  openPath: (p: string): Promise<string> => ipcRenderer.invoke('shell:openPath', p),
  showItem: (p: string): Promise<void> => ipcRenderer.invoke('shell:showItem', p)
}

export type Api = typeof api

contextBridge.exposeInMainWorld('api', api)
