import { useEffect, useState } from 'react'
import { addButtonState } from '../../../shared/montage/panelStructure'
import { addPanelNow } from '../store/panelStructure'
import { useProjectState } from '../store/project'

/**
 * "+ Add panel": one shared button (Layout panel now; Timeline header has its own "+" with the same store call; the
 * Storyboard reuses this in a later step). Disabled with the reason as its tooltip and a visible line when it can't.
 */
export function AddPanelButton({ className }: { className?: string }): React.JSX.Element {
  const { project } = useProjectState()
  const [msg, setMsg] = useState<string | null>(null)
  const st = addButtonState(project)
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(null), 4000)
    return () => clearTimeout(t)
  }, [msg])
  return (
    <span className="add-panel">
      <button className={className} disabled={!st.enabled} title={st.title} onClick={() => setMsg(addPanelNow().message)}>
        + Add panel
      </button>
      {!st.enabled ? <span className="hint">{st.title}</span> : msg ? <span className="hint" role="status">{msg}</span> : null}
    </span>
  )
}
