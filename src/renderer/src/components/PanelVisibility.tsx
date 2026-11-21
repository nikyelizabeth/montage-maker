import { useRef, useState } from 'react'
import { linkedPanels } from '../../../shared/montage/effects'
import type { Arrangement } from '../../../shared/montage/model'
import { setKey, type KeySpec } from '../../../shared/montage/keyOps'
import { setMasks, type VectorMask } from '../../../shared/montage/maskOps'
import { describeDelete, planPanelDelete, sharingScenes, type DeleteScope } from '../../../shared/montage/panelDelete'
import { panelLabel } from '../../../shared/montage/panelName'
import { isHidden, opacityOf } from '../../../shared/montage/panelOpacity'
import { sceneAt } from '../../../shared/montage/resolve'
import { usePreviewState } from '../preview/active'
import { useAdvancedMode } from '../store/editorMode'
import { deleteScenePanel, setPanelOpacity } from '../store/panelEdits'
import { useProjectState } from '../store/project'
import * as store from '../store/project'
import { LumaKeyFields } from '../ui/LumaKeyFields'
import { MaskFields } from '../ui/MaskFields'
import { PanelBackgroundFields } from './PanelBackgroundFields'
import { PanelEdgesFields } from './PanelEdgesFields'
import { PipTemplatesFields } from './PipTemplatesFields'

let drags = 0

/** Panel settings: this panel number in the scene at the playhead. */
export function PanelVisibilityAtPlayhead({ index }: { index: number }): React.JSX.Element {
  const { project: p } = useProjectState()
  const preview = usePreviewState()
  const advanced = useAdvancedMode()
  const a = p.arrangement
  const at = a.scenes.length ? sceneAt(a, preview?.time ?? 0) : null
  const panel = at?.scene.panels.find((x) => x.index === index)
  const where = a.scenes.length > 1 ? 'the scene at the playhead' : 'the montage'
  return (
    <fieldset className="panel-link">
      <legend>In {where}</legend>
      {at && panel ? (
        <PanelVisibility key={`${at.scene.id}/${panel.id}`} sceneId={at.scene.id} panelId={panel.id} quick={!advanced} />
      ) : (
        <p className="muted small">{panelLabel(index, p.panels[index])} isn’t in {where}. Move the playhead to a scene that has it.</p>
      )}
    </fieldset>
  )
}

const OPACITY_TIP =
  'How much of this panel’s picture shows in this scene: 100% is normal, 0% hides it so the background shows through. Its texts and overlays keep their own opacity, and its sound doesn’t change (mute it in the mixer). Linked panels change together. Panel files exported on their own always show the panel fully.'

/**
 * A scene panel's opacity, Hide/Show and Delete (T30), for the preview card, layout editing and
 * Panel settings. `quick`: only Hide/Show and Delete.
 */
export function PanelVisibility({
  sceneId,
  panelId,
  quick,
  onDeleted
}: {
  sceneId: string
  panelId: string
  quick?: boolean
  onDeleted?: (note: string) => void
}): React.JSX.Element | null {
  const { project: p } = useProjectState()
  const [mute, setMute] = useState(false)
  const [asking, setAsking] = useState(false)
  const [scope, setScope] = useState<DeleteScope>('scene')
  const drag = useRef<string | null>(null)
  const a = p.arrangement
  const scene = a.scenes.find((s) => s.id === sceneId)
  const panel = scene?.panels.find((x) => x.id === panelId)
  if (!scene || !panel) return null
  const no = panel.index + 1
  const opacity = opacityOf(panel)
  const pct = Math.round(opacity * 100)
  const hidden = isHidden(panel)
  const linked = linkedPanels(a, sceneId, panelId).length - 1
  const sharing = sharingScenes(a, sceneId).length
  const plan = asking ? planPanelDelete(a, sceneId, panelId, scope) : null
  const soundMuted = !!p.panels[panel.index]?.mute

  const set = (v: number): void => setPanelOpacity(sceneId, panelId, v / 100, { coalesce: drag.current ?? `opacity:${sceneId}/${panelId}`, sticky: !!drag.current })

  return (
    <div className="panel-visibility" role="group" aria-label={`Panel ${no} in this scene`}>
      {!quick && (
        <label className="field" title={OPACITY_TIP}>
          <span>Opacity</span>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={pct}
            aria-label={`Opacity of panel ${no} in this scene`}
            onPointerDown={() => (drag.current = `opacity-drag:${++drags}`)}
            onPointerUp={() => (drag.current = null)}
            onChange={(e) => set(Number(e.target.value))}
          />
          <input
            type="number"
            className="num"
            min={0}
            max={100}
            step={1}
            value={pct}
            aria-label={`Opacity of panel ${no} in percent`}
            onChange={(e) => {
              const v = Number(e.target.value)
              if (Number.isFinite(v)) set(Math.max(0, Math.min(100, v)))
            }}
          />
          <span className="muted small">%</span>
        </label>
      )}
      {!quick && <PipTemplatesFields sceneId={sceneId} />}
      {!quick && <PanelEdgesFields sceneId={sceneId} panelId={panelId} />}
      {!quick && <PanelBackgroundFields sceneId={sceneId} panelId={panelId} />}
      {!quick && (
        <LumaKeyFields
          testId="panel-luma-key"
          value={panel.key}
          onChange={(key, label, coalesce) => {
            store.edit(
              label,
              (d) => {
                const a = d.arrangement as unknown as Arrangement
                for (const { panel: pn } of linkedPanels(a, sceneId, panelId)) setKey(pn, key as KeySpec | undefined)
                a.edited = true
              },
              coalesce ? { coalesce, sticky: true } : {}
            )
          }}
        />
      )}
      {!quick && (
        <MaskFields
          testId="panel-vector-mask"
          value={panel.masks}
          kf={panel.kf}
          onChange={(masks, label, coalesce) => {
            store.edit(
              label,
              (d) => {
                const a = d.arrangement as unknown as Arrangement
                for (const { panel: pn } of linkedPanels(a, sceneId, panelId)) setMasks(pn, masks as VectorMask[] | undefined)
                a.edited = true
              },
              coalesce ? { coalesce, sticky: true } : {}
            )
          }}
        />
      )}
      <div className="row wrap">
        {hidden || (!quick && opacity < 1) ? (
          <button
            title={`Show panel ${no} fully again in this scene (100%)${linked ? ' and in its linked panels' : ''}. Its sound isn’t changed.`}
            onClick={() => setPanelOpacity(sceneId, panelId, 1, { label: `Show panel ${no}` })}
          >
            Show panel
          </button>
        ) : (
          <button
            title={`Hide panel ${no} in this scene (opacity 0%)${linked ? ' and in its linked panels' : ''}: the background shows through, the timing stays. Its texts and overlays still show. Its sound plays on unless you tick “also mute”.`}
            onClick={() => setPanelOpacity(sceneId, panelId, 0, { label: `Hide panel ${no}`, ...(mute ? { mute: true } : {}) })}
          >
            Hide panel
          </button>
        )}
        {!hidden && (
          <label className="check small" title={`Also mute panel ${no}’s sound when hiding it. The mute is the mixer’s: it applies to panel ${no} in every scene.`}>
            <input type="checkbox" checked={mute} onChange={(e) => setMute(e.target.checked)} /> also mute this panel’s sound
          </label>
        )}
        {hidden && soundMuted && <span className="muted small">Its sound is muted in the mixer.</span>}
        <button aria-expanded={asking} title={`Delete panel ${no} from this scene: its place becomes background; the other panels stay as they are. You confirm first.`} onClick={() => setAsking(!asking)}>
          Delete panel…
        </button>
      </div>
      {!quick && linked > 0 && <p className="hint small">Linked with {linked.toLocaleString()} panel(s) in other scenes: opacity changes there too.</p>}
      {asking && (
        <div className="panel-delete-confirm" role="alertdialog" aria-label={`Delete panel ${no}`}>
          {sharing > 0 && (
            <div className="row wrap" role="radiogroup" aria-label="Delete from">
              <label className="check small">
                <input type="radio" checked={scope === 'scene'} onChange={() => setScope('scene')} /> This scene only
              </label>
              <label className="check small" title="Every scene that uses the same layout loses its panel in this place (one undo step).">
                <input type="radio" checked={scope === 'layout'} onChange={() => setScope('layout')} /> Every scene that uses this layout ({(sharing + 1).toLocaleString()})
              </label>
            </div>
          )}
          {plan &&
            describeDelete(plan, no).map((line, i) => (
              <p key={i} className="small">
                {line}
              </p>
            ))}
          <div className="row">
            <button
              className="danger"
              onClick={() => {
                const done = deleteScenePanel(sceneId, panelId, scope, no)
                setAsking(false)
                if (done) onDeleted?.(`Panel ${no} deleted from ${done.targets.length === 1 ? 'this scene' : `${done.targets.length.toLocaleString()} scenes`}. Undo brings it back.`)
              }}
            >
              Delete panel {no}
            </button>
            <button onClick={() => setAsking(false)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}
