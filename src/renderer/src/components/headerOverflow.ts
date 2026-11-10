import type { RightItem } from '../../../shared/headerLayout'
import type { MenuItem } from './Menu'
import type { EditorMode } from '../../../shared/types'
import { runCommand } from '../store/commands'
import type { ResolvedTool } from './headerTools'

export function buildHeaderOverflowMore(
  overflow: RightItem[],
  mode: EditorMode,
  onMode: (m: EditorMode) => void,
  onEstimate: () => void,
  assistantOpen: boolean | undefined,
  onAssistant: (() => void) | undefined,
  toolsOverflow: string[],
  tools: ResolvedTool[]
): MenuItem[] {
  const more: MenuItem[] = []
  for (const k of overflow) {
    if (k === 'mode') {
      more.push({ label: 'Quick', checked: mode === 'quick', radio: true, onSelect: () => onMode('quick') })
      more.push({ label: 'Advanced', checked: mode === 'advanced', radio: true, onSelect: () => onMode('advanced') })
    } else if (k === 'estimate') more.push({ label: 'Export estimate…', onSelect: onEstimate })
    else if (k === 'assistant' && onAssistant) more.push({ label: 'Assistant', checked: !!assistantOpen, onSelect: onAssistant })
  }
  for (const id of toolsOverflow) {
    const t = tools.find((x) => x.def.id === id)
    if (t) more.push({ label: t.def.label, disabled: !t.enabled, checked: t.checked || undefined, title: t.title, onSelect: () => void runCommand(id) })
  }
  return more
}
