import { newSeed, normalizePanels } from '../project'
import {
  DEFAULT_RENDER_SETTINGS,
  type LegacyProject,
  type LegacySession,
  type MediaItem,
  type Project,
  type RenderSettings,
  type SessionData
} from '../types'
import { generateArrangement } from './generate'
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
export function normalizeProject(raw: (Partial<Project> | LegacyProject) & { version?: number }): Project {
  const render: RenderSettings = { ...DEFAULT_RENDER_SETTINGS, ...(raw.render ?? {}) }
  const media: MediaItem[] = (raw.media ?? []).map((m) => ({ ...m, panels: m.panels ?? [] }))
  const base = {
    media,
    audio: raw.audio ?? [],
    render,
    panels: normalizePanels(raw.panels, render.layout),
    seed: raw.seed ?? newSeed()
  }
  const stored = (raw as Partial<Project>).arrangement
  const arrangement = raw.version === PROJECT_VERSION && validArrangement(stored) ? stored : generateArrangement(base)
  return { version: 3, ...base, arrangement }
}

/** Turns an autosaved session from any version into the current shape. */
export function normalizeSession(raw: unknown, defaults: RenderSettings): SessionData | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Partial<SessionData> & Partial<LegacySession>
  if (s.version === 3 && s.project) {
    return { version: 3, project: normalizeProject(s.project), filePath: s.filePath ?? null, dirty: !!s.dirty }
  }
  if (!Array.isArray(s.media)) return null
  const project = normalizeProject({ version: 2, media: s.media, audio: s.audio, panels: s.panels, seed: s.seed, render: defaults })
  return { version: 3, project, filePath: null, dirty: false }
}
