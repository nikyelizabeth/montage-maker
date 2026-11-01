import type { OverlayRule, Scoped } from '../../../shared/montage/effects'
import type { BlendMode, OverlayLook, OverlayPresetKind } from '../../../shared/montage/model'
import { OVERLAY_PRESETS, PRESET_KINDS } from '../../../shared/montage/overlayPresets'
import { EffectSample } from './EffectSample'

export const BLEND_LABELS: Record<BlendMode, string> = { normal: 'Normal', screen: 'Screen (lighten)', multiply: 'Multiply (darken)', add: 'Add (glow)', overlay: 'Overlay (contrast)' }

type Mode = 'off' | 'single' | 'stack' | 'random' | 'cycle'

const MODE_LABELS: Record<Mode, string> = {
  off: 'None',
  single: 'One preset',
  stack: 'Layered (all of them, bottom first)',
  random: 'Random pick',
  cycle: 'Cycle in order'
}

const lookOf = (kind: OverlayPresetKind): OverlayLook => {
  const blend = OVERLAY_PRESETS[kind].blend
  return { preset: { kind }, ...(blend !== 'normal' ? { blend } : {}) }
}

/** The presets of a rule as one list (each random/cycle option is one preset). */
function looksOf(rule: OverlayRule | undefined): OverlayLook[] {
  if (!rule) return []
  return rule.pick === 'random' || rule.pick === 'cycle' ? rule.options.map((o) => o[0]).filter(Boolean) : (rule.options[0] ?? [])
}

function ruleOf(mode: Exclude<Mode, 'off'>, looks: OverlayLook[], prev: OverlayRule | undefined): OverlayRule {
  const keep: Partial<OverlayRule> = { every: prev?.every, chance: prev?.chance, unit: prev?.unit, noRepeat: prev?.noRepeat, append: prev?.append }
  for (const k of Object.keys(keep) as (keyof OverlayRule)[]) if (keep[k] === undefined) delete keep[k]
  if (mode === 'random' || mode === 'cycle') {
    const weights = mode === 'random' && prev?.weights ? looks.map((_, i) => prev.weights?.[i] ?? 1) : undefined
    return { ...keep, pick: mode, options: looks.map((l) => [l]), ...(weights ? { weights } : {}) }
  }
  return { ...keep, pick: mode, options: [mode === 'single' ? looks.slice(0, 1) : looks] }
}

/**
 * An overlay rule: presets repeated inside every panel, one appearance per clip. Off, one preset,
 * a layered combination, or a random or cycling pick with weights and frequency.
 */
export function OverlayRuleFields({
  value,
  onChange,
  inheritLabel,
  bare,
  canAppend
}: {
  value: Scoped<OverlayRule> | undefined
  onChange: (v: Scoped<OverlayRule> | null, coalesce?: boolean) => void
  inheritLabel?: string
  /** Inside a scope card, which sets Inherit and Off itself: only the kinds of rule are offered. */
  bare?: boolean
  canAppend?: boolean
}): React.JSX.Element {
  const rule = value?.mode === 'override' ? value.value : undefined
  const mode: Mode | 'inherit' = !value || value.mode === 'inherit' ? 'inherit' : value.mode === 'off' || !rule ? 'off' : (rule.pick as Mode)
  const looks = looksOf(rule)
  const picks = mode === 'random' || mode === 'cycle'
  const set = (r: OverlayRule, coalesce?: boolean): void => onChange({ mode: 'override', value: r }, coalesce)
  const setLooks = (next: OverlayLook[], weights?: number[]): void => {
    if (mode === 'off' || mode === 'inherit') return
    const r = ruleOf(mode, next, rule)
    if (weights && r.pick === 'random') r.weights = weights
    set(r)
  }

  return (
    <div className="overlay-rule">
      <label className="field">
        <span>Presets</span>
        <select
          value={mode}
          title="Animated presets drawn inside each panel over its clips: none, one, several layered, or picked at random or in turn"
          onChange={(e) => {
            const m = e.target.value as Mode | 'inherit'
            if (m === 'inherit') onChange(null)
            else if (m === 'off') onChange({ mode: 'off' })
            else set(ruleOf(m, looks.length ? looks : [lookOf('circles')], rule))
          }}
        >
          {inheritLabel && <option value="inherit">{inheritLabel}</option>}
          {(Object.keys(MODE_LABELS) as Mode[]).filter((m) => !bare || m !== 'off').map((m) => (
            <option key={m} value={m}>
              {MODE_LABELS[m]}
            </option>
          ))}
        </select>
      </label>
      {rule && (
        <>
          <ul className="overlay-looks">
            {(mode === 'single' ? looks.slice(0, 1) : looks).map((l, i) => (
              <li key={i} className="row wrap">
                <select
                  aria-label="Preset"
                  title={OVERLAY_PRESETS[l.preset.kind].help}
                  value={l.preset.kind}
                  onChange={(e) => setLooks(looks.map((x, j) => (j === i ? { ...lookOf(e.target.value as OverlayPresetKind), opacity: x.opacity } : x)), rule.weights)}
                >
                  {PRESET_KINDS.map((k) => (
                    <option key={k} value={k} title={OVERLAY_PRESETS[k].help}>
                      {OVERLAY_PRESETS[k].label}
                    </option>
                  ))}
                </select>
                <select aria-label="Blend" title="How the preset mixes with the clip under it; Normal simply covers it" value={l.blend ?? 'normal'} onChange={(e) => setLooks(looks.map((x, j) => (j === i ? { ...x, blend: e.target.value === 'normal' ? undefined : (e.target.value as BlendMode) } : x)), rule.weights)}>
                  {(Object.keys(BLEND_LABELS) as BlendMode[]).map((b) => (
                    <option key={b} value={b}>
                      {BLEND_LABELS[b]}
                    </option>
                  ))}
                </select>
                <label className="small" title="How strong or busy the preset is, 0–100 % of its own strength">
                  Intensity{' '}
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={l.preset.intensity ?? 0.5}
                    onChange={(e) => setLooks(looks.map((x, j) => (j === i ? { ...x, preset: { ...x.preset, intensity: Number(e.target.value) } } : x)), rule.weights)}
                  />
                </label>
                {mode === 'random' && (
                  <label className="small" title="Relative weight: a preset with weight 2 is picked about twice as often as one with weight 1">
                    Weight{' '}
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      style={{ width: '4em' }}
                      value={rule.weights?.[i] ?? 1}
                      onChange={(e) => {
                        const v = Math.max(0, Number(e.target.value) || 0)
                        set({ ...rule, weights: looks.map((_, j) => (j === i ? v : (rule.weights?.[j] ?? 1))) }, true)
                      }}
                    />
                  </label>
                )}
                {looks.length > 1 && mode !== 'single' && (
                  <button
                    className="icon-btn"
                    aria-label="Remove this preset"
                    title="Remove this preset from the list"
                    onClick={() =>
                      setLooks(
                        looks.filter((_, j) => j !== i),
                        rule.weights?.filter((_, j) => j !== i)
                      )
                    }
                  >
                    ✕
                  </button>
                )}
              </li>
            ))}
          </ul>
          <div className="row wrap">
            {mode !== 'single' && (
              <button
                title={mode === 'stack' ? 'Add another preset drawn on top of these' : 'Add another preset to choose from'}
                onClick={() => setLooks([...looks, lookOf(PRESET_KINDS[looks.length % PRESET_KINDS.length])], rule.weights ? [...rule.weights, 1] : undefined)}
              >
                Add a preset
              </button>
            )}
            <EffectSample sample={{ kind: 'overlay', looks: mode === 'single' ? looks.slice(0, 1) : picks ? looks.slice(0, 1) : looks }} label={picks ? 'Sample (first preset)' : 'Sample'} />
          </div>
          <div className="grid2">
            <label className="field" title="1: every clip. 3: every third clip of each panel (the others get none).">
              <span>On every Nth clip</span>
              <input type="number" min={1} step={1} value={rule.every ?? 1} onChange={(e) => set({ ...rule, every: Math.max(1, Math.round(Number(e.target.value) || 1)) }, true)} />
            </label>
            <label className="field slider" title="Chance that a clip gets an overlay at all">
              <span>Chance</span>
              <input type="range" min={0} max={1} step={0.05} value={rule.chance ?? 1} onChange={(e) => set({ ...rule, chance: Number(e.target.value) < 1 ? Number(e.target.value) : undefined }, true)} />
              <span className="value">{Math.round((rule.chance ?? 1) * 100)}%</span>
            </label>
          </div>
          {picks && (
            <label className="field">
              <span>New pick</span>
              <select value={rule.unit ?? 'clip'} title="How often a new preset is picked: for each clip, or once per scene" onChange={(e) => set({ ...rule, unit: e.target.value === 'scene' ? 'scene' : undefined })}>
                <option value="clip">For every clip</option>
                <option value="scene">Once per scene (all its clips share it)</option>
              </select>
            </label>
          )}
          {mode === 'random' && (
            <label className="check" title="A random pick never repeats the preset just used">
              <input type="checkbox" checked={!!rule.noRepeat} onChange={(e) => set({ ...rule, noRepeat: e.target.checked || undefined })} /> Never the same preset twice in a row
            </label>
          )}
          {(inheritLabel || canAppend) && (
            <label className="check" title="On: these presets are drawn as well as the inherited ones. Off: only these are drawn.">
              <input type="checkbox" checked={!!rule.append} onChange={(e) => set({ ...rule, append: e.target.checked || undefined })} /> Add to the inherited overlays (instead of
              replacing them)
            </label>
          )}
          <p className="hint">
            Each preset's animation loops by itself for as long as its clip shows. “Every Nth clip” and “Chance” decide how often an overlay appears; weights only decide which
            preset a random pick prefers, so the proportions are approximate.
          </p>
        </>
      )}
    </div>
  )
}
