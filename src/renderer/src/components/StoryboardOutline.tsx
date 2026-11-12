import { useEffect, useMemo, useRef, useState } from 'react'
import type { Scene } from '../../../shared/montage/model'
import type { MediaKind, Project } from '../../../shared/types'
import { SceneShot } from './SceneShot'
import { clickSelection, sceneSourceId } from '../../../shared/storyboard'
import {
  OUTLINE_CLIPS_H,
  OUTLINE_HEAD_H,
  OUTLINE_NOTE_H,
  OUTLINE_PANEL_H,
  OUTLINE_SECTIONS,
  OUTLINE_SEC_H,
  outlineSceneHeight,
  panelKey,
  rowOffsets,
  sectionKey,
  visibleRange,
  type Outline,
  type OutlineScene,
  type OutlineSection
} from '../../../shared/storyboardOutline'
import { Thumb } from './Thumb'

/** Clips listed per panel at most (a panel can hold many). */
const CLIPS_MAX = 40
const SECTION_NAME: Record<OutlineSection, string> = { panels: 'Panels', text: 'Text', backgrounds: 'Backgrounds', overlays: 'Overlays' }
const NOTE: Record<Exclude<OutlineSection, 'panels'>, string> = {
  text: 'Texts on this scene or overlapping its time. Edit them on the timeline.',
  backgrounds: 'Backgrounds set on this scene.',
  overlays: 'Overlays on this scene or overlapping its time.'
}

const fmt = (s: number): string => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : `${Math.round(s * 10) / 10}s`)

interface Props {
  project?: Project
  outline: Outline
  scenes: readonly Scene[]
  paths: ReadonlyMap<string, string>
  kinds: ReadonlyMap<string, MediaKind>
  names: ReadonlyMap<string, string>
  selected: readonly string[]
  /** Index of the scene the playhead is in (-1: none). */
  current: number
  open: ReadonlySet<string>
  onToggle: (key: string) => void
  onPick: (ids: string[], scene: Scene) => void
  onPickClip?: (scene: Scene, panelId: string, clipId: string, at: number) => void
}

/** The Storyboard as an outline: a virtualised vertical list of scenes that open into panels and groups. */
export function StoryboardOutline({ project, outline, scenes, paths, kinds, names, selected, current, open, onToggle, onPick, onPickClip }: Props): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const [view, setView] = useState({ top: 0, h: 260 })
  useEffect(() => {
    const el = box.current
    if (!el) return
    const measure = (): void => setView({ top: el.scrollTop, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const offsets = useMemo(() => rowOffsets(outline.scenes.map((s) => outlineSceneHeight(s, open))), [outline, open])
  const { first, last } = visibleRange(offsets, view.top, view.h)
  const rows: React.JSX.Element[] = []
  for (let i = first; i <= last; i++) {
    const o = outline.scenes[i]
    const scene = scenes[i]
    if (!o || !scene) continue
    rows.push(
      <SceneRow
        project={project}
        key={o.id}
        o={o}
        scene={scene}
        top={offsets[i]}
        on={selected.includes(o.id)}
        now={i === current}
        open={open}
        paths={paths}
        kinds={kinds}
        names={names}
        selected={selected}
        onToggle={onToggle}
        onPick={onPick}
        onPickClip={onPickClip}
      />
    )
  }
  return (
    <div
      ref={box}
      className="sbo"
      role="tree"
      aria-label={`Scene outline, ${outline.scenes.length.toLocaleString()} scenes`}
      onScroll={(e) => setView({ top: e.currentTarget.scrollTop, h: e.currentTarget.clientHeight })}
    >
      <div className="sbo-inner" style={{ height: offsets[offsets.length - 1] }}>
        {rows}
      </div>
    </div>
  )
}

interface RowProps {
  project?: Project
  o: OutlineScene
  scene: Scene
  top: number
  on: boolean
  now: boolean
  open: ReadonlySet<string>
  paths: ReadonlyMap<string, string>
  kinds: ReadonlyMap<string, MediaKind>
  names: ReadonlyMap<string, string>
  selected: readonly string[]
  onToggle: (key: string) => void
  onPick: (ids: string[], scene: Scene) => void
  onPickClip?: (scene: Scene, panelId: string, clipId: string, at: number) => void
}

function SceneRow({ project, o, scene, top, on, now, open, paths, kinds, names, selected, onToggle, onPick, onPickClip }: RowProps): React.JSX.Element {
  const isOpen = open.has(o.id)
  const src = sceneSourceId(scene)
  const path = src ? paths.get(src) : undefined
  const durationOf = (id?: string | null): number | undefined => (id ? project?.media.find((m) => m.id === id)?.naturalDuration ?? undefined : undefined)
  const body: React.JSX.Element[] = []
  if (isOpen) {
    if (o.musicRef) {
      body.push(
        <div key="music" className="sbo-note" style={{ height: OUTLINE_NOTE_H }}>
          Music: {o.musicRef.pieces.length ? `piece${o.musicRef.pieces.length === 1 ? '' : 's'} ${o.musicRef.pieces.map((p) => p + 1).join(', ')}, ` : ''}
          {fmt(o.musicRef.from)} to {fmt(o.musicRef.to)}
        </div>
      )
    }
    for (const sec of OUTLINE_SECTIONS) {
      const key = sectionKey(o.id, sec)
      const secOpen = open.has(key)
      const count = sec === 'panels' ? o.panelCount : o.groups[sec]
      body.push(
        <div key={sec} className="sbo-sec" style={{ height: OUTLINE_SEC_H }} role="treeitem" aria-expanded={secOpen} tabIndex={-1} onClick={() => onToggle(key)} title={`${secOpen ? 'Hide' : 'Show'} ${SECTION_NAME[sec].toLowerCase()}`}>
          <span className="sbo-arrow" aria-hidden>{secOpen ? '▾' : '▸'}</span> {SECTION_NAME[sec]} <span className="muted">({count})</span>
          {sec === 'panels' && o.emptyPanelCount > 0 && <span className="sbo-warn"> {o.emptyPanelCount} empty</span>}
        </div>
      )
      if (!secOpen) continue
      if (sec === 'panels') {
        for (const p of o.panels) {
          const pk = panelKey(o.id, p.index)
          const pOpen = p.clipCount > 0 && open.has(pk)
          body.push(
            <div
              key={pk}
              className={`sbo-panel${p.empty ? ' empty' : ''}`}
              style={{ height: OUTLINE_PANEL_H }}
              role="treeitem"
              aria-expanded={p.clipCount > 0 ? pOpen : undefined}
              tabIndex={-1}
              onClick={() => p.clipCount > 0 && onToggle(pk)}
              title={p.empty ? 'This panel shows nothing in this scene' : p.mirrorOf !== null ? `Mirrors panel ${p.mirrorOf + 1}` : `${p.clipCount} clip${p.clipCount === 1 ? '' : 's'}`}
            >
              {p.clipCount > 0 && <span className="sbo-arrow" aria-hidden>{pOpen ? '▾' : '▸'}</span>} {p.label}{' '}
              <span className="muted">{p.mirrorOf !== null ? `mirrors ${p.mirrorOf + 1}` : p.empty ? 'empty' : `${p.clipCount} clip${p.clipCount === 1 ? '' : 's'}`}</span>
            </div>
          )
          if (pOpen) {
            const sp = scene.panels.find((x) => x.index === p.index)
            body.push(
              <div key={`${pk}-clips`} className="sbo-clips" style={{ height: OUTLINE_CLIPS_H }}>
                {(sp?.clips ?? []).slice(0, CLIPS_MAX).map((c) => {
                  const cp = c.sourceId ? paths.get(c.sourceId) : undefined
                  return (
                    <div
                      key={c.id}
                      className="sb-clip"
                      tabIndex={0}
                      role="button"
                      title={`${(c.sourceId && names.get(c.sourceId)) || 'Clip'}, ${fmt(c.duration)}. Click reveals it on the timeline and shows it in the preview.`}
                      onClick={() => sp && onPickClip?.(scene, sp.id, c.id, scene.start + c.start)}
                      onKeyDown={(e) => e.key === 'Enter' && sp && onPickClip?.(scene, sp.id, c.id, scene.start + c.start)}
                    >
                      <div className="sb-pic">{cp ? <Thumb file={cp} kind={(c.sourceId && kinds.get(c.sourceId)) || 'image'} preview duration={durationOf(c.sourceId)} /> : null}</div>
                    </div>
                  )
                })}
              </div>
            )
          }
        }
      } else if (count > 0) {
        body.push(
          <div key={`${sec}-note`} className="sbo-note" style={{ height: OUTLINE_NOTE_H }}>
            {NOTE[sec]}
          </div>
        )
      }
    }
  }
  return (
    <div className={`sbo-scene${on ? ' on' : ''}${now ? ' now' : ''}`} style={{ top }} role="treeitem" aria-expanded={isOpen} aria-selected={on}>
      <div
        className="sbo-head"
        style={{ height: OUTLINE_HEAD_H }}
        onClick={(e) => onPick(clickSelection(selected, o.id, e.ctrlKey || e.metaKey || e.shiftKey), scene)}
        title="Click selects the scene and moves the playhead"
      >
        <button className="icon-btn sbo-arrow-btn" aria-label={isOpen ? `Collapse ${o.name}` : `Expand ${o.name}`} title={isOpen ? 'Collapse' : 'Expand'} onClick={(e) => { e.stopPropagation(); onToggle(o.id) }}>
          {isOpen ? '▾' : '▸'}
        </button>
        <div className="sbo-pic">
          <SceneShot project={project} scene={scene}>
            {path ? <Thumb file={path} kind={(src && kinds.get(src)) || 'image'} /> : <span>{scene.card ? '▭' : ''}</span>}
          </SceneShot>
        </div>
        <div className="sbo-title">
          <b>{o.name}</b> <span className="muted">#{o.position + 1} · {fmt(o.duration)} · at {fmt(o.start)}</span>
          <div className="muted small sbo-sum">
            {o.layoutLabel} · {o.summary}
          </div>
        </div>
      </div>
      {body}
    </div>
  )
}
