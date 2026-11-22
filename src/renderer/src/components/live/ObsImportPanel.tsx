/**
 * OBS scene-collection import report UI (BC-obs-import). User picks a JSON file in-renderer;
 * parse/map is pure shared code. Never scans OBS AppData, never loads plugins/URLs/binaries.
 * Dark with the parent Live workspace (`liveStudio`).
 */
import { useRef, useState } from 'react'
import { Badge, Button, Dialog, ErrorNotice, Notice } from '../../ui'
import {
  mergeObsImport,
  parseObsSceneCollectionText,
  type ObsImportIssue,
  type ObsImportReport
} from '../../../../shared/live/obsImport'
import type { LiveSceneSet } from '../../../../shared/live/scene'

type Props = {
  current: LiveSceneSet
  onApply: (set: LiveSceneSet) => void
  onClose: () => void
}

const tone = (s: ObsImportIssue['severity']): 'error' | 'warn' | 'neutral' =>
  s === 'error' ? 'error' : s === 'warn' ? 'warn' : 'neutral'

export function ObsImportPanel({ current, onApply, onClose }: Props): React.JSX.Element {
  const inputRef = useRef<HTMLInputElement>(null)
  const [report, setReport] = useState<ObsImportReport | null>(null)
  const [fileLabel, setFileLabel] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const pick = (): void => {
    setError(null)
    inputRef.current?.click()
  }

  const onFile = (file: File | undefined): void => {
    if (!file) return
    setBusy(true)
    setError(null)
    setReport(null)
    // Basename only in UI — never show a full path from the OS file picker.
    const base = file.name.replace(/^.*[\\/]/, '').slice(0, 120) || 'collection.json'
    setFileLabel(base)
    const reader = new FileReader()
    reader.onload = () => {
      setBusy(false)
      const text = typeof reader.result === 'string' ? reader.result : ''
      setReport(parseObsSceneCollectionText(text))
    }
    reader.onerror = () => {
      setBusy(false)
      setError('Could not read that file.')
      setReport(null)
    }
    reader.readAsText(file)
  }

  const apply = (): void => {
    if (!report || !report.ok) return
    const m = mergeObsImport(current, report)
    if (m.error) {
      setError(m.error)
      return
    }
    if (m.addedSources === 0 && m.addedScenes === 0) {
      setError('Nothing new could be added (Live source or camera limit).')
      return
    }
    onApply(m.set)
    onClose()
  }

  return (
    <Dialog
      title="Import OBS scenes"
      onClose={onClose}
      size="M"
      icon="info"
      actions={
        <>
          <Button onClick={onClose}>Close</Button>
          <Button
            kind="primary"
            data-testid="live-obs-import-apply"
            data-primary
            disabled={!report?.ok || busy}
            onClick={apply}
          >
            Add to Live
          </Button>
        </>
      }
    >
      <div data-testid="live-obs-import" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input /* qa-ui-allow: native file picker, no shared file control exists */
          ref={inputRef}
          data-testid="live-obs-import-file"
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            onFile(f)
          }}
        />
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <Button
            data-testid="live-obs-import-pick"
            disabled={busy}
            onClick={pick}
            title="User-exported OBS scene-collection JSON only. Plugins, scripts and remote URLs are never loaded."
          >
            Choose JSON file…
          </Button>
          {fileLabel ? <Badge tone="neutral">{fileLabel}</Badge> : null}
        </div>
        {error ? <ErrorNotice>{error}</ErrorNotice> : null}
        {report ? <ReportBody report={report} /> : null}
      </div>
    </Dialog>
  )
}

function ReportBody({ report }: { report: ObsImportReport }): React.JSX.Element {
  const { stats } = report
  return (
    <div data-testid="live-obs-import-report" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Notice tone={report.ok ? 'neutral' : 'warn'} testId="live-obs-import-summary">
        {report.ok
          ? `${report.collectionName ? `“${report.collectionName}” — ` : ''}mapped ${stats.mappedSources} source(s), ${stats.mappedScenes} scene(s); ${stats.unsupported} unsupported.`
          : 'Import refused. Fix the file or pick another export.'}
      </Notice>
      <ul
        data-testid="live-obs-import-issues"
        style={{ margin: 0, paddingLeft: 18, maxHeight: 220, overflow: 'auto' }}
      >
        {report.issues.map((issue, i) => (
          <li key={`${issue.code}-${i}`} style={{ marginBottom: 4 }}>
            <Badge tone={tone(issue.severity)}>{issue.severity}</Badge>{' '}
            <span>{issue.message}</span>
            {issue.obsName ? <span className="ui-hint"> ({issue.obsName})</span> : null}
          </li>
        ))}
      </ul>
      {report.ok && report.mapped.sources.length > 0 ? (
        <div className="ui-hint" data-testid="live-obs-import-mapped-kinds">
          Will add: {report.mapped.sources.map((s) => s.kind).join(', ')}
        </div>
      ) : null}
    </div>
  )
}
