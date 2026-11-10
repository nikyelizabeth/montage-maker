import type { PluginListResult } from '../../../shared/plugins/scan'

/** Plugin Browser service (DAW-E2): the only renderer code that talks to the `plugins:*` IPC. Main validates everything. */
export const pluginService = {
  list: (): Promise<PluginListResult> => window.api.plugins.list(),
  scan: (): Promise<PluginListResult> => window.api.plugins.scan(),
  cancelScan: (): Promise<{ ok: boolean }> => window.api.plugins.cancelScan(),
  clearQuarantine: (file: string): Promise<PluginListResult> => window.api.plugins.clearQuarantine(file),
  addFolder: (): Promise<PluginListResult> => window.api.plugins.addFolder(),
  removeFolder: (folder: string): Promise<PluginListResult> => window.api.plugins.removeFolder(folder),
  onProgress: (cb: (p: { done: number; total: number }) => void): (() => void) => window.api.plugins.onProgress(cb),
  onChanged: (cb: () => void): (() => void) => window.api.plugins.onChanged(cb),
}
