import { useMemo, useState } from 'react'
import { BG_INTERVAL, BLEND_MODES, layerBlend, layerOpacity, withOverride, type BackgroundRule, type BgEnd, type BgFit, type BgItem, type BgItemOverride, type BgSource, type BgUnit } from '../../../shared/montage/background'
import { effectiveArrangement, effectiveAt, type FilterRule, type OverlayRule, type Scoped, type TransitionRule } from '../../../shared/montage/effects'
import type { Scene } from '../../../shared/montage/model'
import { insertedLabel } from '../../../shared/montage/scenes'
import { isProtectedPath, protectedId } from '../../../shared/library'
import { formatTime } from '../../../shared/timeline'
import { displayTitle } from '../../../shared/titles'
import { FILTER_LABELS, type FilterName, type FilterPreset, type MediaItem, type Project } from '../../../shared/types'
import { layerName, MAX_BG_LAYERS, MAX_LAYER_NAME } from '../../../shared/montage/bgLayers'
import { areaLabel, normalizeArea, SPLIT_LABELS, SPLIT_PRESETS, type BgArea } from '../../../shared/montage/bgAreas'
import { bgAddMediaLayer, bgLayerOp } from '../store/bgLayerEdit'
import { pickBackgroundFiles, selectBgLayer, setBackground, useBgLayerSel, type BgTarget } from '../store/backgrounds'
import { useLibrary } from '../store/library'
import { FilterRuleFields, Frequency, freshTransition, ScopeCard, TransitionRuleFields, Weight } from './EffectRules'
import { OverlayRuleFields } from './OverlayRuleFields'

const FILTERS = (Object.keys(FILTER_LABELS) as FilterName[]).filter((f) => f !== 'none')

export const BACKGROUND_HELP = (
  <>
    <p>What shows behind the panels: the base colour (None), one colour, a picture, a video or GIF, or a set of them picked at random or in turn.</p>
    <p>Set it for the whole montage, or give a scene its own. Gaps between panels and letterbox bars show it too, unless you switch that off. Changing a background never reshuffles the montage.</p>
    <p>Background files are kept with the overlay files of the project (extra media); protected Library files work while their folder is unlocked.</p>
  </>
)

type Kind = 'color' | 'media' | 'set'
const kindOf = (r: BackgroundRule): Kind => (r.pick !== 'single' ? 'set' : r.options[0]?.kind === 'media' ? 'media' : 'color')

const FIT_LABELS: Record<BgFit, [string, string]> = {
  fill: ['Fill the frame', 'Covers the whole frame, cutting off what sticks out (move the focus to choose what stays)'],
  fit: ['Show whole', 'Shows the whole picture; the rest of the frame is the base colour'],
  blur: ['Whole over a blurred copy', 'Shows the whole picture over a blurred, enlarged copy of itself'],
  stretch: ['Stretch', 'Squeezes the picture to fill the whole area, whatever its shape']
}
const END_LABELS: Record<BgEnd, [string, string]> = {
  loop: ['Loop', 'Start again from the beginning'],
  freeze: ['Hold the last frame', 'Stay on its last picture'],
  trim: ['Stop (base colour after)', 'Show the base colour once it has ended']
}
const UNIT_LABELS: Record<BgUnit, [string, string]> = {
  scene: ['Each scene', 'One pick per scene'],
  interval: ['Every few seconds', 'A new pick every so many seconds of the montage, across scene cuts'],
  clip: ['Whenever a panel changes clip', 'A new pick when any panel starts a new clip (very short changes merge)']
}

/** One line for the scope card's header. */
export function backgroundRuleText(s: Scoped<BackgroundRule> | undefined, p?: Project): string {
  if (!s || s.mode === 'inherit') return 'Inherited'
  if (s.mode === 'off' || !s.value) return 'None (base colour)'
  const r = s.value
  const name = (o: BgSource | undefined): string => {
    if (!o) return 'Base colour'
    if (o.kind === 'color') return o.color
    const m = p?.layerMedia?.find((x) => x.id === o.sourceId)
    return m ? displayTitle(m) : 'Missing file'
  }
  if (r.pick === 'single') return name(r.options[0])
  const unit = r.unit === 'interval' ? `every ${r.interval ?? BG_INTERVAL} s` : r.unit === 'clip' ? 'per clip change' : 'per scene'
  return `${r.pick === 'random' ? 'Random' : 'In turn'}: ${r.options.length} backgrounds, ${unit}`
}

export const freshBackground = (base: string | undefined): BackgroundRule => ({ pick: 'single', options: [{ kind: 'color', color: base && /^#[0-9a-f]{6}$/i.test(base) ? base : '#000000' }] }) // design-check-allow: saved-data default background colour

/** Problems of extra media files for backgrounds: missing, locked, or no preview in strict mode. */
function useMediaState(p: Project): (id: string) => { item?: MediaItem; problem: string | null; strict: boolean } {
  const lib = useLibrary()
  const open = useMemo(() => new Set((lib?.assets ?? []).flatMap((a) => (isProtectedPath(a.src) ? [protectedId(a.src)] : []))), [lib])
  return (id) => {
    const item = p.layerMedia?.find((m) => m.id === id)
    if (!item) return { problem: 'missing', strict: false }
    if (item.missing) return { item, problem: 'missing', strict: false }
    const prot = isProtectedPath(item.path)
    if (prot && !open.has(protectedId(item.path))) return { item, problem: 'locked', strict: false }
    return { item, problem: null, strict: prot && !!lib?.strict && item.kind !== 'image' }
  }
}

const sceneName = (p: Project, s: Scene): string => {
  if (s.card) return insertedLabel(s)
  let n = 0
  for (const x of p.arrangement.scenes) {
    if (!x.card) n++
    if (x === s) break
  }
  return `Scene ${n}`
}

export interface BackgroundCardProps {
  project: Project
  level: 'project' | 'scene'
  scene?: Scene
  /** Quick mode: the kinds of background only. */
  compact?: boolean
  saved: FilterPreset[]
  onSaved: (list: FilterPreset[]) => void
}

/** The background setting at the montage or one scene (plan §1.1, B6). */
export function BackgroundCard({ project: p, level, scene, compact, saved, onSaved }: BackgroundCardProps): React.JSX.Element {
  const r = p.render
  const target: BgTarget = level === 'project' || !scene ? { level: 'project' } : { level: 'scene', scene: scene.id }
  const own = (level === 'project' ? r.effects?.background : scene?.effects?.background) as Scoped<BackgroundRule> | undefined
  const where = level === 'project' || !scene ? 'montage' : sceneName(p, scene).toLowerCase()
  const label = `Background (${where})`
  const coalesce = `fx:${level === 'project' || !scene ? 'project' : `scene:${scene.id}`}:background`
  // Title cards (made before B7) keep their own colour; scenes added since inherit the montage background.
  const card = !!scene?.card && !scene.card.inherit && level === 'scene'
  const inheriting = !!scene?.card?.inherit && level === 'scene'
  const effective = effectiveAt<BackgroundRule>(r, 'background', level === 'scene' ? scene : undefined)
  const inherited = level === 'scene' ? effectiveAt<BackgroundRule>(r, 'background') : undefined
  return (
    <div className="bg-card">
      <ScopeCard<BackgroundRule>
        title="Background"
        help={BACKGROUND_HELP}
        level={level}
        own={own}
        effective={card && (!own || own.mode === 'inherit') ? { value: { mode: 'inherit' }, source: 'scene' } : effective}
        inherited={card ? undefined : inherited}
        text={(s) => (card && (!s || s.mode === 'inherit') ? `Its own colour (${scene?.card?.color ?? '#000000'})` : backgroundRuleText(s, p))} /* design-check-allow: saved-data default colour shown as text */
        fresh={() => freshBackground(card ? scene?.card?.color : r.background)}
        offLabel="None"
        onChange={(v, c) => {
          // Override starting from the inherited rule: its single-item changes belong to the other scope's items.
          if (v?.mode === 'override' && v.value && !own?.value && v.value.overrides) {
            const { overrides: _o, ...rest } = v.value
            v = { mode: 'override', value: rest }
          }
          setBackground(target, label, v, c ? { coalesce } : {})
        }}
      >
        {(rule, set) => {
          const scopeId = target.level === 'project' ? 'project' : target.scene
          return (
            <BackgroundLayers
              project={p}
              rule={rule}
              set={set}
              compact={compact}
              saved={saved}
              onSaved={onSaved}
              scopeId={scopeId}
              onFiles={async (multi, build) => {
                const { items } = await pickBackgroundFiles(multi)
                if (items.length) setBackground(target, label, (ids) => ({ mode: 'override', value: build(ids) }), { media: items })
              }}
            />
          )
        }}
      </ScopeCard>
      {card && <p className="hint small">A title card shows its own colour unless it gets a background here; the montage background doesn’t reach it.</p>}
      {/* design-check-allow: saved-data default colour shown as text */ inheriting && <p className="hint small">Without a montage background this scene shows its own colour ({scene?.card?.color ?? '#000000'}).</p>}
    </div>
  )
}

interface FieldsProps {
  project: Project
  rule: BackgroundRule
  set: (r: BackgroundRule, coalesce?: boolean) => void
  compact?: boolean
  saved: FilterPreset[]
  onSaved: (list: FilterPreset[]) => void
  /** 'project' or the scene id: the scope whose items the per-item list shows. */
  scopeId: string
  /** Picks files; `build` makes the new rule from their ids (they join the extra media in the same undo step). */
  onFiles: (multi: boolean, build: (ids: string[]) => BackgroundRule) => void
}

const stripLayers = (r: BackgroundRule): BackgroundRule => {
  const { layers: _l, ...rest } = r
  return rest
}

/**
 * The layer list of a scope (top layer first: eye, lock, name, opacity, blend, order, delete) and the rule editor of
 * the selected layer. Every list change goes through the `background.*` operations (one undo step each); the
 * selected layer's own fields edit that layer inside the scope's rule. Quick mode (`compact`) edits the base layer only.
 */
function BackgroundLayers(props: FieldsProps): React.JSX.Element {
  const { rule, set, scopeId } = props
  const sel = useBgLayerSel()
  const [note, setNote] = useState<string | null>(null)
  const all = [stripLayers(rule), ...(rule.layers ?? []).map(stripLayers)]
  const k = Math.min(sel, all.length - 1)
  const layer = all[k]
  if (props.compact) return <BackgroundRuleFields {...props} />
  const run = (label: string, call: Parameters<typeof bgLayerOp>[1], coalesce?: string): void => {
    const err = bgLayerOp(label, call, coalesce)
    if (err) setNote(err)
  }
  const full = all.length >= MAX_BG_LAYERS
  const setField = (i: number, label: string, args: Record<string, unknown>, coalesce?: string): void => run(label, { op: 'background.setLayer', args: { scope: scopeId, index: i, ...args } }, coalesce)
  // The selected layer's rule fields: layer 0 is the scope's rule itself (its layers stay), the others live in `layers`.
  const fieldsSet = (r: BackgroundRule, c?: boolean): void => set(k === 0 ? { ...r, ...(rule.layers ? { layers: rule.layers } : {}) } : { ...rule, layers: (rule.layers ?? []).map((l, i) => (i === k - 1 ? stripLayers(r) : l)) }, c)
  return (
    <div className="bg-layers">
      <div className="row wrap">
        <strong className="small">Layers ({all.length})</strong>
        <button type="button" /* design-check-allow: new layers start mid-grey, saved data */ disabled={full} title={full ? `At most ${MAX_BG_LAYERS} layers` : 'A colour layer on top of the others'} onClick={() => { run('Add background layer', { op: 'background.addLayer', args: { scope: scopeId, color: '#808080', opacity: 0.5 } }); selectBgLayer(all.length) }}>
          Add colour layer
        </button>
        <button
          type="button"
          disabled={full}
          title={full ? `At most ${MAX_BG_LAYERS} layers` : 'A picture, GIF or video on top of the others'}
          onClick={() => void pickBackgroundFiles(false).then(({ items }) => { const err = bgAddMediaLayer(scopeId, items, 0.5); if (err) setNote(err); else if (items.length) selectBgLayer(all.length) })}
        >
          Add picture or video…
        </button>
        <SplitMenu
          scopeId={scopeId}
          index={k}
          disabled={!!layer.locked}
          onDone={(first, err) => {
            if (err) setNote(err)
            else selectBgLayer(first)
          }}
        />
      </div>
      {note && <p className="warning small">{note}</p>}
      <ul className="bg-layer-list" aria-label="Background layers, top first">
        {all
          .map((l, i) => ({ l, i }))
          .reverse()
          .map(({ l, i }) => {
            const op = Math.round(layerOpacity(l) * 100)
            const off = !!l.locked
            return (
              <li key={i} className={`row wrap bg-layer${i === k ? ' active' : ''}`} aria-current={i === k}>
                <label title="Show or hide this layer (it is kept, just not drawn)" className="small">
                  <input type="checkbox" aria-label={`${layerName(l, i)}: shown`} checked={l.enabled !== false} disabled={off} onChange={(e) => setField(i, e.target.checked ? 'Show background layer' : 'Hide background layer', { enabled: e.target.checked })} />
                </label>
                <label title="A locked layer cannot be changed, moved or removed" className="small">
                  <input type="checkbox" aria-label={`${layerName(l, i)}: locked`} checked={off} onChange={(e) => setField(i, e.target.checked ? 'Lock background layer' : 'Unlock background layer', { locked: e.target.checked })} /> 🔒
                </label>
                <button type="button" className={i === k ? 'active' : ''} aria-pressed={i === k} title="Edit this layer below" onClick={() => selectBgLayer(i)}>
                  {layerName(l, i)}
                </button>
                {l.area && (
                  <span className="small bg-area-badge" title="The part of the frame this layer fills">
                    {areaLabel(normalizeArea(l.area))}
                  </span>
                )}
                <label className="field slider" title="How much of what lies under this layer shows through it">
                  <span>Opacity</span>
                  <input type="range" min={0} max={100} value={op} disabled={off} aria-label={`${layerName(l, i)}: opacity`} onChange={(e) => setField(i, 'Background layer opacity', { opacity: Number(e.target.value) / 100 }, `bglayer-op:${scopeId}:${i}`)} />
                  <output>{op}%</output>
                </label>
                <select aria-label={`${layerName(l, i)}: blend`} value={layerBlend(l)} disabled={off} title="How the layer mixes with the layers under it" onChange={(e) => setField(i, 'Background layer blend', { blend: e.target.value })}>
                  {BLEND_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <button type="button" disabled={off || i >= all.length - 1} title="Move up (nearer the panels)" aria-label={`Move ${layerName(l, i)} up`} onClick={() => { run('Move background layer', { op: 'background.moveLayer', args: { scope: scopeId, from: i, to: i + 1 } }); if (i === k) selectBgLayer(i + 1) }}>
                  ↑
                </button>
                <button type="button" disabled={off || i <= 0} title="Move down" aria-label={`Move ${layerName(l, i)} down`} onClick={() => { run('Move background layer', { op: 'background.moveLayer', args: { scope: scopeId, from: i, to: i - 1 } }); if (i === k) selectBgLayer(i - 1) }}>
                  ↓
                </button>
                <button
                  type="button"
                  disabled={off || all.length < 2}
                  title={all.length < 2 ? 'The last layer is removed by choosing None above' : 'Delete this layer'}
                  onClick={() => {
                    if (window.confirm(`Delete “${layerName(l, i)}”? Undo brings it back.`)) run('Delete background layer', { op: 'background.removeLayer', args: { scope: scopeId, index: i } })
                  }}
                >
                  Delete
                </button>
              </li>
            )
          })}
      </ul>
      <fieldset className="bg-layer-fields" disabled={!!layer.locked}>
        <legend className="small">{layerName(layer, k)}</legend>
        <label className="field">
          <span>Name</span>
          <input type="text" maxLength={MAX_LAYER_NAME} value={layer.name ?? ''} placeholder={layerName(undefined, k)} aria-label="Layer name" onChange={(e) => setField(k, 'Rename background layer', { name: e.target.value || ' ' }, `bglayer-name:${scopeId}:${k}`)} />
        </label>
        <AreaFields area={layer.area} onChange={(args, coalesce) => setField(k, args.fullFrame ? 'Background: full frame' : 'Background area', args, coalesce)} />
        <BackgroundRuleFields {...props} rule={layer} set={fieldsSet} />
      </fieldset>
    </div>
  )
}

/** "Split background…": a preset (or the panel layout) makes areas next to each other in one undo step. */
export function SplitMenu({ scopeId, index, disabled, onDone }: { scopeId: string; index: number; disabled?: boolean; onDone: (first: number, error: string | null) => void }): React.JSX.Element {
  return (
    <select
      aria-label="Split background"
      value=""
      disabled={disabled}
      title="Split the background into areas next to each other"
      onChange={(e) => {
        const preset = e.target.value
        if (!preset) return
        onDone(index, bgLayerOp('Split background', { op: 'background.split', args: { scope: scopeId, preset, index } }))
      }}
    >
      <option value="">Split background…</option>
      {SPLIT_PRESETS.map((s) => (
        <option key={s} value={s}>
          {SPLIT_LABELS[s]}
        </option>
      ))}
      <option value="panels">Match panel layout</option>
    </select>
  )
}

/** The area of a layer in percent of the frame (empty = the whole frame). */
function AreaFields({ area, onChange }: { area: BgArea | undefined; onChange: (args: Record<string, unknown>, coalesce?: string) => void }): React.JSX.Element {
  const a = normalizeArea(area) ?? { x: 0, y: 0, w: 1, h: 1 }
  const field = (key: 'x' | 'y' | 'w' | 'h', label: string): React.JSX.Element => (
    <label className="field small">
      <span>{label}</span>
      <input
        type="number"
        min={0}
        max={100}
        step={1}
        aria-label={`Area ${label}`}
        value={Math.round(a[key] * 100)}
        onChange={(e) => {
          const v = Math.max(0, Math.min(100, Number(e.target.value) || 0)) / 100
          const n = { ...a, [key]: v }
          onChange({ areaX: n.x, areaY: n.y, areaW: n.w, areaH: n.h }, `bgarea:${key}`)
        }}
      />
      %
    </label>
  )
  return (
    <div className="row wrap bg-area" title="The part of the frame this layer fills. Drag its handles in the Preview too.">
      <strong className="small">Area: {areaLabel(area && normalizeArea(area))}</strong>
      {field('x', 'X')}
      {field('y', 'Y')}
      {field('w', 'W')}
      {field('h', 'H')}
      <button type="button" disabled={!area} onClick={() => onChange({ fullFrame: true })}>
        Full frame
      </button>
    </div>
  )
}

function BackgroundRuleFields({ project: p, rule, set, compact, saved, onSaved, scopeId, onFiles }: FieldsProps): React.JSX.Element {
  const state = useMediaState(p)
  const kind = kindOf(rule)
  const base = p.render.background ?? '#000000' // design-check-allow: saved-data default background colour
  const media = p.layerMedia ?? []
  const mediaIds = rule.options.flatMap((o) => (o.kind === 'media' ? [o.sourceId] : []))
  const moving = mediaIds.some((id) => state(id).item?.kind !== 'image')
  const problems = mediaIds.map(state)
  const locked = problems.filter((x) => x.problem === 'locked').length
  const missing = problems.filter((x) => x.problem === 'missing').length
  const strict = problems.some((x) => x.strict)
  const firstColor = rule.options.find((o): o is Extract<BgSource, { kind: 'color' }> => o.kind === 'color')?.color ?? base
  const firstMedia = rule.options.find((o) => o.kind === 'media')

  const setKind = (k: Kind): void => {
    if (k === kind) return
    // One colour or file: one item per scene (a video continues across cuts); set-only settings go.
    const { weights: _w, noRepeat: _n, unit: _u, interval: _i, minLength: _m, every: _e, chance: _c, overrides: _o, transition: _t, ...single } = rule
    if (k === 'color') return set({ ...single, pick: 'single', options: [{ kind: 'color', color: firstColor }] })
    if (k === 'media') {
      const known = firstMedia ?? (media[0] ? ({ kind: 'media', sourceId: media[0].id } as BgSource) : undefined)
      if (known) return set({ ...single, pick: 'single', options: [known] })
      return onFiles(false, (ids) => ({ ...single, pick: 'single', options: [{ kind: 'media', sourceId: ids[0] }] }))
    }
    set({ ...rule, pick: 'random', options: rule.options.length > 1 ? rule.options : [...rule.options, { kind: 'color', color: firstColor === '#ffffff' ? '#000000' : '#ffffff' }] }) // design-check-allow: saved-data colours
  }
  const setOption = (i: number, o: BgSource, coalesce?: boolean): void => set({ ...rule, options: rule.options.map((x, j) => (j === i ? o : x)) }, coalesce)
  const removeOption = (i: number): void =>
    set({ ...rule, options: rule.options.filter((_, j) => j !== i), ...(rule.weights ? { weights: rule.weights.filter((_, j) => j !== i) } : {}) })

  const mediaSelect = (value: string, onPick: (id: string) => void, labelText: string): React.JSX.Element => (
    <select aria-label={labelText} value={value} title="A picture, GIF or video of the project’s extra media (shared with overlays)" onChange={(e) => onPick(e.target.value)}>
      {!media.some((m) => m.id === value) && <option value={value}>Missing file</option>}
      {media.map((m) => {
        const s = state(m.id)
        return (
          <option key={m.id} value={m.id}>
            {displayTitle(m)}
            {s.problem ? ` (${s.problem})` : ''}
          </option>
        )
      })}
    </select>
  )

  const optionRow = (o: BgSource, i: number): React.JSX.Element => (
    <div key={i} className="row wrap bg-option">
      <select
        aria-label={`Background ${i + 1}: kind`}
        value={o.kind}
        title="A colour, or a file"
        onChange={(e) => {
          if (e.target.value === 'color') setOption(i, { kind: 'color', color: firstColor })
          else if (media[0]) setOption(i, { kind: 'media', sourceId: media[0].id })
          else onFiles(false, (ids) => ({ ...rule, options: rule.options.map((x, j) => (j === i ? { kind: 'media', sourceId: ids[0] } : x)) }))
        }}
      >
        <option value="color">Colour</option>
        <option value="media">File</option>
      </select>
      {o.kind === 'color' ? (
        <input type="color" aria-label={`Background ${i + 1}: colour`} value={o.color} onChange={(e) => setOption(i, { kind: 'color', color: e.target.value }, true)} />
      ) : (
        mediaSelect(o.sourceId, (id) => setOption(i, { kind: 'media', sourceId: id }), `Background ${i + 1}: file`)
      )}
      {!compact && rule.pick === 'random' && <Weight rule={rule} i={i} onChange={set} />}
      <button type="button" disabled={rule.options.length <= 2} title={rule.options.length <= 2 ? 'A set needs at least two backgrounds' : 'Remove this background from the set'} onClick={() => removeOption(i)}>
        Remove
      </button>
    </div>
  )

  const nested = <K extends 'filter' | 'transition' | 'overlay'>(k: K, title: string, tip: string, fresh: () => NonNullable<BackgroundRule[K]>, body: React.ReactNode): React.JSX.Element => (
    <fieldset className="bg-nested">
      <legend>
        <label title={tip}>
          <input
            type="checkbox"
            checked={!!rule[k]}
            onChange={(e) => {
              const next = { ...rule }
              if (e.target.checked) next[k] = fresh()
              else delete next[k]
              set(next)
            }}
          />{' '}
          {title}
        </label>
      </legend>
      {rule[k] && body}
    </fieldset>
  )

  return (
    <div className="bg-rule">
      <div className="segmented" role="group" aria-label="Background: kind">
        {(
          [
            ['color', 'Colour', 'One colour behind the panels'],
            ['media', 'Picture or video', 'A picture, GIF or video behind the panels'],
            ['set', 'Set', 'Several backgrounds, picked at random or in turn']
          ] as [Kind, string, string][]
        ).map(([k, l, tip]) => (
          <button key={k} type="button" className={kind === k ? 'active' : ''} aria-pressed={kind === k} title={tip} onClick={() => setKind(k)}>
            {l}
          </button>
        ))}
      </div>

      {kind === 'color' && (
        <label className="field">
          <span>Colour</span>
          <input type="color" value={firstColor} title="The background colour" onChange={(e) => set({ ...rule, options: [{ kind: 'color', color: e.target.value }] }, true)} />
        </label>
      )}
      {kind === 'media' && firstMedia?.kind === 'media' && (
        <div className="row wrap">
          {mediaSelect(firstMedia.sourceId, (id) => set({ ...rule, options: [{ kind: 'media', sourceId: id }] }), 'Background file')}
          <button type="button" title="Choose a picture, GIF or video from disk" onClick={() => onFiles(false, (ids) => ({ ...rule, options: [{ kind: 'media', sourceId: ids[0] }] }))}>
            Choose file…
          </button>
        </div>
      )}
      {kind === 'set' && (
        <>
          <div className="segmented" role="group" aria-label="Background set: order">
            {(
              [
                ['random', 'Random', 'Each time a background is picked at random'],
                ['cycle', 'In order', 'The backgrounds take turns, in the order below']
              ] as const
            ).map(([k, l, tip]) => (
              <button key={k} type="button" className={rule.pick === k ? 'active' : ''} aria-pressed={rule.pick === k} title={tip} onClick={() => set({ ...rule, pick: k })}>
                {l}
              </button>
            ))}
          </div>
          {rule.options.map(optionRow)}
          <div className="row wrap">
            <button type="button" title="Add a colour to the set" onClick={() => set({ ...rule, options: [...rule.options, { kind: 'color', color: firstColor }], ...(rule.weights ? { weights: [...rule.weights, 1] } : {}) })}>
              Add colour
            </button>
            <button
              type="button"
              title="Add pictures, GIFs or videos from disk to the set"
              onClick={() =>
                onFiles(true, (ids) => ({
                  ...rule,
                  options: [...rule.options, ...ids.map((id): BgSource => ({ kind: 'media', sourceId: id }))],
                  ...(rule.weights ? { weights: [...rule.weights, ...ids.map(() => 1)] } : {})
                }))
              }
            >
              Add files…
            </button>
          </div>
        </>
      )}

      {locked > 0 && <p className="warning small">{locked === 1 ? 'A background file is' : `${locked} background files are`} locked: unlock its protected folder to preview and export it. Until then the preview shows the base colour.</p>}
      {missing > 0 && <p className="warning small">{missing === 1 ? 'A background file is' : `${missing} background files are`} missing; it shows as the base colour. Use “Relink missing…” to find it.</p>}
      {strict && <p className="hint small">Preview unavailable in strict mode: protected videos and GIFs get no preview copies, so the preview shows the base colour. The export still uses them while unlocked.</p>}

      {!compact && (
        <>
          {kind === 'set' && (
            <>
              <div className="grid2">
                <label className="field" title="How long one picked background lasts">
                  <span>New background</span>
                  <select value={rule.unit ?? 'scene'} onChange={(e) => set({ ...rule, unit: e.target.value === 'scene' ? undefined : (e.target.value as BgUnit) })}>
                    {(Object.keys(UNIT_LABELS) as BgUnit[]).map((u) => (
                      <option key={u} value={u} title={UNIT_LABELS[u][1]}>
                        {UNIT_LABELS[u][0]}
                      </option>
                    ))}
                  </select>
                </label>
                {rule.unit === 'interval' && (
                  <label className="field" title="Seconds of montage time per background">
                    <span>Seconds</span>
                    <input type="number" min={0.5} step={0.5} style={{ width: '5em' }} value={rule.interval ?? BG_INTERVAL} onChange={(e) => set({ ...rule, interval: Math.max(0.1, Number(e.target.value) || BG_INTERVAL) }, true)} />
                  </label>
                )}
                {rule.unit === 'clip' && (
                  <label className="field" title="Clip changes closer together than this keep the same background">
                    <span>Shortest (s)</span>
                    <input type="number" min={0} step={0.5} style={{ width: '5em' }} value={rule.minLength ?? 1} onChange={(e) => set({ ...rule, minLength: Math.max(0, Number(e.target.value) || 0) }, true)} />
                  </label>
                )}
              </div>
              {rule.pick === 'random' && (
                <label className="small" title="Never pick the same background twice in a row">
                  <input type="checkbox" checked={!!rule.noRepeat} onChange={(e) => set({ ...rule, noRepeat: e.target.checked || undefined })} /> No repeats in a row
                </label>
              )}
              <Frequency rule={rule} unit="background" onChange={set} />
            </>
          )}

          {mediaIds.length > 0 && (
            <fieldset className="bg-picture">
              <legend>Pictures and videos</legend>
              <div className="grid2">
                <label className="field">
                  <span>Fit</span>
                  <select value={rule.fit ?? 'fill'} title="How a picture or video that doesn’t match the frame’s shape is fitted" onChange={(e) => set({ ...rule, fit: e.target.value === 'fill' ? undefined : (e.target.value as BgFit) })}>
                    {(Object.keys(FIT_LABELS) as BgFit[]).map((f) => (
                      <option key={f} value={f} title={FIT_LABELS[f][1]}>
                        {FIT_LABELS[f][0]}
                      </option>
                    ))}
                  </select>
                </label>
                {moving && (
                  <label className="field">
                    <span>When it ends</span>
                    <select value={rule.end ?? 'loop'} title="What a video or GIF shorter than its time on screen does at its end" onChange={(e) => set({ ...rule, end: e.target.value === 'loop' ? undefined : (e.target.value as BgEnd) })}>
                      {(Object.keys(END_LABELS) as BgEnd[]).map((f) => (
                        <option key={f} value={f} title={END_LABELS[f][1]}>
                          {END_LABELS[f][0]}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              {(rule.fit ?? 'fill') === 'fill' && (
                <div className="grid2">
                  {(['focusX', 'focusY'] as const).map((k) => (
                    <label key={k} className="field slider" title={k === 'focusX' ? 'Which part stays when the sides are cut off: left (0 %) to right (100 %)' : 'Which part stays when top and bottom are cut off: top (0 %) to bottom (100 %)'}>
                      <span>{k === 'focusX' ? 'Focus across' : 'Focus down'}</span>
                      <input type="range" min={0} max={1} step={0.01} value={rule[k] ?? 0.5} onChange={(e) => set({ ...rule, [k]: Number(e.target.value) }, true)} />
                      <span className="value">{Math.round((rule[k] ?? 0.5) * 100)}%</span>
                    </label>
                  ))}
                </div>
              )}
              {moving && kind === 'media' && (
                <label className="field" title="Seconds into the video where the background starts">
                  <span>Start at (s)</span>
                  <input type="number" min={0} step={0.5} style={{ width: '5em' }} value={rule.in ?? 0} onChange={(e) => set({ ...rule, in: Math.max(0, Number(e.target.value) || 0) || undefined }, true)} />
                </label>
              )}
              {moving && (
                <div className="row wrap">
                  <label className="small" title="Mix the background video’s own sound in (Sound section: Backgrounds strip). Off by default.">
                    <input type="checkbox" checked={!!rule.sound} onChange={(e) => set({ ...rule, sound: e.target.checked || undefined })} /> Play its sound
                  </label>
                  {rule.sound && (
                    <label className="field slider" title="Level of the background sound, before the Backgrounds strip in Sound">
                      <span>Level</span>
                      <input type="range" min={0} max={2} step={0.05} value={rule.gain ?? 1} onChange={(e) => set({ ...rule, gain: Number(e.target.value) }, true)} />
                      <span className="value">{Math.round((rule.gain ?? 1) * 100)}%</span>
                    </label>
                  )}
                </div>
              )}
            </fieldset>
          )}

          <div className="row wrap">
            <label className="small" title="Gaps between panels and letterbox bars around photos show the background. Off: they keep the base colour. Blurred letterbox bars stay blurred.">
              <input type="checkbox" checked={rule.showThrough !== false} onChange={(e) => set({ ...rule, showThrough: e.target.checked ? undefined : false })} /> Show in gaps and bars
            </label>
            {moving && (
              <label className="small" title="The preview stops decoding the background while the panels hide it completely, and picks it up in step when it shows again. The picture is the same; the preview runs lighter.">
                <input type="checkbox" checked={rule.pauseCovered !== false} onChange={(e) => set({ ...rule, pauseCovered: e.target.checked ? undefined : false })} /> Pause while covered
              </label>
            )}
          </div>

          {nested<'filter'>(
            'filter',
            'Filters on the background',
            'Colour filters on the background only; the panels keep their own',
            () => ({ pick: 'single', options: [[{ name: 'colorBoost' }]] }),
            rule.filter && <FilterRuleFields rule={rule.filter} frame onChange={(f: FilterRule, c) => set({ ...rule, filter: f }, c)} saved={saved} onSaved={onSaved} />
          )}
          {(kind === 'set' || rule.unit === 'interval' || rule.unit === 'clip') &&
            nested<'transition'>(
              'transition',
              'Transitions between backgrounds',
              'How one background gives way to the next inside a scene',
              freshTransition,
              rule.transition && <TransitionRuleFields rule={rule.transition} onChange={(t: TransitionRule, c) => set({ ...rule, transition: t }, c)} />
            )}
          {nested<'overlay'>(
            'overlay',
            'Animated presets on the background',
            'Presets drawn on the background, under the panels',
            () => ({ pick: 'single', options: [[{ preset: { kind: 'circles' }, blend: 'screen' }]] }),
            rule.overlay && (
              <OverlayRuleFields value={{ mode: 'override', value: rule.overlay }} bare onChange={(v, c) => v?.mode === 'override' && v.value && set({ ...rule, overlay: v.value as OverlayRule }, c)} />
            )
          )}

          <ItemOverrides project={p} rule={rule} set={set} scopeId={scopeId} mediaSelect={mediaSelect} />
        </>
      )}
    </div>
  )
}

/** Changes to single background items of this scope: skip, own source, own filter, boundary shift (interval units). */
function ItemOverrides({
  project: p,
  rule,
  set,
  scopeId,
  mediaSelect
}: {
  project: Project
  rule: BackgroundRule
  set: (r: BackgroundRule, coalesce?: boolean) => void
  scopeId: string
  mediaSelect: (value: string, onPick: (id: string) => void, label: string) => React.JSX.Element
}): React.JSX.Element | null {
  const fps = p.render.fps || 30
  const a = effectiveArrangement(p)
  const items: { it: BgItem; scene: Scene }[] = []
  const seen = new Set<string>()
  for (const s of a.scenes) for (const it of s.bg ?? []) if (it.scope === scopeId && !seen.has(it.unit)) seen.add(it.unit), items.push({ it, scene: s })
  if (!items.length) return null
  const shown = items.slice(0, 100)
  const put = (unit: string, o: BgItemOverride | null, coalesce?: boolean): void => set(withOverride(rule, unit, o), coalesce)
  const what = (it: BgItem): string => (it.source === null ? 'Base colour' : it.source.kind === 'color' ? it.source.color : (displayTitle(p.layerMedia?.find((m) => m.id === (it.source as { sourceId: string }).sourceId)) || 'File'))
  const unitName = (it: BgItem, s: Scene): string =>
    it.unit.startsWith('i') ? `Interval ${Number(it.unit.slice(1)) + 1}` : it.unit.startsWith('c:') ? `Clip change` : sceneName(p, s)
  return (
    <details className="bg-items">
      <summary title="Change single backgrounds without changing the rule">Single backgrounds ({items.length.toLocaleString()})</summary>
      {items.length > shown.length && <p className="muted small">The first {shown.length} are listed.</p>}
      {shown.map(({ it, scene }) => {
        const o = rule.overrides?.[it.unit] ?? {}
        const src = o.source
        return (
          <div key={it.unit} className="bg-item row wrap">
            <span className="small" title={`From ${formatTime(it.u0 / fps)}`}>
              {unitName(it, scene)} · {formatTime(it.f0 / fps)} · {what(it)}
            </span>
            <label className="small" title="Show the base colour here instead">
              <input type="checkbox" checked={!!o.skip} onChange={(e) => put(it.unit, { ...o, skip: e.target.checked || undefined })} /> Skip
            </label>
            <select
              aria-label="Own background"
              value={!src ? '' : src.kind === 'color' ? 'color' : 'media'}
              title="Use another background here than the rule picks"
              onChange={(e) => {
                const v = e.target.value
                const next = { ...o }
                if (v === 'color') next.source = { kind: 'color', color: '#000000' } // design-check-allow: saved-data default colour
                else if (v === 'media' && p.layerMedia?.[0]) next.source = { kind: 'media', sourceId: p.layerMedia[0].id }
                else delete next.source
                put(it.unit, next)
              }}
            >
              <option value="">As picked</option>
              <option value="color">Own colour</option>
              {!!p.layerMedia?.length && <option value="media">Own file</option>}
            </select>
            {src?.kind === 'color' && <input type="color" aria-label="Own colour" value={src.color} onChange={(e) => put(it.unit, { ...o, source: { kind: 'color', color: e.target.value } }, true)} />}
            {src?.kind === 'media' && mediaSelect(src.sourceId, (id) => put(it.unit, { ...o, source: { kind: 'media', sourceId: id } }), 'Own file')}
            <select
              aria-label="Own filter"
              value={o.filter?.[0]?.name ?? ''}
              title="A filter of its own for this background instead of the rule’s"
              onChange={(e) => {
                const next = { ...o }
                if (e.target.value) next.filter = [{ name: e.target.value as FilterName }]
                else delete next.filter
                put(it.unit, next)
              }}
            >
              <option value="">Rule’s filters</option>
              {FILTERS.map((f) => (
                <option key={f} value={f}>
                  {FILTER_LABELS[f]}
                </option>
              ))}
            </select>
            {it.unit.startsWith('i') && it.unit !== 'i0' && (
              <label className="small" title="Seconds this background starts earlier (negative) or later (less than half an interval)">
                Shift{' '}
                <input
                  type="number"
                  step={0.1}
                  style={{ width: '4.5em' }}
                  value={o.shift ?? 0}
                  onChange={(e) => put(it.unit, { ...o, shift: Number(e.target.value) || undefined }, true)}
                />
              </label>
            )}
          </div>
        )
      })}
    </details>
  )
}
