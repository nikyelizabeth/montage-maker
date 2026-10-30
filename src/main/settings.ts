import { app } from 'electron'
import path from 'node:path'
import { setTaskConcurrency } from './limits'
import { getDataKey, isEncrypted } from './security'
import { readAppJson, writeAppJson } from './storage'
import { DEFAULT_CONVERT } from '../shared/convert'
import { DEFAULT_RENDER_SETTINGS, type AppSettings } from '../shared/types'

export function defaultSettings(): AppSettings {
  return {
    outputDir: path.join(app.getPath('videos'), 'Montage Maker'),
    render: { ...DEFAULT_RENDER_SETTINGS },
    taskConcurrency: 2,
    convertPresets: [],
    convert: { ...DEFAULT_CONVERT }
  }
}

/** Returns null while the settings are encrypted and the app is locked. */
export async function loadSettings(): Promise<AppSettings | null> {
  if (isEncrypted() && !getDataKey()) return null
  const base = defaultSettings()
  const saved = await readAppJson<Partial<AppSettings>>('settings').catch(() => null)
  if (!saved) return base
  const settings: AppSettings = {
    outputDir: saved.outputDir || base.outputDir,
    render: { ...base.render, ...(saved.render ?? {}) },
    taskConcurrency: saved.taskConcurrency ?? base.taskConcurrency,
    convertPresets: Array.isArray(saved.convertPresets)
      ? saved.convertPresets.map((p) => ({ name: p.name, settings: { ...DEFAULT_CONVERT, ...p.settings } }))
      : [],
    convert: { ...DEFAULT_CONVERT, ...(saved.convert ?? {}) }
  }
  setTaskConcurrency(settings.taskConcurrency)
  return settings
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  setTaskConcurrency(settings.taskConcurrency)
  await writeAppJson('settings', settings)
}
