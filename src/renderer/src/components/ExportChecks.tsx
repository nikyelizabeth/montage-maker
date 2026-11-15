import { useEffect, useState } from 'react'
import type { Finding } from '../../../shared/assistant/preExport'
import type { Project } from '../../../shared/types'
import { applyFix, fixFor, runExportChecks, type ExportCheckResult } from '../store/exportChecks'

interface Props {
  project: Project
  /** Opens Relink for the given file paths (the same flow as the render-time missing-files check). */
  onRelink?: (paths: string[]) => void
}

const LABEL = { problem: 'Fix before exporting', warning: 'Check', note: 'Note' } as const
const keyOf = (f: Finding): string => `${f.kind}|${f.message}`

/**
 * "Before you export": the L6 checks as a short list (Fix where one exists, Ignore otherwise). The old YouTube / phone /
 * TV quick choice was removed in 3511c1a: the Normal view's goal cards and Where choice do that job (one job, one control).
 */
export function ExportChecks({ project, onRelink }: Props): React.JSX.Element {
  const [result, setResult] = useState<ExportCheckResult | null>(null)
  const [ignored, setIgnored] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)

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
    <section className="export-checks-box" data-testid="export-checks">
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
    </section>
  )
}
