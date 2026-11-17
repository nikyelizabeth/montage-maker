import { useEffect, useMemo, useRef, useState } from 'react'
import { requestInspectorSection } from '../inspectorBus'
import { effectiveArrangement } from '../../../shared/montage/effects'
import { gutterPx, panelRects, parseResolution, type PxRect } from '../../../shared/montage/layouts'
import { clipCells, hitPanels, neighbourCell, panelShows, scenesAt, type PanelHit } from '../../../shared/montage/previewHit'
import { planDrop, type DropPlan } from '../../../shared/montage/panelDrop'
import { panelLabel } from '../../../shared/montage/panelName'
import { insertedLabel } from '../../../shared/montage/scenes'
import { assetTitle, type AssetView } from '../../../shared/library'
import { itemDuration } from '../../../shared/timeline'
import { displayTitle } from '../../../shared/titles'
import type { MediaItem, Project } from '../../../shared/types'
import { boxAtPoint, boxFromDrag, CLICK_BOX } from '../../../shared/montage/textPlace'
import { activePreview } from '../preview/active'
import { capturePanel } from '../preview/capture'
import { addToScene, fillEmptyPanel, replaceClipMedia } from '../store/clipEdits'
import { applyDropScope, applySubclipDrop, resolveDragItems, resolveSubclipDrop, type DragItems } from '../store/panelDropScope'
import { dropChoices, poolSummary, SCOPE_LABEL, SCOPE_TIP, type MediaScope } from '../../../shared/montage/panelScope'
import { panelAddRefusal } from '../../../shared/montage/panelAdd'
import type { MenuItem } from './Menu'
import { draggedNow, droppedItems, droppedSubclip, endDrag, isSubclipDrag, type DragPayload } from '../store/dragPayload'
import { useAdvancedMode } from '../store/editorMode'
import { assetToMedia, useLibrary } from '../store/library'
import { resetLayerPosition, selectLayer, targetFraction, useLayerSelection } from '../store/layers'
import { layerList, layerName } from '../../../shared/montage/bgLayers'
import { bgLayerAtPoint, buildEmptyBgMenuSpec, type EmptyBgAddAction } from '../../../shared/montage/previewBgMenu'
import { bgLayerOp, bgReset, bgSetOrAddColour, bgSetOrAddMedia } from '../store/bgLayerEdit'
import { pickBackgroundFiles, selectBgLayer } from '../store/backgrounds'
import { ContextMenu, TitlePrompt } from './ContextMenu'
import { useFraming } from './Framing'
import { parseMonitorId, resolveMonitor } from '../../../shared/monitors'
import { openPanelMonitor } from '../store/monitors'
import { rawRects } from '../../../shared/montage/layoutEdit'
import { previewAddRefusal, previewDrawRefusal } from '../../../shared/montage/sceneAddPanel'
import { addPanelToScene, duplicatePanelNow, duplicateWhy, restackNow, restackReason } from '../store/panelStructure'
import { AddPanelButton } from './AddPanelButton'
import { usePanelMenu } from './PanelMenu'
import { lastDropScope, rememberDropScope, usePanelUiRequest } from '../store/panelMenu'
import { useLayoutEdit } from './LayoutEdit'
import { usePanelDirect } from './PanelDirect'
import { showDirectHandles } from '../../../shared/montage/panelDirect'
import { PanelVisibility } from './PanelVisibility'
import { addTextInPreview, arrangeText, removeText, resetTextPosition, type PreviewTextTarget } from '../store/texts'
import { clearSelection, getSelection, revealInTimeline, setSelection, useSelection } from '../store/selection'

/** Something drawn over the panels at a point (an overlay layer or a text), top first. */
export interface Cover {
  id: string
  name: string
  kind: 'layer' | 'text'
}

/** One thing a preview click can select, top first. */
type Pick = { kind: 'cover'; cover: Cover } | { kind: 'clip'; hit: PanelHit; clip: number }

interface Card {
  /** Output frame and point of the click (for "select underneath" on a repeated click). */
  frame: number
  fx: number
  fy: number
  picks: Pick[]
  /** Index into `picks` of what is selected. */
  at: number
  /** The panels under the point (one, or two inside a scene transition). */
  hits: PanelHit[]
}

export interface PanelActions {
  /** Shows the Layout and panels settings of a panel (index in the recipe). */
  onPanelSettings?: (index: number) => void
  /** Opens "Add files to panel N…" for a panel (index in the recipe). */
  onAddToPanel?: (index: number) => void
  /** Why a project item can't be put into a clip right now (missing, locked), or null. */
  mediaProblem?: (m: MediaItem) => string | null
  /** Leaves focus mode before opening a settings section. */
  onLeaveFocus?: () => void
  /** Turns on "Draw panel" (drag a rectangle on the picture) and whether it is on. */
  onDrawPanel?: () => void
  /** Playback is running (the panel handles hide). */
  playing?: boolean
  /** "Draw panel" is on (the panel handles hide). */
  drawing?: boolean
}

const SAME_SPOT = 0.006
const LIST_MAX = 150

/** Opens a settings section (expanding it if collapsed) and scrolls it, or `inner` inside it, into view. */
export function openSection(id: string, inner?: string): boolean {
  const sec = document.querySelector<HTMLElement>(`[data-section="${id}"]`)
  if (!sec) {
    // The Inspector shows one category at a time: ask it to show this section, then try again.
    if (!requestInspectorSection(id)) return false
    requestAnimationFrame(() => requestAnimationFrame(() => void openSection(id, inner)))
    return true
  }
  if (sec.classList.contains('closed')) sec.querySelector<HTMLButtonElement>('.section-toggle')?.click()
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const el = (inner && sec.querySelector<HTMLElement>(inner)) || sec
      el.scrollIntoView({ block: 'nearest' })
    })
  )
  return true
}

const sceneName = (p: Project, index: number): string => {
  const scenes = p.arrangement.scenes
  const s = scenes[index]
  if (s?.card) return insertedLabel(s)
  const n = scenes.slice(0, index + 1).filter((x) => !x.card).length
  return scenes.filter((x) => !x.card).length > 1 ? `Scene ${n}` : 'The montage'
}

const pct = (r: PxRect, W: number, H: number): React.CSSProperties => ({
  left: `${(r.x / W) * 100}%`,
  top: `${(r.y / H) * 100}%`,
  width: `${(r.w / W) * 100}%`,
  height: `${(r.h / H) * 100}%`
})

const roleLabel = { only: '', outgoing: 'Outgoing', incoming: 'Incoming' } as const

/**
 * Selecting clips by clicking the preview (spec §20). Clicking a panel selects the clip it shows at
 * the playhead without moving the playhead or changing anything; texts and overlays drawn over the
 * point come first, and clicking the same spot again (or Alt+click) selects what lies underneath.
 * A card under the transport names the scope of each action. Arrow keys over the preview move to
 * the neighbouring panel, Enter shows the card, Esc closes it.
 */
export function usePreviewPanels(p: Project, time: number, actions: PanelActions) {
  const sel = useSelection()
  const layerSel = useLayerSelection()
  const [card, setCard] = useState<Card | null>(null)
  const [replacing, setReplacing] = useState(false)
  /** What choosing an item in the card's list does: replace the clip, or add to this scene only (G6). */
  const [replaceScope, setReplaceScope] = useState<'clip' | 'scene'>('clip')
  /** The "where does this go" chooser after a drop on a panel (G6): the plans for replacing and for adding to the scene. */
  const [chooser, setChooser] = useState<{ x: number; y: number; replace: PlanUse; scene: PlanUse } | null>(null)
  const [query, setQuery] = useState('')
  const [note, setNote] = useState<string | null>(null)
  // A drag of media over the picture: the panel it would go into and what the drop does (spec §22).
  const [dropping, setDropping] = useState<{ label: string; ok: boolean; rect: PxRect | null } | null>(null)
  const lib = useLibrary()
  useEffect(() => {
    if (!dropping) return
    // A drag cancelled over the picture (Esc) or ended anywhere: the note goes.
    const clear = (): void => setDropping(null)
    document.addEventListener('dragend', clear)
    return () => document.removeEventListener('dragend', clear)
  }, [dropping])
  const last = useRef<Card | null>(null)
  last.current = card
  const fps = p.render.fps
  const [W, H] = parseResolution(p.render.resolution)
  const gutter = gutterPx(p.render, W, H)
  const F = Math.floor(time * fps + 1e-6)
  const media = useMemo(() => new Map(p.media.map((m) => [m.id, m])), [p.media])
  const framing = useFraming(p, F, media, actions.mediaProblem)
  const layoutEdit = useLayoutEdit(p, F)
  // Framing and scene-layout editing are Advanced Mode tools (spec §23).
  const advanced = useAdvancedMode()

  // Outline of the selected clips' panels (only while they're on screen; a few at most).
  const keys = sel.keys
  const outlined = useMemo(() => {
    if (!keys.size || keys.size > 64) return []
    const a = p.arrangement
    return [...keys].flatMap((k) => {
      const c = clipCells(a, k)
      if (!c) return []
      const scene = a.scenes[c.sceneIndex]
      const rects = panelRects(scene.layout, W, H, gutter)
      return [{ ...c, rects: c.cells.map((i) => rects[i]).filter(Boolean) }]
    })
  }, [keys, p.arrangement, W, H, gutter])

  const choose = (c: Card, at: number): void => {
    const pk = c.picks[at]
    if (!pk) return
    if (pk.kind === 'cover') {
      selectLayer(pk.cover.id)
      clearSelection()
    } else {
      const clip = pk.hit.clips[pk.clip]
      selectLayer(null)
      if (clip) setSelection([clip.key], clip.key)
      else clearSelection()
    }
    setNote(null)
    setReplacing(false)
    setCard({ ...c, at })
  }

  const picksFor = (hits: PanelHit[], covers: Cover[]): Pick[] => {
    const out: Pick[] = covers.map((cover) => ({ kind: 'cover', cover }))
    for (const hit of hits) {
      if (!hit.clips.length) out.push({ kind: 'clip', hit, clip: -1 })
      // The side being drawn as the main picture first.
      const order = hit.clips.map((_, i) => i).sort((x, y) => (x === hit.active ? -1 : y === hit.active ? 1 : x - y))
      for (const i of order) out.push({ kind: 'clip', hit, clip: i })
    }
    return out
  }

  /** A click at (fx, fy), 0..1 of the picture, with what covers that point (top first). */
  const onPoint = (fx: number, fy: number, covers: Cover[], e: { altKey: boolean }): void => {
    const hits = hitPanels(effectiveArrangement(p), fps, W, H, gutter, F, fx * W, fy * H)
    const picks = picksFor(hits, covers)
    if (!picks.length) {
      setCard(null)
      return
    }
    const prev = last.current
    const again = prev && prev.frame === F && Math.abs(prev.fx - fx) < SAME_SPOT && Math.abs(prev.fy - fy) < SAME_SPOT
    let at = 0
    if (again) at = (prev.at + 1) % picks.length
    else if (e.altKey) at = Math.max(0, picks.findIndex((x) => x.kind === 'clip'))
    choose({ frame: F, fx, fy, picks, at, hits }, at)
  }

  /**
   * A double-click on the picture with nothing drawn over the point: framing mode for the clip the
   * panel shows there (spec §22).
   */
  const onDoublePoint = (fx: number, fy: number): void => {
    const hit = hitPanels(effectiveArrangement(p), fps, W, H, gutter, F, fx * W, fy * H)[0]
    if (!advanced || !hit || !hit.clips.length) return
    if (framing.start(hit, Math.max(0, hit.active))) setCard(null)
  }

  /**
   * Makes a text at the playhead (spec §21): in the panel under (fx, fy) when `scope` is 'panel' and
   * a panel is there, else over the whole frame; a box of the default size centred on the point, or
   * the box dragged to (tx, ty). Playback stops on the current frame first.
   */
  const addText = (fx: number, fy: number, scope: 'panel' | 'frame', to?: { fx: number; fy: number }): void => {
    const eng = activePreview()
    if (eng?.getState().playing) eng.pause()
    const Fnow = Math.floor((eng?.now() ?? time) * fps + 1e-6)
    const hit = scope === 'panel' ? hitPanels(effectiveArrangement(p), fps, W, H, gutter, Fnow, fx * W, fy * H)[0] : undefined
    const panel: PreviewTextTarget | null = hit ? { target: 'panel', scene: hit.scene.id, panel: hit.panel.index } : null
    const tf = panel ? targetFraction(p, panel) : null
    const where: PreviewTextTarget = panel && tf ? panel : { target: 'frame' }
    const t = tf ?? { x: 0, y: 0, w: 1, h: 1 }
    const box = to ? boxFromDrag(fx, fy, to.fx, to.fy, t) : boxAtPoint(fx, fy, t, CLICK_BOX[where.target])
    setCard(null)
    clearSelection()
    addTextInPreview(where, box, Fnow, t)
  }

  /** The panel cell the keyboard starts from: the card's, else the selected clip's at the playhead. */
  const currentCell = (): { sceneIndex: number; cell: number } | null => {
    const pk = card?.picks.find((x) => x.kind === 'clip') as Extract<Pick, { kind: 'clip' }> | undefined
    if (pk) return { sceneIndex: pk.hit.sceneIndex, cell: pk.hit.cell }
    const k = getSelection().anchor ?? [...getSelection().keys][0]
    const c = k ? clipCells(p.arrangement, k) : null
    return c && time >= c.from && time < c.to ? { sceneIndex: c.sceneIndex, cell: c.cells[0] } : null
  }

  const openCell = (sceneIndex: number, cell: number): void => {
    const a = effectiveArrangement(p)
    const s = scenesAt(a, fps, F).find((x) => x.index === sceneIndex)
    const scene = a.scenes[sceneIndex]
    if (!s || !scene?.panels[cell]) return
    const rect = panelRects(scene.layout, W, H, gutter)[cell]
    const hit: PanelHit = { scene, sceneIndex, cell, panel: scene.panels[cell], rect, sceneRole: s.role, ...panelShows(scene, cell, s.local, fps) }
    const picks = picksFor([hit], [])
    choose({ frame: F, fx: (rect.x + rect.w / 2) / W, fy: (rect.y + rect.h / 2) / H, picks, at: 0, hits: [hit] }, 0)
  }

  // A panel just added to a scene (button or drawing): its card opens once the project has it, so media can be chosen or dropped.
  const pendingOpen = useRef<{ scene: string; index: number } | null>(null)
  const [openTick, setOpenTick] = useState(0)
  const [drawNote, setDrawNote] = useState<string | null>(null)
  /** The right-click menu of a panel (also reachable with Shift+F10 / the menu key). */
  const panelMenu = usePanelMenu(true)
  /** The right-click menu of an empty background: Add / Split / Rename (G5). */
  const [bgMenu, setBgMenu] = useState<{ x: number; y: number; scope: string; index: number } | null>(null)
  const [bgRename, setBgRename] = useState<{ x: number; y: number; scope: string; index: number; value: string; placeholder: string } | null>(null)
  const colourInput = useRef<HTMLInputElement>(null)
  const colourApply = useRef<((c: string) => void) | null>(null)
  const pickColour = (value: string, apply: (c: string) => void): void => {
    const el = colourInput.current
    if (!el) return
    el.value = value
    colourApply.current = apply
    el.click()
  }
  const pendingReplace = useRef<MediaScope | false>(false)
  const openNew = (r: { scene: string; index: number }, replace: MediaScope | false = false): void => {
    pendingOpen.current = { scene: r.scene, index: r.index }
    pendingReplace.current = replace
    setOpenTick((t) => t + 1)
  }
  useEffect(() => {
    const w = pendingOpen.current
    if (!w) return
    const a = effectiveArrangement(p)
    const si = a.scenes.findIndex((s) => s.id === w.scene)
    const cell = si < 0 ? -1 : a.scenes[si].panels.findIndex((q) => q.index === w.index)
    if (cell < 0) return
    pendingOpen.current = null
    openCell(si, cell)
    if (pendingReplace.current) {
      setReplaceScope(pendingReplace.current === 'scene' ? 'scene' : 'clip')
      setReplacing(true)
    }
    pendingReplace.current = false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, openTick])
  // Asks from the panel menu (Preview or Timeline): show the panel's card, with the media list open or not, or add files.
  const uiReq = usePanelUiRequest()
  const seenUi = useRef(uiReq?.n ?? 0)
  useEffect(() => {
    if (!uiReq || uiReq.n === seenUi.current) return
    seenUi.current = uiReq.n
    if (uiReq.kind === 'addFiles') actions.onAddToPanel?.(uiReq.index)
    else if (uiReq.kind === 'replace' || uiReq.kind === 'sceneAdd' || uiReq.kind === 'card') openNew({ scene: uiReq.scene, index: uiReq.index }, uiReq.kind === 'replace' ? 'clip' : uiReq.kind === 'sceneAdd' ? 'scene' : false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uiReq])
  /** A right-click (or the menu key) on the picture at (fx, fy), 0..1: selects the panel there and opens its menu. */
  const onContext = (fx: number, fy: number, at: { x: number; y: number }): void => {
    const a = effectiveArrangement(p)
    let hit: PanelHit | undefined
    if (fx < 0) {
      // The menu key: the selected panel (else the first one at the playhead).
      const cur = currentCell() ?? (scenesAt(a, fps, F)[0] ? { sceneIndex: scenesAt(a, fps, F)[0].index, cell: 0 } : null)
      const sc = cur && a.scenes[cur.sceneIndex]
      const rect = sc && panelRects(sc.layout, W, H, gutter)[cur.cell]
      if (!cur || !sc || !rect) return
      hit = hitPanels(a, fps, W, H, gutter, F, rect.x + rect.w / 2, rect.y + rect.h / 2)[0]
    } else hit = hitPanels(a, fps, W, H, gutter, F, fx * W, fy * H)[0]
    if (!hit) {
      // Empty background: Add / Split / Rename (G5). Only a real right-click, not the menu key (which needs a panel).
      const sc = fx >= 0 ? sceneNow() : undefined
      if (!sc) return
      const scope = sc.effects?.background?.mode === 'override' ? sc.id : 'project'
      const own = scope === 'project' ? p.render.effects?.background : sc.effects?.background
      const layers = layerList(own)
      const index = bgLayerAtPoint(layers, fx, fy)
      setBgMenu({ ...at, scope, index })
      return
    }
    openCell(hit.sceneIndex, hit.cell)
    const clip = hit.clips[Math.max(0, hit.active)]
    panelMenu.open(at, { sceneId: hit.scene.id, panelId: hit.panel.id, clipKey: clip?.key ?? null, beforeGo: actions.onLeaveFocus })
  }

  /** The scene under the playhead (the engine's clock while playing), or undefined. */
  const sceneNow = (): Project['arrangement']['scenes'][number] | undefined => {
    const eng = activePreview()
    const f = eng ? Math.floor(eng.now() * fps + 1e-6) : F
    const at = scenesAt(p.arrangement, fps, f)[0]
    return at ? p.arrangement.scenes[at.index] : undefined
  }
  /** The panels of the scene at the playhead (output pixels, no gap): what a drawn panel snaps to. */
  const drawRects = (): PxRect[] => {
    const s = sceneNow()
    return s ? rawRects(s.layout, W, H).slice(0, s.panels.length) : []
  }
  /** A panel drawn on the picture: added to the scene at the playhead (one undo step), then selected with its card open. Returns a line to show, or null. */
  const drawDone = (rect: PxRect): string | null => {
    const s = sceneNow()
    if (!s) return 'There is no scene at the playhead.'
    const r = addPanelToScene(s.id, rect)
    if (!r.ok) return r.message
    setCard(null)
    openNew(r)
    return `${r.message} ${rect.w.toLocaleString()} × ${rect.h.toLocaleString()}.`
  }

  const onKey = (e: React.KeyboardEvent): void => {
    // Ctrl+] / Ctrl+[ : the selected panel forward / backward in its scene's stacking order (Shift: to the front / back).
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.code === 'BracketRight' || e.code === 'BracketLeft')) {
      const cur = currentCell()
      const scene = cur && effectiveArrangement(p).scenes[cur.sceneIndex]
      const panel = scene?.panels[cur!.cell]
      if (!scene || !panel) return
      e.preventDefault()
      const how = e.code === 'BracketRight' ? (e.shiftKey ? 'front' : 'forward') : e.shiftKey ? 'back' : 'backward'
      const r = restackNow(scene.id, panel.id, how)
      setDrawNote(r.message)
      return
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const dir = ({ ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' } as const)[e.key as 'ArrowLeft']
    const a = effectiveArrangement(p)
    if (dir) {
      const on = scenesAt(a, fps, F)[0]
      if (!on || !a.scenes[on.index].panels.length) return
      const cur = currentCell()
      const from = cur && cur.sceneIndex === on.index ? cur.cell : -1
      const rects = panelRects(a.scenes[on.index].layout, W, H, gutter).slice(0, a.scenes[on.index].panels.length)
      const next = from < 0 ? 0 : neighbourCell(rects, from, dir)
      if (next >= 0) openCell(on.index, next)
    } else if (e.key === 'Enter') {
      const cur = currentCell()
      if (cur) openCell(cur.sceneIndex, cur.cell)
      else if (scenesAt(a, fps, F)[0] && a.scenes[scenesAt(a, fps, F)[0].index].panels.length) openCell(scenesAt(a, fps, F)[0].index, 0)
      else return
    } else if (e.key === 'Escape' && card) setCard(null)
    else return
    e.preventDefault()
  }

  // The card closes when the selection moves to something it doesn't offer, or its scene is gone.
  const pick = card?.picks[card.at]
  const cardLive =
    !!card &&
    !!pick &&
    card.hits.every((h) => p.arrangement.scenes.some((s) => s.id === h.scene.id)) &&
    (pick.kind === 'cover' ? layerSel === pick.cover.id : pick.clip < 0 ? !sel.keys.size : sel.keys.has(pick.hit.clips[pick.clip]?.key ?? ''))

  // The selected panel gets its resize handles right away (paused, no other mode on).
  const selPanel = cardLive && pick!.kind === 'clip' ? { sceneId: pick!.hit.scene.id, cell: pick!.hit.cell } : null
  const direct = usePanelDirect(
    p,
    selPanel,
    showDirectHandles({
      pick: selPanel ? 'clip' : cardLive ? 'cover' : null,
      playing: !!actions.playing,
      busy: !!actions.drawing || framing.active || layoutEdit.active,
      sceneShowing: !!selPanel && scenesAt(p.arrangement, fps, F).some((s) => p.arrangement.scenes[s.index]?.id === selPanel.sceneId)
    })
  )

  /**
   * The items a drag carries, as project items: Library items become new project items (or the
   * project's existing item for them). Locked, missing and sound-only items are left out and counted.
   */
  const resolveDrag = (pl: DragPayload): DragItems => resolveDragItems(pl, p, lib?.assets ?? [], actions.mediaProblem)

  /** Panel under a drag/drop client point at the frame now showing (or null off-panel). */
  const hitAtClient = (e: React.DragEvent): PanelHit | null => {
    const el = (e.currentTarget as HTMLElement).querySelector<HTMLElement>('.layer-handles') ?? (e.currentTarget as HTMLElement)
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) return null
    const fx = (e.clientX - r.left) / r.width
    const fy = (e.clientY - r.top) / r.height
    const Fnow = Math.floor((activePreview()?.now() ?? time) * fps + 1e-6)
    return hitPanels(effectiveArrangement(p), fps, W, H, gutter, Fnow, fx * W, fy * H)[0] ?? null
  }

  /** What dropping the dragged items at a client point would do, at the frame now showing. */
  const planAt = (e: React.DragEvent, pl: DragPayload, insert = e.shiftKey): (DropPlan & { use: ReturnType<typeof resolveDrag>; lengths: number[] }) | null => {
    const el = (e.currentTarget as HTMLElement).querySelector<HTMLElement>('.layer-handles') ?? (e.currentTarget as HTMLElement)
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) return null
    const fx = (e.clientX - r.left) / r.width
    const fy = (e.clientY - r.top) / r.height
    const Fnow = Math.floor((activePreview()?.now() ?? time) * fps + 1e-6)
    const hits = hitPanels(effectiveArrangement(p), fps, W, H, gutter, Fnow, fx * W, fy * H)
    const use = resolveDrag(pl)
    const cfg = hits[0] ? p.panels[hits[0].lane.index] : undefined
    const lengths = use.items.map((m) => itemDuration(m, p.render, cfg))
    const sequence = p.arrangement.scenes.filter((s) => !s.card).length > 1
    let plan = planDrop(hits, use.items, lengths, insert, sequence)
    if (!use.items.length && use.why) plan = { ...plan, op: null, label: use.why }
    else if (plan.op && use.skipped) plan = { ...plan, label: `${plan.label} (${use.skipped.toLocaleString()} left out: locked, missing or sound only)` }
    return { ...plan, use, lengths }
  }

  const sameDropRect = (a: PxRect | null, b: PxRect | null): boolean => a === b || (!!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h)

  const dropHandlers = {
    onDragOver: (e: React.DragEvent): void => {
      // Prefer named-subclip MIME when present: trimmed insert feedback (not full-media replace plan).
      if (isSubclipDrag(e.dataTransfer)) {
        e.preventDefault()
        const hit = hitAtClient(e)
        const cardScene = !!hit?.scene.card
        const ok = !!hit && !cardScene
        e.dataTransfer.dropEffect = ok ? 'copy' : 'none'
        const next = hit
          ? {
              label: cardScene
                ? 'An inserted scene has no panel media to add to'
                : `Insert trimmed subclip into panel ${hit.lane.index + 1}`,
              ok,
              rect: hit.rect
            }
          : { label: 'Drop onto a panel of the picture', ok: false, rect: null }
        setDropping((cur) => (cur && next && cur.label === next.label && cur.ok === next.ok && sameDropRect(cur.rect, next.rect) ? cur : next))
        return
      }
      const pl = draggedNow(e.dataTransfer)
      if (!pl) return
      e.preventDefault()
      const plan = planAt(e, pl)
      e.dataTransfer.dropEffect = plan?.op ? 'copy' : 'none'
      const next = plan ? { label: plan.label, ok: !!plan.op, rect: plan.hit?.rect ?? null } : null
      setDropping((cur) => (cur && next && cur.label === next.label && cur.ok === next.ok && sameDropRect(cur.rect, next.rect) ? cur : next))
    },
    onDragLeave: (e: React.DragEvent): void => {
      if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) setDropping(null)
    },
    onDrop: (e: React.DragEvent): void => {
      setDropping(null)
      // Prefer subclip MIME when present (library also sets media MIME): insert trimmed clip, refuse like media.
      if (isSubclipDrag(e.dataTransfer)) {
        e.preventDefault()
        endDrag()
        const eng = activePreview()
        if (eng?.getState().playing) eng.pause()
        const hit = hitAtClient(e)
        if (!hit) {
          setNote('Drop onto a panel of the picture')
          return
        }
        if (hit.scene.card) {
          setNote('An inserted scene has no panel media to add to')
          return
        }
        const shown = hit.clips[hit.active] ?? hit.clips[0]
        const where = { scene: hit.scene.id, panel: hit.lane.id, before: shown?.ref.clip ?? null }
        const sub = droppedSubclip(e.dataTransfer)
        if (!sub) {
          setNote("That subclip range can't be placed")
          return
        }
        const resolved = resolveSubclipDrop(sub, p, actions.mediaProblem)
        if (!resolved.ok) {
          setNote(resolved.why)
          return
        }
        if (!applySubclipDrop(where, resolved)) setNote('Could not place that subclip here')
        else setCard(null)
        return
      }
      const pl = droppedItems(e.dataTransfer)
      if (!pl) return
      e.preventDefault()
      endDrag()
      const eng = activePreview()
      if (eng?.getState().playing) eng.pause()
      // G6: the drop asks where the media goes (this clip, this scene only, the whole panel) at the drop point.
      const replace = planAt(e, pl, false)
      const scene = planAt(e, pl, true)
      if (!replace || !scene || !(replace.op || scene.op)) return
      setCard(null)
      setChooser({ x: e.clientX, y: e.clientY, replace, scene })
    }
  }

  type PlanUse = NonNullable<ReturnType<typeof planAt>>
  /** Carries out a drop in the scope chosen (each is one undo step). */
  const finishDrop = (scope: MediaScope, replace: PlanUse, scene: PlanUse): void => {
    setChooser(null)
    rememberDropScope(scope)
    const hit = scene.hit ?? replace.hit
    if (!hit) return
    const t = { scene: scene.scene, lane: scene.lane, laneIndex: hit.lane.index, clip: scene.op === 'insert' ? scene.clip : null, same: !replace.op }
    if (!applyDropScope(scope, t, scene.use, scene.lengths)) return
    // Record the project's use of Library items, as adding them does.
    const used = scene.use.assets
    if (used.length) {
      void window.api.library.op({ op: 'touch', ids: used.map((a) => a.id) })
      void window.api.library.prioritize(used.flatMap((a) => (a.prep === 'queued' ? [a.id] : [])))
    }
  }

  /** The chooser at the drop point: the default scope first, the others after; what can't be done says why. */
  const chooserView = chooser && (
    <ContextMenu
      x={chooser.x}
      y={chooser.y}
      onClose={() => setChooser(null)}
      items={dropChoices('clip', lastDropScope()).map((s, i): MenuItem => {
        const hit = chooser.replace.hit ?? chooser.scene.hit
        const plan = s === 'clip' ? chooser.replace : chooser.scene
        const why =
          s === 'panel'
            ? !hit
              ? 'Drop onto a panel'
              : hit.scene.card
                ? 'An inserted scene has no panel media to add to'
                : panelAddRefusal(p, hit.lane.index)
            : plan.op
              ? null
              : plan.label
        const empty = !(chooser.replace.hit ?? chooser.scene.hit)?.clips.length
        const name = s === 'clip' && empty ? 'Fill this panel’s black end' : SCOPE_LABEL[s]
        return {
          label: `${name}${i === 0 ? ' (default)' : ''}`,
          disabled: !!why,
          title: why ?? SCOPE_TIP[s],
          onSelect: () => finishDrop(s, chooser.replace, chooser.scene)
        }
      })}
    />
  )

  const dropView = dropping && (
    <>
      {dropping.rect && <div className={`panel-outline drop ${dropping.ok ? '' : 'refused'}`} style={pct(dropping.rect, W, H)} aria-hidden />}
      <div className={`preview-drop-label ${dropping.ok ? '' : 'refused'}`} role="status">
        {dropping.label}
      </div>
    </>
  )

  /** Current panel media at the playhead (for “Blur of current media”). */
  const currentPanelMedia = (): MediaItem | null => {
    const a = effectiveArrangement(p)
    const on = scenesAt(a, fps, F)[0]
    if (!on) return null
    const hit = hitPanels(a, fps, W, H, gutter, F, W / 2, H / 2)[0]
    const clip = hit?.clips[Math.max(0, hit.active)]
    const id = clip?.sourceId
    if (!id) return null
    return p.media.find((m) => m.id === id) ?? p.layerMedia?.find((m) => m.id === id) ?? null
  }

  const runBg = (err: string | null, index = 0): void => {
    if (err) setDrawNote(err)
    else selectBgLayer(index)
  }

  const emptyBgMenuItems = (menu: { x: number; y: number; scope: string; index: number }): MenuItem[] => {
    const own = menu.scope === 'project' ? p.render.effects?.background : p.arrangement.scenes.find((s) => s.id === menu.scope)?.effects?.background
    const layers = layerList(own)
    const assets = lib?.assets ?? []
    const sc = sceneNow()
    const addWhy = sc ? previewAddRefusal(p, sc.id) : 'There is no scene at the playhead.'
    const spec = buildEmptyBgMenuSpec({
      layers,
      index: menu.index,
      hasCurrentMedia: !!currentPanelMedia(),
      hasLibraryImage: assets.some((a) => (a.kind === 'image' || a.kind === 'gif') && !!a.src),
      hasLibraryVideo: assets.some((a) => a.kind === 'video' && !!a.src),
      addPanelWhy: addWhy
    })
    const close = (): void => setBgMenu(null)
    const pickComputer = (kinds: Array<MediaItem['kind']>): void => {
      close()
      void pickBackgroundFiles(false).then(({ items }) => {
        const file = items.find((m) => kinds.includes(m.kind))
        if (!file) {
          if (items.length) setDrawNote(`Choose a ${kinds.join(' or ')} file`)
          return
        }
        runBg(bgSetOrAddMedia(menu.scope, menu.index, [file]), menu.index)
      })
    }
    const applyLibrary = (a: AssetView): void => {
      close()
      const media = assetToMedia(a)
      if (!media) {
        setDrawNote('That Library item can’t be used as a background')
        return
      }
      runBg(bgSetOrAddMedia(menu.scope, menu.index, [media]), menu.index)
    }
    const librarySub = (kinds: Array<AssetView['kind']>): MenuItem[] => {
      const list = assets.filter((a) => kinds.includes(a.kind) && !!a.src).slice(0, 40)
      if (!list.length) return [{ label: 'None in Library', disabled: true }]
      return list.map((a) => ({
        label: assetTitle(a),
        onSelect: () => applyLibrary(a)
      }))
    }
    const onAdd = (action: EmptyBgAddAction): void => {
      if (action === 'colour') {
        close()
        pickColour('#808080', (c) => runBg(bgSetOrAddColour(menu.scope, menu.index, c), menu.index)) // design-check-allow: default colour of a new background
        return
      }
      if (action === 'imageComputer') return pickComputer(['image', 'gif'])
      if (action === 'videoComputer') return pickComputer(['video'])
      if (action === 'blurCurrent') {
        close()
        const m = currentPanelMedia()
        if (!m) {
          setDrawNote('No panel media at the playhead')
          return
        }
        runBg(bgSetOrAddMedia(menu.scope, menu.index, [m], { fit: 'blur', label: 'Blur of current media' }), menu.index)
      }
    }
    const bind = (items: ReturnType<typeof buildEmptyBgMenuSpec>): MenuItem[] =>
      items.map((it): MenuItem => {
        if (it.separator) return { separator: true, label: '' }
        if (it.id === 'add:imageLibrary') {
          return { label: it.label, disabled: it.disabled, title: it.title, items: librarySub(['image', 'gif']) }
        }
        if (it.id === 'add:videoLibrary') {
          return { label: it.label, disabled: it.disabled, title: it.title, items: librarySub(['video']) }
        }
        if (it.items) {
          return {
            label: it.label,
            disabled: it.disabled,
            title: it.title,
            items: bind(it.items)
          }
        }
        const id = it.id
        return {
          label: it.label,
          disabled: it.disabled,
          title: it.title,
          onSelect: () => {
            if (id.startsWith('add:')) {
              onAdd(id.slice(4) as EmptyBgAddAction)
              return
            }
            if (id.startsWith('split:')) {
              close()
              const preset = id.slice(6)
              const err = bgLayerOp('Split background', { op: 'background.split', args: { scope: menu.scope, preset, index: menu.index } })
              runBg(err, menu.index)
              return
            }
            if (id === 'rename') {
              close()
              const layer = layers[menu.index]
              setBgRename({
                x: menu.x,
                y: menu.y,
                scope: menu.scope,
                index: menu.index,
                value: layer?.name ?? '',
                placeholder: layerName(undefined, menu.index)
              })
              return
            }
            if (id === 'addPanel') {
              close()
              if (!sc) {
                setDrawNote('There is no scene at the playhead.')
                return
              }
              const r = addPanelToScene(sc.id, null)
              setDrawNote(r.message)
              if (r.ok) openNew({ scene: r.scene, index: r.index })
              return
            }
            if (id === 'remove') {
              close()
              runBg(bgLayerOp('Remove background', { op: 'background.removeLayer', args: { scope: menu.scope, index: menu.index } }), Math.max(0, menu.index - 1))
              return
            }
            if (id === 'reset') {
              close()
              bgReset(menu.scope)
              selectBgLayer(0)
            }
          }
        }
      })
    return bind(spec)
  }

  const outline = (
    <>
      {dropView}
      {outlined.map((o) =>
        time >= o.from && time < o.to
          ? o.rects.map((r, i) => <div key={`${o.sceneIndex}:${o.cells[i]}`} className={`panel-outline ${i ? 'mirror' : ''}`} style={pct(r, W, H)} aria-hidden />)
          : null
      )}
      {cardLive && pick!.kind === 'clip' && pick!.clip < 0 && <div className="panel-outline empty" style={pct(pick!.hit.rect, W, H)} aria-hidden />}
      {framing.view}
      {framing.note && !framing.active && (
        <div className="preview-badge" role="status" onPointerDown={() => framing.clearNote()}>
          {framing.note}
        </div>
      )}
      {layoutEdit.view}
      {direct.view}
      {panelMenu.view}
      {chooserView}
      {bgMenu && (
        <ContextMenu x={bgMenu.x} y={bgMenu.y} onClose={() => setBgMenu(null)} items={emptyBgMenuItems(bgMenu)} />
      )}
      {bgRename && (
        <TitlePrompt
          x={bgRename.x}
          y={bgRename.y}
          heading="Rename background"
          value={bgRename.value}
          placeholder={bgRename.placeholder}
          hint="Enter saves · Esc cancels · empty restores the automatic name"
          onApply={(t) => {
            const err = bgLayerOp('Rename background', { op: 'background.setLayer', args: { scope: bgRename.scope, index: bgRename.index, name: t.trim() || ' ' } })
            if (err) setDrawNote(err)
            else selectBgLayer(bgRename.index)
          }}
          onClose={() => setBgRename(null)}
        />
      )}
      <input
        ref={colourInput}
        type="color"
        className="sr-only"
        aria-hidden
        tabIndex={-1}
        onChange={(e) => {
          const apply = colourApply.current
          colourApply.current = null
          apply?.(e.target.value)
        }}
      />
      {drawNote && (
        <div className="preview-badge" role="status" onPointerDown={() => setDrawNote(null)}>
          {drawNote}
        </div>
      )}
      {layoutEdit.note && !layoutEdit.active && (
        <div className="preview-badge" role="status" onPointerDown={() => layoutEdit.clearNote()}>
          {layoutEdit.note}
        </div>
      )}
    </>
  )

  const cardView = cardLive ? renderCard() : null

  function renderCard(): React.JSX.Element {
    const c = card!
    const pk = pick!
    const clipPick = (pk.kind === 'clip' ? pk : c.picks.find((x) => x.kind === 'clip')) as Extract<Pick, { kind: 'clip' }> | undefined
    const hit = clipPick?.hit
    const clip = hit && clipPick!.clip >= 0 ? hit.clips[clipPick!.clip] : null
    const located = clip ? p.arrangement.scenes[hit!.sceneIndex]?.panels.find((x) => x.id === clip.ref.panel)?.clips.find((x) => x.id === clip.ref.clip) : null
    const item = clip?.sourceId ? media.get(clip.sourceId) : undefined
    const unavailable = item ? (actions.mediaProblem?.(item) ?? (item.missing ? 'Missing' : null)) : null
    const panelNo = hit ? hit.panel.index + 1 : 0
    const where = hit ? `${panelLabel(hit.panel.index, p.panels[hit.panel.index])}${hit.panel.mirrorOf !== null ? ` (mirrors panel ${hit.panel.mirrorOf + 1})` : ''} · ${sceneName(p, hit.sceneIndex)}` : ''
    const label = (x: Pick): string => {
      if (x.kind === 'cover') return `${x.cover.kind === 'text' ? 'Text' : 'Overlay'}: ${x.cover.name}`
      const cl = x.hit.clips[x.clip]
      const it = cl?.sourceId ? media.get(cl.sourceId) : undefined
      const name = !cl ? 'Empty (black)' : cl.sourceId ? displayTitle(it) || 'Missing item' : 'Black filler'
      const side = [x.hit.sceneRole !== 'only' ? `${roleLabel[x.hit.sceneRole]} scene` : '', cl && cl.role !== 'only' ? `${roleLabel[cl.role]} clip` : ''].filter(Boolean).join(', ')
      return `${panelLabel(x.hit.panel.index, p.panels[x.hit.panel.index])}: ${name}${side ? ` (${side})` : ''}`
    }
    const go = (section: string, inner?: string): void => {
      actions.onLeaveFocus?.()
      setNote(openSection(section, inner) ? null : 'That section isn\'t shown here. Switch to Advanced to see it.')
    }
    const empty = !!clipPick && (!clip || !clip.sourceId)
    const candidates = replacing ? replaceList() : []
    return (
      <div className="panel-card" role="region" aria-label="Selected in the preview">
        <div className="panel-card-head">
          <strong>{pk.kind === 'cover' ? label(pk) : clip ? label(pk) : `${panelLabel(panelNo - 1, p.panels[panelNo - 1])}: empty`}</strong>
          {hit && <span className="muted small"> {where}</span>}
          <button className="icon-btn panel-card-close" aria-label="Close" title="Close (Esc)" onClick={() => setCard(null)}>
            ✕
          </button>
        </div>
        {c.picks.length > 1 && (
          <div className="panel-card-picks" role="radiogroup" aria-label="What's under this point (top first)">
            <span className="muted small">Here (top first; click the same spot again or Alt+click for underneath):</span>
            {c.picks.map((x, i) => (
              <button key={i} role="radio" aria-checked={i === c.at} className={`chip ${i === c.at ? 'on' : ''}`} onClick={() => choose(c, i)}>
                {label(x)}
              </button>
            ))}
          </div>
        )}
        {unavailable && <div className="small warn-text">This clip's item is {unavailable.toLowerCase()}: it shows as a note in the preview. Replace it, or unlock or relink it.</div>}
        {empty && <div className="small muted">{clip ? 'This clip is a black filler.' : 'This panel has run out of clips here and shows black.'} Add media to fill it (the timing stays).</div>}
        {pk.kind === 'cover' && pk.cover.kind === 'text' && textActions(pk.cover.id)}
        {pk.kind === 'cover' && pk.cover.kind === 'layer' && layerActions(pk.cover.id)}
        {hit && (
          <div className="panel-card-actions">
            {clip && advanced && (
              <button
                disabled={!clip.sourceId || !!unavailable}
                title={
                  unavailable
                    ? `This clip's item is ${unavailable.toLowerCase()}, so it can't be framed. Unlock or relink it, or replace it.`
                    : !clip.sourceId
                      ? 'A black filler has no picture to frame'
                      : 'Move and zoom the picture inside this panel (this clip only): drag to pan, mouse wheel or +/- to zoom, arrows to nudge. Enter keeps, Esc cancels. Or double-click the panel.'
                }
                onClick={() => {
                  if (framing.start(hit, clipPick!.clip)) setCard(null)
                }}
              >
                Frame this clip <span className="muted small">(this clip)</span>
              </button>
            )}
            {clip && (
              <button title="Edit this clip only (its length, look, crop, sound) in Clips. Other clips are unchanged." onClick={() => go('clips')}>
                Edit clip <span className="muted small">(this clip)</span>
              </button>
            )}
            <button
              title={`Settings of panel ${panelNo}: what it plays, framing, flip. They apply to panel ${panelNo} in every scene that has it.`}
              onClick={() => {
                actions.onPanelSettings?.(hit.panel.index)
                go('layout', '[data-panel-settings]')
              }}
            >
              Panel settings <span className="muted small">(panel {panelNo})</span>
            </button>
            {advanced && (
              <button
                title={`Open panel ${panelNo} of this scene in a monitor window of its own, for example on another display. It follows the playhead, shows no sound and closing it keeps the panel.`}
                onClick={() => {
                  void openPanelMonitor({ scene: hit.scene.id, panel: hit.panel.id }, (id) => {
                    const ref = parseMonitorId(id)
                    return ref ? resolveMonitor(p, ref).label : 'a monitor'
                  })
                  setCard(null)
                }}
              >
                Monitor <span className="muted small">(panel {panelNo} in this scene)</span>
              </button>
            )}
            <button
              title={`Keep just panel ${panelNo} of this scene, as it looks at the playhead and at the full output size, to use as a Library thumbnail (Library > thumbnail > capture). Titles and overlays over it are included; handles and outlines are not.`}
              onClick={() => {
                void capturePanel(p, hit.rect, panelNo).then((m) => setNote(m))
              }}
            >
              Use panel as thumbnail <span className="muted small">(panel {panelNo})</span>
            </button>
            {actions.onAddToPanel && !hit.scene.card && (
              <button
                title={`${SCOPE_TIP.panel} Project media, files from disk, or (by right-click) Library items. Now: ${poolSummary(p, hit.panel.index).text}.`}
                onClick={() => {
                  setCard(null)
                  actions.onAddToPanel?.(hit.panel.index)
                }}
              >
                Add files to panel {panelNo}… <span className="muted small">(whole panel · {poolSummary(p, hit.panel.index).text})</span>
              </button>
            )}
            <AddPanelButton scene={hit.scene.id} compact onAdded={openNew} />
            {actions.onDrawPanel && (
              <button
                disabled={!!previewDrawRefusal(p, hit.scene.id)}
                title={previewDrawRefusal(p, hit.scene.id) ?? 'Drag a rectangle on the picture to make a new panel there, in this scene only (Esc leaves)'}
                onClick={() => {
                  setCard(null)
                  actions.onDrawPanel?.()
                }}
              >
                Draw panel
              </button>
            )}
            <button title="The layout of this scene: how many panels and where they sit, spacing and framing." onClick={() => go('layout')}>
              Scene layout <span className="muted small">({sceneName(p, hit.sceneIndex) === 'The montage' ? 'whole montage' : sceneName(p, hit.sceneIndex).toLowerCase()})</span>
            </button>
            {advanced && (
              <button
                title="Move and resize this scene's panels right here in the preview: drag a panel, or its edges and corners. A built-in layout becomes a custom one for this scene only. Esc or Done leaves."
                onClick={() => {
                  if (layoutEdit.start(hit.scene.id)) setCard(null)
                }}
              >
                Edit layout here <span className="muted small">({sceneName(p, hit.sceneIndex) === 'The montage' ? 'whole montage' : 'this scene'})</span>
              </button>
            )}
            <button
              disabled={!!duplicateWhy(hit.panel.index) || !!hit.scene.card}
              title={duplicateWhy(hit.panel.index) ?? (hit.scene.card ? 'Panels of inserted scenes can’t be duplicated' : `Copy panel ${panelNo} with its media, clips and effects as a new last panel (one undo step)`)}
              onClick={() => setNote(duplicatePanelNow(hit.panel.index).message)}
            >
              Duplicate panel <span className="muted small">(panel {panelNo})</span>
            </button>
            {(['forward', 'backward'] as const).map((how) => {
              const why = restackReason(hit.scene.id, hit.panel.id, how)
              const keys = how === 'forward' ? 'Ctrl+]' : 'Ctrl+['
              return (
                <button key={how} disabled={!!why} title={why ?? `Change which overlapping panel is in front in this scene (${keys}; Shift: all the way)`} onClick={() => setNote(restackNow(hit.scene.id, hit.panel.id, how).message)}>
                  {how === 'forward' ? 'Bring forward' : 'Send backward'}
                </button>
              )
            })}
            <button
              aria-expanded={replacing}
              title={`${empty ? 'Choose a project item for this panel. It fills the black part; nothing else moves.' : 'Put another project item into this clip only. Its place and length stay; a shorter video loops.'} Or drag an item from Media onto the panel (hold Shift to insert it before the clip instead).`}
              onClick={() => {
                setReplaceScope('clip')
                setReplacing(!replacing)
              }}
            >
              {empty ? 'Add media…' : 'Replace media…'} <span className="muted small">({clip ? 'this clip' : `panel ${panelNo} here`})</span>
            </button>
            <button
              title={`${SCOPE_TIP.scene} The new clips go before the clip at the playhead, or fill the panel’s black end.`}
              onClick={() => {
                setReplaceScope('scene')
                setReplacing(true)
              }}
            >
              Add media… <span className="muted small">(this scene only)</span>
            </button>
            {clip && (
              <button
                title="Scroll the timeline to this clip (the zoom stays)"
                onClick={() => setNote(revealInTimeline(clip.key) ? null : 'The timeline isn\'t shown. Open it in Advanced to see this clip.')}
              >
                Reveal in timeline
              </button>
            )}
          </div>
        )}
        {hit && <PanelVisibility key={`${hit.scene.id}/${hit.panel.id}`} sceneId={hit.scene.id} panelId={hit.panel.id} quick={!advanced} onDeleted={() => setCard(null)} />}
        <div className="panel-card-actions">
          {hit && (
            <button title={`Add a text at the playhead here, inside panel ${panelNo} of this scene (cut off at its edges). Type its words straight away.`} onClick={() => addText(c.fx, c.fy, 'panel')}>
              Add text here <span className="muted small">(panel {panelNo})</span>
            </button>
          )}
          <button title="Add a text at the playhead here, over the whole picture. Type its words straight away." onClick={() => addText(c.fx, c.fy, 'frame')}>
            Add text here <span className="muted small">(whole frame)</span>
          </button>
        </div>
        {note && (
          <div className="small muted" role="status">
            {note}
          </div>
        )}
        {replacing && hit && (
          <div className="panel-card-replace">
            <div className="row" role="radiogroup" aria-label="Where the chosen item goes">
              {(['clip', 'scene'] as const).map((s) => (
                <button key={s} role="radio" aria-checked={replaceScope === s} className={`chip ${replaceScope === s ? 'on' : ''}`} title={SCOPE_TIP[s]} onClick={() => setReplaceScope(s)}>
                  {SCOPE_LABEL[s]}
                </button>
              ))}
            </div>
            <input type="search" placeholder="Find in project media" aria-label="Find in project media" value={query} onChange={(e) => setQuery(e.target.value)} autoFocus />
            {!p.media.length && <div className="small muted">The project has no media yet. Add some under Media first.</div>}
            <ul className="panel-card-list" aria-label="Project media">
              {candidates.slice(0, LIST_MAX).map(({ m, problem }) => (
                <li key={m.id}>
                  <button
                    disabled={!!problem || (replaceScope === 'clip' && m.id === clip?.sourceId)}
                    title={problem ? `Can't be used: ${problem.toLowerCase()}` : replaceScope === 'clip' && m.id === clip?.sourceId ? 'Already in this clip' : `${replaceScope === 'scene' ? 'Add' : 'Use'} ${displayTitle(m)} ${replaceScope === 'scene' ? 'to this scene only' : 'here'}`}
                    onClick={() => {
                      setReplacing(false)
                      if (replaceScope === 'scene') addToScene(hit.scene.id, hit.lane.id, clip?.ref.clip ?? null, [m], [itemDuration(m, p.render, p.panels[hit.lane.index])])
                      else if (clip) replaceClipMedia(clip.ref, m)
                      else fillEmptyPanel(hit.scene.id, hit.lane.id, m)
                      setCard(null)
                    }}
                  >
                    {displayTitle(m)} <span className="muted small">{m.kind}{problem ? ` · ${problem.toLowerCase()}` : ''}</span>
                  </button>
                </li>
              ))}
            </ul>
            {candidates.length > LIST_MAX && <div className="small muted">{(candidates.length - LIST_MAX).toLocaleString()} more; type to narrow the list.</div>}
            {located && item?.kind === 'video' && <div className="small muted">A replacement shorter than the clip loops, as clips do; its hold at the end stays.</div>}
          </div>
        )}
      </div>
    )
  }

  /** Reset position, layer order and Remove for a text picked in the preview (spec §21). */
  function textActions(id: string): React.JSX.Element | null {
    const texts = p.arrangement.texts ?? []
    const i = texts.findIndex((x) => x.id === id)
    if (i < 0) return null
    const t = texts[i]
    const why = t.locked ? 'Locked for editing: unlock it in the Text panel first' : null
    const top = i === texts.length - 1
    const bottom = i === 0
    return (
      <div className="panel-card-actions">
        <button disabled={!!why} title={why ?? 'Put the text box back in its default place and size (one undo step)'} onClick={() => resetTextPosition(id)}>
          Reset position
        </button>
        <button disabled={!!why || top} title={why ?? (top ? 'Already over every other text' : 'Draw it over the next text up (Ctrl+])')} onClick={() => arrangeText(id, 'up')}>
          Forward
        </button>
        <button disabled={!!why || bottom} title={why ?? (bottom ? 'Already under every other text' : 'Draw it under the next text down (Ctrl+[)')} onClick={() => arrangeText(id, 'down')}>
          Backward
        </button>
        <button disabled={!!why || top} title={why ?? (top ? 'Already over every other text' : 'Draw it over all other texts (Ctrl+Shift+])')} onClick={() => arrangeText(id, 'front')}>
          To front
        </button>
        <button disabled={!!why || bottom} title={why ?? (bottom ? 'Already under every other text' : 'Draw it under all other texts (Ctrl+Shift+[)')} onClick={() => arrangeText(id, 'back')}>
          To back
        </button>
        <button
          className="danger"
          disabled={!!why}
          title={why ?? 'Delete this text from the project (Delete key; Undo brings it back)'}
          onClick={() => {
            removeText(id)
            setCard(null)
          }}
        >
          Remove text
        </button>
      </div>
    )
  }

  /** Reset position for an overlay picked in the preview (spec §22). */
  function layerActions(id: string): React.JSX.Element | null {
    const l = (p.arrangement.layers ?? []).find((x) => x.id === id)
    if (!l) return null
    const why = l.locked ? 'Locked: unlock it in Overlays first' : null
    return (
      <div className="panel-card-actions">
        <button disabled={!!why} title={why ?? 'Put the overlay back where its kind is placed when added: a file centred, a shape in the middle, a preset over the whole frame or panel (one undo step)'} onClick={() => resetLayerPosition(id)}>
          Reset position
        </button>
      </div>
    )
  }

  function replaceList():{ m: MediaItem; problem: string | null }[] {
    const q = query.trim().toLowerCase()
    const out: { m: MediaItem; problem: string | null }[] = []
    for (const m of p.media) {
      if (q && !displayTitle(m).toLowerCase().includes(q) && !m.name.toLowerCase().includes(q)) continue
      out.push({ m, problem: actions.mediaProblem?.(m) ?? (m.missing ? 'Missing' : null) })
    }
    return out
  }

  return { onPoint, onDoublePoint, onContext, onKey, addText, outline, card: cardView, cardOpen: cardLive, dropHandlers, framing: framing.active || layoutEdit.active, direct: { bodyAt: direct.bodyAt, bodyDown: direct.bodyDown }, sceneNow, openNew, drawRects, drawDone, setDrawNote }
}
