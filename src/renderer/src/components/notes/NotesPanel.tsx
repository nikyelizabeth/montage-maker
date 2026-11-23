/**
 * NOTES-panel: the Notes panel beside Music, Video and Music Video (Help/AI pattern: docked on the right, or undocked as a
 * movable box kept inside the window). It shows and edits the project's own text documents, so Notes and Lyrics are saved,
 * autosaved, undone and sealed exactly like Documents (store/documentsEdits -> project history). Note text never leaves the
 * project: no logs, no errors, no command arguments.
 *
 * Later slices (not clickable here): All notes (NOTES-all-view), lyrics following the playhead and Insert current time
 * (NOTES-lyrics-follow), the NOTES lane and track badges (NOTES-timeline, NOTES-track-v2).
 */
import { useEffect, useMemo, useRef } from 'react'
import { Badge, Button, IconButton, Tabs, TextArea, type TabItem } from '../../ui'
import { FloatingPanel, type FloatHandleProps } from '../../ui/FloatingPanel'
import { useProjectState } from '../../store/project'
import { documentsOf, newTextDocument, setDocumentText } from '../../store/documentsEdits'
import { runCommand } from '../../store/commands'
import {
  closeNotesPanel,
  fitNotesFloat,
  isLyricsDocument,
  nextDocumentName,
  notesDocuments,
  setNotesDock,
  setNotesFloat,
  setNotesTab,
  showNotesDocument,
  shownDocumentId,
  useNotesPanel,
  type NotesTab
} from '../../store/notesPanel'

const TABS: TabItem<NotesTab>[] = [
  { id: 'document', label: 'Document', testId: 'notes-tab-document' },
  { id: 'all', label: 'All notes', disabled: true, title: 'All notes (filters, done, jump) is not built yet', testId: 'notes-tab-all' },
  { id: 'docs', label: 'Project docs', testId: 'notes-tab-docs' }
]

/** Create a Notes or Lyrics text document in the project (one undo step) and show it. */
export function createNotesDocument(kind: 'Notes' | 'Lyrics'): string {
  const block = documentsOf()
  const id = newTextDocument('txt', nextDocumentName(kind, block.set.documents))
  if (id) showNotesDocument(id)
  return id
}

export function NotesPanel({ besideAssistant }: { besideAssistant?: boolean }): React.JSX.Element {
  const panel = useNotesPanel()
  const { project } = useProjectState()
  const block = useMemo(() => documentsOf(), [project.documents]) // eslint-disable-line react-hooks/exhaustive-deps
  const docs = useMemo(() => notesDocuments(block.set.documents, block.bodies), [block])
  const otherDocs = block.set.documents.length - docs.length
  const shownId = shownDocumentId(panel.docId, docs)
  const doc = docs.find((d) => d.id === shownId) ?? null
  const body = doc ? block.bodies[doc.id] : null
  const editorRef = useRef<HTMLDivElement>(null)

  // Opening the panel (or switching document) puts the caret in the text, so typing can start at once.
  useEffect(() => {
    if (panel.tab === 'document') editorRef.current?.querySelector('textarea')?.focus()
  }, [panel.tab, shownId])

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key !== 'Escape' || e.defaultPrevented) return
    e.preventDefault()
    e.stopPropagation()
    closeNotesPanel()
  }

  const createRow = (
    <div className="notes-create" data-testid="notes-create">
      <Button kind="primary" data-testid="notes-new-notes" title="New Notes document in this project" onClick={() => createNotesDocument('Notes')}>
        + Notes
      </Button>
      <Button kind="secondary" data-testid="notes-new-lyrics" title="New Lyrics document in this project" onClick={() => createNotesDocument('Lyrics')}>
        + Lyrics
      </Button>
    </div>
  )

  const documentTab = doc && body ? (
    <div className="notes-doc" ref={editorRef}>
      <div className="notes-doc-title">
        <strong data-testid="notes-doc-name">{doc.name}</strong>
        <Badge tone="accent">{isLyricsDocument(doc) ? 'Lyrics' : 'Notes'}</Badge>
      </div>
      <TextArea
        label="Text"
        className="notes-editor"
        data-testid="notes-editor"
        value={body.text}
        rows={16}
        spellCheck
        onChange={(v) => setDocumentText(doc.id, v, body.format)}
      />
    </div>
  ) : (
    <p className="notes-empty" data-testid="notes-empty">
      No notes in this project yet.
    </p>
  )

  const docsTab = (
    <ul className="notes-doc-list" data-testid="notes-doc-list" aria-label="Project documents">
      {docs.map((d) => (
        <li key={d.id}>
          <Button kind="ghost" className="notes-doc-row" selected={d.id === shownId} data-testid={`notes-doc-${d.id}`} onClick={() => showNotesDocument(d.id)}>
            <span className="notes-doc-row-name">{d.name}</span>
            {isLyricsDocument(d) && <Badge tone="accent">Lyrics</Badge>}
          </Button>
        </li>
      ))}
      {docs.length === 0 && <li className="notes-empty">No text documents yet.</li>}
      {otherDocs > 0 && (
        <li>
          <Button kind="ghost" data-testid="notes-open-documents" title="Scripts, mind maps, equations and PDFs open in Documents" onClick={() => void runCommand('workspace.documents')}>
            {otherDocs} more in Documents
          </Button>
        </li>
      )}
    </ul>
  )

  const content = (handle?: FloatHandleProps): React.JSX.Element => (
    <>
      <div {...(handle ?? {})} className={handle ? `notes-head ${handle.className}` : 'notes-head'}>
        <h2>Notes</h2>
        <Tabs label="Notes view" items={TABS} value={panel.tab} onChange={setNotesTab} className="notes-tabs" />
        <span className="spacer" />
        {panel.dock === 'docked' ? (
          <IconButton label="Undock Notes" data-testid="notes-undock" onClick={() => setNotesDock('undocked')}>
            ↗
          </IconButton>
        ) : (
          <IconButton label="Dock Notes" data-testid="notes-dock" onClick={() => setNotesDock('docked')}>
            ↙
          </IconButton>
        )}
        <IconButton label="Close Notes (Esc)" data-testid="notes-close" onClick={closeNotesPanel}>
          ✕
        </IconButton>
      </div>
      {createRow}
      <div className="notes-body">{panel.tab === 'docs' ? docsTab : documentTab}</div>
    </>
  )

  if (panel.dock === 'undocked') {
    const rect = fitNotesFloat(panel.float, window.innerWidth, window.innerHeight)
    return (
      <div onKeyDown={onKeyDown}>
        <FloatingPanel rect={rect} onChange={setNotesFloat} onReset={() => setNotesFloat(undefined)} className="notes-panel notes-panel-float" testId="notes-panel" label="Notes">
          {(h) => content(h)}
        </FloatingPanel>
      </div>
    )
  }
  return (
    <aside
      className={`notes-panel notes-panel-docked${besideAssistant ? ' beside-assistant' : ''}`}
      role="complementary"
      aria-label="Notes"
      data-testid="notes-panel"
      data-mode="docked"
      onKeyDown={onKeyDown}
    >
      {content()}
    </aside>
  )
}
