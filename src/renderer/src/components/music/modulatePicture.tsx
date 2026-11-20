/**
 * "Modulate picture" (R14-modulation-video-b) inside a modulator card of the Modulation dialog: lets the modulator move a
 * setting of the whole Music Video picture (opacity, size, position, rotation, brightness, contrast, saturation, blur).
 * Dark: shown only in the Music Video studio while the Labs flag `labs.pictureModulation` is on. Every edit is one
 * `setVisualModulation` command (a Depth drag is one coalesced undo step). Notices come from `prepareVisualModulation`'s
 * report (the same evaluation Preview and export use): removed modulator, audio follower, switched off, empty song; a
 * binding on a layer that is neither the picture nor a timeline lane (not drawn) says so. The add line "Add [setting] to [target]"
 * adds to the whole picture or one timeline lane (R14-modulation-video-c, one line since FIX-R14-modulation-video-c-review). Uses the dialog's own row layout (mod-target) and shared controls.
 */
import { useEffect, useId, useMemo, useState } from 'react'
import { timelinePanelLabel } from '../../../../shared/montage/panelName'
import { useProjectState } from '../../store/project'
import type { MusicSection } from '../../../../shared/music/model'
import type { Modulator } from '../../../../shared/music/modulation'
import type { ModCurve } from '../../../../shared/music/modulationModel'
import { defaultSync } from '../../../../shared/music/timebase'
import { prepareVisualModulation, putVisualBinding, readVisualModulation, removeVisualBinding, VISUAL_MOD_NOTICE } from '../../../../shared/music/visualModulation'
import { isLaneLayer, VISUAL_LAYER_NOTICE } from '../../../../shared/music/visualModTrack'
import { panelId } from '../../../../shared/montage/ids'
import {
  PICTURE_MOD_LABS_ID, VISUAL_OUTPUT_LAYER, VISUAL_PROP_IDS, VISUAL_PROP_LABELS, visualBindingKey, type VisualModBinding
} from '../../../../shared/music/visualModulationModel'
import type { musicCommand } from '../../store/musicEdits'
import { Button, Notice, Select, Slider } from '../../ui'
import { labsFlagEnabled } from '../LabsSettingsSection'

type Run = (c: Parameters<typeof musicCommand>[0], coalesce?: string) => void

const CURVES: Array<{ value: ModCurve; label: string }> = [{ value: 'linear', label: 'Linear' }, { value: 'exp', label: 'Exponential' }, { value: 'log', label: 'Logarithmic' }]
const pct = (v: number): string => `${v}%`

/** True while the Labs flag is on (follows Settings changes without a reload). */
export function usePictureModFlag(): boolean {
  const [on, setOn] = useState(() => labsFlagEnabled(PICTURE_MOD_LABS_ID))
  useEffect(() => {
    const sync = (): void => setOn(labsFlagEnabled(PICTURE_MOD_LABS_ID))
    window.addEventListener('montage-labs-changed', sync)
    return () => window.removeEventListener('montage-labs-changed', sync)
  }, [])
  return on
}

/** Binding key -> why it does not play (the notices do not depend on the frame rate). */
export function pictureModNotices(section: MusicSection): Record<string, string> {
  const report = prepareVisualModulation(section, { num: 25, den: 1 }, defaultSync()).report.bindings
  const out: Record<string, string> = { ...report }
  for (const b of readVisualModulation(section)) {
    const key = visualBindingKey(b)
    // The whole picture and panel lanes are drawn (R14-modulation-video-c); any other layer is kept but not drawn.
    if (!out[key] && b.layer !== VISUAL_OUTPUT_LAYER && !isLaneLayer(b.layer)) out[key] = VISUAL_LAYER_NOTICE
  }
  return out
}

/**
 * The name a binding's layer has on screen: "Picture" for the whole output; a panel lane (ScenePanel id `p<n>`, the same
 * id in every scene) uses the timeline's row label (Main / B-roll / "Panel 3 - Name"); anything else "Layer <n>", never a raw id.
 */
export function pictureLayerName(layer: string, panels: ReadonlyArray<{ name?: string } | null | undefined>, order: readonly string[] = []): string {
  if (layer === VISUAL_OUTPUT_LAYER) return 'Picture'
  const lane = /^p([1-9]\d{0,3})$/.exec(layer)
  if (lane) { const index = Number(lane[1]) - 1; return timelinePanelLabel(index, panels[index]) }
  const at = order.indexOf(layer)
  return `Layer ${(at >= 0 ? at : order.length) + 1}`
}

export const pictureRowName = (b: VisualModBinding, panels: ReadonlyArray<{ name?: string } | null | undefined>, order: readonly string[] = []): string =>
  `${pictureLayerName(b.layer, panels, order)} · ${VISUAL_PROP_LABELS[b.prop]}`

function PictureRow(p: { section: MusicSection; b: VisualModBinding; name: string; why: string | undefined; run: Run }): React.JSX.Element {
  const { section, b, name } = p
  const key = visualBindingKey(b)
  const put = (patch: Partial<VisualModBinding>, coalesce?: string): void => p.run(putVisualBinding(section, { ...b, ...patch }), coalesce && `vmod:${key}:${coalesce}`)
  return (
    <li className="mod-target" data-testid="mod-picture-row" data-prop={b.prop}>
      <span className="mod-target-name">{name}</span>
      <Slider label="Depth" value={Math.round(b.depth * 100)} min={-100} max={100} format={pct} onChange={(v) => put({ depth: v / 100 }, 'depth')} />
      <Select label="Response" testId="mod-picture-curve" value={b.curve ?? 'linear'} options={CURVES} onChange={(v) => put({ curve: v })} />
      <Button kind="ghost" data-testid="mod-picture-remove" aria-label={`Stop modulating ${name}`} title={`Stop modulating ${name}`} onClick={() => p.run(removeVisualBinding(section, key))}>Remove</Button>
      {p.why ? <div className="mod-why"><Notice tone="neutral" testId="mod-picture-why">{p.why}</Notice></div> : null}
    </li>
  )
}

/** The picture part of one modulator card. */
export function ModulatePicture(p: { section: MusicSection; m: Modulator; run: Run }): React.JSX.Element {
  const { section, m, run } = p
  const notices = useMemo(() => pictureModNotices(section), [section])
  const mine = readVisualModulation(section).filter((b) => b.modulator === m.id)
  const project = useProjectState().project
  const panels = project.panels
  // Targets: the whole picture, then every timeline lane (ScenePanel ids p1, p2, ...: the same lane in every scene).
  const laneCount = Math.max(0, ...project.arrangement.scenes.map((s) => s.panels.length))
  const targets = [
    { value: VISUAL_OUTPUT_LAYER, label: 'Picture' },
    ...Array.from({ length: laneCount }, (_, i) => ({ value: panelId(i), label: pictureLayerName(panelId(i), panels) }))
  ]
  const [chosen, setTarget] = useState<string>(VISUAL_OUTPUT_LAYER)
  const target = targets.some((t) => t.value === chosen) ? chosen : VISUAL_OUTPUT_LAYER
  const taken = new Set(mine.filter((b) => b.layer === target).map((b) => b.prop))
  const free = VISUAL_PROP_IDS.filter((x) => !taken.has(x)).map((x) => ({ value: x, label: VISUAL_PROP_LABELS[x] }))
  const order = [...new Set(readVisualModulation(section).map((b) => b.layer).filter((l) => l !== VISUAL_OUTPUT_LAYER && !/^p\d+$/.test(l)))]
  const headingId = `${useId()}-head`
  return (
    <div className="mod-picture" role="group" aria-labelledby={headingId} data-testid="mod-picture">
      <h5 className="mod-picture-head" id={headingId} data-testid="mod-picture-head">Modulate picture</h5>
      {mine.length ? (
        <ul className="mod-targets" aria-label="Modulated picture settings">
          {mine.map((b) => <PictureRow key={visualBindingKey(b)} section={section} b={b} name={pictureRowName(b, panels, order)} why={notices[visualBindingKey(b)]} run={run} />)}
        </ul>
      ) : null}
      {m.kind === 'follower'
        ? <Notice tone="neutral" testId="mod-picture-follower">{VISUAL_MOD_NOTICE.followerVisual}</Notice>
        : (
          // One add action on one line (FIX-R14-modulation-video-c-review): "Add [setting] to [Picture / lane]". The target
          // only picks where the next setting goes; existing rows above keep their own layer. The setting comes first, so
          // Ctrl K "Modulate picture…" (focuses mod-picture-add) lands on the first control of the line.
          <div className="mod-add" role="group" aria-label="Add a modulated picture setting" data-testid="mod-picture-addline">
            <Select label="Add" testId="mod-picture-add" value="" disabled={!free.length}
              options={[{ value: '', label: !free.length ? 'All settings added' : mine.length ? 'Add a picture setting…' : 'Choose a picture setting…' }, ...free]}
              onChange={(v) => { const prop = VISUAL_PROP_IDS.find((x) => x === v); if (prop) run(putVisualBinding(section, { modulator: m.id, layer: target, prop, depth: m.bipolar ? 0.25 : 0.5 })) }} />
            {targets.length > 1
              ? <Select label="to" testId="mod-picture-target" value={target} options={targets} onChange={setTarget} />
              : null}
          </div>
        )}
    </div>
  )
}
