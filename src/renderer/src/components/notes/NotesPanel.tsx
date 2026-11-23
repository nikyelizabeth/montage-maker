/**
 * NOTES-panel: the Notes panel beside Music, Video and Music Video (Help/AI pattern: docked on the right, or undocked as a
 * movable box kept inside the window). It shows and edits the project's own text documents, so Notes and Lyrics are saved,
 * autosaved, undone and sealed exactly like Documents (store/documentsEdits -> project history). Note text never leaves the
 * project: no logs, no errors, no command arguments.
 *
 * NOTES-lyrics-follow: a Lyrics document lists its timed lines (LRC `[mm:ss.xx]`) above the editor and marks the line the
 * playhead is on (shared `cueAt`; Music Studio transport in Music, the preview clock in Video / Music Video). Following never
 * moves focus or the caret. "Insert current time" stamps the caret's line (one undo step).
 *
 * NOTES-all-view: the All notes tab lists every track / timeline / clip note with filters, a done tick and Jump (AllNotesList).
 *
 * Not clickable here: Sync to arrangement.
 */
import { useEffect, useMemo, useRef } from 'react'
import { Badge, Button, IconButton, Tabs, TextArea, type TabItem } from '../../ui'
import { FloatingPanel, type FloatHandleProps } from '../../ui/FloatingPanel'
import { useProjectState } from '../../store/project'
import { documentsOf, newTextDocument, setDocumentText, setDocumentTextStep } from '../../store/documentsEdits'
import { runCommand } from '../../store/commands'
import { musicPlayhead, useMusicPlayhead } from '../../store/musicTransport'
import { musicSampleRate } from '../../store/clipStretch'
import { activePreview, usePreviewState } from '../../preview/active'
import { lyricStamp, lyricsFollowView, playheadToMs, stampLyricLine } from './lyricsFollow'
import './lyricsFollow.css'
import { AllNotesList } from './AllNotesList'
import './allNotes.css'
import {
  closeNotesPanel,
  fitNotesFloat,
  getNotesPanel,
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
  { id: 'all', label: 'All notes', testId: 'notes-tab-all' },
  { id: 'docs', label: 'Project docs', testId: 'notes-tab-docs' }
]

/** Create a Notes or Lyrics text document in the project (one undo step) and show it. */
export function createNotesDocument(kind: 'Notes' | 'Lyrics'): string {
  const block = documentsOf()
  const id = newTextDocument('txt', nextDocumentName(kind, block.set.documents))
  if (id) showNotesDocument(id)
  return id
}

const EDITOR = 'textarea[data-testid="notes-editor"]'

/** Playhead now, in ms: the Music Studio transport in Music, else the preview clock (Video / Music Video). */
function playheadNowMs(music: boolean): number {
  return music ? playheadToMs({ samples: musicPlayhead(), sampleRate: musicSampleRate() }) : playheadToMs({ seconds: activePreview()?.now() ?? 0 })
}

function usePlayheadMs(music: boolean): number {
  const samples = useMusicPlayhead()
  const preview = usePreviewState()
  return music ? playheadToMs({ samples, sampleRate: musicSampleRate() }) : playheadToMs({ seconds: preview?.time ?? 0 })
}

/**
 * Insert current time: stamp the caret's line of the shown Lyrics document with the playhead time (one undo step), then put the
 * caret back where it was in that line. Returns false (and changes nothing) when no Lyrics document is shown.
 */
export function insertCurrentTimeInNotes(music: boolean): boolean {
  const s = getNotesPanel()
  if (!s.open || s.tab !== 'document') return false
  const block = documentsOf()
  const docs = notesDocuments(block.set.documents, block.bodies)
  const doc = docs.find((d) => d.id === shownDocumentId(s.docId, docs))
  const body = doc ? block.bodies[doc.id] : undefined
  if (!doc || !body || !isLyricsDocument(doc)) return false
  const ta = document.querySelector<HTMLTextAreaElement>(EDITOR)
  const r = stampLyricLine(body.text, ta ? ta.selectionStart : body.text.length, playheadNowMs(music))
  if (!setDocumentTextStep(doc.id, r.text, body.format, 'Insert current time')) return false
  requestAnimationFrame(() => {
    const t = document.querySelector<HTMLTextAreaElement>(EDITOR)
    if (!t) return
    t.focus()
    t.setSelectionRange(r.caret, r.caret)
  })
  return true
}

/**
 * Timed lines of a Lyrics document with the playhead's line marked (`aria-current`). Only this list re-renders on playhead
 * updates; it scrolls itself (never the page) and never takes focus, so typing in the editor below is not disturbed.
 */
function LyricsFollow({ text, music }: { text: string; music: boolean }): React.JSX.Element | null {
  const ms = usePlayheadMs(music)
  const view = useMemo(() => lyricsFollowView(text, ms), [text, ms])
  const listRef = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const list = listRef.current
    const row = view.current >= 0 ? (list?.children[view.current] as HTMLElement | undefined) : undefined
    if (!list || !row) return
    if (row.offsetTop < list.scrollTop || row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = Math.max(0, row.offsetTop - list.clientHeight / 3)
    }
  }, [view.current])
  if (!view.cues.length) return null
  return (
    <ol className="notes-lyrics-follow" ref={listRef} aria-label="Timed lyric lines" data-testid="notes-lyrics-follow" data-current={view.current}>
      {view.cues.map((c, i) => (
        <li key={i} className={i === view.current ? 'is-current' : undefined} aria-current={i === view.current ? 'true' : undefined} data-testid={`notes-lyric-line-${i}`}>
          <span className="notes-lyric-stamp">{lyricStamp(c.startMs)}</span>
          <span className="notes-lyric-text">{c.text}</span>
        </li>
      ))}
    </ol>
  )
}

export function NotesPanel({ besideAssistant, music = false }: { besideAssistant?: boolean; music?: boolean }): React.JSX.Element {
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

  const lyrics = !!doc && isLyricsDocument(doc)
  const documentTab = doc && body ? (
    <div className={`notes-doc${lyrics ? ' notes-doc-lyrics' : ''}`} ref={editorRef}>
      <div className="notes-doc-title">
        <strong data-testid="notes-doc-name">{doc.name}</strong>
        <Badge tone="accent">{lyrics ? 'Lyrics' : 'Notes'}</Badge>
        {lyrics && <span className="notes-doc-follow">follows playhead</span>}
      </div>
      {lyrics && <LyricsFollow text={body.text} music={music} />}
      <TextArea
        label="Text"
        className="notes-editor"
        data-testid="notes-editor"
        value={body.text}
        rows={lyrics ? 10 : 16}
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
      <div className="notes-body">{panel.tab === 'docs' ? docsTab : panel.tab === 'all' ? <AllNotesList music={music} /> : documentTab}</div>
      {/* Lyrics actions are a footer pinned below the scrolling body, so they stay visible at 1366x768 (ProjectNotes.png). */}
      {panel.tab === 'document' && lyrics && body && (
        <div className="notes-lyrics-actions" data-testid="notes-lyrics-footer">
          <Button kind="secondary" data-testid="notes-insert-time" title="Stamp the line at the caret with the playhead time (one undo step)" onClick={() => insertCurrentTimeInNotes(music)}>
            Insert current time
          </Button>
          <Button kind="secondary" data-testid="notes-sync-arrangement" disabled title="Sync to arrangement is not built in the Notes panel yet">
            Sync to arrangement
          </Button>
        </div>
      )}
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
