/** Reading saved window-layout preferences defensively (pure: settings.ts and the tests share it). */
import { DEFAULT_ADVANCED_LAYOUT, DEFAULT_MODE_LAYOUT, type ModeLayout, type UiPrefs } from './types'
import { WORKSPACE_MODES } from './workspaceMode'
import { openableKeys } from './workspace'

const size = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(2000, Math.max(120, Math.round(v))) : fallback

export function normalizeLayout(saved: Partial<ModeLayout> | undefined, d: ModeLayout = DEFAULT_MODE_LAYOUT): ModeLayout {
  const sections: Record<string, boolean> = {}
  for (const [k, v] of Object.entries(saved?.sections ?? {})) if (typeof v === 'boolean') sections[k] = v
  return {
    sections,
    left: size(saved?.left, d.left),
    right: size(saved?.right, d.right),
    bottom: size(saved?.bottom, d.bottom),
    hidden: { ...d.hidden, ...(saved?.hidden ?? {}) }
  }
}

/** Each workspace's saved layout (SH-2); unknown workspaces and malformed entries are dropped. */
export function normalizeStudios(saved: UiPrefs['studios'] | undefined): UiPrefs['studios'] | undefined {
  if (!saved || typeof saved !== 'object') return undefined
  const out: NonNullable<UiPrefs['studios']> = {}
  for (const m of WORKSPACE_MODES) {
    const s = saved[m]
    if (s && typeof s === 'object') {
      const detached = openableKeys((s as { detached?: unknown }).detached)
      out[m] = { mode: s.mode === 'advanced' ? 'advanced' : 'quick', quick: normalizeLayout(s.quick), advanced: normalizeLayout(s.advanced, DEFAULT_ADVANCED_LAYOUT), ...(detached.length ? { detached } : {}) }
    }
  }
  return Object.keys(out).length ? out : undefined
}
