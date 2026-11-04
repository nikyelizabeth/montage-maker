/**
 * Scope labels and inherited/local markers for the Inspector (UI-7c). Presentation-only: the words come from the
 * existing effect scopes (`montage/effects.ts`) and media scopes (`montage/panelScope.ts`); no setting logic here.
 */
import type { ScopeLevel, Scoped } from './montage/effects'
import type { MediaScope } from './montage/panelScope'

/** What an effect setting at each level changes, in plain words. `n` clips selected (clip level only). */
export function effectScopeLabel(level: ScopeLevel, n = 1): string {
  switch (level) {
    case 'clip':
      return n === 1 ? 'This clip' : `These ${n.toLocaleString()} clips`
    case 'scene':
      return 'This scene'
    case 'panel':
      return 'This panel in this scene'
    case 'project':
      return 'Project'
  }
}

/** Same for the media scopes (the panel scope is the whole panel, every scene). */
export const MEDIA_SCOPE_NOUN: Record<MediaScope, string> = { clip: 'This clip', scene: 'This scene', panel: 'Whole panel' }

/** Labels for settings that apply to the selected clips or the whole project, outside the effect cards. */
export const SELECTION_SCOPE_LABEL = { selected: 'Selected clips', project: 'Project' } as const

export type ScopeMarker = 'local' | 'inherited' | 'mixed'

/**
 * Whether the setting shown is this scope's own ('local'), comes from a wider scope ('inherited'), or differs
 * between the selected clips ('mixed'). A project-level setting is always local. An `inherit` mode counts as inherited
 * even when the scope keeps a rule for later.
 */
export function scopeMarker(level: ScopeLevel, own: Scoped<unknown> | undefined | 'mixed'): ScopeMarker {
  if (own === 'mixed') return 'mixed'
  if (level === 'project') return 'local'
  return own && own.mode !== 'inherit' ? 'local' : 'inherited'
}

export const MARKER_TEXT: Record<ScopeMarker, string> = { local: 'Set here', inherited: 'Inherited', mixed: 'Mixed' }

/** Whether "Reset to inherited" does anything: the scope has a rule of its own (mixed counts: some clips do). */
export const canResetToInherited = (level: ScopeLevel, own: Scoped<unknown> | undefined | 'mixed'): boolean => level !== 'project' && own !== undefined
