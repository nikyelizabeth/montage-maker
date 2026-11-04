import { useEffect, useMemo, useRef, useState } from 'react'
import { parseResolution } from '../../../shared/montage/layouts'
import { currentLook, lookChanges, overwrites, QUICK_LOOKS, QUICK_STEPS, stepStates, type QuickLook, type QuickStepDef } from '../../../shared/quickMode'
import type { ModeLayout } from '../../../shared/types'
import { undo } from '../store/project'
import { LayoutThumb } from './LayoutPanel'
import { montageSections, type MontageCtx, type SectionDef } from './montageSections'
import { Section } from './Section'

interface Props {
  ctx: MontageCtx
  layout: ModeLayout
  onLayout: (patch: Partial<ModeLayout>) => void
  /** Rendered under the steps (the timeline). */
  footer: React.ReactNode
}

/** The step that shows a section (tours and "Show" links use section ids). */
const stepOfSection = (id: string): number =>
  QUICK_STEPS.find((s) => s.section === id)?.n ?? (id === 'lengths' ? 2 : ['text', 'quickText', 'layers', 'effects', 'sound', 'quickAdvanced'].includes(id) ? 3 : id === 'batch' ? 5 : 1)

/**
 * Guided layout (UI-9): one step per screen, steps 1 and 2 side by side on wide windows. Every step keeps its
 * panes mounted (hidden), so the preview, the library and the scroll positions survive moving between steps.
 * Nothing here writes project data except through the same handlers the Advanced Mode uses.
 */
export function QuickView({ ctx, layout, onLayout, footer }: Props): React.JSX.Element {
  const root = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState(1)
  const [visited, setVisited] = useState<number[]>([1])
  const [pending, setPending] = useState<QuickLook | null>(null)
  const [applied, setApplied] = useState<QuickLook | null>(null)
  const defs = montageSections(ctx)
  const s = ctx.project.render
  const isOpen = (d: SectionDef): boolean => layout.sections[d.id] ?? d.open.quick
  const toggle = (id: string, open: boolean): void => onLayout({ sections: { ...layout.sections, [id]: open } })
  const go = (n: number): void => {
    setStep(n)
    setVisited((v) => (v.includes(n) ? v : [...v, n]))
  }

  // A tour or link asks for a section that lives on another step.
  useEffect(() => {
    const h = (e: Event): void => go(stepOfSection(String((e as CustomEvent).detail)))
    window.addEventListener('mm:quick-reveal', h)
    return () => window.removeEventListener('mm:quick-reveal', h)
  }, [])

  const warnings = {
    media: defs.media.warnings,
    layout: defs.layout.warnings,
    music: defs.music.warnings,
    preview: [],
    export: [...(ctx.project.media.length === 0 ? ['Add media first.'] : [])]
  }
  const states = stepStates({ mediaCount: ctx.project.media.length, audioCount: ctx.project.audio.length, warnings, visited })
  const allWarnings = Object.values(defs).flatMap((d) => d.warnings ?? [])
  const [W, H] = parseResolution(s.resolution)
  const here = useMemo(() => currentLook(s), [s])

  const apply = (look: QuickLook): void => {
    setPending(null)
    ctx.onRender(look.patch)
    setApplied(look)
  }
  const pick = (look: QuickLook): void => {
    setApplied(null)
    if (lookChanges(s, look).length === 0) return
    if (overwrites(s, look).length > 0) setPending(look)
    else apply(look)
  }

  const section = (d: SectionDef, title?: string): React.JSX.Element => (
    <Section
      key={d.id}
      id={d.id}
      title={title ?? d.title}
      summary={d.summary}
      warnings={d.warnings}
      info={d.info}
      open={isOpen(d)}
      onToggle={(o) => toggle(d.id, o)}
    >
      {d.body}
    </Section>
  )

  const more = (id: string, title: string, summary: string | undefined, info: React.ReactNode, children: React.ReactNode): React.JSX.Element => (
    <Section id={id} title={title} summary={summary} info={info} open={layout.sections[id] ?? false} onToggle={(o) => toggle(id, o)}>
      {children}
    </Section>
  )

  const intro = (d: QuickStepDef): React.JSX.Element => (
    <div className="quick-intro">
      <h2>
        {d.n} · {d.label}
      </h2>
      <p>{d.help}</p>
      <p className="quick-recommended">{d.recommended}</p>
    </div>
  )

  const pane = (n: number, className: string, children: React.ReactNode): React.JSX.Element => (
    <div className={`quick-pane ${className}`} data-n={n}>
      {children}
    </div>
  )

  return (
    <div className="quick" ref={root} data-step={step}>
      <nav className="steps" aria-label="Steps">
        {QUICK_STEPS.map((d) => {
          const st = states[d.n]
          const w = warnings[d.id] ?? []
          return (
            <button
              key={d.n}
              className={`${step === d.n ? 'current' : ''} ${st}`}
              aria-current={step === d.n ? 'step' : undefined}
              title={w.length ? w.join('\n') : `Go to step ${d.n}: ${d.help}`}
              onClick={() => go(d.n)}
            >
              <span className="step-n">{st === 'done' && step !== d.n ? '✓' : d.n}</span> {d.label}
              {st === 'warning' && (
                <span className="step-warn" aria-label="needs attention">
                  ⚠
                </span>
              )}
            </button>
          )
        })}
      </nav>
      <div className="quick-body">
        {pane(1, 'pane-media', <>
          {intro(QUICK_STEPS[0])}
          {section(defs.media)}
        </>)}
        {pane(2, 'pane-layout', <>
          {intro(QUICK_STEPS[1])}
          <div className="quick-looks" role="group" aria-label="Looks">
            <h3>Pick a look</h3>
            <div className="layout-gallery">
              {QUICK_LOOKS.map((l) => (
                <button
                  key={l.id}
                  className={`layout-choice ${here?.id === l.id ? 'active' : ''}`}
                  aria-pressed={here?.id === l.id}
                  title={`${l.label}: ${l.blurb} Changes the layout, framing and photo length only.`}
                  onClick={() => pick(l)}
                >
                  <LayoutThumb layout={l.layout} W={W} H={H} width={72} />
                  <span>
                    {l.label}
                    {l.recommended && <em className="rec"> · Recommended</em>}
                  </span>
                </button>
              ))}
            </div>
            {pending && (
              <div className="quick-confirm" role="alertdialog" aria-label="Replace your settings?">
                <p>
                  <strong>{pending.label}</strong> would replace settings you chose:
                </p>
                <ul>
                  {overwrites(s, pending).map((c) => (
                    <li key={c.key}>
                      {c.label}: {c.from} → {c.to}
                    </li>
                  ))}
                </ul>
                <div className="row">
                  <button autoFocus className="primary" onClick={() => setPending(null)}>
                    Keep my settings
                  </button>
                  <button onClick={() => apply(pending)} title="Apply the look. One Undo puts your settings back.">
                    Apply this look
                  </button>
                </div>
              </div>
            )}
            {applied && (
              <p className="quick-applied" role="status">
                {applied.label} applied.{' '}
                <button className="link" onClick={() => { undo(); setApplied(null) }}>
                  Undo
                </button>
              </p>
            )}
          </div>
          <h3>How long each item stays</h3>
          {defs.lengths.body}
          <Section
            id="layout"
            title="More layout options"
            summary={defs.layout.summary}
            warnings={defs.layout.warnings}
            info={defs.layout.info}
            open={layout.sections['layout'] ?? false}
            onToggle={(o) => toggle('layout', o)}
          >
            {defs.layout.body}
          </Section>
        </>)}
        {pane(3, 'pane-music', <>
          {intro(QUICK_STEPS[2])}
          {section(defs.music)}
          {section(defs.quickText)}
          {more(
            'quickAdvanced',
            'More options',
            defs.effects.summary,
            'Overlays, the background, filters and transitions, and sound levels.',
            <>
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
            </>
          )}
        </>)}
        {pane(4, 'pane-preview', <>
          {intro(QUICK_STEPS[3])}
          {section(defs.overview)}
        </>)}
        {pane(5, 'pane-export', <>
          {intro(QUICK_STEPS[4])}
          {section(defs.output)}
          <h3>Several videos</h3>
          {defs.batch.body}
          {allWarnings.length > 0 && (
            <div className="section-warnings" role="status">
              {allWarnings.map((w) => (
                <div className="note" key={w}>
                  {w}
                </div>
              ))}
            </div>
          )}
          <button
            className="render-btn"
            disabled={ctx.project.media.length === 0}
            title={
              ctx.project.media.length === 0
                ? 'Add media first'
                : allWarnings.length
                  ? `Check first:\n${allWarnings.join('\n')}`
                  : 'Open the export dialog to choose where to save the video and start rendering it'
            }
            onClick={ctx.onExport}
          >
            {ctx.project.render.batchCount > 1 ? `Export ${ctx.project.render.batchCount} videos…` : 'Export video…'}
          </button>
        </>)}
      </div>
      <div className="quick-nav">
        <button disabled={step === 1} onClick={() => go(step - 1)}>
          ← Back
        </button>
        <span className="muted">Step {step} of {QUICK_STEPS.length}</span>
        {step < QUICK_STEPS.length ? (
          <button className="primary" onClick={() => go(step + 1)} title={`Next: ${QUICK_STEPS[step].label}`}>
            Next: {QUICK_STEPS[step].label} →
          </button>
        ) : (
          <span />
        )}
      </div>
      {footer}
    </div>
  )
}
