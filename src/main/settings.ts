import { app } from 'electron'
import path from 'node:path'
import { CPU_COUNT } from './limits'
import { currentBudget, setPerformance } from './performance'
import { getDataKey, isEncrypted } from './security'
import { readAppJson, writeAppJson } from './storage'
import { DEFAULT_CONVERT, type ConvertSettings } from '../shared/convert'
import { DEFAULT_PERFORMANCE, qualityFromCrf, type PerformanceSettings } from '../shared/perf'
import { DEFAULT_RENDER_SETTINGS, type AppSettings } from '../shared/types'

export function defaultSettings(): AppSettings {
  return {
    outputDir: path.join(app.getPath('videos'), 'Montage Maker'),
    render: { ...DEFAULT_RENDER_SETTINGS },
    taskConcurrency: 2,
    convertPresets: [],
    convert: { ...DEFAULT_CONVERT },
    performance: { ...DEFAULT_PERFORMANCE }
  }
}

/** Settings saved before quality levels existed only have a CRF; the closest level is derived from it. */
function normalizeConvert(saved: Partial<ConvertSettings> | undefined): ConvertSettings {
  const s = { ...DEFAULT_CONVERT, ...(saved ?? {}) }
  if (!saved?.videoQuality) s.videoQuality = qualityFromCrf(s.crf)
  return s
}

/** Settings from before performance modes: a changed "N at a time" becomes a Custom limit; otherwise Auto. */
function normalizePerformance(saved: Partial<AppSettings>): PerformanceSettings {
  if (saved.performance) return { ...DEFAULT_PERFORMANCE, ...saved.performance }
  const n = saved.taskConcurrency
  if (n == null || n === 2) return { ...DEFAULT_PERFORMANCE }
  return { ...DEFAULT_PERFORMANCE, mode: 'custom', maxJobs: n, cpuThreads: CPU_COUNT, scanConcurrency: 6, memoryMB: 4096 }
}

/** Returns null while the settings are encrypted and the app is locked. */
export async function loadSettings(): Promise<AppSettings | null> {
  if (isEncrypted() && !getDataKey()) return null
  const base = defaultSettings()
  const saved = await readAppJson<Partial<AppSettings>>('settings').catch(() => null)
  if (!saved) {
    setPerformance(base.performance)
    return base
  }
  const settings: AppSettings = {
    outputDir: saved.outputDir || base.outputDir,
    render: { ...base.render, ...(saved.render ?? {}) },
    taskConcurrency: saved.taskConcurrency ?? base.taskConcurrency,
    convertPresets: Array.isArray(saved.convertPresets)
      ? saved.convertPresets.map((p) => ({ name: p.name, settings: normalizeConvert(p.settings) }))
      : [],
    convert: normalizeConvert(saved.convert),
    performance: normalizePerformance(saved)
  }
  setPerformance(settings.performance)
  return settings
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  setPerformance(settings.performance)
  // Older versions read this field; keep it close to what actually runs (they only allow 1–4).
  const compat = { ...settings, taskConcurrency: Math.min(4, Math.max(1, currentBudget().workers)) }
  await writeAppJson('settings', compat)
}
