import { locate, parseRef } from '../../../shared/montage/edit'
import { displayTitle } from '../../../shared/titles'
import { useProjectState } from '../store/project'
import { useSelection } from '../store/selection'
import { InspectorRow, Card } from '../ui'

/** mm:ss:ff, the timecode of the Combined board's sub-line. */
function timecode(sec: number, fps: number): string {
  const total = Math.max(0, Math.round(sec * fps))
  const ff = total % fps
  const s = Math.floor(total / fps)
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${p(Math.floor(s / 60))}:${p(s % 60)}:${p(ff)}`
}

/**
 * Combined Studio inspector head (CombinedV5.png): the selected clip's name with a V<n> sub-line and compact
 * label/value rows, or a short project summary when nothing is selected. Read-only; the sections below keep the editing controls.
 * "Snap cuts to music" has no backing setting in the video timeline yet, so it is not drawn (MISSING, see the task report).
 */
export function CombinedInspectorCard(): React.JSX.Element {
  const { project } = useProjectState()
  const sel = useSelection()
  const fps = project.render.fps || 30
  const first = [...sel.keys][0]
  const hit = first ? locate(project.arrangement, parseRef(first)) : null

  if (!hit) {
    const clips = project.arrangement.scenes.reduce((n, sc) => n + sc.panels.reduce((k, p) => k + (p.mirrorOf === null ? p.clips.length : 0), 0), 0)
    return (
      <Card className="combined-inspector-card">
        <div className="combined-inspector-title">Project</div>
        <InspectorRow label="Format">{`${project.render.resolution.replace('x', ' × ')} · ${fps} fps`}</InspectorRow>
        <InspectorRow label="Video clips">{String(clips)}</InspectorRow>
        <InspectorRow label="Audio">{`${project.audio.length} file${project.audio.length === 1 ? '' : 's'}`}</InspectorRow>
      </Card>
    )
  }

  const c = hit.clip
  const item = c.sourceId ? project.media.find((m) => m.id === c.sourceId) : undefined
  const name = item ? displayTitle(item, c) : 'Black filler'
  const track = hit.scene.panels.filter((p) => p.mirrorOf === null).findIndex((p) => p.id === hit.panel.id) + 1
  const crop = c.crop && (c.crop.x > 0 || c.crop.y > 0 || c.crop.w < 1 || c.crop.h < 1)
  const look = c.look ?? []
  return (
    <Card className="combined-inspector-card">
      <div className="combined-inspector-title" title={name}>{name}</div>
      <div className="combined-inspector-sub">{`V${Math.max(1, track)} · ${timecode(c.duration, fps)}`}</div>
      <InspectorRow label="Speed">{c.freeze ? 'Freeze' : `${c.speed ?? 1}×${c.reverse ? ' reverse' : ''}`}</InspectorRow>
      <InspectorRow label="Transition in">{c.transition ? `${c.transition.kind} · ${c.transition.duration}s` : 'Default'}</InspectorRow>
      <InspectorRow label="Crop">{crop ? 'Cropped' : 'None'}</InspectorRow>
      <InspectorRow label="Colour">{look.length > 0 ? look.map((s) => s.name).join(', ') : 'None'}</InspectorRow>
      <InspectorRow label="Linked audio">{c.muteAudio ? 'Muted' : item?.kind === 'video' ? 'Clip sound' : 'None'}</InspectorRow>
    </Card>
  )
}
