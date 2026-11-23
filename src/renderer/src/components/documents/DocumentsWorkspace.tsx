/**
 * Documents workspace page (DOC-workspace + DOC-script-math-maps + DOC-pdf): tree, tabs,
 * TXT/Markdown/script editors, mind maps, math/LaTeX, PDF annotate/form/visual stamp, find/replace,
 * recovery banner, truthful empty state. Persistence via documentsEdits → project history.
 * Video ScriptDialog / captions stay separate.
 */
import { useEffect, useMemo, useState } from 'react'
import { DocumentsChordAside } from './DocumentsChordAside'
import { DocumentsGraphAside } from './DocumentsGraphAside'
import { DocumentsTimingAside } from './DocumentsTimingAside'
import { DOCUMENTS_EMPTY, showDocumentsHeaderCreate } from '../../../../shared/emptyStates'
import { TEXT_DOCUMENT_MAX, type TextDocumentBody } from '../../../../shared/documents/textDocument'
import type { ProjectDocumentsBlock } from '../../../../shared/documents/projectDocuments'
import { parseScriptElements, scriptSceneList } from '../../../../shared/documents/scriptDocument'
import { splitScript } from '../../../../shared/montage/text'
import {
  emptyWorkspaceState,
  findHitsForActive,
  markTabDirty,
  openTab,
  reconcileTabs,
  setFindReplace,
  treeFromBlock,
  type DocumentsWorkspaceState
} from '../../../../shared/documents/workspace'
import { recoveryOffers } from '../../../../shared/documents/recovery'
import { markdownPreviewSafe, safeViewerFor } from '../../../../shared/documents/viewers'
import { Button, IconButton, SegmentedControl, TextArea, TextField } from '../../ui'
import { registerCommands } from '../../store/commands'
import {
  PAGE_WIDTHS,
  documentStats,
  formatReadTime,
  loadPageWidth,
  metadataLine,
  pageWidthMax,
  savePageWidth,
  statsLine,
  type PageWidth
} from './documentChrome'
import './documents.css'
import { EmptyState } from '../EmptyState'
import { useProjectState } from '../../store/project'
import { pushToastNotification } from '../../store/notifications'
import {
  deleteDocument,
  discardDocumentDraft,
  documentsOf,
  newMathDocument,
  newMindMapDocument,
  newStoryboardDocument,
  newPdfDocument,
  newTextDocument,
  recoverDocument,
  renameDocument,
  replaceInDocument,
  setDocumentText
} from '../../store/documentsEdits'
import { MathEditor } from './MathEditor'
import { MindMapEditor } from './MindMapEditor'
import { StoryboardBoardEditor } from './StoryboardBoardEditor'
import { boardLayout, type Board } from '../../../../shared/documents/board'
import { PdfEditor } from './PdfEditor'

function scriptPreviewLines(body: { format: string; text: string } | undefined): ReturnType<typeof splitScript> {
  if (body?.format !== 'script' || !body.text) return []
  return splitScript(
    parseScriptElements(body.text)
      .filter((e) => e.kind === 'dialogue' || e.kind === 'action')
      .map((e) => e.text.trim())
      .filter(Boolean)
      .join('\n'),
    'lines'
  ).slice(0, 8)
}

function RecoveryOffers({
  offers,
  setStatus
}: {
  offers: ReturnType<typeof recoveryOffers>
  setStatus: (s: string) => void
}): React.JSX.Element | null {
  if (offers.length === 0) return null
  return (
    <div className="documents-recovery" data-testid="documents-recovery" role="status" style={{ marginBottom: 8, padding: 8, border: '1px solid var(--border)', borderRadius: 4 }}>
      <p style={{ margin: '0 0 6px' }}>Unsaved document drafts were found after a previous session.</p>
      {offers.map((o) => (
        <div key={o.documentId} className="row" style={{ gap: 8, marginBottom: 4 }}>
          <span>
            Recover “{o.savedName}”? ({o.draft.body.text.length.toLocaleString()} characters)
          </span>
          <Button
            kind="primary"
            data-testid={`documents-recover-${o.documentId}`}
            onClick={() => {
              const r = recoverDocument(o.documentId)
              setStatus('ok' in r ? 'Draft recovered.' : 'Could not recover.')
            }}
          >
            Recover
          </Button>
          <Button
            data-testid={`documents-discard-${o.documentId}`}
            onClick={() => {
              discardDocumentDraft(o.documentId)
              setStatus('Draft discarded.')
            }}
          >
            Discard
          </Button>
        </div>
      ))}
    </div>
  )
}

type DocRecord = ProjectDocumentsBlock['set']['documents'][number]
type SetBool = (v: boolean) => void

interface TextDocumentPanelProps {
  doc: DocRecord
  body: TextDocumentBody
  block: ProjectDocumentsBlock
  ws: DocumentsWorkspaceState
  setWs: React.Dispatch<React.SetStateAction<DocumentsWorkspaceState>>
  editableText: boolean
  hits: ReturnType<typeof findHitsForActive>
  scenes: string[]
  scriptPreview: string[]
  caret: number
  setCaret: (n: number) => void
  onText: (text: string) => void
  onReplace: () => void
  setStatus: (s: string) => void
  openDoc: (id: string) => void
  show: {
    showOutline: boolean
    showLyrics: boolean
    showBacklinks: boolean
    showTasks: boolean
    showVersions: boolean
    showChordTrack: boolean
  }
  setShow: {
    setShowOutline: SetBool
    setShowLyrics: SetBool
    setShowBacklinks: SetBool
    setShowTasks: SetBool
    setShowVersions: SetBool
    setShowChordTrack: SetBool
  }
  writing: boolean
  inspectorOpen: boolean
  setInspectorOpen: SetBool
  pageWidth: PageWidth
  kind: string
}

function TextDocumentPanel(p: TextDocumentPanelProps): React.JSX.Element {
  const { doc, body, block, ws, setWs, editableText, hits, scenes, scriptPreview, caret, setCaret, onText, setStatus, show, setShow } = p
  const { writing, inspectorOpen, setInspectorOpen, pageWidth, kind } = p
  const stats = useMemo(() => documentStats(body.text), [body.text])
  const maxPx = pageWidthMax(pageWidth)
  // Find/replace stays out of the way in writing mode unless a search is active.
  const showFind = !writing || ws.findQuery.length > 0
  const inspector = !writing && inspectorOpen
  return (
    <div className={`documents-page${inspector ? ' has-inspector' : ''}`}>
    <div className="documents-page-main" style={maxPx ? { maxWidth: maxPx } : undefined} data-testid="documents-page" data-page-width={pageWidth}>
      <p className="documents-meta" data-testid="documents-meta">
        {metadataLine(kind, pageWidth, doc.kind === 'script-document' && scenes.length ? [`${scenes.length} scene${scenes.length === 1 ? '' : 's'}`] : [])}
      </p>
      {showFind && (
      <div className="row documents-find" data-testid="documents-find">
        <TextField label="Find" value={ws.findQuery} onChange={(v) => setWs((s) => setFindReplace(s, { findQuery: v }))} data-testid="documents-find-query" />
        <TextField
          label="Replace"
          value={ws.replaceText}
          disabled={!editableText}
          onChange={(v) => setWs((s) => setFindReplace(s, { replaceText: v }))}
          data-testid="documents-replace-text"
        />
        <Button disabled={!editableText || !ws.findQuery} data-testid="documents-replace-all" onClick={p.onReplace}>
          Replace all
        </Button>
        <span className="muted small">{hits.length ? `${hits.length} match${hits.length === 1 ? '' : 'es'}` : ''}</span>
      </div>
      )}

      {doc.kind === 'script-document' && scenes.length > 0 && (
        <nav aria-label="Scenes" data-testid="documents-script-scenes" className="muted small" style={{ marginBottom: 8 }}>
          Scenes: {scenes.join(' · ')}
        </nav>
      )}

      <TextArea
        label={doc.name}
        data-testid="documents-editor"
        value={body.text}
        disabled={!editableText}
        maxLength={TEXT_DOCUMENT_MAX}
        rows={writing ? 28 : 18}
        spellCheck
        placeholder={
          body.format === 'script'
            ? 'INT. LOCATION - DAY\n\nCHARACTER\nDialogue…'
            : body.format === 'markdown'
              ? 'Markdown text…'
              : 'Plain text…'
        }
        style={{
          width: '100%',
          boxSizing: 'border-box',
          resize: 'vertical',
          fontFamily: body.format === 'script' ? 'Courier Prime, ui-monospace, Consolas, monospace' : 'ui-monospace, Consolas, monospace'
        }}
        onChange={(v) => onText(v)}
        onSelect={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart)}
        onClick={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart)}
        onKeyUp={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart)}
      />

      {body.format === 'markdown' && (
        <pre data-testid="documents-md-preview" className="muted small" style={{ whiteSpace: 'pre-wrap', marginTop: 8 }}>
          {markdownPreviewSafe(body.text) || '(empty)'}
        </pre>
      )}

      {body.format === 'script' && scriptPreview.length > 0 && (
        <pre data-testid="documents-script-split-preview" className="muted small" style={{ whiteSpace: 'pre-wrap', marginTop: 8 }}>
          {scriptPreview.map((line, i) => `${i + 1}. ${line}`).join('\n')}
        </pre>
      )}

      <p className="documents-stats muted small" data-testid="documents-stats" aria-live="off">
        {statsLine(stats)} · {body.text.length.toLocaleString()} / {TEXT_DOCUMENT_MAX.toLocaleString()}
        {body.attachments?.length ? ` · ${body.attachments.length} attachment ref(s)` : ''}
      </p>
    </div>

      {/* Inspector stays mounted when collapsed (hidden) so its Ctrl K toggles keep working. */}
      <aside className="documents-inspector" data-testid="documents-inspector" aria-label="Document inspector" hidden={!inspector}>
        <div className="documents-inspector-head">
          <h3>Inspector</h3>
          <IconButton label="Collapse inspector" data-testid="documents-inspector-collapse" onClick={() => setInspectorOpen(false)}>
            ⇥
          </IconButton>
        </div>
        <dl className="documents-inspector-card" data-testid="documents-inspector-stats">
          <div><dt>Words</dt><dd>{stats.words.toLocaleString()}</dd></div>
          <div><dt>Characters</dt><dd>{stats.characters.toLocaleString()}</dd></div>
          <div><dt>Lines</dt><dd>{stats.lines.toLocaleString()}</dd></div>
          <div><dt>Reading time</dt><dd>{formatReadTime(stats.readSeconds)}</dd></div>
        </dl>
      <details className="documents-tools" data-testid="documents-tools">
        <summary>Tools: outline, lyrics, links, tasks, versions, chords</summary>
      <DocumentsTimingAside
        text={body.text}
        format={body.format}
        editable={editableText}
        caret={caret}
        onText={onText}
        onStatus={setStatus}
        showOutline={show.showOutline}
        showLyrics={show.showLyrics}
        onShowOutline={setShow.setShowOutline}
        onShowLyrics={setShow.setShowLyrics}
      />

      <DocumentsGraphAside
        block={block}
        documentId={doc.id}
        text={body.text}
        editable={editableText}
        caret={caret}
        onOpenDocument={p.openDoc}
        onStatus={setStatus}
        showBacklinks={show.showBacklinks}
        showTasks={show.showTasks}
        showVersions={show.showVersions}
        onShowBacklinks={setShow.setShowBacklinks}
        onShowTasks={setShow.setShowTasks}
        onShowVersions={setShow.setShowVersions}
      />

      <DocumentsChordAside
        block={block}
        documentId={doc.id}
        text={body.text}
        editable={editableText}
        caret={caret}
        onStatus={setStatus}
        showChordTrack={show.showChordTrack}
        onShowChordTrack={setShow.setShowChordTrack}
      />
      </details>
      </aside>
    </div>
  )
}

function kindLabel(kind: string, format?: string, board?: Board): string {
  if (kind === 'script-document') return 'Script'
  if (kind === 'mind-map') return board && boardLayout(board) === 'storyboard' ? 'Storyboard' : 'Mind map'
  if (kind === 'math-document') return 'Math'
  if (kind === 'pdf-document') return 'PDF'
  if (format === 'markdown') return 'Markdown'
  return 'Plain text'
}

export function DocumentsWorkspace({ readOnly = false }: { readOnly?: boolean }): React.JSX.Element {
  const { project, protection } = useProjectState()
  const block = useMemo(() => documentsOf(), [project.documents])
  const tree = useMemo(() => treeFromBlock(block), [block])
  const offers = useMemo(() => recoveryOffers(block), [block])
  const [ws, setWs] = useState<DocumentsWorkspaceState>(() => emptyWorkspaceState(readOnly))
  const [status, setStatus] = useState('')
  const [caret, setCaret] = useState(0)
  // Panels start closed; the toggles inside "Tools" open them (pressed look).
  const [showOutline, setShowOutline] = useState(false)
  const [showLyrics, setShowLyrics] = useState(false)
  const [showBacklinks, setShowBacklinks] = useState(false)
  const [showTasks, setShowTasks] = useState(false)
  const [showVersions, setShowVersions] = useState(false)
  const [showChordTrack, setShowChordTrack] = useState(false)
  // NOTES-suite-docs: writing mode hides the list, create row, rename row and inspector; inspector collapses on its own too.
  const [writingPref, setWriting] = useState(false)
  const [inspectorOpen, setInspectorOpen] = useState(true)
  const [pageWidth, setPageWidthState] = useState<PageWidth>(() => loadPageWidth())
  const setPageWidth = (w: PageWidth): void => {
    setPageWidthState(w)
    savePageWidth(w)
  }

  useEffect(
    () =>
      registerCommands({
        'documents.writingMode': { run: () => setWriting((v) => !v) },
        'documents.toggleInspector': {
          run: () => {
            setWriting(false)
            setInspectorOpen((v) => !v)
          }
        }
      }),
    []
  )

  // Esc leaves writing mode (unless a field/dialog already handled it).
  useEffect(() => {
    if (!writingPref) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !e.defaultPrevented) setWriting(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [writingPref])

  // A Ctrl K toggle for an inspector pane (outline, backlinks, chords…) reopens a collapsed inspector so the result is visible.
  useEffect(() => {
    const reopen = (e: Event): void => {
      const d = (e as CustomEvent<unknown>).detail
      if (typeof d !== 'string' || !d.startsWith('toggle')) return
      setWriting(false)
      setInspectorOpen(true)
    }
    const names = ['mm-documents-timing', 'mm-documents-graph', 'mm-documents-chord']
    names.forEach((n) => window.addEventListener(n, reopen))
    return () => names.forEach((n) => window.removeEventListener(n, reopen))
  }, [])

  useEffect(() => {
    setWs((s) => reconcileTabs({ ...s, readOnly }, block))
  }, [block, readOnly])

  const activeId = ws.activeId
  const body = activeId ? block.bodies[activeId] : undefined
  const board = activeId ? block.boards?.[activeId] : undefined
  const math = activeId ? block.mathBodies?.[activeId] : undefined
  const pdf = activeId ? block.pdfBodies?.[activeId] : undefined
  const doc = activeId ? block.set.documents.find((d) => d.id === activeId) : undefined
  const viewer = safeViewerFor({
    kind: doc?.kind ?? 'text-document',
    format: body?.format,
    readOnlyProject: readOnly || ws.readOnly
  })
  const hits = findHitsForActive(block, ws)
  const editableText = viewer.mode === 'edit-text'
  const scenes = body?.format === 'script' ? scriptSceneList(body.text) : []
  const scriptPreview = scriptPreviewLines(body)

  const openDoc = (id: string): void => setWs((s) => openTab(s, id))

  const createText = (format: 'txt' | 'markdown' | 'script'): void => {
    const id = newTextDocument(format)
    if (!id) {
      setStatus('Could not create the document.')
      return
    }
    setWs((s) => openTab(s, id))
    pushToastNotification(
      format === 'script' ? 'Created script document.' : format === 'markdown' ? 'Created Markdown document.' : 'Created text document.'
    )
  }

  const createMindMap = (): void => {
    const id = newMindMapDocument()
    if (!id) {
      setStatus('Could not create the mind map.')
      return
    }
    setWs((s) => openTab(s, id))
    pushToastNotification('Created mind map.')
  }

  const createStoryboard = (): void => {
    const id = newStoryboardDocument()
    if (!id) {
      setStatus('Could not create the storyboard.')
      return
    }
    setWs((s) => openTab(s, id))
    pushToastNotification('Created storyboard.')
  }

  const createMath = (): void => {
    const id = newMathDocument()
    if (!id) {
      setStatus('Could not create the math document.')
      return
    }
    setWs((s) => openTab(s, id))
    pushToastNotification('Created math document.')
  }

  const createPdf = (): void => {
    void (async () => {
      const id = await newPdfDocument()
      if (!id) {
        setStatus('Could not create the PDF.')
        return
      }
      setWs((s) => openTab(s, id))
      pushToastNotification('Created PDF document.')
    })()
  }

  const onText = (text: string): void => {
    if (!activeId || !editableText) return
    setDocumentText(activeId, text, body?.format)
    setWs((s) => markTabDirty(s, activeId, true))
  }

  const onReplace = (): void => {
    if (!activeId || !editableText) return
    const r = replaceInDocument(activeId, ws.findQuery, ws.replaceText)
    setStatus('refused' in r ? 'No matches.' : 'Replaced matches.')
  }

  const isText = !!doc && (doc.kind === 'text-document' || doc.kind === 'script-document') && !!body
  // Writing mode only applies to text/script documents; other kinds always show the full chrome.
  const writing = writingPref && isText
  const headerCreate = showDocumentsHeaderCreate(tree.length) && !writing
  const inspectorCollapsed = isText && !writing && !inspectorOpen

  return (
    <div className={`documents-workspace${writing ? ' is-writing' : ''}`} data-testid="documents-workspace" data-writing={writing ? 'true' : undefined}>
      <header className="documents-workspace-bar row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
        <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Documents</h2>
        {headerCreate && (
          <>
            <Button kind="primary" disabled={readOnly} data-testid="documents-new-txt" onClick={() => createText('txt')} title="New plain text document">
              New text
            </Button>
            <Button disabled={readOnly} data-testid="documents-new-md" onClick={() => createText('markdown')} title="New Markdown document">
              New Markdown
            </Button>
            <Button disabled={readOnly} data-testid="documents-new-script" onClick={() => createText('script')} title="New screenplay / script document">
              New script
            </Button>
            <Button disabled={readOnly} data-testid="documents-new-mindmap" onClick={createMindMap} title="New mind map">
              New mind map
            </Button>
            <Button disabled={readOnly} data-testid="documents-new-storyboard" onClick={createStoryboard} title="New storyboard of ordered shot cards (separate from the timeline Storyboard view)">
              New storyboard
            </Button>
            <Button disabled={readOnly} data-testid="documents-new-math" onClick={createMath} title="New math / LaTeX document">
              New math
            </Button>
            <Button disabled={readOnly} data-testid="documents-new-pdf" onClick={createPdf} title="New PDF for annotate, form fill and visual stamps">
              New PDF
            </Button>
          </>
        )}
        {protection && !writing && <span className="muted small">Protected project — documents stay encrypted with the project.</span>}
        {isText && (
          <div className="documents-bar-end row">
            <SegmentedControl<PageWidth>
              label="Page width"
              showLabel
              items={PAGE_WIDTHS.map((w) => ({ id: w.id, label: w.label, title: `Page width: ${w.label.toLowerCase()}`, testId: `documents-width-${w.id}` }))}
              value={pageWidth}
              onChange={setPageWidth}
            />
            {inspectorCollapsed && (
              <Button data-testid="documents-inspector-open" title="Show the inspector (stats, outline, links, tasks, versions, chords)" onClick={() => setInspectorOpen(true)}>
                Inspector
              </Button>
            )}
            <Button
              selected={writing}
              data-testid="documents-writing-mode"
              title={writing ? 'Leave writing mode (Esc)' : 'Writing mode: hide the document list, create buttons and inspector'}
              onClick={() => setWriting((v) => !v)}
            >
              Writing mode
            </Button>
          </div>
        )}
      </header>

      <RecoveryOffers offers={offers} setStatus={setStatus} />

      {!tree.length ? (
        <EmptyState model={{ ...DOCUMENTS_EMPTY, actions: [] }} disabled={readOnly}>
          {/* One create path while empty (header create hidden); keep documents-new-* testids for harness. */}
          <div className="row empty-state-actions" data-testid="documents-empty-create">
            <Button kind="primary" disabled={readOnly} data-testid="documents-new-txt" onClick={() => createText('txt')} title="Create a plain text document">
              New text
            </Button>
            <Button disabled={readOnly} data-testid="documents-new-md" onClick={() => createText('markdown')} title="Create a Markdown document">
              New Markdown
            </Button>
            <Button disabled={readOnly} data-testid="documents-new-script" onClick={() => createText('script')} title="Create a screenplay document">
              New script
            </Button>
            <Button disabled={readOnly} data-testid="documents-new-mindmap" onClick={createMindMap} title="Create a mind map">
              New mind map
            </Button>
            <Button disabled={readOnly} data-testid="documents-new-storyboard" onClick={createStoryboard} title="Create a storyboard of ordered shot cards">
              New storyboard
            </Button>
            <Button disabled={readOnly} data-testid="documents-new-math" onClick={createMath} title="Create a math document">
              New math
            </Button>
            <Button disabled={readOnly} data-testid="documents-new-pdf" onClick={createPdf} title="Create a PDF for annotate and visual stamps">
              New PDF
            </Button>
          </div>
        </EmptyState>
      ) : (
        <div className="documents-workspace-body" style={{ display: 'grid', gridTemplateColumns: writing ? '1fr' : 'minmax(160px, 220px) 1fr', gap: 12, minHeight: 360 }}>
          <nav aria-label="Document list" data-testid="documents-tree" hidden={writing} style={{ borderRight: '1px solid var(--border)', paddingRight: 8 }}>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {tree.map((n) => (
                <li key={n.id} style={{ marginBottom: 4 }}>
                  <Button
                    kind={n.id === activeId ? 'primary' : 'secondary'}
                    selected={n.id === activeId}
                    data-testid={`documents-tree-${n.id}`}
                    aria-current={n.id === activeId ? 'true' : undefined}
                    onClick={() => openDoc(n.id)}
                    style={{ width: '100%', textAlign: 'left' }}
                  >
                    {n.name}
                    <span className="muted small"> · {kindLabel(n.kind, undefined, block.boards?.[n.id])}</span>
                    {n.protected ? ' · sealed' : ''}
                  </Button>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            {ws.tabs.length > 0 && (
              <div className="documents-tabs row" data-testid="documents-tabs" style={{ gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
                {ws.tabs.map((t) => {
                  const name = block.set.documents.find((d) => d.id === t.documentId)?.name ?? t.documentId
                  return (
                    <Button
                      key={t.documentId}
                      className="documents-tab"
                      kind={t.documentId === activeId ? 'primary' : 'ghost'}
                      selected={t.documentId === activeId}
                      aria-current={t.documentId === activeId ? 'page' : undefined}
                      data-testid={`documents-tab-${t.documentId}`}
                      onClick={() => openDoc(t.documentId)}
                    >
                      {name}
                      {t.dirty ? ' •' : ''}
                    </Button>
                  )
                })}
              </div>
            )}

            {doc && (
              <>
                <div className="row documents-docbar" hidden={writing} style={{ gap: 8, flexWrap: 'wrap', marginBottom: 8, alignItems: 'flex-end' }}>
                  <TextField
                    label="Name"
                    value={doc.name}
                    disabled={readOnly || viewer.mode.startsWith('view')}
                    data-testid="documents-rename"
                    onChange={(v) => renameDocument(doc.id, v)}
                  />
                  <span className="muted small">{kindLabel(doc.kind, body?.format, board)}</span>
                  <Button
                    disabled={readOnly}
                    data-testid="documents-delete"
                    onClick={() => {
                      deleteDocument(doc.id)
                      setStatus('Document deleted.')
                    }}
                  >
                    Delete
                  </Button>
                </div>

                {(doc.kind === 'text-document' || doc.kind === 'script-document') && body && (
                  <TextDocumentPanel
                    doc={doc}
                    body={body}
                    block={block}
                    ws={ws}
                    setWs={setWs}
                    editableText={editableText}
                    hits={hits}
                    scenes={scenes}
                    scriptPreview={scriptPreview}
                    caret={caret}
                    setCaret={setCaret}
                    onText={onText}
                    onReplace={onReplace}
                    setStatus={setStatus}
                    openDoc={openDoc}
                    show={{ showOutline, showLyrics, showBacklinks, showTasks, showVersions, showChordTrack }}
                    setShow={{ setShowOutline, setShowLyrics, setShowBacklinks, setShowTasks, setShowVersions, setShowChordTrack }}
                    writing={writing}
                    inspectorOpen={inspectorOpen}
                    setInspectorOpen={setInspectorOpen}
                    pageWidth={pageWidth}
                    kind={kindLabel(doc.kind, body.format, board)}
                  />
                )}

                {doc.kind === 'mind-map' && board && (
                  boardLayout(board) === 'storyboard' ? (
                    <StoryboardBoardEditor documentId={doc.id} board={board} readOnly={readOnly || viewer.mode === 'view-mind-map'} />
                  ) : (
                    <MindMapEditor documentId={doc.id} board={board} readOnly={readOnly || viewer.mode === 'view-mind-map'} />
                  )
                )}

                {doc.kind === 'math-document' && math && (
                  <MathEditor documentId={doc.id} body={math} readOnly={readOnly || viewer.mode === 'view-math'} />
                )}

                {doc.kind === 'pdf-document' && pdf && (
                  <PdfEditor documentId={doc.id} body={pdf} readOnly={readOnly || viewer.mode === 'view-pdf'} />
                )}

                {viewer.mode === 'unsupported' && <p role="status">{viewer.reason}</p>}
              </>
            )}
          </div>
        </div>
      )}

      {status && (
        <p role="status" data-testid="documents-status">
          {status}
        </p>
      )}
    </div>
  )
}
