import { app } from 'electron'
import { readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { DEFAULT_RENDER_SETTINGS, type AppSettings } from '../shared/types'

const file = (): string => path.join(app.getPath('userData'), 'settings.json')

function defaults(): AppSettings {
  return {
    outputDir: path.join(app.getPath('videos'), 'Montage Maker'),
    render: { ...DEFAULT_RENDER_SETTINGS }
  }
}

export function loadSettings(): AppSettings {
  const base = defaults()
  try {
    const saved = JSON.parse(readFileSync(file(), 'utf8')) as Partial<AppSettings>
    return {
      outputDir: saved.outputDir || base.outputDir,
      render: { ...base.render, ...(saved.render ?? {}) }
    }
  } catch {
    return base
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await writeFile(file(), JSON.stringify(settings, null, 2), 'utf8')
}
