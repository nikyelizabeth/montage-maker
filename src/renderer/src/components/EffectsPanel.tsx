import { useEffect, useRef, useState } from 'react'
import { usePanelUiRequest } from '../store/panelMenu'
import { onFocusBackground } from '../store/backgrounds'
import {
  effectiveAt,
  linkedPanels,
  projectEffects,
  putScope,
  setPanelLink,
  usesPicks,
  type EffectCategory,
  type EffectScopes,
  type FilterRule,
  type OverlayRule,
  type ReshuffleScope,
  type Scoped,
  type TransitionRule
} from '../../../shared/montage/effects'
import type { Arrangement, Scene, ScenePanel } from '../../../shared/montage/model'
import { sceneAt } from '../../../shared/montage/resolve'
import { insertedLabel } from '../../../shared/montage/scenes'
import type { FilterPreset, Project } from '../../../shared/types'
import { usePreviewState } from '../preview/active'
import * as store from '../store/project'
import { useSelection } from '../store/selection'
import { filterRuleText, FilterRuleFields, freshFilter, freshTransition, overlayRuleText, ScopeCard, transitionRuleText, TransitionRuleFields } from './EffectRules'
import { BACKGROUND_HELP, BackgroundCard } from './BackgroundFields'
import { OverlayRuleFields } from './OverlayRuleFields'
import { EffectPalette } from './EffectPalette'

type Level = 'project' | 'scene' | 'panel'

export const CATEGORY_TITLES: Record<EffectCategory, string> = {
  filter: 'Filters on clips',
  frame: 'Filter on the whole picture',
  transition: 'Transitions between clips',
  sceneTransition: 'Transitions between scenes',
  overlay: 'Overlays inside panels',
  background: 'Background'
}

export const CATEGORY_HELP: Record<EffectCategory, React.ReactNode> = {
  filter: (
    <>
      <p>Colour filters on the photos and videos inside the panels. Overlays and texts are drawn afterwards, so they keep their colours.</p>
      <p>Set them for the whole montage, a scene, a panel in one scene, or single clips (Clips section). The narrowest setting wins; Append adds to what a wider scope sets.</p>
    </>
  ),
  frame: (
    <p>
      Filters on the whole composed picture of a scene: panels, gaps and backgrounds together. They apply before overlays and texts, so those are not affected. One pick per scene.
    </p>
  ),
  transition: (
    <p>
      How one clip gives way to the next inside a panel. Each change belongs to the incoming clip, so a clip’s own “transition in” and a rule never conflict: the clip’s own wins.
      Nothing moves in time.
    </p>
  ),
  sceneTransition: <p>How one scene (the whole picture) gives way to the next. Each change belongs to the incoming scene.</p>,
  overlay: (
    <>
      <p>Animated presets drawn again inside each panel, once per clip, so they follow the clip’s panel.</p>
      <p>Overlays drawn once over the whole frame are layers (Overlays section); a clip can’t switch those off, only mask them (Clips → Overlays).</p>
    </>
  ),
  background: BACKGROUND_HELP
}

interface CardOpts {
  level: Level
  own: Scoped<unknown> | undefined
  scene?: Scene
  panel?: ScenePanel
  onChange: (cat: EffectCategory, v: Scoped<unknown> | null, coalesce?: boolean) => void
  saved: FilterPreset[]
  onSaved: (list: FilterPreset[]) => void
  compact?: boolean
}

/** The card for one category at one scope (shared by the montage, scene and panel scopes). */
export function categoryCard(p: Project, cat: EffectCategory, o: CardOpts): React.JSX.Element {
  const r = p.render
  const effective = effectiveAt<unknown>(r, cat, o.scene, o.panel)
  const inherited = o.level === 'project' ? undefined : o.level === 'scene' ? effectiveAt<unknown>(r, cat) : effectiveAt<unknown>(r, cat, o.scene)
  const common = {
    key: cat,
    title: CATEGORY_TITLES[cat],
    help: CATEGORY_HELP[cat],
    level: o.level
  }
  if (cat === 'background')
    return <BackgroundCard key={cat} project={p} level={o.level === 'project' ? 'project' : 'scene'} scene={o.scene} compact={o.compact} saved={o.saved} onSaved={o.onSaved} />
  if (cat === 'filter' || cat === 'frame')
    return (
      <ScopeCard<FilterRule>
        {...common}
        own={o.own as Scoped<FilterRule> | undefined}
        effective={effective as never}
        inherited={inherited as never}
        text={filterRuleText}
        fresh={freshFilter}
        onChange={(v, c) => o.onChange(cat, v as Scoped<unknown> | null, c)}
      >
        {(rule, set) => <FilterRuleFields rule={rule} onChange={set} frame={cat === 'frame'} canAppend={o.level !== 'project'} compact={o.compact} saved={o.saved} onSaved={o.onSaved} />}
      </ScopeCard>
    )
  if (cat === 'overlay')
    return (
      <ScopeCard<OverlayRule>
        {...common}
        own={o.own as Scoped<OverlayRule> | undefined}
        effective={effective as never}
        inherited={inherited as never}
        text={overlayRuleText}
        fresh={() => ({ pick: 'single', options: [[{ preset: { kind: 'circles' }, blend: 'screen' }]] })}
        onChange={(v, c) => o.onChange(cat, v as Scoped<unknown> | null, c)}
      >
        {(rule, set) => (
          <OverlayRuleFields value={{ mode: 'override', value: rule }} bare canAppend={o.level !== 'project'} onChange={(v, c) => v?.mode === 'override' && v.value && set(v.value, c)} />
        )}
      </ScopeCard>
    )
  return (
    <ScopeCard<TransitionRule>
      {...common}
      own={o.own as Scoped<TransitionRule> | undefined}
      effective={effective as never}
      inherited={inherited as never}
      text={transitionRuleText}
      fresh={freshTransition}
      offLabel="Hard cut"
      onChange={(v, c) => o.onChange(cat, v as Scoped<unknown> | null, c)}
    >
      {(rule, set) => <TransitionRuleFields rule={rule} onChange={set} unit={cat === 'sceneTransition' ? 'scene' : 'clip'} compact={o.compact} />}
    </ScopeCard>
  )
}

const sceneLabel = (a: Arrangement, s: Scene): string => {
  let n = 0
  for (const x of a.scenes) {
    if (!x.card) n++
    if (x === s) return s.card ? insertedLabel(s) : `Scene ${n}`
  }
  return 'Scene'
}

function reshuffleButton(scope: ReshuffleScope, label: string, p: Project): React.JSX.Element {
  return (
    <button
      type="button"
      disabled={!usesPicks(p)}
      title={
        usesPicks(p)
          ? 'New random and cycling choices here. Fixed settings stay; Undo brings the old choices back.'
          : 'Only needed when a filter or transition setting picks at random or cycles through several choices'
      }
      onClick={() => store.reshuffleEffects(scope, `Reshuffle effects (${label})`)}
    >
      Reshuffle {label}
    </button>
  )
}

/**
 * Effects for the whole montage, a scene, or a panel within one scene. `compact` (Quick mode)
 * shows the montage scope only, with details folded away.
 */
export function EffectsPanel({ project: p, compact, saved, onSaved }: { project: Project; compact?: boolean; saved: FilterPreset[]; onSaved: (list: FilterPreset[]) => void }): React.JSX.Element {
  const [level, setLevel] = useState<Level>('project')
  // The timeline's Backgrounds band opens the card of an item's scope here.
  const [focus, setFocus] = useState<{ scene: string; panel?: string } | null>(null)
  // A panel's right-click menu ("Filter / effect…") opens this panel's scope.
  const panelReq = usePanelUiRequest()
  // The section may open because of the request itself, so a request from the last few seconds counts on mount.
  const seenReq = useRef(0)
  useEffect(() => {
    if (!panelReq || panelReq.n === seenReq.current) return
    seenReq.current = panelReq.n
    if (panelReq.kind !== 'effects' || compact || Date.now() - panelReq.at > 3000) return
    setLevel('panel')
    setFocus({ scene: panelReq.scene, panel: panelReq.panel })
  }, [panelReq, compact])
  useEffect(
    () =>
      onFocusBackground((t) => {
        if (t.level === 'project' || compact) return setLevel('project')
        setLevel('scene')
        setFocus({ scene: t.scene })
      }),
    [compact]
  )
  const multi = p.arrangement.scenes.length > 1
  const projectCats: EffectCategory[] = compact
    ? ['background', 'filter', 'transition', ...(multi ? (['sceneTransition'] as const) : [])]
    : ['background', 'filter', 'frame', 'transition', ...(multi ? (['sceneTransition'] as const) : []), 'overlay']
  const own = projectEffects(p.render)
  const onProject = (cat: EffectCategory, v: Scoped<unknown> | null, coalesce?: boolean): void =>
    store.edit(
      `${CATEGORY_TITLES[cat]} (montage)`,
      (d) => {
        putScope(d.render as { effects?: EffectScopes }, cat, (v ?? { mode: 'off' }) as EffectScopes[typeof cat])
      },
      coalesce ? { coalesce: `fx:project:${cat}` } : {}
    )

  return (
    <div className="effects-panel">
      {!compact && (
        <div className="segmented scope-bar" role="group" aria-label="Scope">
          {(
            [
              ['project', 'Whole montage', 'Defaults for every scene, panel and clip'],
              ['scene', 'Scene', 'Overrides for one scene'],
              ['panel', 'Panel in a scene', 'Overrides for one panel in one scene (or panels linked across scenes)']
            ] as [Level, string, string][]
          ).map(([l, label, tip]) => (
            <button key={l} type="button" className={level === l ? 'active' : ''} aria-pressed={level === l} title={tip} onClick={() => setLevel(l)}>
              {label}
            </button>
          ))}
        </div>
      )}
      {!compact && <EffectPalette />}
      {level === 'project' || compact ? (
        <>
          {projectCats.map((cat) => categoryCard(p, cat, { level: 'project', own: own[cat] as Scoped<unknown>, onChange: onProject, saved, onSaved, compact }))}
          {!compact && reshuffleButton({ kind: 'project' }, 'everywhere', p)}
          {compact && <p className="hint small">Scenes, panels and single clips can override these in Advanced mode.</p>}
        </>
      ) : (
        <SceneScopes project={p} level={level} saved={saved} onSaved={onSaved} focus={focus} />
      )}
    </div>
  )
}

function SceneScopes({
  project: p,
  level,
  saved,
  onSaved,
  focus
}: {
  project: Project
  level: 'scene' | 'panel'
  saved: FilterPreset[]
  onSaved: (list: FilterPreset[]) => void
  focus?: { scene: string; panel?: string } | null
}): React.JSX.Element {
  const a = p.arrangement
  const preview = usePreviewState()
  const selection = useSelection()
  const [pickedScene, setPickedScene] = useState<string | null>(focus?.scene ?? null)
  const [pickedPanel, setPickedPanel] = useState<string | null>(focus?.panel ?? null)
  useEffect(() => {
    if (!focus) return
    setPickedScene(focus.scene)
    if (focus.panel) setPickedPanel(focus.panel)
  }, [focus])
  const anchor = (selection.anchor ?? [...selection.keys][0] ?? '').split('/')
  // Follows the selected clip, else the playhead, until a scene is chosen here.
  const scene =
    a.scenes.find((s) => s.id === pickedScene) ?? a.scenes.find((s) => s.id === anchor[0]) ?? (a.scenes.length ? sceneAt(a, preview?.time ?? 0)?.scene : undefined) ?? a.scenes[0]
  if (!scene) return <p className="muted small">No scenes yet.</p>
  const panels = scene.panels.filter((x) => x.mirrorOf === null)
  const panel = panels.find((x) => x.id === pickedPanel) ?? panels.find((x) => scene.id === anchor[0] && x.id === anchor[1]) ?? panels[0]
  const index = a.scenes.indexOf(scene)

  const onScene = (cat: EffectCategory, v: Scoped<unknown> | null, coalesce?: boolean): void =>
    store.edit(
      `${CATEGORY_TITLES[cat]} (${sceneLabel(a, scene)})`,
      (d) => {
        const s = d.arrangement.scenes.find((x) => x.id === scene.id)
        if (s) putScope(s, cat, v as EffectScopes[typeof cat])
      },
      coalesce ? { coalesce: `fx:scene:${scene.id}:${cat}` } : {}
    )
  const onPanel = (cat: EffectCategory, v: Scoped<unknown> | null, coalesce?: boolean): void => {
    if (!panel) return
    store.edit(
      `${CATEGORY_TITLES[cat]} (panel ${panel.index + 1}, ${sceneLabel(a, scene)})`,
      (d) => {
        for (const l of linkedPanels(d.arrangement as Arrangement, scene.id, panel.id)) putScope(l.panel, cat, v as EffectScopes[typeof cat])
      },
      coalesce ? { coalesce: `fx:panel:${scene.id}/${panel.id}:${cat}` } : {}
    )
  }

  const sceneCats: EffectCategory[] = ['background', 'filter', 'frame', 'transition', ...(index > 0 ? (['sceneTransition'] as const) : []), 'overlay']
  const linked = panel ? linkedPanels(a, scene.id, panel.id).filter((l) => l.panel !== panel) : []
  const others = panel ? a.scenes.flatMap((s) => (s === scene ? [] : s.panels.filter((x) => x.mirrorOf === null && (!panel.link || x.link !== panel.link)).map((x) => ({ s, x })))) : []
  const link = (refs: { scene: string; panel: string }[]): void => {
    if (!panel) return
    store.edit('Link panels across scenes', (d) => setPanelLink(d.arrangement as Arrangement, [{ scene: scene.id, panel: panel.id }, ...refs], panel.link ?? `link-${scene.id}-${panel.id}`))
  }

  return (
    <>
      <div className="row wrap">
        <label className="field">
          <span>Scene</span>
          <select value={scene.id} onChange={(e) => setPickedScene(e.target.value)} title="The scene whose effects you edit below. Follows the selected clip or the playhead until you choose one.">
            {a.scenes.map((s) => (
              <option key={s.id} value={s.id}>
                {sceneLabel(a, s)}
              </option>
            ))}
          </select>
        </label>
        {level === 'panel' && panels.length > 0 && panel && (
          <label className="field">
            <span>Panel</span>
            <select value={panel.id} title="The panel of this scene whose effects you edit below" onChange={(e) => setPickedPanel(e.target.value)}>
              {panels.map((x) => (
                <option key={x.id} value={x.id}>
                  Panel {x.index + 1}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {level === 'scene' ? (
        <>
          {sceneCats.map((cat) => categoryCard(p, cat, { level: 'scene', own: scene.effects?.[cat] as Scoped<unknown> | undefined, scene, onChange: onScene, saved, onSaved }))}
          {reshuffleButton({ kind: 'scene', scene: scene.id }, 'this scene', p)}
        </>
      ) : !panel ? (
        <p className="muted small">{scene.card && !scene.panels.length ? 'This scene has no panels (Titles & text → Inserted scenes can give it some).' : 'This scene’s panels all mirror another panel; their effects follow it.'}</p>
      ) : (
        <>
          {scene.panels.some((x) => x.mirrorOf !== null) && <p className="hint small">Mirrored panels show their source panel’s picture, effects included.</p>}
          <fieldset className="panel-link">
            <legend>Linked across scenes</legend>
            <p className="small">
              {linked.length
                ? `Edited together with ${linked.map((l) => `${sceneLabel(a, l.scene)} · panel ${l.panel.index + 1}`).join(', ')}.`
                : 'Not linked: panels in the same place in other scenes are separate.'}
            </p>
            <div className="row wrap">
              <button
                type="button"
                title="Link this panel with the panel of the same number in every other scene. They take this panel’s effect settings now and are edited together from then on."
                onClick={() => link(a.scenes.flatMap((s) => (s === scene ? [] : s.panels.filter((x) => x.mirrorOf === null && x.index === panel.index).map((x) => ({ scene: s.id, panel: x.id })))))}
              >
                Link with panel {panel.index + 1} of every scene
              </button>
              {others.length > 0 && (
                <select
                  aria-label="Link with one panel"
                  title="Link this panel with one panel of another scene; it takes this panel’s effect settings and they are edited together"
                  value=""
                  onChange={(e) => {
                    const [s, x] = e.target.value.split('/')
                    if (s && x) link([{ scene: s, panel: x }])
                  }}
                >
                  <option value="">Link with one panel…</option>
                  {others.map(({ s, x }) => (
                    <option key={`${s.id}/${x.id}`} value={`${s.id}/${x.id}`}>
                      {sceneLabel(a, s)} · panel {x.index + 1}
                    </option>
                  ))}
                </select>
              )}
              {panel.link && (
                <button
                  type="button"
                  title="Edit this panel’s effects on their own again; the linked panels keep their current settings"
                  onClick={() => store.edit('Unlink panel', (d) => setPanelLink(d.arrangement as Arrangement, [{ scene: scene.id, panel: panel.id }], null))}>
                  Unlink this panel
                </button>
              )}
            </div>
          </fieldset>
          {(['filter', 'transition', 'overlay'] as const).map((cat) =>
            categoryCard(p, cat, { level: 'panel', own: panel.effects?.[cat] as Scoped<unknown> | undefined, scene, panel, onChange: onPanel, saved, onSaved })
          )}
          {reshuffleButton({ kind: 'panel', scene: scene.id, panel: panel.id }, 'this panel', p)}
        </>
      )}
    </>
  )
}
