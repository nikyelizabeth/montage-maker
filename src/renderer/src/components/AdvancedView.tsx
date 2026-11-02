import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DEFAULT_MODE_LAYOUT, type ModeLayout } from '../../../shared/types'
import { PANEL_SECTIONS, VIEW_READY, windowKey, type PanelId, type WindowKey } from '../../../shared/workspace'
import { Detached, PopOutButton } from './PopOut'
import { montageSections, type MontageCtx, type SectionDef } from './montageSections'
import { Section } from './Section'
import { Splitter } from './Splitter'

interface Props {
  /** Panels shown in windows of their own (their slot shows a placeholder). */
  detached: readonly WindowKey[]
  ctx: MontageCtx
  layout: ModeLayout
  onLayout: (patch: Partial<ModeLayout>) => void
  /** The bottom region (timeline). */
  timeline: React.ReactNode
}

type Region = 'left' | 'right' | 'bottom'
const LIMITS: Record<Region, [number, number]> = { left: [240, 900], right: [260, 700], bottom: [90, 600] }
const TITLES: Record<Region, string> = { left: 'Library', right: 'Properties', bottom: 'Timeline' }
const REGION_PANEL: Partial<Record<Region, PanelId>> = { left: 'library', right: 'properties', bottom: 'timeline' }
const COLLAPSED = 30
const CENTER_MIN = 240
const SIDE_MIN = 200

/** Four regions: library, overview/preview, properties and timeline, each resizable and foldable. */
export function AdvancedView({ detached, ctx, layout, onLayout, timeline }: Props): React.JSX.Element {
  const defs = montageSections(ctx, true)
  // Live sizes while dragging; saved to preferences when the drag ends.
  const [live, setLive] = useState({ left: layout.left, right: layout.right, bottom: layout.bottom })
  useEffect(() => setLive({ left: layout.left, right: layout.right, bottom: layout.bottom }), [layout.left, layout.right, layout.bottom])
  const root = useRef<HTMLDivElement>(null)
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
        actions={key && !away ? <PopOutButton id={key} label={typeof d.title === 'string' ? d.title : d.id} /> : undefined}
      >
        {away && key ? <Detached id={key} what={typeof d.title === 'string' ? d.title : d.id} /> : d.body}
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
      onReset={() => onLayout({ [r]: DEFAULT_MODE_LAYOUT[r] })}
    />
  )

  const panelOf = (r: Region): PanelId | undefined => {
    const p = REGION_PANEL[r]
    return p && VIEW_READY.includes(p) ? p : undefined
  }
  const whole = (r: Region): boolean => !!REGION_PANEL[r] && detached.includes(REGION_PANEL[r]!)
  const regionHead = (r: Region, extra?: React.ReactNode): React.JSX.Element => (
    <header className="region-head">
      <h2>{TITLES[r]}</h2>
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
        <span>{TITLES[r]}</span>
        {warn > 0 && <span className="warn-badge">⚠ {warn}</span>}
      </button>
    )
  }

  const { hidden } = layout
  // Saved sizes are kept; in a smaller window both sides shrink so the centre keeps its minimum.
  let left = hidden.left ? COLLAPSED : live.left
  let right = hidden.right ? COLLAPSED : live.right
  const room = size.w - CENTER_MIN - 12
  if (size.w > 0 && left + right > room) {
    const flexL = hidden.left ? 0 : left - SIDE_MIN
    const flexR = hidden.right ? 0 : right - SIDE_MIN
    const cut = Math.min(left + right - room, flexL + flexR)
    if (flexL + flexR > 0) {
      left -= Math.round((cut * flexL) / (flexL + flexR))
      right -= Math.round((cut * flexR) / (flexL + flexR))
    }
  }
  let bottom = hidden.bottom ? COLLAPSED : live.bottom
  if (size.h > 0) bottom = Math.min(bottom, Math.max(hidden.bottom ? COLLAPSED : LIMITS.bottom[0], size.h - 166))
  const shown = { left, right, bottom }
  const cols = `${left}px ${hidden.left ? 0 : 6}px minmax(${CENTER_MIN}px, 1fr) ${hidden.right ? 0 : 6}px ${right}px`
  const rows = `minmax(160px, 1fr) ${hidden.bottom ? 0 : 6}px ${bottom}px`

  return (
    <div className="advanced" ref={root} style={{ gridTemplateColumns: cols, gridTemplateRows: rows }}>
      <div className="region left">
        {hidden.left ? (
          folded('left')
        ) : (
          <>
            {regionHead('left')}
            <div className="region-body">
              {whole('left') ? (
                <Detached id="library" what="Media and music" />
              ) : (
                <>
                  {section(defs.media)}
                  {section(defs.music)}
                </>
              )}
            </div>
          </>
        )}
      </div>
      {hidden.left ? <div /> : splitter('left')}
      <div className="region center">
        <header className="region-head">
          <h2>Preview</h2>
        </header>
        <div className="region-body">{defs.overview.body}</div>
      </div>
      {hidden.right ? <div /> : splitter('right')}
      <div className="region right">
        {hidden.right ? (
          folded('right')
        ) : (
          <>
            {regionHead('right')}
            <div className="region-body">
              {whole('right') ? (
                <Detached id="properties" what="Properties" />
              ) : (
                <>
                  {section(defs.clips)}
                  {section(defs.layers)}
                  {section(defs.text)}
                  {section(defs.layout)}
                  {section(defs.effects)}
                  {section(defs.sound)}
                  {section(defs.lengths)}
                  {section(defs.output)}
                  {section(defs.batch)}
                </>
              )}
            </div>
          </>
        )}
      </div>
      {hidden.bottom ? <div className="span-all" /> : <div className="span-all">{splitter('bottom')}</div>}
      <div className="region bottom span-all">
        {hidden.bottom ? (
          folded('bottom')
        ) : (
          <>
            {regionHead('bottom')}
            <div className="region-body">
              {detached.includes('timeline') ? (
                <Detached id="timeline" what="The timeline" />
              ) : (
                timeline
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
