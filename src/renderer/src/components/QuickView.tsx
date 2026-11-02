import { useRef } from 'react'
import type { ModeLayout } from '../../../shared/types'
import { montageSections, type MontageCtx, type SectionDef } from './montageSections'
import { Section } from './Section'

interface Props {
  ctx: MontageCtx
  layout: ModeLayout
  onLayout: (patch: Partial<ModeLayout>) => void
  /** Rendered under the steps (the timeline). */
  footer: React.ReactNode
}

const STEPS: { n: number; label: string; section: string }[] = [
  { n: 1, label: 'Media', section: 'media' },
  { n: 2, label: 'Layout and timing', section: 'layout' },
  { n: 3, label: 'Music', section: 'music' },
  { n: 4, label: 'Preview', section: 'overview' },
  { n: 5, label: 'Export', section: 'output' }
]

/** Guided layout: the library on the left, the remaining steps in order on the right. */
export function QuickView({ ctx, layout, onLayout, footer }: Props): React.JSX.Element {
  const root = useRef<HTMLDivElement>(null)
  const defs = montageSections(ctx)
  const isOpen = (d: SectionDef): boolean => layout.sections[d.id] ?? d.open.quick
  const toggle = (id: string, open: boolean): void => onLayout({ sections: { ...layout.sections, [id]: open } })
  const step = (id: string): number | undefined => STEPS.find((s) => s.section === id)?.n

  const section = (d: SectionDef, extra?: React.ReactNode, title?: string): React.JSX.Element => (
    <Section
      key={d.id}
      id={d.id}
      title={title ?? (step(d.id) ? `${step(d.id)} · ${d.title}` : d.title)}
      summary={d.summary}
      warnings={d.warnings}
      info={d.info}
      open={isOpen(d)}
      onToggle={(o) => toggle(d.id, o)}
    >
      {d.body}
      {extra}
    </Section>
  )

  const advancedOpen = layout.sections['quickAdvanced'] ?? false
  const exportWarnings = Object.values(defs).flatMap((d) => d.warnings ?? [])

  return (
    <div className="quick" ref={root}>
      <nav className="steps" aria-label="Steps">
        {STEPS.map((s) => {
          const d = defs[s.section]
          const warn = (d.warnings?.length ?? 0) > 0
          return (
            <button
              key={s.n}
              className={warn ? 'has-warning' : ''}
              title={warn ? d.warnings!.join('\n') : `Go to step ${s.n}${d.summary ? `: ${d.summary}` : ''}`}
              onClick={() => {
                if (!isOpen(d)) toggle(d.id, true)
                requestAnimationFrame(() => {
                  const el = root.current?.querySelector<HTMLElement>(`[data-section="${s.section}"]`)
                  el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
                  el?.querySelector<HTMLElement>('.section-toggle')?.focus({ preventScroll: true })
                })
              }}
            >
              <span className="step-n">{s.n}</span> {s.label}
              {warn && <span className="step-warn" aria-label="has warnings">⚠</span>}
            </button>
          )
        })}
      </nav>
      <div className="quick-body">
        <div className="quick-main">{section(defs.media)}</div>
        <aside className="quick-side">
          {section(defs.layout, <><h3>Item length</h3>{defs.lengths.body}</>, '2 · Layout and timing')}
          {section(defs.music)}
          {section(defs.quickText)}
          {section(defs.overview)}
          <Section
            id="quickAdvanced"
            title="More options"
            summary={`${defs.effects.summary} · ${defs.batch.summary}`}
            info="Overlays, the background, filters and transitions, sound levels, and exporting several videos at once."
            open={advancedOpen}
            onToggle={(o) => toggle('quickAdvanced', o)}
          >
            <h3>Overlays</h3>
            {defs.layers.warnings?.map((w) => (
              <p key={w} className="warn-text small">
                {w}
              </p>
            ))}
            {defs.layers.body}
            <h3>Background, filters and transitions</h3>
            {defs.quickEffects.warnings?.map((w) => (
              <p key={w} className="warn-text small">
                {w}
              </p>
            ))}
            {defs.quickEffects.body}
            <h3>Sound</h3>
            {defs.sound.body}
            <h3>Several videos</h3>
            {defs.batch.body}
          </Section>
          {section(
            defs.output,
            <button
              className="render-btn"
              disabled={ctx.project.media.length === 0}
              title={
                ctx.project.media.length === 0
                  ? 'Add media first'
                  : exportWarnings.length
                    ? `Check first:\n${exportWarnings.join('\n')}`
                    : 'Open the export dialog to choose where to save the video and start rendering it'
              }
              onClick={ctx.onExport}
            >
              {ctx.project.render.batchCount > 1 ? `Export ${ctx.project.render.batchCount} videos…` : 'Export video…'}
            </button>,
            '5 · Export'
          )}
        </aside>
      </div>
      {footer}
    </div>
  )
}
