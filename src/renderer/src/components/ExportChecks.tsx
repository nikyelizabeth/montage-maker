import { useEffect, useState } from 'react'
import { TARGETS, TARGET_IDS, phraseAdvice, targetAdvice, type Finding, type TargetId } from '../../../shared/assistant/preExport'
import type { Project, RenderSettings } from '../../../shared/types'
import { applyFix, fixFor, runExportChecks, type ExportCheckResult } from '../store/exportChecks'

interface Props {
  project: Project
  onRender: (patch: Partial<RenderSettings>) => void
  /** Opens Relink for the given file paths (the same flow as the render-time missing-files check). */
  onRelink?: (paths: string[]) => void
  /** The YouTube / phone / TV quick choice (default on). The export window's Normal view hides it: its goal cards do the same job. */
  quickChoice?: boolean
}

const LABEL = { problem: 'Fix before exporting', warning: 'Check', note: 'Note' } as const
const keyOf = (f: Finding): string => `${f.kind}|${f.message}`

/** "Before you export": the L6 checks as a short list (Fix where one exists, Ignore otherwise) and the YouTube / phone / TV quick choice. */
export function ExportChecks({ project, onRender, onRelink, quickChoice = true }: Props): React.JSX.Element {
  const [result, setResult] = useState<ExportCheckResult | null>(null)
  const [ignored, setIgnored] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [target, setTarget] = useState<TargetId | null>(null)
  const [advice, setAdvice] = useState<string | null>(null)

  // Re-run when the project changes (a Fix, an undo), not on every render.
  useEffect(() => {
    let live = true
    const t = window.setTimeout(() => {
      void runExportChecks(project).then((r) => live && setResult(r))
    }, 150)
    return () => {
      live = false
      window.clearTimeout(t)
    }
  }, [project])

  const shown = (result?.findings ?? []).filter((f) => !ignored.has(keyOf(f)))

  return (
    <section data-testid="export-checks">
      <h3>Before you export</h3>
      {!result && <p className="muted small">Checking the project…</p>}
      {result && shown.length === 0 && <p className="muted small" data-testid="export-checks-clear">No problems found.</p>}
      <ul className="export-check-list small">
        {shown.map((f) => {
          const fix = result ? fixFor(project, f, result.loudness) : null
          return (
            <li key={keyOf(f)} className={`export-check ${f.severity}`} data-testid="export-check" data-kind={f.kind} data-severity={f.severity}>
              <strong>{LABEL[f.severity]}:</strong> {f.message}{' '}
              {fix && (
                <button
                  disabled={busy}
                  title={`${fix.label}. One undo step.`}
                  onClick={() => {
                    setBusy(true)
                    void applyFix(fix).finally(() => setBusy(false))
                  }}
                >
                  Fix
                </button>
              )}{' '}
              {f.kind === 'missing-media' && onRelink && (
                <button
                  data-testid="export-check-relink"
                  title="Closes this window and opens Relink, so you can point the project at where the missing files are now"
                  onClick={() => {
                    onRelink([...project.media, ...project.audio].filter((m) => m.missing).map((m) => m.path))
                  }}
                >
                  Find missing files…
                </button>
              )}{' '}
              <button title="Hide this note for this export" onClick={() => setIgnored(new Set([...ignored, keyOf(f)]))}>
                Ignore
              </button>
            </li>
          )
        })}
      </ul>
      {quickChoice && (
      <div className="row export-targets-quick">
        <span className="muted small">Quick choice:</span>
        <div className="segmented small" role="group" aria-label="Export for">
          {TARGET_IDS.map((id) => (
            <button
              key={id}
              className={target === id ? 'active' : ''}
              title={TARGETS[id].why}
              data-testid={`export-target-${id}`}
              onClick={() => {
                setTarget(id)
                const a = targetAdvice(id, project.render, project.arrangement.duration)
                // The wording is taken before the settings change, so it still says what was changed.
                setAdvice(a ? phraseAdvice(a) : null)
                if (a) onRender(a.patch)
              }}
            >
              {TARGETS[id].label}
            </button>
          ))}
        </div>
      </div>
      )}
      {quickChoice && advice && (
        <p className="muted small" data-testid="export-target-advice">
          {advice}
        </p>
      )}
    </section>
  )
}
