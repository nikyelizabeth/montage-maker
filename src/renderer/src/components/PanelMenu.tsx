import { useRef, useState } from 'react'
import type { EffectCategory } from '../../../shared/montage/effects'
import { describeDelete, planPanelDelete } from '../../../shared/montage/panelDelete'
import type { OverlayPresetKind } from '../../../shared/montage/model'
import { OPACITY_PRESETS, panelMenuState, type PanelMenuState } from '../../../shared/montage/panelMenu'
import { PANEL_NAME_MAX } from '../../../shared/montage/panelName'
import { OVERLAY_PRESETS } from '../../../shared/montage/overlayPresets'
import type { FitMode } from '../../../shared/types'
import { addPreset } from '../store/layers'
import { removeSelected } from '../store/clipEdits'
import { renamePanel } from '../store/panelNames'
import { copyPanelBackground, copyPanelEdges, deleteScenePanel, pickPanelBackgroundFile, setPanelBackground, setPanelEdges, setPanelOpacity } from '../store/panelEdits'
import { bgOf } from '../../../shared/montage/panelBackground'
import { edgesOf } from '../../../shared/montage/panelEdges'
import type { Restack } from '../../../shared/montage/panelLook'
import { duplicatePanelNow, duplicateWhy, restackNow, restackReason } from '../store/panelStructure'
import { addTextInPanel, requestMediaTab, requestPanelUi, resetPanelEffects } from '../store/panelMenu'
import { clearPanelPool, rebuildPanelNow, setPanelPoolNow } from '../store/panelMedia'
import { poolSummary, SCOPE_TIP, scopeRefusal } from '../../../shared/montage/panelScope'
import { getState } from '../store/project'
import { editPanel } from '../store/renderEdits'
import { requestLayoutEdit, resetSceneLayout } from '../store/sceneLayout'
import { setSelection } from '../store/selection'
import { ContextMenu, TitlePrompt } from './ContextMenu'
import type { MenuItem } from './Menu'
import { openSection } from './PreviewPanels'

const sep: MenuItem = { separator: true, label: '' }
const EFFECT_NAMES: Partial<Record<EffectCategory, string>> = { filter: 'filter', transition: 'transition between clips', overlay: 'overlay preset', background: 'background', frame: 'whole-picture filter' }
const FITS: { value: FitMode; label: string; title: string }[] = [
  { value: 'contain', label: 'Fit (whole picture, bars)', title: 'Show the whole picture inside the panel; bars fill the rest' },
  { value: 'cover', label: 'Fill (crop to the panel)', title: 'Fill the panel; the edges of the picture are cropped' },
  { value: 'adaptive', label: 'Adaptive', title: 'Fit or fill depending on how close the shapes are' }
]

export interface PanelTarget {
  sceneId: string
  panelId: string
  /** The clip this panel shows at the playhead (its selection key), for Clear media and the Effects scope. */
  clipKey?: string | null
  /** Items placed in the Arrange group (the Timeline's move up / down). */
  arrange?: MenuItem[]
  /** Leaves focus mode before a settings section opens. */
  beforeGo?: () => void
}

/**
 * The right-click menu of a panel, shared by the Preview and the Timeline: one list, grouped (Add, Media, Look,
 * Effects, Arrange, Name, Delete). Every item calls an existing store action or op, so each is one undo step and
 * the assistant sees the result; what doesn't apply is disabled with the reason as its tooltip.
 */
export function buildPanelMenu(st: PanelMenuState, t: PanelTarget, editable: boolean, ask: { rename: () => void; remove: () => void }): MenuItem[] {
  const no = st.index + 1
  const p = getState().project
  const why = (s: string | null): string | undefined => s ?? undefined
  const fit = p.panels[st.index]?.fit ?? null
  const go = (section: string): void => {
    t.beforeGo?.()
    if (!openSection(section)) return
  }
  const selectClip = (): void => {
    if (t.clipKey) setSelection([t.clipKey], t.clipKey)
  }
  return [
    { label: st.label, disabled: true, title: st.inserted ? 'A panel of an inserted scene' : undefined },
    sep,
    {
      label: 'Add',
      items: [
        {
          label: 'Filter / effect…',
          disabled: !editable,
          title: editable ? `Open Effects at the Panel scope for ${st.label}` : 'Editing is done in the main window',
          onSelect: () => {
            selectClip()
            requestPanelUi('effects', st.sceneId, st.index, st.panelId)
            go('effects')
          }
        },
        {
          label: 'Overlay',
          disabled: !editable,
          title: why(editable ? null : 'Editing is done in the main window'),
          items: (Object.keys(OVERLAY_PRESETS) as OverlayPresetKind[]).map((kind) => ({
            label: OVERLAY_PRESETS[kind].label,
            title: OVERLAY_PRESETS[kind].help,
            onSelect: () => addPreset({ kind }, undefined, undefined, { scene: st.sceneId, panel: st.index })
          }))
        },
        { label: 'Text', disabled: !editable, title: `A text inside ${st.label}, in the middle of it, from the playhead`, onSelect: () => void addTextInPanel(st.sceneId, st.index) }
      ]
    },
    mediaMenu(st, t, editable, selectClip, go),
    {
      label: `Look · opacity ${Math.round(st.opacity * 100)}%`,
      items: [
        ...OPACITY_PRESETS.map((pct) => ({
          label: `${Math.round(st.opacity * 100) === pct ? '✓ ' : '   '}${pct}%${pct === 0 ? ' (hide)' : ''}`,
          disabled: !editable,
          onSelect: () => setPanelOpacity(st.sceneId, st.panelId, pct / 100, { label: pct === 0 ? `Hide panel ${no}` : `Panel ${no} opacity ${pct}%` })
        })),
        { label: 'Custom…', title: 'Open the panel’s card with the opacity slider', onSelect: () => requestPanelUi('card', st.sceneId, st.index, st.panelId) },
        sep,
        ...FITS.map((f) => ({
          label: `${(fit ?? p.render.fitMode) === f.value ? '✓ ' : '   '}${f.label}`,
          disabled: !editable,
          title: `${f.title} (panel ${no} in every scene)`,
          onSelect: () => editPanel(st.index, { fit: f.value })
        }))
      ]
    },
    edgesMenu(st, editable),
    backgroundMenu(st, editable),
    {
      label: st.effects.length ? `Effects on this panel (${st.effects.length})` : 'Effects on this panel (none)',
      items: [
        ...st.effects.map((c) => ({ label: `Remove ${EFFECT_NAMES[c] ?? c}`, disabled: !editable, onSelect: () => resetPanelEffects(st.sceneId, st.panelId, c, no) })),
        { label: 'Reset effects', disabled: !editable || !st.effects.length, title: st.effects.length ? 'Remove every effect this panel sets in this scene' : 'This panel sets no effects of its own here', onSelect: () => resetPanelEffects(st.sceneId, st.panelId, undefined, no) }
      ]
    },
    sep,
    {
      label: 'Arrange',
      items: [
        {
          label: 'Resize / move in the Preview',
          disabled: !!st.resize,
          title: st.resize ?? (st.layout === 'generated' ? 'Drag it or its edges; the scene’s layout becomes a custom one (Reset layout goes back)' : 'Drag it or its edges and corners'),
          onSelect: () => requestLayoutEdit(st.sceneId, getState().project.arrangement.scenes.find((s) => s.id === st.sceneId)?.panels.findIndex((q) => q.id === st.panelId))
        },
        {
          label: 'Reset to layout',
          disabled: !editable || st.layout !== 'edited',
          title: st.layout === 'edited' ? 'Put every panel of this scene back as its layout has them' : 'The layout of this scene hasn’t been changed',
          onSelect: () => resetSceneLayout(st.sceneId)
        },
        {
          label: 'Duplicate panel',
          disabled: !editable || st.inserted || !!duplicateWhy(st.index),
          title: !editable ? 'Editing is done in the main window' : st.inserted ? 'Panels of inserted scenes can’t be duplicated' : duplicateWhy(st.index) ?? `Copy panel ${no} with its media, clips and effects as panel ${getState().project.render.layout + 1}`,
          onSelect: () => void duplicatePanelNow(st.index)
        },
        sep,
        ...(
          [
            ['forward', 'Bring forward', 'Ctrl+]'],
            ['backward', 'Send backward', 'Ctrl+['],
            ['front', 'Bring to front', 'Ctrl+Shift+]'],
            ['back', 'Send to back', 'Ctrl+Shift+[']
          ] as [Restack, string, string][]
        ).map(([how, label, keys]) => {
          const reason = restackReason(st.sceneId, st.panelId, how)
          return {
            label,
            shortcut: keys,
            disabled: !editable || !!st.resize || !!reason,
            title: !editable || st.resize ? (st.resize ?? 'Editing is done in the main window') : (reason ?? `Change which overlapping panel of this scene is in front (${keys})`),
            onSelect: () => void restackNow(st.sceneId, st.panelId, how)
          }
        }),
        sep,
        ...(t.arrange ?? [])
      ]
    },
    { label: 'Rename…', disabled: !editable, title: why(st.rename), onSelect: ask.rename },
    sep,
    { label: `Delete panel ${no}…`, disabled: !editable || !!st.delete, title: why(st.delete), onSelect: ask.remove }
  ]
}

const head = (label: string, title: string): MenuItem => ({ label, disabled: true, title })

/**
 * Media, in three labelled scopes (G6): the clip at the playhead, this scene only, the whole panel (every scene).
 * Each item says in its tooltip exactly what changes, and what blocks it when it is disabled.
 */
function mediaMenu(st: PanelMenuState, t: PanelTarget, editable: boolean, selectClip: () => void, go: (section: string) => void): MenuItem {
  const p = getState().project
  const no = st.index + 1
  const off = !editable || !!st.media
  const blocked = st.media ?? undefined
  const hasClip = !!t.clipKey
  const o = { inserted: st.inserted, locked: !!st.media && editable, hasClip }
  const clipWhy = off ? blocked : scopeRefusal(p, 'clip', st.index, o) ?? undefined
  const sceneWhy = off ? blocked : scopeRefusal(p, 'scene', st.index, o) ?? undefined
  const panelWhy = off ? blocked : scopeRefusal(p, 'panel', st.index, o) ?? undefined
  const pool = poolSummary(p, st.index)
  const poolFixed = !!panelWhy
  const mark = (on: boolean): string => (on ? '✓ ' : '   ')
  return {
    label: 'Media',
    items: [
      head('This clip (at the playhead)', 'These change only the clip this panel shows at the playhead'),
      {
        label: 'Replace with…',
        disabled: off,
        title: blocked ?? (hasClip ? SCOPE_TIP.clip : 'This panel shows no clip at the playhead: the item fills its black part and nothing else moves'),
        onSelect: () => requestPanelUi('replace', st.sceneId, st.index, st.panelId)
      },
      {
        label: 'Remove clip',
        disabled: !!clipWhy,
        title: clipWhy ?? 'Removes the clip this panel shows at the playhead; the panel’s other clips, other scenes and its media pool stay',
        onSelect: () => {
          selectClip()
          removeSelected()
        }
      },
      {
        label: 'Trim / length…',
        disabled: !!clipWhy,
        title: clipWhy ?? 'Open Clips to change this clip’s length and start. Only this clip changes.',
        onSelect: () => {
          selectClip()
          go('clips')
        }
      },
      sep,
      head('This scene', 'These change only this scene’s clips in this panel'),
      {
        label: 'Add media to this panel in this scene only…',
        disabled: !!sceneWhy,
        title: sceneWhy ?? `${SCOPE_TIP.scene} The new clips go before the clip at the playhead, or fill the panel’s black end.`,
        onSelect: () => requestPanelUi('sceneAdd', st.sceneId, st.index, st.panelId)
      },
      sep,
      head('Whole panel (all scenes)', `These change panel ${no}’s media pool, used by every scene · ${pool.text}`),
      {
        label: 'Add to this panel’s media…',
        disabled: !!panelWhy,
        title: panelWhy ?? SCOPE_TIP.panel,
        onSelect: () => requestPanelUi('addFiles', st.sceneId, st.index, st.panelId)
      },
      {
        label: `${mark(pool.mode === 'assigned')}Panel uses: only its own media`,
        disabled: poolFixed,
        title: panelWhy ?? `Panel ${no} plays only the items assigned to it, not the shared ones (every scene; clips already placed stay until the panel is rebuilt)`,
        onSelect: () => setPanelPoolNow(st.index, 'assigned')
      },
      {
        label: `${mark(pool.mode === 'auto')}Panel uses: its own + shared media`,
        disabled: poolFixed,
        title: panelWhy ?? `Panel ${no} plays its own items plus its share of the shared ones (every scene; clips already placed stay until the panel is rebuilt)`,
        onSelect: () => setPanelPoolNow(st.index, 'auto')
      },
      {
        label: 'Show this panel’s media in the Library',
        title: `Open the Media list filtered to panel ${no}’s items (the P${no} tab). Nothing changes.`,
        onSelect: () => requestMediaTab(st.index)
      },
      {
        label: 'Rebuild this panel from its media',
        disabled: !!panelWhy,
        title: panelWhy ?? `Make panel ${no}’s clips again from its pool, in every scene’s length. Hand edits to its clips are replaced; other panels stay.`,
        onSelect: () => rebuildPanelNow(st.index)
      },
      {
        label: `Remove from this panel’s media (${pool.own})`,
        disabled: !!panelWhy || pool.own === 0,
        title: panelWhy ?? (pool.own ? `Take all ${pool.own} items assigned to panel ${no} out of its pool. They stay in the Library and the project; clips already placed stay.` : 'This panel has no media of its own'),
        onSelect: () => void clearPanelPool(st.index)
      }
    ]
  }
}

const BORDER_PRESETS: [string, number][] = [['None', 0], ['Thin (2 px)', 2], ['Medium (6 px)', 6], ['Thick (12 px)', 12]]
const RADIUS_PRESETS: [string, number][] = [['Square', 0], ['Slightly rounded (12 px)', 12], ['Rounded (32 px)', 32], ['Very rounded (80 px)', 80]]

/** Border, corners and shadow of the panel in this scene (G3): presets here, every field in the panel card. */
function edgesMenu(st: PanelMenuState, editable: boolean): MenuItem {
  const no = st.index + 1
  const panel = getState().project.arrangement.scenes.find((s) => s.id === st.sceneId)?.panels.find((q) => q.id === st.panelId)
  const e = edgesOf(panel)
  const mark = (on: boolean): string => (on ? '✓ ' : '   ')
  const run = (args: Record<string, unknown>, label: string): void => void setPanelEdges(st.sceneId, st.panelId, args, label)
  const summary = [e.border ? `${e.border.w} px border` : '', e.radius ? `radius ${e.radius}` : '', e.shadow ? 'shadow' : ''].filter(Boolean).join(', ')
  return {
    label: summary ? `Border & corners · ${summary}` : 'Border & corners',
    items: [
      ...BORDER_PRESETS.map(([label, w]) => ({ label: `${mark((e.border?.w ?? 0) === w)}Border: ${label}`, disabled: !editable, onSelect: () => run({ borderW: w }, `Panel ${no} border ${w} px`) })),
      sep,
      ...RADIUS_PRESETS.map(([label, r]) => ({ label: `${mark((e.radius ?? 0) === r)}Corners: ${label}`, disabled: !editable, onSelect: () => run({ radius: r }, `Panel ${no} corners ${r} px`) })),
      sep,
      { label: `${mark(!e.shadow)}Shadow: Off`, disabled: !editable, onSelect: () => run({ shadow: false }, `Panel ${no} shadow off`) },
      { label: `${mark(!!e.shadow)}Shadow: On`, disabled: !editable, onSelect: () => run({ shadow: true }, `Panel ${no} shadow on`) },
      sep,
      { label: 'Colours, opacity, shadow settings…', title: 'Open the panel’s card with every border, corner and shadow field', onSelect: () => requestPanelUi('card', st.sceneId, st.index, st.panelId) },
      { label: 'Apply to all panels', disabled: !editable || !(e.border || e.radius || e.shadow), title: 'Give every other panel of this scene this panel’s border, corners and shadow', onSelect: () => void copyPanelEdges(st.sceneId, st.panelId, 'scene') }
    ]
  }
}

const BG_COLORS: [string, string][] = [['Black', '#000000'], ['White', '#ffffff'], ['Dark grey', '#333333'], ['Navy', '#1a2a5a']] // design-check-allow: project background colour choices (saved data), not UI chrome

/** The panel's own background in this scene (G4): presets here, colour, file and opacity in the panel card. */
function backgroundMenu(st: PanelMenuState, editable: boolean): MenuItem {
  const no = st.index + 1
  const panel = getState().project.arrangement.scenes.find((s) => s.id === st.sceneId)?.panels.find((q) => q.id === st.panelId)
  const b = bgOf(panel)
  const mark = (on: boolean): string => (on ? '✓ ' : '   ')
  const run = (args: Record<string, unknown>, label: string): void => void setPanelBackground(st.sceneId, st.panelId, args, label)
  return {
    label: b ? `Background · ${b.media ? 'picture or video' : b.color}` : 'Background',
    items: [
      { label: `${mark(!b)}None (montage background)`, disabled: !editable, onSelect: () => run({ kind: 'none' }, `Panel ${no} background off`) },
      ...BG_COLORS.map(([label, c]) => ({ label: `${mark(!!b && !b.media && b.color === c)}Colour: ${label}`, disabled: !editable, onSelect: () => run({ kind: 'color', color: c }, `Panel ${no} background ${label.toLowerCase()}`) })),
      { label: 'Picture or video…', disabled: !editable, title: 'Pick a file to show behind this panel’s picture', onSelect: () => void pickPanelBackgroundFile(st.sceneId, st.panelId) },
      sep,
      { label: 'Colour, file, opacity…', title: 'Open the panel’s card with every background field', onSelect: () => requestPanelUi('card', st.sceneId, st.index, st.panelId) },
      { label: 'Apply to all panels', disabled: !editable || !b, title: 'Give every other panel of this scene this panel’s background', onSelect: () => void copyPanelBackground(st.sceneId, st.panelId, 'scene') }
    ]
  }
}

/** Opens panel menus: `open(point, target)`; render `view` once. Right-click selects the panel first (the caller does that). */
export function usePanelMenu(editable: boolean): { open: (at: { x: number; y: number }, t: PanelTarget) => boolean; view: React.JSX.Element | null } {
  const [menu, setMenu] = useState<{ x: number; y: number; t: PanelTarget } | null>(null)
  const [rename, setRename] = useState<{ x: number; y: number; t: PanelTarget } | null>(null)
  const [confirm, setConfirm] = useState<{ x: number; y: number; t: PanelTarget } | null>(null)
  const last = useRef<{ x: number; y: number; t: PanelTarget } | null>(null)

  const state = (t: PanelTarget): PanelMenuState | null => panelMenuState(getState().project, t.sceneId, t.panelId, editable)
  const open = (at: { x: number; y: number }, t: PanelTarget): boolean => {
    if (!state(t)) return false
    last.current = { ...at, t }
    setMenu(last.current)
    return true
  }

  let view: React.JSX.Element | null = null
  const st = menu ? state(menu.t) : null
  if (menu && st) {
    const here = menu
    view = (
      <ContextMenu
        x={menu.x}
        y={menu.y}
        items={buildPanelMenu(st, menu.t, editable, { rename: () => setRename(here), remove: () => setConfirm(here) })}
        onClose={() => setMenu(null)}
      />
    )
  } else if (rename && state(rename.t)) {
    const s = state(rename.t)!
    view = (
      <TitlePrompt
        x={rename.x}
        y={rename.y}
        heading={`Name for panel ${s.index + 1}`}
        value={s.name}
        placeholder=""
        hint={`Up to ${PANEL_NAME_MAX} characters. Shown in the Timeline, Panels, the Library and the assistant.`}
        onApply={(text) => renamePanel(s.index, text)}
        onClose={() => setRename(null)}
      />
    )
  } else if (confirm && state(confirm.t)) {
    const s = state(confirm.t)!
    const plan = planPanelDelete(getState().project.arrangement as never, s.sceneId, s.panelId, 'scene')
    view = (
      <div className="panel-menu-confirm" role="alertdialog" aria-label={`Delete panel ${s.index + 1}`} onKeyDown={(e) => e.key === 'Escape' && setConfirm(null)}
        style={{ left: Math.max(8, Math.min(confirm.x, window.innerWidth - 320)), top: Math.max(8, Math.min(confirm.y, window.innerHeight - 220)) }}>
        {plan && describeDelete(plan, s.index + 1).map((line, i) => <p key={i} className="small">{line}</p>)}
        <div className="row">
          <button
            className="danger"
            autoFocus
            onClick={() => {
              deleteScenePanel(s.sceneId, s.panelId, 'scene', s.index + 1)
              setConfirm(null)
            }}
          >
            Delete panel {s.index + 1}
          </button>
          <button onClick={() => setConfirm(null)} onKeyDown={(e) => e.key === 'Escape' && setConfirm(null)}>
            Cancel
          </button>
        </div>
      </div>
    )
  }
  return { open, view }
}
