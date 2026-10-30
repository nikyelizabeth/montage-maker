import { newSeed, normalizePanels } from '../project'
import {
  DEFAULT_RENDER_SETTINGS,
  LEGACY_LAYOUTS,
  MAX_PANELS,
  type LegacyProject,
  type LegacySession,
  type MediaItem,
  type Project,
  type RenderSettings,
  type SessionData
} from '../types'
import { generateArrangement } from './generate'
import { clampPanels, gridForCount, panelCount } from './layouts'
import type { Arrangement } from './model'

export const PROJECT_VERSION = 3

/** Files written by an older version (they get backed up before being overwritten). */
export function isLegacyProject(raw: unknown): boolean {
  const v = (raw as { version?: unknown } | null)?.version
  return typeof v !== 'number' || v < PROJECT_VERSION
}

function validArrangement(a: unknown): a is Arrangement {
  const x = a as Arrangement | null
  return (
    !!x &&
    Array.isArray(x.scenes) &&
    x.scenes.length > 0 &&
    x.scenes.every((s) => !!s && Array.isArray(s.panels) && s.panels.every((p) => !!p && Array.isArray(p.clips))) &&
    typeof x.duration === 'number'
  )
}

/**
 * Accepts version 1, 2 or 3 project data. Older versions get an arrangement generated from their
 * seed, which is exactly what they previewed and rendered. A stored arrangement is kept as is.
 */
/** Repairs render settings from a file: a panel count that matches the layout, known framing values. */
export function normalizeRender(raw: Partial<RenderSettings> | undefined): RenderSettings {
  const render: RenderSettings = { ...DEFAULT_RENDER_SETTINGS, ...(raw ?? {}) }
  const t = render.template
  const validTemplate =
    !!t &&
    ((t.kind === 'grid' && t.cols >= 1 && t.rows >= 1 && t.cols * t.rows <= MAX_PANELS) ||
      (t.kind === 'custom' && Array.isArray(t.rects) && t.rects.length >= 1 && t.rects.length <= MAX_PANELS) ||
      (t.kind === 'auto-grid' && LEGACY_LAYOUTS.includes(t.count)))
  if (!validTemplate) delete render.template
  if (render.template) render.layout = panelCount(render.template)
  else {
    render.layout = clampPanels(Number(render.layout))
    if (!LEGACY_LAYOUTS.includes(render.layout)) {
      render.template = gridForCount(render.layout)
      render.layout = panelCount(render.template)
    }
  }
  if (!['contain', 'cover', 'adaptive'].includes(render.fitMode)) render.fitMode = 'contain'
  return render
}

export function normalizeProject(raw: (Partial<Project> | LegacyProject) & { version?: number }): Project {
  const render = normalizeRender(raw.render)
  const media: MediaItem[] = (raw.media ?? []).map((m) => ({ ...m, panels: m.panels ?? [] }))
  const base = {
    media,
    audio: raw.audio ?? [],
    render,
    panels: normalizePanels(raw.panels, Math.max(render.layout, render.autoLayout?.enabled ? clampPanels(render.autoLayout.maxPanels) : 0)),
    seed: raw.seed ?? newSeed()
  }
  const stored = (raw as Partial<Project>).arrangement
  const arrangement = raw.version === PROJECT_VERSION && validArrangement(stored) ? stored : generateArrangement(base)
  const layerMedia = (raw as Partial<Project>).layerMedia
  const fonts = (raw as Partial<Project>).fonts
  return {
    version: 3,
    ...base,
    arrangement,
    ...(Array.isArray(layerMedia) && layerMedia.length ? { layerMedia } : {}),
    ...(Array.isArray(fonts) && fonts.length ? { fonts: fonts.filter((f) => f && typeof f.family === 'string' && typeof f.path === 'string') } : {})
  }
}

/** Turns an autosaved session from any version into the current shape. */
export function normalizeSession(raw: unknown, defaults: RenderSettings): SessionData | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Partial<SessionData> & Partial<LegacySession>
  if (s.version === 3 && s.project) {
    const savedAt = typeof s.savedAt === 'number' ? { savedAt: s.savedAt } : {}
    return { version: 3, project: normalizeProject(s.project), filePath: s.filePath ?? null, dirty: !!s.dirty, ...savedAt }
  }
  if (!Array.isArray(s.media)) return null
  const project = normalizeProject({ version: 2, media: s.media, audio: s.audio, panels: s.panels, seed: s.seed, render: defaults })
  return { version: 3, project, filePath: null, dirty: false }
}
