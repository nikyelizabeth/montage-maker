import { useEffect, useState } from 'react'
import { addButtonState } from '../../../shared/montage/panelStructure'
import { previewAddRefusal } from '../../../shared/montage/sceneAddPanel'
import { addPanelNow, addPanelToScene, type ScenePanelResult } from '../store/panelStructure'
import { useProjectState } from '../store/project'
import { Icon } from './icons'

/**
 * "+ Add panel": one shared button (Layout panel now; Timeline header has its own "+" with the same store call; the
 * Storyboard reuses this in a later step). Disabled with the reason as its tooltip and a visible line when it can't.
 * With `scene` (the Preview) the panel goes into that scene only: its layout becomes a custom layout for that scene and
 * other scenes are untouched; `onAdded` hears the new panel so the Preview can open its card.
 */
export function AddPanelButton({ className, scene, compact, onAdded }: { className?: string; scene?: string | null; compact?: boolean; onAdded?: (r: Extract<ScenePanelResult, { ok: true }>) => void }): React.JSX.Element {
  const { project } = useProjectState()
  const [msg, setMsg] = useState<string | null>(null)
  const scoped = scene !== undefined
  const st = scoped
    ? (() => {
        const why = scene ? previewAddRefusal(project, scene) : 'There is no scene at the playhead.'
        if (why) return { enabled: false, title: why }
        if (project.render.autoLayout?.enabled) {
          return { enabled: true, title: 'Add a panel and reflow the automatic layout (undo with Ctrl+Z). Stays Automatic.' }
        }
        return { enabled: true, title: 'Add an empty panel to the scene at the playhead (in a free place; undo with Ctrl+Z). Other scenes keep their panels.' }
      })()
    : addButtonState(project)
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(null), 4000)
    return () => clearTimeout(t)
  }, [msg])
  const click = (): void => {
    if (!scoped) return setMsg(addPanelNow().message)
    const r = scene ? addPanelToScene(scene, null) : null
    if (!r) return
    setMsg(r.message)
    if (r.ok) onAdded?.(r)
  }
  return (
    <span className="add-panel">
      <button
        className={className}
        disabled={!st.enabled}
        title={st.title}
        aria-label="Add panel"
        onClick={click}
      >
        {compact ? <Icon name="panelAdd" /> : null}
        <span className="preview-tool-label">+ Add panel</span>
      </button>
      {!st.enabled ? (compact ? null : <span className="hint">{st.title}</span>) : msg ? <span className="hint" role="status">{msg}</span> : null}
    </span>
  )
}
