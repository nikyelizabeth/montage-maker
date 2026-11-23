import { useState } from 'react'
import { projectEffects } from '../../../shared/montage/effects'
import {
  clipPlaces,
  copyToAllPanels,
  duplicateLayer,
  layerItem,
  PLACEMENTS,
  presetLook,
  removeLayers,
  reorderLayer,
  transparencyNote
} from '../../../shared/montage/layers'
import { parseResolution } from '../../../shared/montage/layouts'
import type { BlendMode, Layer, LayerEnd, OverlayPreset, OverlayPresetKind, ShapeStyle, ShapeType } from '../../../shared/montage/model'
import { insertedLabel } from '../../../shared/montage/scenes'
import { formatTime } from '../../../shared/timeline'
import { OVERLAY_PRESETS, PRESET_KINDS, PRESET_LOOP } from '../../../shared/montage/overlayPresets'
import { displayTitle } from '../../../shared/titles'
import type { LayerPreset, Project } from '../../../shared/types'
import { activePreview } from '../preview/active'
import { adjustmentGradeOf, isAdjustmentLayer } from '../../../shared/montage/adjustmentLayers'
import { NodeCompPanel } from './nodecomp/NodeCompPanel'
import { Scene3DPanel } from './scene3d/Scene3DInspector'
import { addAdjustmentLayer, addLayerFiles, addModelFromPicker, addPreset, addShape, editLayers, layerProblem, selectLayer, setLayer, targetFraction, useLayerSelection } from '../store/layers'
import * as store from '../store/project'
import { useSelection } from '../store/selection'
import { BLEND_LABELS, OverlayRuleFields } from './OverlayRuleFields'
import { AddAdjustmentButton, AdjustmentGradeFields } from '../ui/AdjustmentGradeFields'
import { LumaKeyFields } from '../ui/LumaKeyFields'
import { MaskFields } from '../ui/MaskFields'

const SHAPES: { type: ShapeType; label: string }[] = [
  { type: 'rect', label: 'Rectangle' },
  { type: 'ellipse', label: 'Ellipse' },
  { type: 'triangle', label: 'Triangle' },
  { type: 'line', label: 'Line' },
  { type: 'arrow', label: 'Arrow' }
]

const END_LABELS: Record<LayerEnd, string> = { loop: 'Loop', freeze: 'Freeze on the last frame', hide: 'Hide' }

const pct = (v: number): number => Math.round(v * 1000) / 10
const sec = (v: number): number => Math.round(v * 100) / 100

export function layersSummary(p: Project): string {
  const n = p.arrangement.layers?.length ?? 0
  return n ? `${n} layer${n === 1 ? '' : 's'}` : 'No overlays'
}

export function layerWarnings(p: Project): string[] {
  const bad = (p.arrangement.layers ?? []).filter((l) => !l.hidden && layerProblem(p, l))
  return bad.length ? [`${bad.length} overlay${bad.length === 1 ? " doesn't" : "s don't"} show: ${layerProblem(p, bad[0])}`] : []
}

function kindIcon(p: Project, l: Layer): string {
  if (isAdjustmentLayer(l)) return '◐'
  if (l.preset) return '✦'
  if (l.shape) return '◆'
  const m = layerItem(p, l)
  return m?.kind === 'video' ? '🎞' : m?.kind === 'gif' ? 'GIF' : '🖼'
}

interface Props {
  project: Project
  presets: LayerPreset[]
  onPresets: (presets: LayerPreset[]) => void
}

/** Overlay layers: pictures, videos, GIFs and shapes over the whole frame or cut to one panel. */
export function LayersPanel({ project: p, presets, onPresets }: Props): React.JSX.Element {
  const layers = p.arrangement.layers ?? []
  const sel = useLayerSelection()
  const layer = layers.find((l) => l.id === sel) ?? null
  const [failed, setFailed] = useState<string[]>([])

  const add = async (): Promise<void> => {
    const paths = await window.api.pickFiles('media')
    setFailed(await addLayerFiles(paths))
  }

  return (
    <div className="settings layers">
      <div className="row wrap">
        <button title="Choose a picture, GIF or video to lay over the whole montage (transparent PNGs and videos keep their transparency)" onClick={() => void add()}>
          Add picture or video…
        </button>
        <AddAdjustmentButton onClick={() => addAdjustmentLayer()} />
        <select
          aria-label="Add a shape"
          title="Add a rectangle, ellipse, line or other shape as a new overlay layer"
          value=""
          onChange={(e) => {
            if (e.target.value) addShape(e.target.value as ShapeType)
          }}
        >
          <option value="">Add a shape…</option>
          {SHAPES.map((s) => (
            <option key={s.type} value={s.type}>
              {s.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Add an animated preset"
          title="Add an animated effect drawn by the app (or one of your saved ones) as a new overlay layer"
          value=""
          onChange={(e) => {
            const v = e.target.value
            const saved = presets.find((x) => x.id === v && x.look.preset)
            if (saved) addPreset(saved.look.preset!, saved.look, saved.name)
            else if (v) addPreset({ kind: v as OverlayPresetKind })
          }}
        >
          <option value="">Add an animated preset…</option>
          {PRESET_KINDS.map((k) => (
            <option key={k} value={k} title={OVERLAY_PRESETS[k].help}>
              {OVERLAY_PRESETS[k].label}
            </option>
          ))}
          {presets.some((x) => x.look.preset) && (
            <optgroup label="Saved">
              {presets
                .filter((x) => x.look.preset)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
            </optgroup>
          )}
        </select>
      </div>
      {failed.length > 0 && (
        <p className="warn-text small">
          Couldn't add {failed.length === 1 ? failed[0].split(/[\\/]/).pop() : `${failed.length} files`} as a layer.
        </p>
      )}
      {layers.length === 0 ? (
        <p className="hint">Overlays sit on top of the montage: a logo, a sticker, a video with transparency, or a shape. Video overlays are silent unless you turn their sound on.</p>
      ) : (
        <ul className="layer-list" role="listbox" aria-label="Layers, top first">
          {[...layers].reverse().map((l) => {
            const problem = layerProblem(p, l)
            return (
              <li
                key={l.id}
                role="option"
                aria-selected={l.id === sel}
                className={`${l.id === sel ? 'selected' : ''} ${l.hidden ? 'hidden-layer' : ''}`}
                title="Select this layer to edit it below; drag it on the preview to move it"
                onClick={() => selectLayer(l.id)}
              >
                <button
                  className="icon-btn"
                  aria-pressed={!l.hidden}
                  aria-label={l.hidden ? `Show ${l.name}` : `Hide ${l.name}`}
                  title={l.hidden ? 'Show this layer again in the preview and export' : 'Hide this layer in the preview and export (it is kept)'}
                  onClick={(e) => {
                    e.stopPropagation()
                    setLayer(l.id, { hidden: l.hidden ? undefined : true }, l.hidden ? 'Show layer' : 'Hide layer')
                  }}
                >
                  {l.hidden ? '◌' : '👁'}
                </button>
                <button
                  className="icon-btn"
                  aria-pressed={!!l.locked}
                  aria-label={l.locked ? `Unlock ${l.name}` : `Lock ${l.name}`}
                  title={l.locked ? 'Unlock this layer so it can be changed and dragged' : 'Lock this layer: no changes or dragging until unlocked'}
                  onClick={(e) => {
                    e.stopPropagation()
                    setLayer(l.id, { locked: l.locked ? undefined : true }, l.locked ? 'Unlock layer' : 'Lock layer')
                  }}
                >
                  {l.locked ? '🔒' : '🔓'}
                </button>
                <span className="layer-kind" aria-hidden>
                  {kindIcon(p, l)}
                </span>
                <span className="layer-name">
                  {l.name}
                  {l.link && <span className="muted small"> · linked</span>}
                  {l.target === 'panel' && <span className="muted small"> · panel {(l.panel ?? 0) + 1}</span>}
                  {l.target === 'clip' && <span className="muted small"> · one clip</span>}
                  {l.blend && l.blend !== 'normal' && <span className="muted small"> · {BLEND_LABELS[l.blend].split(' ')[0].toLowerCase()}</span>}
                </span>
                {problem && (
                  <span className="warn-text small" title={problem}>
                    ⚠
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <NodeCompPanel layers={layers} locked={!!layer?.locked} />
      {layer && <LayerInspector key={layer.id} project={p} layer={layer} presets={presets} onPresets={onPresets} />}
      <h4>Repeated inside panels</h4>
      <p className="hint">
        The layers above are each drawn once: a whole-frame layer covers every panel together. Presets set here are drawn again inside each panel, once per clip, and clips can
        change or switch them off (Clips → Overlays).
      </p>
      <OverlayRuleFields
        value={projectEffects(p.render).overlay}
        onChange={(v, coalesce) =>
          store.edit(
            'Overlays inside panels',
            (d) => {
              const fx = { ...(d.render.effects ?? {}) }
              if (v && v.mode !== 'off') fx.overlay = v
              else delete fx.overlay
              d.render.effects = fx
            },
            coalesce ? { coalesce: 'overlay-rule' } : {}
          )
        }
      />
    </div>
  )
}

/** The "Shows on" choices: whole frame, every panel, the layer's own clip and the selected clip. */
function layerScopeOptions(
  scenes: Project['arrangement']['scenes'],
  l: Layer,
  places: ReturnType<typeof clipPlaces>,
  selectedClip: string | undefined,
  clipName: (id: string) => string
): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [{ value: 'frame', label: 'Whole frame' }]
  const content = scenes.filter((s) => !s.card)
  content.forEach((s, si) =>
    [...s.panels]
      .sort((a, b) => a.index - b.index)
      .forEach((sp) => out.push({ value: `${s.id}|${sp.index}`, label: content.length > 1 ? `Scene ${si + 1}, panel ${sp.index + 1}` : `Panel ${sp.index + 1}` }))
  )
  // Panels of inserted scenes (they have their own).
  for (const s of scenes)
    if (s.card) for (const sp of [...s.panels].sort((a, b) => a.index - b.index)) out.push({ value: `${s.id}|${sp.index}`, label: `${insertedLabel(s)} at ${formatTime(s.start)}, panel ${sp.index + 1}` })
  if (l.target === 'clip' && l.clip) out.push({ value: `clip|${l.clip}`, label: `Clip: ${clipName(l.clip)}` })
  if (selectedClip && selectedClip !== l.clip && places.has(selectedClip)) out.push({ value: `clip|${selectedClip}`, label: `Selected clip: ${clipName(selectedClip)}` })
  return out
}

function LayerInspector({ project: p, layer: l, presets, onPresets }: { project: Project; layer: Layer; presets: LayerPreset[]; onPresets: (presets: LayerPreset[]) => void }): React.JSX.Element {
  const [keepAspect, setKeepAspect] = useState(true)
  const [presetName, setPresetName] = useState('')
  const item = layerItem(p, l)
  const moving = !!item && item.kind !== 'image'
  const locked = !!l.locked
  const [W, H] = parseResolution(p.render.resolution)
  const set = (patch: Partial<Layer>, label: string, coalesce?: string): void => setLayer(l.id, patch, label, coalesce ? `${coalesce}:${l.id}` : undefined)
  /** Help text, or why the control is unavailable while the layer is locked. */
  const tip = (text: string): string => (locked ? LOCKED_TIP : text)
  const scenes = p.arrangement.scenes
  const scene = scenes.find((s) => s.id === l.scene)
  const t = targetFraction(p, l)
  const targetAspect = t ? (t.w * W) / (t.h * H) : W / H
  const sourceAspect = item && item.width > 0 && item.height > 0 ? item.width / item.height : null
  const selection = useSelection()
  const places = clipPlaces(p.arrangement, p.render.fps)
  const own = l.target === 'clip' && l.clip ? places.get(l.clip) : undefined
  const selectedClip = selection.keys.size === 1 ? [...selection.keys][0].split('/')[2] : undefined
  const span = l.target === 'clip' ? (own ? (own.f1 - own.f0) / p.render.fps : 0) : l.target === 'panel' ? (scene?.duration ?? 0) : p.arrangement.duration
  const problem = layerProblem(p, l)
  const clipName = (id: string): string => {
    const c = places.get(id)?.clip
    const m = c?.sourceId ? p.media.find((x) => x.id === c.sourceId) : undefined
    return m ? displayTitle(m, c) : id
  }

  const setSize = (key: 'w' | 'h', v: number): void => {
    const patch: Partial<Layer> = { [key]: v }
    if (keepAspect && l.w > 0 && l.h > 0) {
      const ratio = l.w / l.h
      if (key === 'w') patch.h = v / ratio
      else patch.w = v * ratio
    }
    set(patch, 'Resize layer', 'size')
  }

  const num = (label: string, value: number, onChange: (v: number) => void, opts: { min?: number; max?: number; step?: number; unit?: string; title?: string } = {}): React.JSX.Element => (
    <label className="field">
      <span>{label}</span>
      <span className="row">
        <input
          type="number"
          value={value}
          min={opts.min}
          max={opts.max}
          step={opts.step ?? 0.1}
          disabled={locked}
          title={opts.title && tip(opts.title)}
          onChange={(e) => {
            const v = Number(e.target.value)
            if (Number.isFinite(v)) onChange(v)
          }}
        />
        {opts.unit && <span className="muted small">{opts.unit}</span>}
      </span>
    </label>
  )

  const slider = (label: string, value: number, min: number, max: number, step: number, text: string, onChange: (v: number) => void, title?: string): React.JSX.Element => (
    <label className="field slider">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} disabled={locked} title={title && tip(title)} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="value">{text}</span>
    </label>
  )

  const scopeValue = l.target === 'frame' ? 'frame' : l.target === 'clip' ? `clip|${l.clip}` : `${l.scene}|${l.panel}`
  const scopeOptions = layerScopeOptions(scenes, l, places, selectedClip, clipName)
  /** Word for what the layer's times count from. */
  const scopeWord = l.target === 'clip' ? 'clip' : l.target === 'panel' ? 'scene' : 'montage'

  return (
    <div className="layer-inspector">
      {problem && <p className="warn-text small">{problem}</p>}
      {l.threeD && <Scene3DPanel scene={l.threeD} locked={locked} time={Math.max(0, (activePreview()?.now() ?? 0) - l.start)} onScene={(threeD, label, key) => set({ threeD }, label, key)} onAddModel={() => void addModelFromPicker()} />}
      <label className="field">
        <span>Name</span>
        <input type="text" value={l.name} disabled={locked} title={tip('Name shown in the layer list (not drawn on the video)')} onChange={(e) => set({ name: e.target.value }, 'Rename layer', 'name')} />
      </label>
      <label className="field">
        <span>Shows on</span>
        <select
          value={scopeValue}
          disabled={locked}
          title={tip('Where the layer is drawn: over the whole frame, cut to one panel of a scene, or following one clip')}
          onChange={(e) => {
            const v = e.target.value
            if (v === 'frame') set({ target: 'frame', scene: undefined, panel: undefined, clip: undefined }, 'Layer over the whole frame')
            else if (v.startsWith('clip|')) {
              const id = v.slice(5)
              const at = places.get(id)
              const len = at ? (at.f1 - at.f0) / p.render.fps : l.duration
              set({ target: 'clip', clip: id, scene: undefined, panel: undefined, start: 0, duration: sec(len) }, 'Layer on one clip')
            } else {
              const [sceneId, panel] = v.split('|')
              set({ target: 'panel', scene: sceneId, panel: Number(panel), clip: undefined }, 'Layer in one panel')
            }
          }}
        >
          {scopeOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      {l.target === 'panel' && <p className="hint">Cut off at the panel's edges. Times count from the start of its scene.</p>}
      {l.target === 'clip' && (
        <p className="hint">
          Follows its clip when the clip is moved or trimmed, cut off at its panel's edges. Times count from the start of the clip, and it ends with the clip at the latest.
        </p>
      )}
      {l.target === 'frame' && (
        <p className="hint">Drawn once over the whole picture. To keep it off one clip, select that clip and turn on “Mask whole-frame overlays” under Clips → Overlays.</p>
      )}

      <h4>Timing</h4>
      <div className="grid2">
        {num('Start', sec(l.start), (v) => set({ start: Math.max(0, v) }, 'Layer start', 'start'), {
          min: 0,
          step: 0.1,
          unit: 's',
          title: `Seconds from the start of the ${scopeWord} when the layer appears (0 or more)`
        })}
        {num('Length', sec(l.duration), (v) => set({ duration: Math.max(0.05, v) }, 'Layer length', 'duration'), {
          min: 0.05,
          step: 0.1,
          unit: 's',
          title: 'Seconds the layer stays on screen (0.05 or more)'
        })}
      </div>
      <div className="row wrap">
        <button
          disabled={locked}
          title={tip('Make the layer appear at the preview’s current position')}
          onClick={() => {
            const now = activePreview()?.now() ?? 0
            const base = l.target === 'clip' ? (own ? own.f0 / p.render.fps : 0) : l.target === 'panel' ? (scene?.start ?? 0) : 0
            set({ start: Math.max(0, Math.round((now - base) * p.render.fps) / p.render.fps) }, 'Layer starts at the playhead')
          }}
        >
          Start at playhead
        </button>
        <button
          disabled={locked || span <= l.start}
          title={tip(
            span <= l.start
              ? `The layer starts after the end of its ${scopeWord}`
              : `Make the layer last until the end of its ${scopeWord}`
          )}
          onClick={() => set({ duration: sec(span - l.start) }, 'Layer to the end')}
        >
          To the end
        </button>
      </div>
      {moving && (
        <>
          <div>
            {num('Trim start', sec(l.in ?? 0), (v) => set({ in: v > 0 ? Math.min(v, Math.max(0, (item.naturalDuration ?? 0) - 0.05)) : undefined }, 'Layer in point', 'in'), {
              min: 0,
              step: 0.1,
              unit: 's',
              title: 'Seconds skipped at the start of the overlay video or GIF (0 or more)'
            })}
            <label className="field">
              <span>When it ends</span>
              <select value={l.end ?? 'loop'} disabled={locked} title={tip('What the overlay does when its video or GIF finishes before the layer ends')} onChange={(e) => set({ end: e.target.value as LayerEnd }, 'Layer end')}>
                {(Object.keys(END_LABELS) as LayerEnd[]).map((k) => (
                  <option key={k} value={k}>
                    {END_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="hint">The clip is {sec(item.naturalDuration ?? 0)} s long. A loop starts at the trim and then repeats the whole clip.</p>
        </>
      )}

      <h4>Position</h4>
      <label className="field">
        <span>Place</span>
        <select
          value=""
          disabled={locked}
          data-testid="layer-placement"
          title={tip('Move and size the layer to a ready-made spot, such as a corner (S/M/L) or the centre')}
          onChange={(e) => {
            const pl = PLACEMENTS.find((x) => x.id === e.target.value)
            if (pl) set(pl.box(sourceAspect ?? l.w * targetAspect / Math.max(1e-6, l.h), targetAspect), `Layer: ${pl.label.toLowerCase()}`)
          }}
        >
          <option value="">Choose a placement…</option>
          <optgroup label="Basic">
            {PLACEMENTS.filter((x) => !/^(tl|tr|bl|br)-[sml]$/.test(x.id)).map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </optgroup>
          <optgroup label="Picture-in-picture (S/M/L)">
            {PLACEMENTS.filter((x) => /^(tl|tr|bl|br)-[sml]$/.test(x.id)).map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      <div className="grid2">
        {num('Left', pct(l.x), (v) => set({ x: v / 100 }, 'Move layer', 'move'), { step: 0.5, unit: '%', title: 'Left edge, in % of the width of the frame or panel it shows on' })}
        {num('Top', pct(l.y), (v) => set({ y: v / 100 }, 'Move layer', 'move'), { step: 0.5, unit: '%', title: 'Top edge, in % of the height of the frame or panel it shows on' })}
        {num('Width', pct(l.w), (v) => setSize('w', Math.max(0.005, v / 100)), {
          min: 0.5,
          step: 0.5,
          unit: '%',
          title: 'Width in % of the frame or panel it shows on (0.5 or more)'
        })}
        {num('Height', pct(l.h), (v) => setSize('h', Math.max(0.005, v / 100)), {
          min: 0.5,
          step: 0.5,
          unit: '%',
          title: 'Height in % of the frame or panel it shows on (0.5 or more)'
        })}
      </div>
      <div className="row wrap">
        <label className="check" title="Changing the width also changes the height, and the other way round">
          <input type="checkbox" checked={keepAspect} onChange={(e) => setKeepAspect(e.target.checked)} /> Keep proportions
        </label>
        {sourceAspect && (
          <button
            disabled={locked}
            title={tip("Set the height from the width, so the picture isn't stretched")}
            onClick={() => set({ h: (l.w * targetAspect) / sourceAspect }, 'Layer to its own shape')}
          >
            Unstretch
          </button>
        )}
      </div>
      {slider('Rotation', l.rotation ?? 0, -180, 180, 1, `${l.rotation ?? 0}°`, (v) => set({ rotation: v || undefined }, 'Rotate layer', 'rotation'), 'Turn the layer, −180° to 180°')}
      {slider('Opacity', l.opacity ?? 1, 0, 1, 0.01, `${Math.round((l.opacity ?? 1) * 100)}%`, (v) => set({ opacity: v < 1 ? v : undefined }, 'Layer opacity', 'opacity'), isAdjustmentLayer(l) ? 'How strongly the grade mixes with the picture beneath, 0–100 %' : 'How solid the layer is, 0–100 %; lower lets the montage show through')}
      {slider('Fade in', l.fadeIn ?? 0, 0, 3, 0.05, `${(l.fadeIn ?? 0).toFixed(2)} s`, (v) => set({ fadeIn: v || undefined }, 'Layer fade in', 'fadeIn'), 'Seconds the layer takes to fade in when it appears, 0–3')}
      {slider('Fade out', l.fadeOut ?? 0, 0, 3, 0.05, `${(l.fadeOut ?? 0).toFixed(2)} s`, (v) => set({ fadeOut: v || undefined }, 'Layer fade out', 'fadeOut'), 'Seconds the layer takes to fade out before it ends, 0–3')}

      {isAdjustmentLayer(l) ? (
        <AdjustmentGradeFields
          grade={adjustmentGradeOf(l)}
          locked={locked}
          onChange={(grade, label, coalesce) => set({ grade }, label, coalesce)}
        />
      ) : (
        <label className="field">
          <span>Blend</span>
          <select value={l.blend ?? 'normal'} disabled={locked} title={tip('How the layer mixes with the picture under it; Normal simply covers it')} onChange={(e) => set({ blend: e.target.value === 'normal' ? undefined : (e.target.value as BlendMode) }, 'Layer blend')}>
            {(Object.keys(BLEND_LABELS) as BlendMode[]).map((b) => (
              <option key={b} value={b}>
                {BLEND_LABELS[b]}
              </option>
            ))}
          </select>
        </label>
      )}

      {!isAdjustmentLayer(l) && (
        <LumaKeyFields
          testId="layer-luma-key"
          value={l.key}
          disabled={locked}
          onChange={(key, label, coalesce) => set({ key }, label, coalesce)}
        />
      )}

      <MaskFields
        testId="layer-vector-mask"
        value={l.masks}
        kf={(l as { kf?: unknown }).kf}
        disabled={locked}
        onChange={(masks, label, coalesce) => set({ masks }, label, coalesce)}
      />

      {l.shape && <ShapeFields shape={l.shape} locked={locked} onChange={(shape, coalesce) => set({ shape }, 'Shape style', coalesce ? 'shape' : undefined)} />}
      {l.preset && <PresetFields preset={l.preset} locked={locked} onChange={(preset, coalesce) => set({ preset }, 'Preset settings', coalesce ? 'preset' : undefined)} />}

      {item?.kind === 'video' && (
        <>
          <h4>Sound</h4>
          {item.hasAudio === false ? (
            <p className="hint">This video has no sound.</p>
          ) : (
            <>
              <label className="check">
                <input type="checkbox" checked={!!l.sound} disabled={locked} title={tip('Mix this overlay video’s own sound into the preview and export')} onChange={(e) => set({ sound: e.target.checked || undefined }, e.target.checked ? 'Overlay sound on' : 'Overlay sound off')} /> Play its
                sound
              </label>
              {l.sound && slider('Level', l.gain ?? 0, -30, 12, 0.5, `${(l.gain ?? 0) > 0 ? '+' : ''}${(l.gain ?? 0).toFixed(1)} dB`, (v) => set({ gain: v || undefined }, 'Overlay level', 'gain'), 'Level of this overlay’s sound, −30 to +12 dB')}
              {!l.sound && <p className="hint">Video overlays are silent unless this is on. Solo on a panel or the music silences them.</p>}
            </>
          )}
        </>
      )}

      {item && <p className={`small ${item.alpha ? 'muted' : 'warn-text'}`}>{transparencyNote(item)}</p>}

      <h4>Order and copies</h4>
      <div className="row wrap">
        <button disabled={locked} title={tip('Move this layer one step up, over the layer above it')} onClick={() => editLayers('Bring layer forward', (ls) => reorderLayer(ls, l.id, 'up'))}>
          Forward
        </button>
        <button disabled={locked} title={tip('Move this layer one step down, under the layer below it')} onClick={() => editLayers('Send layer backward', (ls) => reorderLayer(ls, l.id, 'down'))}>
          Backward
        </button>
        <button disabled={locked} title={tip('Draw this layer over all the others')} onClick={() => editLayers('Bring layer to front', (ls) => reorderLayer(ls, l.id, 'top'))}>
          To front
        </button>
        <button disabled={locked} title={tip('Draw this layer under all the others')} onClick={() => editLayers('Send layer to back', (ls) => reorderLayer(ls, l.id, 'bottom'))}>
          To back
        </button>
      </div>
      <div className="row wrap">
        <button title="A copy whose look (picture, size, position, fades…) follows this one" onClick={() => editLayers('Duplicate layer (linked)', (ls) => duplicateLayer(ls, l.id, true))}>
          Duplicate linked
        </button>
        <button title="A copy that changes on its own" onClick={() => editLayers('Duplicate layer', (ls) => duplicateLayer(ls, l.id, false))}>
          Duplicate
        </button>
        {l.target === 'panel' && scene && scene.panels.length > 1 && (
          <button
            title="A linked copy in every other panel of this scene"
            onClick={() =>
              editLayers('Copy layer to all panels', (ls) =>
                copyToAllPanels(
                  ls,
                  l.id,
                  scene.panels.map((sp) => sp.index)
                )
              )
            }
          >
            Copy to every panel
          </button>
        )}
        {l.link && (
          <button title="Changes to this layer no longer reach its copies" onClick={() => set({ link: undefined }, 'Unlink layer')}>
            Unlink
          </button>
        )}
        <button
          className="danger"
          disabled={locked}
          title={tip('Delete this layer from the project (Undo brings it back)')}
          onClick={() => {
            editLayers('Delete layer', (ls) => removeLayers(ls, new Set([l.id])))
            selectLayer(null)
          }}
        >
          Delete
        </button>
      </div>

      <h4>Presets</h4>
      {presets.length > 0 && (
        <label className="field">
          <span>Apply</span>
          <select
            value=""
            disabled={locked}
            title={tip('Give this layer the position, size and look of a saved preset')}
            onChange={(e) => {
              const pr = presets.find((x) => x.id === e.target.value)
              if (pr) set(presetLook(pr, l), `Layer preset: ${pr.name}`)
            }}
          >
            <option value="">Choose a preset…</option>
            {presets.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="row">
        <input type="text" placeholder="Preset name" aria-label="Preset name" title="Name for saving this layer’s look; the same name replaces that preset" value={presetName} onChange={(e) => setPresetName(e.target.value)} />
        <button
          disabled={!presetName.trim()}
          title={
            presetName.trim()
              ? 'Saves position, size, rotation, opacity, fades, blend, and the shape style or animated preset settings, for use in any project'
              : 'Type a preset name first'
          }
          onClick={() => {
            const look: LayerPreset['look'] = {
              x: l.x,
              y: l.y,
              w: l.w,
              h: l.h,
              rotation: l.rotation,
              opacity: l.opacity,
              fadeIn: l.fadeIn,
              fadeOut: l.fadeOut,
              shape: l.shape,
              preset: l.preset,
              blend: l.blend
            }
            const name = presetName.trim()
            onPresets([...presets.filter((x) => x.name !== name), { id: `lp-${Date.now().toString(36)}`, name, look }])
            setPresetName('')
          }}
        >
          Save look
        </button>
        {presets.length > 0 && (
          <select
            aria-label="Delete a preset"
            title="Delete one of your saved layer presets (layers already using it are unchanged)"
            value=""
            onChange={(e) => {
              if (e.target.value) onPresets(presets.filter((x) => x.id !== e.target.value))
            }}
          >
            <option value="">Delete a preset…</option>
            {presets.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  )
}

const LOCKED_TIP = 'This layer is locked; unlock it in the list above to change it'

function PresetFields({ preset: p, locked, onChange }: { preset: OverlayPreset; locked: boolean; onChange: (p: OverlayPreset, coalesce?: boolean) => void }): React.JSX.Element {
  const info = OVERLAY_PRESETS[p.kind]
  return (
    <>
      <h4>Animated preset</h4>
      <label className="field">
        <span>Preset</span>
        <select
          value={p.kind}
          disabled={locked}
          title={locked ? LOCKED_TIP : 'Which animated effect this layer draws'}
          onChange={(e) => onChange({ ...p, kind: e.target.value as OverlayPresetKind, color: undefined })}
        >
          {PRESET_KINDS.map((k) => (
            <option key={k} value={k} title={OVERLAY_PRESETS[k].help}>
              {OVERLAY_PRESETS[k].label}
            </option>
          ))}
        </select>
      </label>
      <p className="hint">{info.help}</p>
      {info.color && (
        <label className="field">
          <span>Colour</span>
          <input type="color" value={p.color ?? info.color} disabled={locked} title={locked ? LOCKED_TIP : 'Main colour of the animation'} onChange={(e) => onChange({ ...p, color: e.target.value }, true)} />
        </label>
      )}
      <label className="field slider">
        <span>Intensity</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={p.intensity ?? 0.5}
          disabled={locked}
          title={locked ? LOCKED_TIP : 'How strong or busy the animation is, 0–100 %'}
          onChange={(e) => onChange({ ...p, intensity: Number(e.target.value) }, true)} />
        <span className="value">{Math.round((p.intensity ?? 0.5) * 100)}%</span>
      </label>
      <label className="field slider">
        <span>Speed</span>
        <input
          type="range"
          min={-2}
          max={2}
          step={0.25}
          value={Math.log2(p.speed ?? 1)}
          disabled={locked}
          title={locked ? LOCKED_TIP : 'Animation speed, from 0.25× to 4×'}
          onChange={(e) => {
            const v = 2 ** Number(e.target.value)
            onChange({ ...p, speed: v === 1 ? undefined : v }, true)
          }}
        />
        <span className="value">{(p.speed ?? 1).toFixed(2)}×</span>
      </label>
      <div className="row wrap">
        <button disabled={locked} title={locked ? LOCKED_TIP : 'Another random placement of the same preset'} onClick={() => onChange({ ...p, seed: (p.seed ?? 0) + 1 })}>
          Vary
        </button>
      </div>
      <p className="hint">The animation loops every {(PRESET_LOOP / (p.speed ?? 1)).toFixed(2)} s on the montage's clock, so a layer may come in partway through a loop. Drawn by this app; no outside pictures are used.</p>
    </>
  )
}

function ShapeFields({ shape: s, locked, onChange }: { shape: ShapeStyle; locked: boolean; onChange: (s: ShapeStyle, coalesce?: boolean) => void }): React.JSX.Element {
  const thin = s.type === 'line' || s.type === 'arrow'
  return (
    <>
      <h4>Shape</h4>
      <label className="field">
        <span>Shape</span>
        <select value={s.type} disabled={locked} title={locked ? LOCKED_TIP : 'Change the kind of shape, keeping its colours and position'} onChange={(e) => onChange({ ...s, type: e.target.value as ShapeType })}>
          {SHAPES.map((x) => (
            <option key={x.type} value={x.type}>
              {x.label}
            </option>
          ))}
        </select>
      </label>
      {!thin && (
        <label className="field">
          <span>Fill</span>
          <span className="row">
            <input type="checkbox" aria-label="Filled" /* design-check-allow: default shape colour (saved data) */ checked={!!s.fill} disabled={locked} title={locked ? LOCKED_TIP : 'Fill the inside of the shape with a colour'} onChange={(e) => onChange({ ...s, fill: e.target.checked ? '#ffffff' : null })} />
            {s.fill && <input type="color" aria-label="Fill colour" value={s.fill} disabled={locked} title={locked ? LOCKED_TIP : 'Colour inside the shape'} onChange={(e) => onChange({ ...s, fill: e.target.value }, true)} />}
          </span>
        </label>
      )}
      <label className="field">
        <span>{thin ? 'Colour' : 'Outline'}</span>
        <span className="row">
          {!thin && <input type="checkbox" aria-label="Outlined" /* design-check-allow: default shape colour (saved data) */ checked={!!s.stroke} disabled={locked} title={locked ? LOCKED_TIP : 'Draw an outline around the shape'} onChange={(e) => onChange({ ...s, stroke: e.target.checked ? '#000000' : null })} />}
          {(s.stroke || thin) && (
            <input type="color" aria-label={thin ? 'Colour' : 'Outline colour'} /* design-check-allow: default shape colour (saved data) */ value={s.stroke ?? '#ffffff'} disabled={locked} title={locked ? LOCKED_TIP : thin ? 'Colour of the line' : 'Colour of the outline'} onChange={(e) => onChange({ ...s, stroke: e.target.value }, true)} />
          )}
        </span>
      </label>
      {(s.stroke || thin) && (
        <label className="field slider">
          <span>Width</span>
          <input type="range" min={1} max={40} step={1} value={s.strokeWidth} disabled={locked} title={locked ? LOCKED_TIP : 'Line thickness, 1–40 px at 1080 lines (scales with the export size)'} onChange={(e) => onChange({ ...s, strokeWidth: Number(e.target.value) }, true)} />
          <span className="value">{s.strokeWidth} px</span>
        </label>
      )}
      {s.type === 'rect' && (
        <label className="field slider">
          <span>Corners</span>
          <input type="range" min={0} max={0.5} step={0.01} value={s.radius} disabled={locked} title={locked ? LOCKED_TIP : 'Corner rounding, from square (0 %) to fully round (100 %)'} onChange={(e) => onChange({ ...s, radius: Number(e.target.value) }, true)} />
          <span className="value">{Math.round(s.radius * 200)}%</span>
        </label>
      )}
      <p className="hint">Outline widths are for a 1080-line picture and scale with the export size.</p>
    </>
  )
}
