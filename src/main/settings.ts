import { app } from 'electron'
import path from 'node:path'
import { getDataKey, isEncrypted } from './security'
import { readAppJson, writeAppJson } from './storage'
import { DEFAULT_RENDER_SETTINGS, type AppSettings } from '../shared/types'

export function defaultSettings(): AppSettings {
  return {
    outputDir: path.join(app.getPath('videos'), 'Montage Maker'),
    render: { ...DEFAULT_RENDER_SETTINGS }
  }
}

/** Returns null while the settings are encrypted and the app is locked. */
export async function loadSettings(): Promise<AppSettings | null> {
  if (isEncrypted() && !getDataKey()) return null
  const base = defaultSettings()
  const saved = await readAppJson<Partial<AppSettings>>('settings').catch(() => null)
  if (!saved) return base
  return {
    outputDir: saved.outputDir || base.outputDir,
    render: { ...base.render, ...(saved.render ?? {}) }
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await writeAppJson('settings', settings)
}
