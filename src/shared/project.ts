import { DEFAULT_RENDER_SETTINGS, type MediaItem, type PanelConfig, type Project } from './types'

export function defaultPanel(): PanelConfig {
  return {
    source: 'auto',
    mirrorOf: 0,
    flip: 'none',
    photoDuration: null,
    gifUseNatural: null,
    gifDuration: null,
    videoUseNatural: null,
    videoDuration: null,
    offset: 0,
    shuffle: false
  }
}

/** Pads or trims panel configs to `n`, keeping existing ones so switching layouts back restores them. */
export function normalizePanels(panels: PanelConfig[] | undefined, n: number): PanelConfig[] {
  return Array.from({ length: Math.max(n, panels?.length ?? 0) }, (_, i) => ({
    ...defaultPanel(),
    ...(panels?.[i] ?? {})
  }))
}

export function newSeed(): number {
  return Math.floor(Math.random() * 2 ** 31)
}

/** Accepts version 1 or 2 project files. */
export function normalizeProject(raw: Partial<Project> & { version?: number }): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, ...(raw.render ?? {}) }
  const media: MediaItem[] = (raw.media ?? []).map((m) => ({ ...m, panels: m.panels ?? [] }))
  return {
    version: 2,
    media,
    audio: raw.audio ?? [],
    render,
    panels: normalizePanels(raw.panels, render.layout),
    seed: raw.seed ?? newSeed()
  }
}
