import { useEffect } from 'react'
import { projectFps } from '../../../shared/oplayer/multicamExpand'
import { activePreview } from '../preview/active'
import { currentAngleIndex, cutToAngleNumber, groupTime, registerMulticamCommands, setAudioMode, targetGroup } from '../store/multicamNav'
import { sayRefusal } from '../store/compoundNav'
import { useProjectState } from '../store/project'
import { selectedRefs } from '../store/selection'

/**
 * Multicam switch bar (MC-switch-export). Shown only when the project has a multicam group, so other projects look
 * exactly as before. One button per angle (1-9 are the keyboard route, Ctrl K has next/previous), the angle showing at
 * the playhead is pressed, plus the audio mode. Every click is the same undoable op the commands run.
 * The angle list scrolls, so there is no fixed angle count. Always registers the Ctrl K multicam commands.
 */
export function MulticamBar(): React.JSX.Element | null {
  const s = useProjectState()
  useEffect(() => registerMulticamCommands(), [])
  const group = targetGroup(s.project, selectedRefs())
  if (!group) return null
  const t = groupTime(s.project, selectedRefs(), group, activePreview()?.now() ?? 0)
  const cur = currentAngleIndex(group, t, projectFps(s.project.render))
  const mode = group.audioMode === 'follow' ? 'follow' : 'reference'
  return (
    <div className="tl-mc-bar" role="toolbar" aria-label={`Multicam angles: ${group.name}`}>
      <span className="tl-mc-name">{group.name}</span>
      <div className="tl-mc-angles">
        {group.angles.map((a, i) => (
          <button
            key={a.id}
            type="button"
            className="tl-mc-angle"
            aria-pressed={i === cur}
            title={`Cut to ${a.label ?? `angle ${i + 1}`}${i < 9 ? ` (${i + 1})` : ''}`}
            onClick={() => sayRefusal(cutToAngleNumber(i + 1))}
          >
            {a.label ?? i + 1}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="tl-mc-audio"
        title={mode === 'reference' ? 'Sound stays on the reference track. Click to follow the shown angle.' : 'Sound follows the shown angle. Click to keep the reference track.'}
        onClick={() => sayRefusal(setAudioMode(mode === 'reference' ? 'follow' : 'reference'))}
      >
        {mode === 'reference' ? 'Reference audio' : 'Audio follows video'}
      </button>
    </div>
  )
}
