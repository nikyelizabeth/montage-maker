import { useState } from 'react'
import { FILTER_HELP } from '../../../shared/montage/filters'
import type { Effective, FilterPick, FilterRule, FilterStep, OverlayRule, Scoped, ScopeLevel, ScopeMode, TransitionPick, TransitionRule } from '../../../shared/montage/effects'
import { OVERLAY_PRESETS } from '../../../shared/montage/overlayPresets'
import { effectScopeLabel, MARKER_TEXT, canResetToInherited, scopeMarker } from '../../../shared/scopeLabels'
import { FILTER_LABELS, type FilterName, type FilterPreset, type Transition } from '../../../shared/types'
import { activePreview, useActivePreview } from '../preview/active'
import { EffectSample } from './EffectSample'
import { InfoTip } from './InfoTip'
import { transitionText, TransitionPicker } from './SoundAndTransitions'

const FILTERS = (Object.keys(FILTER_LABELS) as FilterName[]).filter((f) => f !== 'none')

/** Looks offered next to the saved ones. */
export const BUILTIN_LOOKS: { name: string; steps: FilterStep[] }[] = [
  { name: 'Vintage', steps: [{ name: 'sepia', strength: 0.7 }, { name: 'vignette', strength: 0.6 }] },
  { name: 'Punchy', steps: [{ name: 'colorBoost', strength: 0.8 }, { name: 'contrastSharpen', strength: 0.5 }] },
  { name: 'Noir', steps: [{ name: 'bwContrast' }, { name: 'vignette', strength: 0.7 }] },
  { name: 'Warm glow', steps: [{ name: 'warm', strength: 0.8 }, { name: 'colorBoost', strength: 0.4 }] },
  { name: 'Cold glitch', steps: [{ name: 'cool', strength: 0.7 }, { name: 'chromatic', strength: 0.5 }] }
]

export const SOURCE_LABELS: Record<ScopeLevel | 'default', string> = { default: 'Default', project: 'Project', scene: 'Scene', panel: 'Panel', clip: 'Clip' }

const pct = (v: number): string => `${Math.round(v * 100)}%`

export function lookText(steps: FilterStep[]): string {
  const real = steps.filter((s) => s.name !== 'none')
  return real.length ? real.map((s) => `${FILTER_LABELS[s.name]}${(s.strength ?? 1) < 1 ? ` ${pct(s.strength ?? 1)}` : ''}`).join(' + ') : 'None'
}

const ordinal = (n: number): string => (n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`)

function freqText(r: { every?: number; chance?: number }): string {
  const parts: string[] = []
  if ((r.every ?? 1) > 1) parts.push(`every ${ordinal(r.every!)}`)
  if ((r.chance ?? 1) < 1) parts.push(pct(r.chance!))
  return parts.length ? ` · ${parts.join(', ')}` : ''
}

const PICK_WORD: Record<string, string> = { random: 'Random', cycle: 'Cycle' }

export function filterRuleText(s: Scoped<FilterRule> | undefined): string {
  if (!s || s.mode === 'inherit') return 'Inherited'
  if (s.mode === 'off' || !s.value) return 'Off'
  const r = s.value
  const body =
    r.pick === 'single' ? lookText(r.options[0]?.slice(0, 1) ?? []) : r.pick === 'stack' ? lookText(r.options[0] ?? []) : `${PICK_WORD[r.pick]}: ${r.options.map(lookText).join(' / ')}`
  return `${r.append ? '+ ' : ''}${body}${freqText(r)}${r.dynamic && (r.pick === 'random' || r.pick === 'cycle') ? ' · flashing' : ''}`
}

export function transitionRuleText(s: Scoped<TransitionRule> | undefined): string {
  if (!s || s.mode === 'inherit') return 'Inherited'
  if (s.mode === 'off' || !s.value) return 'Hard cut'
  const r = s.value
  const body = r.pick === 'single' ? (r.options[0] ? transitionText(r.options[0]) : 'Hard cut') : `${PICK_WORD[r.pick]}: ${r.options.map(transitionText).join(' / ')}`
  return `${body}${freqText(r)}`
}

export function overlayRuleText(s: Scoped<OverlayRule> | undefined): string {
  if (!s || s.mode === 'inherit') return 'Inherited'
  if (s.mode === 'off' || !s.value) return 'Off'
  const r = s.value
  const name = (o: { preset: { kind: keyof typeof OVERLAY_PRESETS } }[]): string => o.map((l) => OVERLAY_PRESETS[l.preset.kind]?.label ?? l.preset.kind).join(' + ') || 'None'
  const body = r.pick === 'single' ? name(r.options[0]?.slice(0, 1) ?? []) : r.pick === 'stack' ? name(r.options[0] ?? []) : `${PICK_WORD[r.pick]}: ${r.options.map(name).join(' / ')}`
  return `${r.append ? '+ ' : ''}${body}${freqText(r)}`
}

// ---------- Scope header ----------

export interface ScopeCardProps<T> {
  title: string
  help: React.ReactNode
  /** The scope being edited. */
  level: ScopeLevel
  /** This scope's own setting; 'mixed' when the selected clips differ. */
  own: Scoped<T> | undefined | 'mixed'
  /** What applies here, and where it comes from ('mixed' when the selected clips differ). */
  effective: Effective<Scoped<T>> | 'mixed'
  /** What this scope would inherit (its parent's effective setting). */
  inherited?: Effective<Scoped<T>> | 'mixed'
  text: (s: Scoped<T> | undefined) => string
  /** A rule to start from when there's nothing to copy. */
  fresh: () => T
  onChange: (v: Scoped<T> | null, coalesce?: boolean) => void
  children: (rule: T, set: (r: T, coalesce?: boolean) => void) => React.ReactNode
  /** Label of Off (transitions: "Hard cut"). */
  offLabel?: string
  /** Clips selected (clip level), for the scope label. */
  count?: number
}

/**
 * One effect category at one scope: where the setting that applies comes from (a badge), the
 * scope's own mode (Inherit / Override / Off, and Reset to forget its own rule), and the rule
 * editor when it overrides.
 */
export function ScopeCard<T>(props: ScopeCardProps<T>): React.JSX.Element {
  const { title, help, level, own, effective, inherited, text, fresh, onChange, children, offLabel = 'Off', count } = props
  const project = level === 'project'
  const mixed = own === 'mixed'
  const mode: ScopeMode | 'mixed' = mixed ? 'mixed' : (own?.mode ?? (project ? 'off' : 'inherit'))
  const kept = !mixed ? own?.value : undefined
  const src = effective === 'mixed' ? null : effective.source
  const setMode = (m: ScopeMode): void => {
    if (m === 'override') {
      const base = kept ?? (inherited && inherited !== 'mixed' && inherited.value.mode === 'override' ? inherited.value.value : undefined) ?? fresh()
      onChange({ mode: 'override', value: JSON.parse(JSON.stringify(base)) as T })
    } else onChange(kept ? { mode: m, value: kept } : { mode: m })
  }
  const modes: [ScopeMode, string, string][] = [
    ...(project ? [] : ([['inherit', 'Inherit', 'Use what the wider scope sets (shown below). This scope keeps its own rule for later.']] as [ScopeMode, string, string][])),
    ['override', project ? 'On' : 'Override', project ? 'Set the effect for the whole montage' : 'Set this scope’s own rule (starts from what it inherits)'],
    ['off', offLabel, project ? 'No effect unless a scene, panel or clip sets one' : 'Switch the effect off here, whatever wider scopes set']
  ]
  return (
    <fieldset className={`scope-card mode-${mode}`}>
      <legend>
        {title} <InfoTip topic={title}>{help}</InfoTip>
      </legend>
      <div className="scope-head">
        <span className="fx-badge scope-label" title="Which part of the montage this setting changes">
          {effectScopeLabel(level, count)}
        </span>
        <span className={`fx-badge marker-${scopeMarker(level, own)}`} title={MARKER_TEXT[scopeMarker(level, own)]}>
          {MARKER_TEXT[scopeMarker(level, own)]}
        </span>
        <span className={`fx-badge src-${src ?? 'mixed'}`} title={src ? `The setting that applies comes from: ${SOURCE_LABELS[src]}` : 'The selected clips get their settings from different places'}>
          {src ? (src === level ? 'Set here' : `From ${SOURCE_LABELS[src].toLowerCase()}`) : 'Mixed'}
        </span>
        <span className="scope-effective small" title={effective === 'mixed' ? undefined : text(effective.value)}>
          {effective === 'mixed' ? 'Differs between the selected clips' : text(effective.value)}
        </span>
      </div>
      <div className="segmented" role="group" aria-label={`${title}: mode`}>
        {modes.map(([m, label, tip]) => (
          <button key={m} type="button" className={mode === m ? 'active' : ''} aria-pressed={mode === m} title={tip} onClick={() => setMode(m)}>
            {label}
          </button>
        ))}
        {!project && (
          <button
            type="button"
            disabled={!canResetToInherited(level, own)}
            title={own === undefined ? 'Nothing to reset: this scope has no rule of its own' : 'Forget this scope’s own rule and inherit again'}
            onClick={() => onChange(null)}
          >
            Reset to inherited
          </button>
        )}
      </div>
      {mixed && <p className="muted small">The selected clips have different settings. Choosing a mode sets all of them.</p>}
      {mode === 'inherit' && kept !== undefined && <p className="muted small">Its own rule is kept: Override brings it back.</p>}
      {mode === 'override' && own && own !== 'mixed' && own.value !== undefined && children(own.value, (r, coalesce) => onChange({ mode: 'override', value: r }, coalesce))}
    </fieldset>
  )
}

// ---------- Filters ----------

const PICK_LABELS: Record<FilterPick, string> = {
  single: 'One filter',
  stack: 'Several filters in order (one look)',
  random: 'Random pick among looks',
  cycle: 'Looks in turn (cycle)'
}

function StepRow({ step, onChange, onRemove }: { step: FilterStep; onChange: (s: FilterStep, coalesce?: boolean) => void; onRemove?: () => void }): React.JSX.Element {
  const s = step.strength ?? 1
  return (
    <div className="row wrap step-row">
      <select aria-label="Filter" data-testid="filter-step-select" title={FILTER_HELP[step.name]} value={step.name} onChange={(e) => onChange({ ...step, name: e.target.value as FilterName })}>
        {FILTERS.map((f) => (
          <option key={f} value={f} title={FILTER_HELP[f]}>
            {FILTER_LABELS[f]}
          </option>
        ))}
      </select>
      <label className="small" title="How strongly the filter applies: 0% leaves the picture as it is">
        Strength{' '}
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={s}
          title="Strength of this filter, 0–100 %; 0 % leaves the picture as it is"
          onChange={(e) => onChange({ ...step, strength: Number(e.target.value) >= 1 ? undefined : Number(e.target.value) }, true)} />{' '}
        <span className="value">{pct(s)}</span>
      </label>
      {onRemove && (
        <button type="button" className="icon-btn" aria-label="Remove this filter" title="Remove this filter" onClick={onRemove}>
          ✕
        </button>
      )}
    </div>
  )
}

/** Steps of one look, in order, with Add. */
function LookEditor({ steps, onChange, max }: { steps: FilterStep[]; onChange: (s: FilterStep[], coalesce?: boolean) => void; max?: number }): React.JSX.Element {
  return (
    <div className="look-editor">
      {steps.map((st, i) => (
        <StepRow
          key={i}
          step={st}
          onChange={(n, c) => onChange(steps.map((x, j) => (j === i ? n : x)), c)}
          onRemove={steps.length > 1 ? () => onChange(steps.filter((_, j) => j !== i)) : undefined}
        />
      ))}
      {(max ?? Infinity) > steps.length && (
        <button type="button" className="small" title="Add a filter after these (they apply top to bottom)" onClick={() => onChange([...steps, { name: FILTERS[steps.length % FILTERS.length] }])}>
          Add a filter
        </button>
      )}
    </div>
  )
}

/** Picks a look to add or load: a single filter, a built-in look or a saved one. */
function LookChooser({ label, saved, onPick }: { label: string; saved: FilterPreset[]; onPick: (steps: FilterStep[]) => void }): React.JSX.Element {
  return (
    <select
      aria-label={label}
      title="Choose a single filter, a built-in look or one of your saved looks"
      value=""
      onChange={(e) => {
        const v = e.target.value
        if (v.startsWith('f:')) onPick([{ name: v.slice(2) as FilterName }])
        else if (v.startsWith('b:')) onPick(BUILTIN_LOOKS[Number(v.slice(2))].steps.map((s) => ({ ...s })))
        else if (v.startsWith('s:')) {
          const p = saved.find((x) => x.id === v.slice(2))
          if (p) onPick(p.steps.map((s) => ({ ...s })))
        }
      }}
    >
      <option value="">{label}</option>
      <optgroup label="One filter">
        {FILTERS.map((f) => (
          <option key={f} value={`f:${f}`}>
            {FILTER_LABELS[f]}
          </option>
        ))}
      </optgroup>
      <optgroup label="Looks">
        {BUILTIN_LOOKS.map((l, i) => (
          <option key={l.name} value={`b:${i}`}>
            {l.name} ({lookText(l.steps)})
          </option>
        ))}
      </optgroup>
      {saved.length > 0 && (
        <optgroup label="Saved looks">
          {saved.map((p) => (
            <option key={p.id} value={`s:${p.id}`}>
              {p.name} ({lookText(p.steps)})
            </option>
          ))}
        </optgroup>
      )}
    </select>
  )
}

function SaveLook({ steps, saved, onSaved }: { steps: FilterStep[]; saved: FilterPreset[]; onSaved: (list: FilterPreset[]) => void }): React.JSX.Element {
  const [name, setName] = useState('')
  return (
    <span className="row">
      <input
        type="text"
        placeholder="Look name"
        aria-label="Name for this look"
        title="Name for saving these filters as a look you can load in any project; the same name replaces the saved look"
        value={name} onChange={(e) => setName(e.target.value)} style={{ width: '9em' }} />
      <button
        type="button"
        className="small"
        disabled={!name.trim() || !steps.length}
        title={!steps.length ? 'Add a filter first' : !name.trim() ? 'Type a name for the look first' : 'Keep this look (its filters and strengths) for any project'}
        onClick={() => {
          const n = name.trim()
          const others = saved.filter((p) => p.name !== n)
          onSaved([...others, { id: `look-${Date.now().toString(36)}`, name: n, steps: steps.map((s) => ({ ...s })) }])
          setName('')
        }}
      >
        Save look
      </button>
    </span>
  )
}

const nth = (unit: string): string => (unit === 'scene' ? 'scene' : unit === 'interval' ? 'interval' : 'clip')

/** Starts a filter rule: Color boost on every clip. */
export const freshFilter = (): FilterRule => ({ pick: 'single', options: [[{ name: 'colorBoost' }]] })

function convertPick(r: FilterRule, pick: FilterPick): FilterRule {
  const all = r.options.flat()
  const { weights: _w, ...rest } = r
  if (pick === 'single') return { ...rest, pick, options: [r.options[0]?.slice(0, 1) ?? [{ name: 'colorBoost' }]] }
  if (pick === 'stack') return { ...rest, pick, options: [r.pick === 'random' || r.pick === 'cycle' ? all : (r.options[0] ?? [])] }
  // From one look to a pool: each of its filters becomes a look of its own.
  if (r.pick === 'single' || r.pick === 'stack') {
    const looks = (r.pick === 'single' ? (r.options[0] ?? []).slice(0, 1) : (r.options[0] ?? [])).map((s) => [s])
    while (looks.length < 2) looks.push([{ name: FILTERS[(looks.length * 3) % FILTERS.length] }])
    return { ...rest, pick, options: looks }
  }
  return { ...r, pick }
}

/**
 * A filter rule: one filter, an ordered stack (one look), or a random or cycling pick among
 * looks, with strengths, weights, frequency, the unit a pick covers, and optional flashing.
 */
export function FilterRuleFields({
  rule,
  onChange,
  frame,
  canAppend,
  compact,
  saved,
  onSaved
}: {
  rule: FilterRule
  onChange: (r: FilterRule, coalesce?: boolean) => void
  /** Whole-picture filters: one pick per scene, no flashing. */
  frame?: boolean
  canAppend?: boolean
  compact?: boolean
  saved: FilterPreset[]
  onSaved: (list: FilterPreset[]) => void
}): React.JSX.Element {
  const pool = rule.pick === 'random' || rule.pick === 'cycle'
  const unit = frame ? 'scene' : (rule.unit ?? 'clip')
  const setOption = (i: number, steps: FilterStep[], coalesce?: boolean): void => onChange({ ...rule, options: rule.options.map((o, j) => (j === i ? steps : o)) }, coalesce)

  const details = (
    <>
      {pool && !frame && (
        <div className="row wrap">
          <label className="field">
            <span>New pick</span>
            <select
              value={unit}
              title="How often a new look is picked: for each clip, once per scene, or once per time interval"
              onChange={(e) => onChange({ ...rule, unit: e.target.value === 'clip' ? undefined : (e.target.value as 'scene' | 'interval') })}>
              <option value="clip">For every clip</option>
              <option value="scene">Once per scene (its clips share it)</option>
              <option value="interval">Every few seconds (clips starting in the same interval share it)</option>
            </select>
          </label>
          {unit === 'interval' && (
            <label className="field">
              <span>Interval (s)</span>
              <input
                type="number"
                min={0.5}
                step={0.5}
                style={{ width: '5em' }}
                value={rule.interval ?? 4}
                title="Seconds per interval (0.5 or more); clips starting within the same interval share one look"
                onChange={(e) => onChange({ ...rule, interval: Math.max(0.1, Number(e.target.value) || 4) }, true)} />
            </label>
          )}
        </div>
      )}
      {rule.pick === 'random' && rule.options.length > 1 && (
        <label className="check" title="A random pick never repeats the look just used">
          <input type="checkbox" checked={!!rule.noRepeat} onChange={(e) => onChange({ ...rule, noRepeat: e.target.checked || undefined })} /> Never the same look twice in a row
        </label>
      )}
      {canAppend && (
        <label className="check" title="Append: these filters apply after the inherited ones. Replace: only these apply.">
          <input type="checkbox" checked={!!rule.append} onChange={(e) => onChange({ ...rule, append: e.target.checked || undefined })} /> Add after the inherited filters (instead of replacing them)
        </label>
      )}
      {pool && !frame && rule.options.length > 1 && <Flashing rule={rule} onChange={onChange} />}
    </>
  )

  return (
    <div className="filter-rule">
      <label className="field">
        <span>Kind</span>
        <select
          value={rule.pick}
          title="One filter, several filters applied together, or a pool of looks picked at random or in turn"
          onChange={(e) => onChange(convertPick(rule, e.target.value as FilterPick))}
        >
          {(Object.keys(PICK_LABELS) as FilterPick[]).map((p) => (
            <option key={p} value={p}>
              {PICK_LABELS[p]}
            </option>
          ))}
        </select>
      </label>
      {rule.pick === 'single' && (
        <div className="row wrap">
          <StepRow step={rule.options[0]?.[0] ?? { name: 'colorBoost' }} onChange={(s, c) => setOption(0, [s], c)} />
          <EffectSample sample={{ kind: 'filter', steps: rule.options[0]?.slice(0, 1) ?? [] }} />
        </div>
      )}
      {rule.pick === 'stack' && (
        <>
          <p className="hint small">All of these apply to every clip, top to bottom.</p>
          <LookEditor steps={rule.options[0] ?? []} onChange={(s, c) => setOption(0, s, c)} />
          <div className="row wrap">
            <LookChooser label="Load a look…" saved={saved} onPick={(s) => setOption(0, s)} />
            <SaveLook steps={rule.options[0] ?? []} saved={saved} onSaved={onSaved} />
            <EffectSample sample={{ kind: 'filter', steps: rule.options[0] ?? [] }} />
          </div>
        </>
      )}
      {pool && (
        <>
          <p className="hint small">
            {rule.pick === 'random' ? 'Each new pick takes one of these looks' : 'The looks take turns in this order'}; a look can be several filters applied together.
          </p>
          <ol className="look-pool">
            {rule.options.map((o, i) => (
              <li key={i}>
                <LookEditor steps={o} onChange={(s, c) => setOption(i, s, c)} />
                <div className="row wrap">
                  {rule.pick === 'random' && (compact ? null : <Weight rule={rule} i={i} onChange={onChange} />)}
                  <EffectSample sample={{ kind: 'filter', steps: o }} />
                  {rule.options.length > 1 && (
                    <button
                      type="button"
                      className="small"
                      title="Remove this look from the pool"
                      onClick={() => onChange({ ...rule, options: rule.options.filter((_, j) => j !== i), ...(rule.weights ? { weights: rule.weights.filter((_, j) => j !== i) } : {}) })}
                    >
                      Remove look
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ol>
          <LookChooser
            label="Add a look…"
            saved={saved}
            onPick={(s) => onChange({ ...rule, options: [...rule.options, s], ...(rule.weights ? { weights: [...rule.weights, 1] } : {}) })}
          />
        </>
      )}
      <Frequency rule={rule} unit={frame ? 'scene' : nth(unit)} onChange={onChange} />
      {compact ? (
        <details className="more-details">
          <summary>More: weights, repeats{canAppend ? ', append' : ''}{pool && !frame ? ', flashing' : ''}</summary>
          {rule.pick === 'random' && (
            <div className="weights">
              {rule.options.map((o, i) => (
                <div key={i} className="row">
                  <span className="small">{lookText(o)}</span> <Weight rule={rule} i={i} onChange={onChange} />
                </div>
              ))}
            </div>
          )}
          {details}
        </details>
      ) : (
        details
      )}
      {(rule.pick === 'random' || (rule.every ?? 1) > 1 || (rule.chance ?? 1) < 1) && (
        <p className="hint small">
          “Every Nth” and “Chance” decide how often a filter is applied at all; weights only decide which look a random pick prefers, so proportions are approximate. Picks are
          saved: playing, saving and exporting never change them; use Reshuffle for new ones.
        </p>
      )}
    </div>
  )
}

export function Weight<R extends { weights?: number[]; options: unknown[] }>({ rule, i, onChange }: { rule: R; i: number; onChange: (r: R, coalesce?: boolean) => void }): React.JSX.Element {
  return (
    <label className="small" title="Relative weight: a look with weight 2 is picked about twice as often as one with weight 1">
      Weight{' '}
      <input
        type="number"
        min={0}
        step={0.5}
        style={{ width: '4em' }}
        value={rule.weights?.[i] ?? 1}
        onChange={(e) => {
          const v = Math.max(0, Number(e.target.value) || 0)
          onChange({ ...rule, weights: rule.options.map((_, j) => (j === i ? v : (rule.weights?.[j] ?? 1))) }, true)
        }}
      />
    </label>
  )
}

export function Frequency<R extends { every?: number; chance?: number }>({ rule, unit, onChange }: { rule: R; unit: string; onChange: (r: R, coalesce?: boolean) => void }): React.JSX.Element {
  return (
    <div className="grid2">
      <label className="field" title={`1: every ${unit}. 3: every third ${unit} (the others get none).`}>
        <span>On every Nth {unit}</span>
        <input type="number" min={1} step={1} style={{ width: '4em' }} value={rule.every ?? 1} onChange={(e) => onChange({ ...rule, every: Math.max(1, Math.round(Number(e.target.value) || 1)) }, true)} />
      </label>
      <label className="field slider" title={`Chance that a ${unit} gets the effect at all`}>
        <span>Chance</span>
        <input type="range" min={0} max={1} step={0.05} value={rule.chance ?? 1} onChange={(e) => onChange({ ...rule, chance: Number(e.target.value) < 1 ? Number(e.target.value) : undefined }, true)} />
        <span className="value">{pct(rule.chance ?? 1)}</span>
      </label>
    </div>
  )
}

/** Rapid flashing: off by default, clearly labelled, and only previewed when asked. */
function Flashing({ rule, onChange }: { rule: FilterRule; onChange: (r: FilterRule, coalesce?: boolean) => void }): React.JSX.Element {
  const engine = useActivePreview()
  const [previewing, setPreviewing] = useState(() => !!activePreview()?.isFlashing)
  const on = !!rule.dynamic
  return (
    <div className="flashing">
      <label className="check warn-text" title="Switches between the looks in the pool many times while each clip plays, in the export. Off by default.">
        <input type="checkbox" checked={on} onChange={(e) => onChange({ ...rule, dynamic: e.target.checked ? { every: 0.25 } : undefined })} /> Rapid flashing: change the look
        while each clip plays
      </label>
      {on && (
        <>
          <p className="warn-text small">This flashes. It can be uncomfortable to watch and may affect people with photosensitive epilepsy.</p>
          <label className="field">
            <span>Change every</span>
            <select
              value={String(rule.dynamic?.every ?? 0.25)}
              title="How often the look changes while a clip plays; shorter flashes faster"
              onChange={(e) => onChange({ ...rule, dynamic: { every: Number(e.target.value) } })}>
              <option value="0">Frame (fastest)</option>
              {[0.1, 0.25, 0.5, 1, 2].map((s) => (
                <option key={s} value={String(s)}>
                  {s} s
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={!engine}
            aria-pressed={previewing}
            title={
              engine
                ? "The preview shows each clip's first look until you turn this on; the export always flashes."
                : 'Open the preview to see the flashing there; the export always flashes'
            }
            onClick={() => {
              const next = !previewing
              activePreview()?.setFlashing(next)
              setPreviewing(next)
            }}
          >
            {previewing ? 'Stop flashing in the preview' : 'Show flashing in the preview'}
          </button>
        </>
      )}
    </div>
  )
}

// ---------- Transitions ----------

const TX_PICK_LABELS: Record<TransitionPick, string> = { single: 'One transition', random: 'Random pick among transitions', cycle: 'Transitions in turn (cycle)' }

export const freshTransition = (): TransitionRule => ({ pick: 'single', options: [{ kind: 'dissolve', duration: 0.5 }] })

/** A transition rule: one transition, or a random or cycling pool with weights and frequency. */
export function TransitionRuleFields({
  rule,
  onChange,
  unit = 'clip',
  compact
}: {
  rule: TransitionRule
  onChange: (r: TransitionRule, coalesce?: boolean) => void
  /** What a boundary leads into. */
  unit?: 'clip' | 'scene'
  compact?: boolean
}): React.JSX.Element {
  const pool = rule.pick !== 'single'
  const set = (i: number, t: Transition, coalesce?: boolean): void => onChange({ ...rule, options: rule.options.map((o, j) => (j === i ? t : o)) }, coalesce)
  const weights = rule.pick === 'random' && (
    <div className="weights">
      {rule.options.map((t, i) => (
        <div key={i} className="row">
          <span className="small">{transitionText(t)}</span> <Weight rule={rule} i={i} onChange={onChange} />
        </div>
      ))}
    </div>
  )
  return (
    <div className="transition-rule">
      <label className="field">
        <span>Kind</span>
        <select
          value={rule.pick}
          title="One transition everywhere, or a pool of transitions picked at random or in turn"
          onChange={(e) => {
            const pick = e.target.value as TransitionPick
            const { weights: _w, ...rest } = rule
            const options = pick === 'single' ? rule.options.slice(0, 1) : rule.options.length > 1 ? rule.options : [...rule.options, { kind: 'fade' as const, duration: 0.5, color: '#000000' /* design-check-allow: fade colour saved in project data */ }]
            onChange({ ...rest, pick, options })
          }}
        >
          {(Object.keys(TX_PICK_LABELS) as TransitionPick[]).map((p) => (
            <option key={p} value={p}>
              {TX_PICK_LABELS[p]}
            </option>
          ))}
        </select>
      </label>
      <ol className={pool ? 'tx-pool' : 'tx-one'}>
        {(pool ? rule.options : rule.options.slice(0, 1)).map((t, i) => (
          <li key={i}>
            <TransitionPicker label={pool ? `Transition ${i + 1}` : 'Transition'} value={t} onChange={(n, c) => n && set(i, n, c)} />
            <div className="row wrap">
              <EffectSample sample={{ kind: 'transition', t }} />
              {pool && rule.options.length > 1 && (
                <button
                  type="button"
                  className="small"
                  title="Remove this transition from the pool"
                  onClick={() => onChange({ ...rule, options: rule.options.filter((_, j) => j !== i), ...(rule.weights ? { weights: rule.weights.filter((_, j) => j !== i) } : {}) })}
                >
                  Remove
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
      {pool && (
        <button
          type="button"
          className="small"
          title="Add another transition to the pool"
          onClick={() => onChange({ ...rule, options: [...rule.options, { kind: 'spiral', duration: 0.6 }], ...(rule.weights ? { weights: [...rule.weights, 1] } : {}) })}
        >
          Add a transition
        </button>
      )}
      <Frequency rule={rule} unit={unit === 'scene' ? 'scene change' : 'clip change'} onChange={onChange} />
      {compact ? (
        (rule.pick === 'random' || rule.options.length > 1) && (
          <details className="more-details">
            <summary>More: weights, repeats</summary>
            {weights}
            {rule.pick === 'random' && (
              <label className="check" title="A random pick never repeats the transition just used">
                <input type="checkbox" checked={!!rule.noRepeat} onChange={(e) => onChange({ ...rule, noRepeat: e.target.checked || undefined })} /> Never the same transition twice in a row
              </label>
            )}
          </details>
        )
      ) : (
        <>
          {weights}
          {rule.pick === 'random' && (
            <label className="check" title="A random pick never repeats the transition just used">
              <input type="checkbox" checked={!!rule.noRepeat} onChange={(e) => onChange({ ...rule, noRepeat: e.target.checked || undefined })} /> Never the same transition twice in a row
            </label>
          )}
        </>
      )}
      <p className="hint small">
        Where no transition is picked, the change is a hard cut. “Every Nth” and “Chance” decide how often there is a transition; weights only decide which one a random pick
        prefers (approximate proportions). A transition longer than its clips allow plays as a cut.
      </p>
    </div>
  )
}
