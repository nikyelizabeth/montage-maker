import type { PanelConfig } from './types'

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
