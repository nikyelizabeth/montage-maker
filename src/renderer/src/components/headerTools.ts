import { commandById, commandState, type CommandContext } from '../../../shared/commands'
import { visibleTools, type ToolDef, type ToolbarPrefs } from '../../../shared/toolbarModel'
import { getBinding, hasBinding } from '../store/commands'
import type { View } from './viewTypes'
import type { EditorMode } from '../../../shared/types'

export interface ResolvedTool {
  def: ToolDef
  enabled: boolean
  checked: boolean
  title: string
}

export function resolveHeaderTools(view: View, mode: EditorMode, toolbar: ToolbarPrefs | undefined, commandCtx: CommandContext): ResolvedTool[] {
  const tools: ResolvedTool[] = []
  for (const t of visibleTools(view, mode, toolbar)) {
    const c = commandById(t.id)
    if (!c || !hasBinding(t.id)) continue
    const st = commandState(c, commandCtx)
    if (!st.visible) continue
    const checked = getBinding(t.id)?.checked?.()
    const title = [c.description, !st.enabled && st.why ? `(${st.why})` : ''].filter(Boolean).join(' ')
    tools.push({ def: t, enabled: st.enabled, checked: !!checked, title })
  }
  return tools
}
