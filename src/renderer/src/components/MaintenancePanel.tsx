/**
 * Settings → Maintenance body (R14). Mounted from PreferencesDialog (section id "maintenance").
 * Read-only health + repairs behind confirm. Callers inject `api` (never window.api here).
 * Layout: status summary, Repair (primary actions), then collapsed Developer details.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  MAINT_REPAIR_ACTIONS,
  MAINTENANCE_CENTRE_MOUNTED,
  authorizeRepair,
  type MaintHealthSnapshot,
  type MaintRepairId,
  buildMaintHealthSnapshot
} from '../../../shared/maint'
import type { StorageInfo } from '../../../shared/types'
import { Button, Card, ErrorNotice, Notice, Section } from '../ui'

export interface MaintenancePanelApi {
  /** Optional maint:health IPC once wired; otherwise compose from storage + diagnostics. */
  health?: () => Promise<MaintHealthSnapshot>
  repair?: (id: MaintRepairId, confirmed: boolean) => Promise<{ ok: boolean; error?: string; pruned?: string[] }>
  openReport?: (filePath: string) => Promise<void>
  storageInfo?: () => Promise<StorageInfo>
  previousRun?: () => Promise<{ endedUncleanly: true; startedAt: string } | null>
  /** Fallback clear when maint:repair is not wired (same kinds as Storage panel). */
  clearStorage?: (kind: 'renderCache' | 'proxies' | 'thumbnails' | 'backups') => Promise<{ ok: boolean; error?: string }>
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let v = n / 1024
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v >= 100 ? v.toFixed(0) : v.toFixed(1)} ${units[i]}`
}

/** Plain-language dependency / security counts for the status card (no CLI jargon). */
export function formatMaintReportCounts(report: {
  patchRows: number
  minorRows: number
  majorRows: number
  securityRows: number
}): string {
  return `Dependency updates: ${report.patchRows} patch, ${report.minorRows} minor, ${report.majorRows} major; security issues: ${report.securityRows}`
}

/**
 * Read-only health panels + confirm-gated repairs.
 * Prefer injected `api` from PreferencesDialog / tests.
 */
export function MaintenancePanel({ api }: { api?: MaintenancePanelApi } = {}): React.JSX.Element {
  const [health, setHealth] = useState<MaintHealthSnapshot | null>(null)
  const [busy, setBusy] = useState<MaintRepairId | null>(null)
  const [confirmId, setConfirmId] = useState<MaintRepairId | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [messageForId, setMessageForId] = useState<MaintRepairId | null>(null)
  const [error, setError] = useState<string | null>(null)
  const triggerRefs = useRef<Partial<Record<MaintRepairId, HTMLButtonElement | null>>>({})
  const feedbackEl = useRef<HTMLElement | null>(null)
  const setFeedbackEl = (el: HTMLElement | null): void => {
    feedbackEl.current = el
  }

  const refresh = useCallback(async (): Promise<void> => {
    setError(null)
    if (!api) {
      setHealth(
        buildMaintHealthSnapshot({
          report: null,
          reportsHint: 'planning/reports/MAINT-<date>.md (from npm run maint:check)'
        })
      )
      return
    }
    try {
      if (api.health) {
        setHealth(await api.health())
        return
      }
      const [storage, previousRun] = await Promise.all([
        api.storageInfo ? api.storageInfo().catch(() => null) : Promise.resolve(null),
        api.previousRun ? api.previousRun().catch(() => null) : Promise.resolve(null)
      ])
      setHealth(
        buildMaintHealthSnapshot({
          report: null,
          previousRun,
          storage: storage
            ? {
                renderCache: storage.usage.renderCache,
                proxies: storage.usage.proxies,
                thumbnails: storage.usage.thumbnails,
                backups: storage.usage.backups,
                work: storage.usage.work
              }
            : null,
          tempPrunePlan: null
        })
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [api])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    if (!confirmId && !message) return
    feedbackEl.current?.scrollIntoView({ block: 'nearest' })
  }, [confirmId, message])

  useEffect(() => {
    if (!confirmId) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      const id = confirmId
      setConfirmId(null)
      queueMicrotask(() => triggerRefs.current[id]?.focus())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirmId])

  const requestRepair = (id: MaintRepairId): void => {
    setMessage(null)
    setMessageForId(null)
    setError(null)
    const gate = authorizeRepair(id, false)
    if (!gate.ok && gate.error.includes('Confirm')) {
      setConfirmId(id)
      return
    }
    if (!gate.ok) {
      setError(gate.error)
      return
    }
    setConfirmId(id)
  }

  const cancelConfirm = (): void => {
    const id = confirmId
    setConfirmId(null)
    if (id) queueMicrotask(() => triggerRefs.current[id]?.focus())
  }

  const runConfirmed = async (): Promise<void> => {
    if (!confirmId) return
    const id = confirmId
    const gate = authorizeRepair(id, true)
    if (!gate.ok) {
      setError(gate.error)
      setConfirmId(null)
      return
    }
    if (api?.repair) {
      setBusy(id)
      const res = await api.repair(id, true)
      setBusy(null)
      setConfirmId(null)
      if (!res.ok) setError(res.error ?? 'Repair failed.')
      else {
        setMessageForId(id)
        setMessage(
          res.pruned?.length
            ? `Removed ${res.pruned.length} stale temp folder${res.pruned.length === 1 ? '' : 's'}.`
            : 'Done.'
        )
      }
      void refresh()
      return
    }
    const kind = gate.action.storageKind
    if (kind && api?.clearStorage) {
      setBusy(id)
      const res = await api.clearStorage(kind)
      setBusy(null)
      setConfirmId(null)
      if (!res.ok) setError(res.error ?? 'Could not clear.')
      else {
        setMessageForId(id)
        setMessage('Cleared.')
      }
      void refresh()
      return
    }
    setError('Repair is not available until Maintenance IPC is wired.')
    setConfirmId(null)
  }

  const action = confirmId ? MAINT_REPAIR_ACTIONS.find((a) => a.id === confirmId) : null

  return (
    <div className="maintenance-panel" data-setting="maintenance-panel" data-testid="maintenance-panel">
      {!MAINTENANCE_CENTRE_MOUNTED ? (
        <Notice tone="neutral">
          Maintenance centre modules are present. Open it from Settings once Preferences wires the Maintenance
          section (follow-up). Repairs always ask before changing anything.
        </Notice>
      ) : null}

      <Card>
        <h3 className="settings-subhead" data-testid="maintenance-status">
          Status
        </h3>
        <p className="hint" data-testid="maintenance-status-intro">
          Read-only: last run, cache sizes, and a short report summary. Nothing here changes your projects.
        </p>
        {!health ? (
          <p className="muted">Loading…</p>
        ) : (
          <>
            <div className="row" style={{ gap: 8, marginBottom: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <Button kind="ghost" onClick={() => void refresh()} disabled={busy !== null}>
                Refresh
              </Button>
              {health.previousRunUnclean ? (
                <span className="hint" role="status" data-testid="maintenance-unclean-run">
                  Previous run did not quit cleanly
                  {health.previousRunStartedAt ? ` (started ${health.previousRunStartedAt})` : ''}.
                </span>
              ) : (
                <span className="hint muted">Previous run quit cleanly.</span>
              )}
            </div>
            {health.report?.recognized ? (
              <p className="hint" data-testid="maintenance-report-summary">
                <strong>Latest report</strong>
                {health.report.date ? ` (${health.report.date})` : ''}: {formatMaintReportCounts(health.report)}
              </p>
            ) : (
              <p className="hint muted" data-testid="maintenance-no-report">
                No maintenance report found yet.
              </p>
            )}
            {health.storage ? (
              <table className="storage-table" data-testid="maintenance-storage">
                <tbody>
                  {(
                    [
                      ['Prepared clips', health.storage.renderCache],
                      ['Preview copies', health.storage.proxies],
                      ['Thumbnails', health.storage.thumbnails],
                      ['Project backups', health.storage.backups],
                      ['Temporary work', health.storage.work]
                    ] as const
                  ).map(([label, u]) => (
                    <tr key={label}>
                      <td>
                        <strong>{label}</strong>
                      </td>
                      <td className="num">
                        {formatBytes(u.bytes)}
                        <span className="hint"> · {u.files.toLocaleString()} file{u.files === 1 ? '' : 's'}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
          </>
        )}
      </Card>

      <Card>
        <h3 className="settings-subhead" data-testid="maintenance-repair">
          Repair
        </h3>
        <p className="hint" data-testid="maintenance-repair-intro">
          Safe cleanup only. Every action asks for confirmation. Project backups, originals, protected media and keys
          are never cleared here.
        </p>
        <ul className="settings-list" style={{ listStyle: 'none', padding: 0 }}>
          {MAINT_REPAIR_ACTIONS.map((a) => (
            <li key={a.id} style={{ marginBottom: 12 }} data-testid={`maintenance-repair-row-${a.id}`}>
              <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                <Button
                  kind="secondary"
                  data-testid={`maintenance-repair-${a.id}`}
                  disabled={busy !== null}
                  title={a.summary}
                  ref={(el) => {
                    triggerRefs.current[a.id] = el
                  }}
                  onClick={() => requestRepair(a.id)}
                >
                  {busy === a.id ? 'Working…' : a.label}
                </Button>
                <span className="hint">{a.summary}</span>
              </div>
              {confirmId === a.id && action ? (
                <div
                  className="danger-box"
                  role="alertdialog"
                  aria-label="Confirm repair"
                  data-testid="maintenance-confirm"
                  ref={setFeedbackEl}
                  style={{ marginTop: 8 }}
                >
                  <strong>{action.label}</strong>
                  <p>{action.summary}</p>
                  <p className="hint">This cannot be undone for the files it removes. Your projects and originals stay.</p>
                  <div className="row" style={{ marginTop: 8, gap: 8 }}>
                    <Button kind="danger" data-testid="maintenance-confirm-ok" onClick={() => void runConfirmed()} autoFocus>
                      Confirm
                    </Button>
                    <Button data-testid="maintenance-confirm-cancel" onClick={cancelConfirm} disabled={busy !== null}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : null}
              {message && messageForId === a.id && !confirmId ? (
                <p className="hint" role="status" data-testid="maintenance-message" ref={setFeedbackEl} style={{ marginTop: 8 }}>
                  {message}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
        {error ? <ErrorNotice>{error}</ErrorNotice> : null}
      </Card>

      <div data-testid="maintenance-developer-details">
        <Section title="Developer details" defaultOpen={false}>
          <p className="hint">
            Latest developer maintenance report (`npm run maint:check`). Dependency apply stays on the CLI (`npm run
            maint:apply`).
          </p>
          {health?.tempPrunePlan ? (
            <p className="hint" data-testid="maintenance-temp-plan">
              Stale harness temp folders ready to remove: {health.tempPrunePlan.prune.length}; kept:{' '}
              {health.tempPrunePlan.kept.length}.
            </p>
          ) : null}
          {health?.report?.recognized ? (
            <>
              {health.report.path && api?.openReport ? (
                <Button
                  kind="ghost"
                  title="Open the report file in the system viewer"
                  onClick={() => void api.openReport?.(health.report!.path!)}
                >
                  Open report
                </Button>
              ) : (
                <p className="hint muted">Report path: {health.report.path ?? health.reportsHint}</p>
              )}
              {health.report.path ? <p className="hint muted">{health.report.path}</p> : null}
              <pre
                className="hint"
                data-testid="maintenance-report-excerpt"
                style={{ whiteSpace: 'pre-wrap', maxHeight: 160, overflow: 'auto' }}
              >
                {health.report.excerpt}
              </pre>
            </>
          ) : (
            <p className="hint muted">
              No MAINT report found. Developers run <code>npm run maint:check</code> to write {health?.reportsHint}.
            </p>
          )}
        </Section>
      </div>
    </div>
  )
}
