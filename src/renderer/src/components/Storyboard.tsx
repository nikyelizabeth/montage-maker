import { useEffect, useMemo, useRef, useState } from 'react'
import type { Scene } from '../../../shared/montage/model'
import type { MediaKind, Project } from '../../../shared/types'
import { Thumb, onProtectedThumbsForgotten } from './Thumb'
import { SceneShot } from './SceneShot'
import { StoryboardOutline } from './StoryboardOutline'
import type { Outline } from '../../../shared/storyboardOutline'
import { AddPanelButton } from './AddPanelButton'
import { gridLayout, gridOf, PanelsSelect } from './InsertedScenes'
import { panelCount } from '../../../shared/montage/layouts'
import { setScenePanels } from '../store/scenes'
import { getTimelineView, patchTimelineView, useTimelineView } from '../store/timelineView'
import {
  clickSelection,
  dropIndex,
  navigatorScroll,
  navigatorWindow,
  nextMatch,
  parseJump,
  sceneIndexAt,
  sceneSourceId,
  scrollToTile,
  searchScenes,
  visibleRange
} from '../../../shared/storyboard'

/** Width of a tile (with its gap) in px. */
const TILE = 124
/** Clips listed in the per-scene media browser at most (a scene can hold many). */
const BROWSER_MAX = 120

interface Props {
  scenes: readonly Scene[]
  labels: readonly string[]
  /** Library item id -> file path. */
  paths: ReadonlyMap<string, string>
  /** Item id -> kind (videos and GIFs get the muted hover preview). */
  kinds: ReadonlyMap<string, MediaKind>
  /** Item id -> display name (searched by the jump box and shown in the media browser). */
  names: ReadonlyMap<string, string>
  selected: readonly string[]
  /** Playhead time in seconds (marks the scene it is in). */
  time: number
  editable: boolean
  /** Click on a tile: selection only plus moving the playhead; no content change. */
  onPick: (ids: string[], scene: Scene) => void
  onMove: (id: string, to: number) => void
  /** Explicit preview: seek to the scene and play it. */
  onPreview?: (scene: Scene) => void
  /** A clip in the scene's media browser: reveal it on the timeline and show it in the preview. */
  onPickClip?: (scene: Scene, panelId: string, clipId: string, at: number) => void
  /** A time typed in the jump box. */
  onSeek?: (t: number) => void
  /** Scroll the Timeline to a scene (view only). */
  onShowInTimeline?: (scene: Scene) => void
  /** The derived outline; without it the Storyboard only offers tiles. */
  outline?: Outline
  /** The project, for the mid-scene preview pictures of the scenes (without it the first clip's thumbnail shows). */
  project?: Project
}

const fmt = (s: number): string => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : `${Math.round(s * 10) / 10}s`)

/** Scene tiles for jumping around and reordering. Only the tiles near the view exist in the DOM. */
export function Storyboard({ scenes, labels, paths, kinds, names, selected, time, editable, onPick, onMove, onPreview, onPickClip, onSeek, onShowInTimeline, outline, project }: Props): React.JSX.Element {
  const tv = useTimelineView()
  const asOutline = !!outline && tv.sbMode === 'outline'
  const openSet = useMemo(() => new Set(tv.sbOpen), [tv.sbOpen])
  const toggleOpen = (key: string): void => {
    const s = new Set(getTimelineView().sbOpen)
    if (!s.delete(key)) s.add(key)
    patchTimelineView({ sbOpen: [...s] })
  }
  const durations = useMemo(() => new Map((project?.media ?? []).map((m) => [m.id, m.naturalDuration ?? undefined])), [project?.media])
  const box = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const [scroll, setScroll] = useState({ left: 0, w: 800 })
  const [barW, setBarW] = useState(300)
  const [, bump] = useState(0)
  const [drag, setDrag] = useState<{ id: string; over: number } | null>(null)
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<{ q: string; matches: number[]; at: number } | null>(null)
  const [browse, setBrowse] = useState(false)
  // Protected thumbnails are dropped on lock: redraw at once so no decrypted picture stays in the DOM.
  useEffect(() => onProtectedThumbsForgotten(() => bump((n) => n + 1)), [])
  useEffect(() => {
    const el = box.current
    if (!el) return
    const measure = (): void => {
      setScroll({ left: el.scrollLeft, w: el.clientWidth })
      if (bar.current) setBarW(bar.current.clientWidth)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const current = sceneIndexAt(scenes, time)
  const [from, to] = visibleRange(scenes.length, TILE, scroll.left, scroll.w)
  const selIdx = scenes.findIndex((s) => s.id === selected[0])
  const move = (delta: number): void => {
    if (selIdx >= 0 && selected.length === 1) onMove(scenes[selIdx].id, selIdx + delta)
  }
  /** Scrolls the strip so a scene's tile is in the middle, selects it and moves the playhead there. */
  const goTo = (i: number): void => {
    const n = Math.max(0, Math.min(scenes.length - 1, i))
    if (!scenes[n]) return
    const el = box.current
    if (el) el.scrollLeft = scrollToTile(n, TILE, el.clientWidth, scenes.length)
    onPick([scenes[n].id], scenes[n])
  }
  // Selection made elsewhere (Timeline, Preview): bring that scene's tile into view.
  const firstSel = selected[0]
  useEffect(() => {
    const el = box.current
    const i = firstSel ? scenes.findIndex((s) => s.id === firstSel) : -1
    if (!el || i < 0) return
    const x0 = i * TILE
    if (x0 < el.scrollLeft || x0 + TILE > el.scrollLeft + el.clientWidth) el.scrollLeft = scrollToTile(i, TILE, el.clientWidth, scenes.length)
    // Only the selection drives this; the strip may scroll freely afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstSel])
  const textOf = (i: number): string => {
    const s = scenes[i]
    const parts = [labels[i] ?? '', `scene ${i + 1}`]
    for (const p of s.panels) for (const c of p.clips) if (c.sourceId) parts.push(names.get(c.sourceId) ?? '')
    return parts.join(' ')
  }
  const jump = (dir: 1 | -1 = 1): void => {
    const j = parseJump(query)
    if (!j) return
    if (j.kind === 'scene') return goTo(j.index)
    if (j.kind === 'time') {
      const i = sceneIndexAt(scenes, j.t)
      if (i >= 0) goTo(i)
      return onSeek?.(j.t)
    }
    const matches = found?.q === j.q ? found.matches : searchScenes(scenes.length, textOf, j.q)
    const at = found?.q === j.q ? found.at : current
    const n = nextMatch(matches, at, dir)
    setFound({ q: j.q, matches, at: n })
    if (n >= 0) goTo(n)
  }
  const tiles: React.JSX.Element[] = []
  for (let i = from; i < to; i++) {
    const s = scenes[i]
    const src = sceneSourceId(s)
    const path = src ? paths.get(src) : undefined
    const on = selected.includes(s.id)
    const hit = found?.matches.includes(i) ?? false
    tiles.push(
      <div
        key={s.id}
        role="option"
        aria-selected={on}
        tabIndex={-1}
        className={`sb-tile${on ? ' on' : ''}${i === current ? ' now' : ''}${hit ? ' hit' : ''}${drag?.over === i && drag.id !== s.id ? ' drop' : ''}`}
        style={{ left: i * TILE }}
        draggable={editable}
        title={`${labels[i]}, ${fmt(s.duration)}. Click selects it and moves the playhead${editable ? '; drag to reorder' : ''}. Rest the pointer on a video for a muted preview.`}
        onClick={(e) => onPick(clickSelection(selected, s.id, e.ctrlKey || e.metaKey || e.shiftKey), s)}
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', s.id)
          e.dataTransfer.effectAllowed = 'move'
          setDrag({ id: s.id, over: i })
        }}
        onDragOver={(e) => {
          if (!drag) return
          e.preventDefault()
          if (drag.over !== i) setDrag({ ...drag, over: i })
          // Auto-scroll while dragging near either end of the strip.
          const el = box.current
          if (el) {
            const x = e.clientX - el.getBoundingClientRect().left
            if (x < 40) el.scrollLeft -= 24
            else if (x > el.clientWidth - 40) el.scrollLeft += 24
          }
        }}
        onDragEnd={() => setDrag(null)}
        onDrop={(e) => {
          e.preventDefault()
          const el = box.current
          const at = el ? dropIndex(e.clientX - el.getBoundingClientRect().left + el.scrollLeft, TILE, scenes.length) : i
          if (drag) onMove(drag.id, at)
          setDrag(null)
        }}
      >
        <div className="sb-pic">
          <SceneShot project={project} scene={s}>
            {path ? <Thumb file={path} kind={kinds.get(src!) ?? 'image'} preview duration={durations.get(src!)} /> : <span>{s.card ? '▭' : ''}</span>}
          </SceneShot>
        </div>
        <div className="sb-cap">
          <b>{labels[i]}</b> <span className="muted">{fmt(s.duration)}</span>
        </div>
      </div>
    )
  }
  const contentW = scenes.length * TILE
  const win = navigatorWindow(scroll.left, scroll.w, contentW, barW)
  const nav = (x: number): void => {
    const el = box.current
    if (el) el.scrollLeft = navigatorScroll(x, el.clientWidth, contentW, barW)
  }
  const sel = selIdx >= 0 && selected.length === 1 ? scenes[selIdx] : null
  const clips = useMemo(() => {
    if (!browse || !sel) return []
    const out: { panel: string; panelNo: number; id: string; src: string; start: number; duration: number }[] = []
    for (const p of sel.panels)
      for (const c of p.clips) {
        if (!c.sourceId || out.length >= BROWSER_MAX) continue
        out.push({ panel: p.id, panelNo: p.index + 1, id: c.id, src: c.sourceId, start: c.start, duration: c.duration })
      }
    return out
  }, [browse, sel])
  return (
    <div className="sb-wrap" role="group" aria-label="Storyboard">
      <div className="sb-bar">
        <button disabled={current <= 0} title="Previous scene" onClick={() => goTo(current - 1)}>
          ⏮
        </button>
        <button disabled={current < 0 || current >= scenes.length - 1} title="Next scene" onClick={() => goTo(current + 1)}>
          ⏭
        </button>
        <input
          type="search"
          className="sb-jump"
          value={query}
          placeholder="Jump: scene 12, 1:23, or a name"
          aria-label="Jump to a scene, a time, or search scene and file names"
          title="Type a scene number (12 or scene 12), a time (1:23, 90s, 2m) or part of a scene or file name, then Enter. Enter again goes to the next match; Shift+Enter to the previous. Nothing is hidden or changed."
          onChange={(e) => {
            setQuery(e.target.value)
            setFound(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') jump(e.shiftKey ? -1 : 1)
            e.stopPropagation()
          }}
        />
        {found && (
          <span className="muted small" role="status">
            {found.matches.length ? `${found.matches.length >= 500 ? '500+' : found.matches.length} match${found.matches.length === 1 ? '' : 'es'}` : 'No match'}
          </span>
        )}
        <span className="sb-spacer" />
        {outline && (
          <span className="sb-mode" role="group" aria-label="Storyboard view">
            <button aria-pressed={!asOutline} title="Scene tiles in a strip" onClick={() => patchTimelineView({ sbMode: 'tiles' })}>
              Tiles
            </button>
            <button aria-pressed={asOutline} title="Scenes as an outline with their panels, texts, backgrounds and overlays" onClick={() => patchTimelineView({ sbMode: 'outline' })}>
              Outline
            </button>
          </span>
        )}
        {editable && sel?.card && (
          <PanelsSelect
            label="Panels of the selected scene"
            value={gridOf(sel) ?? -1}
            custom={gridOf(sel) === null ? panelCount(sel.layout) : undefined}
            onChange={(g) => setScenePanels(sel.id, gridLayout(g) ?? null)}
          />
        )}
        {editable && <AddPanelButton />}
        {onShowInTimeline && (
          <button disabled={!sel} title="Scroll the Timeline to the selected scene and move the playhead there" onClick={() => sel && onShowInTimeline(sel)}>
            Show in Timeline
          </button>
        )}
        {onPreview && (
          <button disabled={!sel} title="Preview the selected scene: seek to it and play. Nothing is changed." onClick={() => sel && onPreview(sel)}>
            ▶ Preview
          </button>
        )}
        <button hidden={asOutline} aria-pressed={browse} disabled={!sel} title="Show the selected scene's clips as pictures; click one to reveal it on the timeline and show it in the preview" onClick={() => setBrowse((v) => !v)}>
          Clips
        </button>
      </div>
      {asOutline && outline && (
        <StoryboardOutline project={project} outline={outline} scenes={scenes} paths={paths} kinds={kinds} names={names} selected={selected} current={current} open={openSet} onToggle={toggleOpen} onPick={onPick} onPickClip={onPickClip} />
      )}
      <div className="sb" hidden={asOutline}>
        <div
          ref={box}
          className="sb-strip"
          role="listbox"
          aria-multiselectable
          aria-label={`Scenes, ${scenes.length.toLocaleString()}`}
          tabIndex={0}
          title="Arrow keys select the previous or next scene; Alt+Arrow moves the selected scene earlier or later; Home and End go to the first or last scene."
          onKeyDown={(e) => {
            const dir = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
            if (dir && e.altKey) {
              if (editable && selIdx >= 0 && selected.length === 1) onMove(scenes[selIdx].id, selIdx + dir)
            } else if (dir) goTo((selIdx >= 0 ? selIdx : Math.max(0, current)) + dir)
            else if (e.key === 'Home') goTo(0)
            else if (e.key === 'End') goTo(scenes.length - 1)
            else return
            e.preventDefault()
            e.stopPropagation()
          }}
          onScroll={(e) => setScroll({ left: e.currentTarget.scrollLeft, w: e.currentTarget.clientWidth })}
        >
          <div style={{ width: contentW, height: 1, position: 'relative' }}>{tiles}</div>
        </div>
        {editable && (
          <div className="sb-tools">
            <button disabled={selIdx < 0 || selected.length !== 1 || selIdx === 0} title="Move the selected scene earlier" onClick={() => move(-1)}>
              ◀
            </button>
            <button disabled={selIdx < 0 || selected.length !== 1 || selIdx === scenes.length - 1} title="Move the selected scene later" onClick={() => move(1)}>
              ▶
            </button>
          </div>
        )}
      </div>
      {scenes.length > 1 && (
        <div
          hidden={asOutline}
          ref={bar}
          className="sb-nav"
          role="scrollbar"
          aria-orientation="horizontal"
          aria-label="Overview of all scenes: click or drag to move along the storyboard"
          aria-valuemin={0}
          aria-valuemax={scenes.length}
          aria-valuenow={Math.max(0, current) + 1}
          tabIndex={0}
          title="Overview of the whole project: click or drag to move along the storyboard. The line is the playhead; marks are the selected scenes and search matches."
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            nav(e.clientX - e.currentTarget.getBoundingClientRect().left)
          }}
          onPointerMove={(e) => {
            if (e.buttons & 1) nav(e.clientX - e.currentTarget.getBoundingClientRect().left)
          }}
        >
          <div className="sb-nav-win" style={{ left: win.left, width: win.width }} />
          {found?.matches.slice(0, 200).map((m) => (
            <i key={`m${m}`} className="sb-nav-mark hit" style={{ left: (m / scenes.length) * barW }} />
          ))}
          {selected.slice(0, 50).map((id) => {
            const k = scenes.findIndex((s) => s.id === id)
            return k < 0 ? null : <i key={id} className="sb-nav-mark" style={{ left: (k / scenes.length) * barW }} />
          })}
          {current >= 0 && <i className="sb-nav-now" style={{ left: ((current + 0.5) / scenes.length) * barW }} />}
        </div>
      )}
      {browse && sel && !asOutline && (
        <div className="sb-clips" role="list" aria-label={`Clips of ${labels[selIdx]}`}>
          {clips.length === 0 && <span className="muted small">This scene has no media clips.</span>}
          {clips.map((c) => {
            const p = paths.get(c.src)
            return (
              <div
                key={`${c.panel}/${c.id}`}
                role="listitem"
                className="sb-clip"
                tabIndex={0}
                title={`${names.get(c.src) ?? 'Clip'}, panel ${c.panelNo}, ${fmt(c.duration)}. Click reveals it on the timeline and shows it in the preview.`}
                onClick={() => onPickClip?.(sel, c.panel, c.id, sel.start + c.start)}
                onKeyDown={(e) => e.key === 'Enter' && onPickClip?.(sel, c.panel, c.id, sel.start + c.start)}
              >
                <div className="sb-pic">{p ? <Thumb file={p} kind={kinds.get(c.src) ?? 'image'} preview duration={durations.get(c.src)} /> : null}</div>
                <div className="sb-cap">
                  <b>P{c.panelNo}</b> <span className="muted">{fmt(c.duration)}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
