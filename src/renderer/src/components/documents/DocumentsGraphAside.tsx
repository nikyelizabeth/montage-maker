/**
 * Documents backlinks / tasks / versions panes (DOC-graph-versions).
 * Index stays in the project documents block (encrypted when protected) — never a shared cache.
 */
import { useEffect, useMemo, useRef } from 'react'
import { backlinksFor, extractTasks } from '../../../../shared/documents/graph'
import { listVersionSnapshots } from '../../../../shared/documents/versions'
import type { ProjectDocumentsBlock } from '../../../../shared/documents/projectDocuments'
import { Button } from '../../ui'
import {
  insertDocumentTask,
  restoreDocumentVersionTip,
  saveDocumentVersionTip,
  toggleDocumentTask
} from '../../store/documentsEdits'

export type DocumentsGraphAction =
  | 'toggleBacklinks'
  | 'toggleTasks'
  | 'toggleVersions'
  | 'saveVersion'
  | 'insertTask'

export function dispatchDocumentsGraph(action: DocumentsGraphAction): void {
  window.dispatchEvent(new CustomEvent('mm-documents-graph', { detail: action }))
}

export interface DocumentsGraphAsideProps {
  block: ProjectDocumentsBlock
  documentId: string
  text: string
  editable: boolean
  caret: number
  onOpenDocument: (id: string) => void
  onStatus: (msg: string) => void
  showBacklinks: boolean
  showTasks: boolean
  showVersions: boolean
  onShowBacklinks: (v: boolean) => void
  onShowTasks: (v: boolean) => void
  onShowVersions: (v: boolean) => void
}

export function DocumentsGraphAside({
  block,
  documentId,
  text,
  editable,
  caret,
  onOpenDocument,
  onStatus,
  showBacklinks,
  showTasks,
  showVersions,
  onShowBacklinks,
  onShowTasks,
  onShowVersions
}: DocumentsGraphAsideProps): React.JSX.Element {
  const live = useRef({
    documentId,
    editable,
    caret,
    onStatus,
    showBacklinks,
    showTasks,
    showVersions,
    onShowBacklinks,
    onShowTasks,
    onShowVersions
  })
  live.current = {
    documentId,
    editable,
    caret,
    onStatus,
    showBacklinks,
    showTasks,
    showVersions,
    onShowBacklinks,
    onShowTasks,
    onShowVersions
  }

  const backlinks = useMemo(() => backlinksFor(block, documentId), [block, documentId])
  const tasks = useMemo(() => extractTasks(text), [text])
  const versions = useMemo(() => listVersionSnapshots(block, documentId), [block, documentId])
  const tipVersion = block.set.documents.find((d) => d.id === documentId)?.version

  useEffect(() => {
    const onEvt = (e: Event): void => {
      const action = (e as CustomEvent<DocumentsGraphAction>).detail
      const c = live.current
      if (action === 'toggleBacklinks') c.onShowBacklinks(!c.showBacklinks)
      else if (action === 'toggleTasks') c.onShowTasks(!c.showTasks)
      else if (action === 'toggleVersions') c.onShowVersions(!c.showVersions)
      else if (action === 'saveVersion') {
        if (!c.editable) return
        const r = saveDocumentVersionTip(c.documentId)
        c.onStatus('refused' in r ? `Could not save version (${r.refused}).` : 'Saved document version.')
      } else if (action === 'insertTask') {
        if (!c.editable) return
        const r = insertDocumentTask(c.documentId, 'New task', c.caret)
        c.onStatus('refused' in r ? `Could not insert task (${r.refused}).` : 'Inserted task.')
      }
    }
    window.addEventListener('mm-documents-graph', onEvt)
    return () => window.removeEventListener('mm-documents-graph', onEvt)
  }, [])

  return (
    <aside className="documents-graph" data-testid="documents-graph" style={{ display: 'grid', gap: 8, marginTop: 8 }}>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <Button
          kind={showBacklinks ? 'primary' : 'secondary'}
          data-testid="documents-backlinks-toggle"
          selected={showBacklinks}
          onClick={() => onShowBacklinks(!showBacklinks)}
          title="Show or hide inbound backlinks"
        >
          Backlinks
        </Button>
        <Button
          kind={showTasks ? 'primary' : 'secondary'}
          data-testid="documents-tasks-toggle"
          selected={showTasks}
          onClick={() => onShowTasks(!showTasks)}
          title="Show or hide task checkboxes in this document"
        >
          Tasks
        </Button>
        <Button
          kind={showVersions ? 'primary' : 'secondary'}
          data-testid="documents-versions-toggle"
          selected={showVersions}
          onClick={() => onShowVersions(!showVersions)}
          title="Show or hide saved document versions"
        >
          Versions
        </Button>
        <Button
          data-testid="documents-save-version"
          disabled={!editable}
          onClick={() => {
            const r = saveDocumentVersionTip(documentId)
            onStatus('refused' in r ? `Could not save version (${r.refused}).` : 'Saved document version.')
          }}
          title="Snapshot the current text as a saved version"
        >
          Save version
        </Button>
        <Button
          data-testid="documents-insert-task"
          disabled={!editable}
          onClick={() => {
            const r = insertDocumentTask(documentId, 'New task', caret)
            onStatus('refused' in r ? `Could not insert task (${r.refused}).` : 'Inserted task.')
          }}
          title="Insert a checkbox task at the caret"
        >
          Insert task
        </Button>
        <span className="muted small" data-testid="documents-version-tip">
          Tip v{tipVersion ?? '—'}
        </span>
      </div>

      {showBacklinks && (
        <div data-testid="documents-backlinks" style={{ border: '1px solid var(--border)', borderRadius: 4, padding: 8 }}>
          <p className="muted small" style={{ margin: '0 0 6px' }}>
            Backlinks (this profile)
          </p>
          {backlinks.length === 0 ? (
            <p className="muted small" style={{ margin: 0 }}>
              No inbound links yet. Link here with [[Document name]] or [[id#heading]].
            </p>
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {backlinks.map((h, i) => (
                <li key={`${h.fromId}-${h.index ?? i}`} className="row" style={{ gap: 8, marginBottom: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                  <Button
                    kind="ghost"
                    data-testid={`documents-backlink-${i}`}
                    onClick={() => {
                      onOpenDocument(h.fromId)
                      onStatus(`Opened “${h.fromName}”.`)
                    }}
                  >
                    {h.fromName}
                  </Button>
                  <span className="muted small">
                    {h.heading ? `#${h.heading} · ` : ''}
                    {h.mode}
                    {h.viaWiki ? ' · wiki' : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {showTasks && (
        <div data-testid="documents-tasks" style={{ border: '1px solid var(--border)', borderRadius: 4, padding: 8 }}>
          <p className="muted small" style={{ margin: '0 0 6px' }}>
            Tasks in this document
          </p>
          {tasks.length === 0 ? (
            <p className="muted small" style={{ margin: 0 }}>
              No tasks yet. Use Insert task or write - [ ] title.
            </p>
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {tasks.map((t, i) => (
                <li key={`${t.index}-${i}`} className="row" style={{ gap: 8, marginBottom: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                  <Button
                    kind={t.done ? 'secondary' : 'primary'}
                    data-testid={`documents-task-toggle-${i}`}
                    disabled={!editable}
                    onClick={() => {
                      const r = toggleDocumentTask(documentId, i)
                      onStatus('refused' in r ? `Could not toggle task (${r.refused}).` : t.done ? 'Task reopened.' : 'Task completed.')
                    }}
                  >
                    {t.done ? 'Done' : 'Open'}
                  </Button>
                  <span className="small" data-testid={`documents-task-text-${i}`} style={{ textDecoration: t.done ? 'line-through' : undefined }}>
                    {t.text}
                  </span>
                  {t.due && <span className="muted small">due {t.due}</span>}
                  {t.assignee && <span className="muted small">@{t.assignee}</span>}
                  {t.priority && <span className="muted small">{t.priority}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {showVersions && (
        <div data-testid="documents-versions" style={{ border: '1px solid var(--border)', borderRadius: 4, padding: 8 }}>
          <p className="muted small" style={{ margin: '0 0 6px' }}>
            Saved versions (restore keeps pinned links)
          </p>
          {versions.length === 0 ? (
            <p className="muted small" style={{ margin: 0 }}>
              No snapshots yet. Choose Save version after editing.
            </p>
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {versions.map((s) => (
                <li key={s.version} className="row" style={{ gap: 8, marginBottom: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className="small" data-testid={`documents-version-${s.version}`}>
                    v{s.version} · {new Date(s.savedAt).toLocaleString()} · {s.body.text.length} chars
                  </span>
                  <Button
                    kind="secondary"
                    data-testid={`documents-restore-version-${s.version}`}
                    disabled={!editable}
                    onClick={() => {
                      const r = restoreDocumentVersionTip(documentId, s.version)
                      onStatus(
                        'refused' in r
                          ? `Could not restore v${s.version} (${r.refused}).`
                          : `Restored version ${s.version}.`
                      )
                    }}
                  >
                    Restore
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </aside>
  )
}
