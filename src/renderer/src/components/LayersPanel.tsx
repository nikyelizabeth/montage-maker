import { useState } from 'react'
import {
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
import type { Layer, LayerEnd, ShapeStyle, ShapeType } from '../../../shared/montage/model'
import type { LayerPreset, Project } from '../../../shared/types'
import { activePreview } from '../preview/active'
import { addLayerFiles, addShape, editLayers, layerProblem, selectLayer, setLayer, targetFraction, useLayerSelection } from '../store/layers'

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
        <button onClick={() => void add()}>Add picture or video…</button>
        <select
          aria-label="Add a shape"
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
      </div>
      {failed.length > 0 && (
        <p className="warn-text small">
          Couldn't read {failed.length === 1 ? failed[0].split(/[\\/]/).pop() : `${failed.length} files`} as a picture or video.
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
                onClick={() => selectLayer(l.id)}
              >
                <button
                  className="icon-btn"
                  aria-pressed={!l.hidden}
                  aria-label={l.hidden ? `Show ${l.name}` : `Hide ${l.name}`}
                  title={l.hidden ? 'Show' : 'Hide'}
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
                  title={l.locked ? 'Unlock' : 'Lock (no changes or dragging)'}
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
      {layer && <LayerInspector key={layer.id} project={p} layer={layer} presets={presets} onPresets={onPresets} />}
    </div>
  )
}

function LayerInspector({ project: p, layer: l, presets, onPresets }: { project: Project; layer: Layer; presets: LayerPreset[]; onPresets: (presets: LayerPreset[]) => void }): React.JSX.Element {
  const [keepAspect, setKeepAspect] = useState(true)
  const [presetName, setPresetName] = useState('')
  const item = layerItem(p, l)
  const moving = !!item && item.kind !== 'image'
  const locked = !!l.locked
  const [W, H] = parseResolution(p.render.resolution)
  const set = (patch: Partial<Layer>, label: string, coalesce?: string): void => setLayer(l.id, patch, label, coalesce ? `${coalesce}:${l.id}` : undefined)
  const scenes = p.arrangement.scenes
  const scene = scenes.find((s) => s.id === l.scene)
  const t = targetFraction(p, l)
  const targetAspect = t ? (t.w * W) / (t.h * H) : W / H
  const sourceAspect = item && item.width > 0 && item.height > 0 ? item.width / item.height : null
  const span = l.target === 'panel' ? (scene?.duration ?? 0) : p.arrangement.duration
  const problem = layerProblem(p, l)

  const setSize = (key: 'w' | 'h', v: number): void => {
    const patch: Partial<Layer> = { [key]: v }
    if (keepAspect && l.w > 0 && l.h > 0) {
      const ratio = l.w / l.h
      if (key === 'w') patch.h = v / ratio
      else patch.w = v * ratio
    }
    set(patch, 'Resize layer', 'size')
  }

  const num = (label: string, value: number, onChange: (v: number) => void, opts: { min?: number; max?: number; step?: number; unit?: string } = {}): React.JSX.Element => (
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
          onChange={(e) => {
            const v = Number(e.target.value)
            if (Number.isFinite(v)) onChange(v)
          }}
        />
        {opts.unit && <span className="muted small">{opts.unit}</span>}
      </span>
    </label>
  )

  const slider = (label: string, value: number, min: number, max: number, step: number, text: string, onChange: (v: number) => void): React.JSX.Element => (
    <label className="field slider">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} disabled={locked} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="value">{text}</span>
    </label>
  )

  const scopeValue = l.target === 'frame' ? 'frame' : `${l.scene}|${l.panel}`
  const scopeOptions: { value: string; label: string }[] = [{ value: 'frame', label: 'Whole frame' }]
  const content = scenes.filter((s) => !s.card)
  content.forEach((s, si) =>
    [...s.panels]
      .sort((a, b) => a.index - b.index)
      .forEach((sp) => scopeOptions.push({ value: `${s.id}|${sp.index}`, label: content.length > 1 ? `Scene ${si + 1}, panel ${sp.index + 1}` : `Panel ${sp.index + 1}` }))
  )

  return (
    <div className="layer-inspector">
      {problem && <p className="warn-text small">{problem}</p>}
      <label className="field">
        <span>Name</span>
        <input type="text" value={l.name} disabled={locked} onChange={(e) => set({ name: e.target.value }, 'Rename layer', 'name')} />
      </label>
      <label className="field">
        <span>Shows on</span>
        <select
          value={scopeValue}
          disabled={locked}
          onChange={(e) => {
            const v = e.target.value
            if (v === 'frame') set({ target: 'frame', scene: undefined, panel: undefined }, 'Layer over the whole frame')
            else {
              const [sceneId, panel] = v.split('|')
              set({ target: 'panel', scene: sceneId, panel: Number(panel) }, 'Layer in one panel')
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

      <h4>Timing</h4>
      <div className="grid2">
        {num('Start', sec(l.start), (v) => set({ start: Math.max(0, v) }, 'Layer start', 'start'), { min: 0, step: 0.1, unit: 's' })}
        {num('Length', sec(l.duration), (v) => set({ duration: Math.max(0.05, v) }, 'Layer length', 'duration'), { min: 0.05, step: 0.1, unit: 's' })}
      </div>
      <div className="row wrap">
        <button
          disabled={locked}
          onClick={() => {
            const now = activePreview()?.now() ?? 0
            const base = l.target === 'panel' ? (scene?.start ?? 0) : 0
            set({ start: Math.max(0, Math.round((now - base) * p.render.fps) / p.render.fps) }, 'Layer starts at the playhead')
          }}
        >
          Start at playhead
        </button>
        <button disabled={locked || span <= l.start} onClick={() => set({ duration: sec(span - l.start) }, 'Layer to the end')}>
          To the end
        </button>
      </div>
      {moving && (
        <>
          <div>
            {num('Trim start', sec(l.in ?? 0), (v) => set({ in: v > 0 ? Math.min(v, Math.max(0, (item.naturalDuration ?? 0) - 0.05)) : undefined }, 'Layer in point', 'in'), {
              min: 0,
              step: 0.1,
              unit: 's'
            })}
            <label className="field">
              <span>When it ends</span>
              <select value={l.end ?? 'loop'} disabled={locked} onChange={(e) => set({ end: e.target.value as LayerEnd }, 'Layer end')}>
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
          onChange={(e) => {
            const pl = PLACEMENTS.find((x) => x.id === e.target.value)
            if (pl) set(pl.box(sourceAspect ?? l.w * targetAspect / Math.max(1e-6, l.h), targetAspect), `Layer: ${pl.label.toLowerCase()}`)
          }}
        >
          <option value="">Choose a placement…</option>
          {PLACEMENTS.map((x) => (
            <option key={x.id} value={x.id}>
              {x.label}
            </option>
          ))}
        </select>
      </label>
      <div className="grid2">
        {num('Left', pct(l.x), (v) => set({ x: v / 100 }, 'Move layer', 'move'), { step: 0.5, unit: '%' })}
        {num('Top', pct(l.y), (v) => set({ y: v / 100 }, 'Move layer', 'move'), { step: 0.5, unit: '%' })}
        {num('Width', pct(l.w), (v) => setSize('w', Math.max(0.005, v / 100)), { min: 0.5, step: 0.5, unit: '%' })}
        {num('Height', pct(l.h), (v) => setSize('h', Math.max(0.005, v / 100)), { min: 0.5, step: 0.5, unit: '%' })}
      </div>
      <div className="row wrap">
        <label className="check">
          <input type="checkbox" checked={keepAspect} onChange={(e) => setKeepAspect(e.target.checked)} /> Keep proportions
        </label>
        {sourceAspect && (
          <button
            disabled={locked}
            title="Height from the width, so the picture isn't stretched"
            onClick={() => set({ h: (l.w * targetAspect) / sourceAspect }, 'Layer to its own shape')}
          >
            Unstretch
          </button>
        )}
      </div>
      {slider('Rotation', l.rotation ?? 0, -180, 180, 1, `${l.rotation ?? 0}°`, (v) => set({ rotation: v || undefined }, 'Rotate layer', 'rotation'))}
      {slider('Opacity', l.opacity ?? 1, 0, 1, 0.01, `${Math.round((l.opacity ?? 1) * 100)}%`, (v) => set({ opacity: v < 1 ? v : undefined }, 'Layer opacity', 'opacity'))}
      {slider('Fade in', l.fadeIn ?? 0, 0, 3, 0.05, `${(l.fadeIn ?? 0).toFixed(2)} s`, (v) => set({ fadeIn: v || undefined }, 'Layer fade in', 'fadeIn'))}
      {slider('Fade out', l.fadeOut ?? 0, 0, 3, 0.05, `${(l.fadeOut ?? 0).toFixed(2)} s`, (v) => set({ fadeOut: v || undefined }, 'Layer fade out', 'fadeOut'))}

      {l.shape && <ShapeFields shape={l.shape} locked={locked} onChange={(shape, coalesce) => set({ shape }, 'Shape style', coalesce ? 'shape' : undefined)} />}

      {item?.kind === 'video' && (
        <>
          <h4>Sound</h4>
          {item.hasAudio === false ? (
            <p className="hint">This video has no sound.</p>
          ) : (
            <>
              <label className="check">
                <input type="checkbox" checked={!!l.sound} disabled={locked} onChange={(e) => set({ sound: e.target.checked || undefined }, e.target.checked ? 'Overlay sound on' : 'Overlay sound off')} /> Play its
                sound
              </label>
              {l.sound && slider('Level', l.gain ?? 0, -30, 12, 0.5, `${(l.gain ?? 0) > 0 ? '+' : ''}${(l.gain ?? 0).toFixed(1)} dB`, (v) => set({ gain: v || undefined }, 'Overlay level', 'gain'))}
              {!l.sound && <p className="hint">Video overlays are silent unless this is on. Solo on a panel or the music silences them.</p>}
            </>
          )}
        </>
      )}

      {item && <p className={`small ${item.alpha ? 'muted' : 'warn-text'}`}>{transparencyNote(item)}</p>}

      <h4>Order and copies</h4>
      <div className="row wrap">
        <button disabled={locked} onClick={() => editLayers('Bring layer forward', (ls) => reorderLayer(ls, l.id, 'up'))}>
          Forward
        </button>
        <button disabled={locked} onClick={() => editLayers('Send layer backward', (ls) => reorderLayer(ls, l.id, 'down'))}>
          Backward
        </button>
        <button disabled={locked} onClick={() => editLayers('Bring layer to front', (ls) => reorderLayer(ls, l.id, 'top'))}>
          To front
        </button>
        <button disabled={locked} onClick={() => editLayers('Send layer to back', (ls) => reorderLayer(ls, l.id, 'bottom'))}>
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
        <input type="text" placeholder="Preset name" aria-label="Preset name" value={presetName} onChange={(e) => setPresetName(e.target.value)} />
        <button
          disabled={!presetName.trim()}
          title="Saves position, size, rotation, opacity, fades and shape style for use in any project"
          onClick={() => {
            const look: LayerPreset['look'] = { x: l.x, y: l.y, w: l.w, h: l.h, rotation: l.rotation, opacity: l.opacity, fadeIn: l.fadeIn, fadeOut: l.fadeOut, shape: l.shape }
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

function ShapeFields({ shape: s, locked, onChange }: { shape: ShapeStyle; locked: boolean; onChange: (s: ShapeStyle, coalesce?: boolean) => void }): React.JSX.Element {
  const thin = s.type === 'line' || s.type === 'arrow'
  return (
    <>
      <h4>Shape</h4>
      <label className="field">
        <span>Shape</span>
        <select value={s.type} disabled={locked} onChange={(e) => onChange({ ...s, type: e.target.value as ShapeType })}>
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
            <input type="checkbox" aria-label="Filled" checked={!!s.fill} disabled={locked} onChange={(e) => onChange({ ...s, fill: e.target.checked ? '#ffffff' : null })} />
            {s.fill && <input type="color" aria-label="Fill colour" value={s.fill} disabled={locked} onChange={(e) => onChange({ ...s, fill: e.target.value }, true)} />}
          </span>
        </label>
      )}
      <label className="field">
        <span>{thin ? 'Colour' : 'Outline'}</span>
        <span className="row">
          {!thin && <input type="checkbox" aria-label="Outlined" checked={!!s.stroke} disabled={locked} onChange={(e) => onChange({ ...s, stroke: e.target.checked ? '#000000' : null })} />}
          {(s.stroke || thin) && (
            <input type="color" aria-label={thin ? 'Colour' : 'Outline colour'} value={s.stroke ?? '#ffffff'} disabled={locked} onChange={(e) => onChange({ ...s, stroke: e.target.value }, true)} />
          )}
        </span>
      </label>
      {(s.stroke || thin) && (
        <label className="field slider">
          <span>Width</span>
          <input type="range" min={1} max={40} step={1} value={s.strokeWidth} disabled={locked} onChange={(e) => onChange({ ...s, strokeWidth: Number(e.target.value) }, true)} />
          <span className="value">{s.strokeWidth} px</span>
        </label>
      )}
      {s.type === 'rect' && (
        <label className="field slider">
          <span>Corners</span>
          <input type="range" min={0} max={0.5} step={0.01} value={s.radius} disabled={locked} onChange={(e) => onChange({ ...s, radius: Number(e.target.value) }, true)} />
          <span className="value">{Math.round(s.radius * 200)}%</span>
        </label>
      )}
      <p className="hint">Outline widths are for a 1080-line picture and scale with the export size.</p>
    </>
  )
}
