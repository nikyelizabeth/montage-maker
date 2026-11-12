import type { PluginListResult, TrustedScanReply } from '../../../shared/plugins/scan'

/** Plugin Browser service (DAW-E2): the only renderer code that talks to the `plugins:*` IPC. Main validates everything. */
export const pluginService = {
  list: (): Promise<PluginListResult> => window.api.plugins.list(),
  scan: (): Promise<PluginListResult> => window.api.plugins.scan(),
  cancelScan: (): Promise<{ ok: boolean }> => window.api.plugins.cancelScan(),
  /** DAW-E2c: first call (no nonce) returns the confirmation main wants shown; the second carries its nonce. */
  scanTrusted: (file: string, nonce?: string): Promise<TrustedScanReply> => window.api.plugins.scanTrusted(file, nonce),
  clearQuarantine: (file: string): Promise<PluginListResult> => window.api.plugins.clearQuarantine(file),
  addFolder: (): Promise<PluginListResult> => window.api.plugins.addFolder(),
  removeFolder: (folder: string): Promise<PluginListResult> => window.api.plugins.removeFolder(folder),
  onProgress: (cb: (p: { done: number; total: number }) => void): (() => void) => window.api.plugins.onProgress(cb),
  onChanged: (cb: () => void): (() => void) => window.api.plugins.onChanged(cb),
}
