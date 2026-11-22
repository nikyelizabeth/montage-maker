import { useEffect } from 'react'
import { projectFps } from '../../../shared/oplayer/multicamExpand'
import { activePreview } from '../preview/active'
import { angleGapReason, currentAngleIndex, cutToAngleNumber, projectAngleState, groupTime, registerMulticamCommands, setAudioMode, targetGroup } from '../store/multicamNav'
import { sayRefusal } from '../store/compoundNav'
import { useProjectState } from '../store/project'
import { selectedRefs } from '../store/selection'
import { Button } from '../ui/Button'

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
        {group.angles.length === 0 && <span className="tl-mc-empty">No angles in this group yet</span>}
        {group.angles.map((a, i) => {
          const st = projectAngleState(s.project, a)
          const gap = angleGapReason(s.project, a, i)
          return (
            <Button
              key={a.id}
              className={`tl-mc-angle${gap ? ' tl-mc-gap' : ''}`}
              selected={i === cur}
              error={!!gap}
              data-angle-state={st}
              title={gap ?? `Cut to ${a.label ?? `angle ${i + 1}`}${i < 9 ? ` (${i + 1})` : ''}`}
              onClick={() => sayRefusal(cutToAngleNumber(i + 1))}
            >
              {a.label ?? i + 1}
              {st === 'offline' && <span className="tl-mc-state"> · offline</span>}
              {st === 'absent' && <span className="tl-mc-state"> · missing</span>}
            </Button>
          )
        })}
      </div>
      <Button
        className="tl-mc-audio"
        title={mode === 'reference' ? 'Sound stays on the reference track. Click to follow the shown angle.' : 'Sound follows the shown angle. Click to keep the reference track.'}
        onClick={() => sayRefusal(setAudioMode(mode === 'reference' ? 'follow' : 'reference'))}
      >
        {mode === 'reference' ? 'Reference audio' : 'Audio follows video'}
      </Button>
    </div>
  )
}
