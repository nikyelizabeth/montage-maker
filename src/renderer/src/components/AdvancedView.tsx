import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DEFAULT_ADVANCED_LAYOUT, type ModeLayout } from '../../../shared/types'
import { PANEL_SECTIONS, VIEW_READY, windowKey, type PanelId, type WindowKey } from '../../../shared/workspace'
import { CENTER_MIN, layoutTracks, trackStyle } from '../../../shared/advancedLayout'
import { formatTime } from '../../../shared/timeline'
import { runCommand } from '../store/commands'
import { createScrollMemory } from '../scrollMemory'
import { MixerDrawer, MixerDrawerBar } from './MixerDrawer'
import { useMixerDrawerOpen } from '../store/mixer'
import { DetachedRail } from './DetachedRail'
import { PopOutButton } from './PopOut'
import { montageSections, type MontageCtx, type SectionDef } from './montageSections'
import { InspectorShell } from './InspectorShell'
import { CombinedInspectorCard } from './CombinedInspectorCard'
import { Section } from './Section'
import { Splitter } from './Splitter'
import { Button } from '../ui/Button'
import { SPLIT_PRESETS, matchPreset, presetBottomHeight, type SplitPresetId } from '../../../shared/splitPresets'
import type { InspectorPrefs } from '../../../shared/inspector'

/** The Properties sections the Inspector can show, in their old order. */
const INSPECTOR_IDS = ['clips', 'layers', 'text', 'layout', 'effects', 'sound', 'mediaItem', 'lengths', 'exportSummary', 'notes'] as const

interface Props {
  /** Panels shown in windows of their own (their slot shows a placeholder). */
  detached: readonly WindowKey[]
  ctx: MontageCtx
  layout: ModeLayout
  onLayout: (patch: Partial<ModeLayout>) => void
  /** Inspector view state (open sections, pins, search, scroll), per profile. */
  inspector: InspectorPrefs
  onInspector: (next: InspectorPrefs) => void
  /** Combined Studio: the Inspector starts with the Combined clip card. */
  combined?: boolean
  /** The bottom region (timeline). */
  timeline: React.ReactNode
  /** Shown in the Library header as "Library · name". */
  projectName?: string
}

const EDIT_TOOLS = [
  { id: 'timeline.split', label: 'Split', key: 'S', hint: 'Split the selected item at the playhead' },
  { id: 'timeline.bladeTool', label: 'Blade', key: 'C', hint: 'Click a clip on the timeline to split it there' },
  { id: 'timeline.delete', label: 'Remove', key: 'Delete', hint: 'Remove the selected item from the timeline (never deletes media)' },
  { id: 'timeline.rippleDelete', label: 'Ripple', key: 'Shift+Delete', hint: 'Remove the selected clips and close the gap (never deletes media)' },
  { id: 'view.focusMode', label: 'Focus', key: 'F', hint: 'Hide the side and lower panels; press again to restore' }
] as const

/**
 * Whole-project overview: one thin row per panel lane, clips drawn to scale over the video length.
 * Read-only and derived from the real timeline (no playhead: the video playhead is local to the preview).
 */
function OverviewStrip({ timeline }: { timeline: MontageCtx['timeline'] }): React.JSX.Element | null {
  const total = timeline.videoDuration
  const lanes = timeline.lanes.filter((l) => l.mirrorOf === null && l.clips.length > 0)
  if (!(total > 0) || lanes.length === 0) return null
  return (
    <div className="overview-strip" role="img" aria-label={`Overview of the whole video: ${lanes.length} panel${lanes.length === 1 ? '' : 's'}, ${formatTime(total)}`}>
      {lanes.map((l) => (
        <div key={l.panel} className="overview-lane">
          {l.clips.map((c, i) => {
            const from = Math.max(0, c.start - l.offset)
            if (from >= total) return null
            return (
              <span
                key={i}
                className={`overview-clip${c.item ? '' : ' filler'}`}
                style={{ left: `${(from / total) * 100}%`, width: `${(Math.min(c.duration, total - from) / total) * 100}%` }}
              />
            )
          })}
        </div>
      ))}
    </div>
  )
}

type Region ='left' | 'right' | 'bottom'
const LIMITS: Record<Region, [number, number]> = { left: [240, 900], right: [260, 700], bottom: [90, 600] }
const TITLES: Record<Region, string> = { left: 'Library', right: 'Properties', bottom: 'Timeline' }
const REGION_PANEL: Partial<Record<Region, PanelId>> = { left: 'library', right: 'properties', bottom: 'timeline' }

/** Four regions: library, overview/preview, properties and timeline, each resizable and foldable. */
export function AdvancedView({ detached, ctx, layout, onLayout, inspector, onInspector, timeline, projectName, combined }: Props): React.JSX.Element {
  const defs = montageSections(ctx, true)
  // Live sizes while dragging; saved to preferences when the drag ends.
  const [live, setLive] = useState({ left: layout.left, right: layout.right, bottom: layout.bottom })
  useEffect(() => setLive({ left: layout.left, right: layout.right, bottom: layout.bottom }), [layout.left, layout.right, layout.bottom])
  const drawerOpen = useMixerDrawerOpen()
  const root = useRef<HTMLDivElement>(null)
  // Scroll positions of the region bodies, kept while a region is hidden or in a window (req 42).
  const scroll = useRef(createScrollMemory()).current
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const isOpen = (d: SectionDef): boolean => layout.sections[d.id] ?? d.open.advanced
  const toggle = (id: string, open: boolean): void => onLayout({ sections: { ...layout.sections, [id]: open } })
  const hide = (r: Region, v: boolean): void => onLayout({ hidden: { ...layout.hidden, [r]: v } })

  // A section can be in a window of its own (D3.6); its slot then shows where it went.
  const section = (d: SectionDef): React.JSX.Element => {
    const panel = (Object.keys(PANEL_SECTIONS) as PanelId[]).find((p) => PANEL_SECTIONS[p].includes(d.id))
    const key = panel ? windowKey(panel, d.id) : null
    const away = key !== null && detached.includes(key)
    // In a window of its own: a header-only row (title, Focus, Dock), no body.
    if (away && key) return <DetachedRail key={d.id} id={key} title={typeof d.title === 'string' ? d.title : d.id} direction="horizontal" row />
    return (
      <Section
        key={d.id}
        id={d.id}
        title={d.title}
        summary={d.summary}
        warnings={d.warnings}
        info={d.info}
        open={isOpen(d)}
        onToggle={(o) => toggle(d.id, o)}
        actions={key ? <PopOutButton id={key} label={typeof d.title === 'string' ? d.title : d.id} /> : undefined}
      >
        {d.body}
      </Section>
    )
  }

  const splitter = (r: Region): React.JSX.Element => (
    <Splitter
      orientation={r === 'bottom' ? 'horizontal' : 'vertical'}
      label={`${TITLES[r]} size`}
      value={shown[r]}
      min={LIMITS[r][0]}
      max={LIMITS[r][1]}
      after={r !== 'left'}
      onChange={(v) => setLive((l) => ({ ...l, [r]: v }))}
      onCommit={(v) => onLayout({ [r]: v })}
      onReset={() => onLayout({ [r]: DEFAULT_ADVANCED_LAYOUT[r]})}
    />
  )

  const panelOf = (r: Region): PanelId | undefined => {
    const p = REGION_PANEL[r]
    return p && VIEW_READY.includes(p) ? p : undefined
  }
  const whole = (r: Region): boolean => !!REGION_PANEL[r] && detached.includes(REGION_PANEL[r]!)
  const regionHead = (r: Region, extra?: React.ReactNode): React.JSX.Element => (
    <header className="region-head">
      <h2>{r === 'left' && projectName ? `${TITLES[r]} · ${projectName}` : TITLES[r]}</h2>
      {extra}
      {panelOf(r) && (
        <PopOutButton id={panelOf(r)!} label={TITLES[r]} />
      )}
      <button className="icon-btn" aria-label={`Hide ${TITLES[r]}`} title={`Hide the ${TITLES[r]} panel to give the other regions more room`} onClick={() => hide(r, true)}>
        {r === 'left' ? '⇤' : r === 'right' ? '⇥' : '⤓'}
      </button>
    </header>
  )

  const folded = (r: Region): React.JSX.Element => {
    const warn = r === 'left' ? defs.media.warnings!.length + defs.music.warnings!.length : r === 'right' ? defs.layout.warnings!.length : 0
    return (
      <button className={`region-folded ${r}`} title={`Show the ${TITLES[r]} panel again`} aria-label={`Show ${TITLES[r]}`} onClick={() => hide(r, false)}>
        <span className="rail-icon" aria-hidden="true">{r === 'left' ? '▸' : r === 'right' ? '◂' : '▴'}</span>
        <span>{TITLES[r]}</span>
        {warn > 0 && <span className="warn-badge">⚠ {warn}</span>}
      </button>
    )
  }

  const { hidden } = layout
  // The track sizes are derived here from the saved sizes (never written back), so docking a panel
  // again restores its layout exactly. A hidden or detached region is a rail and the others take its room.
  const away = {
    left: whole('left'),
    center: false,
    right: whole('right'),
    bottom: whole('bottom')
  }
  const measured = size.w > 0 && size.h > 0
  // An open mixer drawer takes its height from the timeline area (the timeline rows scroll), never from the preview.
  // The drawer's own height (bar + compact strips, ~14% of the window like the board) is added on top of the
  // saved timeline height, so opening it never shrinks the timeline rows. Never written back to the layout.
  const extra = drawerOpen && size.h > 0 ? 92 : 0
  const tracks = layoutTracks({ width: size.w, height: size.h, saved: { ...live, bottom: live.bottom + extra }, hidden, away })
  const shown = { left: tracks.cols[0], right: tracks.cols[4], bottom: tracks.rows[2] - extra }
  const style = measured
    ? trackStyle(tracks, true)
    : {
        gridTemplateColumns: `${live.left}px 6px minmax(${CENTER_MIN}px, 1fr) 6px ${live.right}px`,
        gridTemplateRows: `minmax(0, 1fr) 6px ${live.bottom}px`
      }
  const railed = (r: Region): boolean => hidden[r] || away[r]
  // Detached: a 24 px rail (or a strip in a short row) with Focus and Dock.
  const detachedRail = (r: Region): React.JSX.Element => (
    <DetachedRail id={REGION_PANEL[r]!} title={TITLES[r]} direction={r === 'bottom' || tracks.mode[r] === 'strip' ? 'horizontal' : 'vertical'} />
  )

  return (
    <div className="advanced" ref={root} style={style}>
      <div className="region left">
        {away.left ? (
          detachedRail('left')
        ) : hidden.left ? (
          folded('left')
        ) : (
          <>
            {regionHead('left')}
            <div className="region-body" ref={scroll.ref('left')}>
              {section(defs.media)}
              {section(defs.music)}
            </div>
          </>
        )}
      </div>
      {railed('left') ? <div /> : splitter('left')}
      <div className="region center">
        <header className="region-head">
          <h2>Preview</h2>
          <span
            className="region-chip"
            title={`Output format of this project (change it in Properties → Export). Media ${formatTime(ctx.timeline.mediaDuration)} · Music ${formatTime(ctx.timeline.audioDuration)} · Final video ${formatTime(ctx.timeline.videoDuration)}`}
          >
            {ctx.project.render.resolution.replace('x', '×')} · {ctx.project.render.fps} fps
          </span>
          {/* Edit tools: run the same registered commands as the menu row and shortcuts (no second implementation). */}
          <div className="region-tools" role="toolbar" aria-label="Edit tools">
            {EDIT_TOOLS.map((t) => (
              <Button key={t.id} kind="ghost" title={`${t.hint} (${t.key})`} onClick={() => void runCommand(t.id)}>
                {t.label}
              </Button>
            ))}
          </div>
        </header>
        <OverviewStrip timeline={ctx.timeline} />
        <div className="region-body" ref={scroll.ref('center')}>
          {defs.overview.body}
        </div>
      </div>
      {railed('right') ? <div /> : splitter('right')}
      <div className="region right">
        {away.right ? (
          detachedRail('right')
        ) : hidden.right ? (
          folded('right')
        ) : (
          <>
            {regionHead('right')}
            <div className="region-body" ref={scroll.ref('right')}>
              <InspectorShell
                defs={defs}
                ids={INSPECTOR_IDS}
                prefs={inspector}
                onPrefs={onInspector}
                onPreferences={ctx.onPreferences}
                head={combined ? <CombinedInspectorCard /> : undefined}
                away={(d) => {
                  const key = windowKey('properties', d.id)
                  return detached.includes(key) ? <DetachedRail id={key} title={typeof d.title === 'string' ? d.title : d.id} direction="horizontal" row /> : null
                }}
                actions={(d) => <PopOutButton id={windowKey('properties', d.id)} label={typeof d.title === 'string' ? d.title : d.id} />}
              />
            </div>
          </>
        )}
      </div>
      {railed('bottom') ? <div className="span-all" /> : <div className="span-all">{splitter('bottom')}</div>}
      <div className="region bottom span-all">
        {away.bottom ? (
          detachedRail('bottom')
        ) : hidden.bottom ? (
          folded('bottom')
        ) : (
          <>
            {regionHead(
              'bottom',
              <>
              <select
                className="split-preset"
                aria-label="Preview and timeline split"
                title="Choose how the window is shared between the preview and the timeline. You can also drag the divider."
                value={matchPreset(shown.bottom, size.h, LIMITS.bottom[0], LIMITS.bottom[1]) ?? ''}
                onChange={(e) => {
                  if (e.target.value) onLayout({ bottom: presetBottomHeight(e.target.value as SplitPresetId, size.h, LIMITS.bottom[0], LIMITS.bottom[1]) })
                }}
              >
                <option value="">Custom</option>
                {SPLIT_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
              </>
            )}
            <div className="region-body">{timeline}</div>
            <MixerDrawerBar combined={combined} />
            <MixerDrawer combined={combined} />
          </>
        )}
      </div>
    </div>
  )
}
