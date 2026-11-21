/**
 * Empty states (UI 1.6.2, UI-10): one model for what Library, Timeline, Jobs (and later Documents) say when there is nothing
 * to show, and which real actions they offer. Actions that exist as commands name the command id (`shared/commands.ts`);
 * the renderer runs them through the command registry, so there is no second implementation. Library actions are handlers
 * of the Library view itself (they need its import dialog) and are keyed by `id`.
 */

export interface EmptyAction {
  id: string
  label: string
  title: string
  primary?: boolean
  /** The command this action runs (`shared/commands.ts`). Absent for actions owned by the view that shows the state. */
  command?: string
}

export interface EmptyModel {
  id: string
  icon: string
  title: string
  text: string
  /** Read out by screen readers when the state appears; the visible text may be shorter. */
  srText: string
  actions: EmptyAction[]
}

export const TIMELINE_EMPTY: EmptyModel = {
  id: 'timeline',
  icon: '🎬',
  title: 'Add media to build your timeline',
  text: 'Scenes appear here as soon as the project has photos, GIFs or videos.',
  srText: 'The timeline is empty. Import media or add it from the Library to build your timeline.',
  actions: [
    { id: 'import', label: 'Import media', title: 'Choose photos, GIFs and videos to add to this project’s media', primary: true, command: 'media.importFiles' },
    { id: 'fromLibrary', label: 'From Library…', title: 'Pick photos, GIFs and videos kept in the Library', command: 'media.fromLibrary' }
  ]
}

/** Combined Studio, music lanes under the video tracks, when the project has no music section yet. */
export const COMBINED_MUSIC_EMPTY: EmptyModel = {
  id: 'combined-music',
  icon: '♪',
  title: 'Add a song under your video',
  text: 'Music tracks and waveforms appear here, below the video tracks, once the project has audio.',
  srText: 'No music in this project yet. Add audio to place a song under the video tracks.',
  actions: [{ id: 'addAudio', label: 'Add audio…', title: 'Choose audio files to place at the playhead on a music track', primary: true, command: 'music.addAudio' }]
}

export const JOBS_EMPTY: EmptyModel = {
  id: 'jobs',
  icon: '⚙',
  title: 'No jobs yet',
  text: 'Exports and conversions appear here while they run and after they finish.',
  srText: 'No jobs yet. Exports and conversions appear here. Use Convert or Export to start one.',
  actions: [
    { id: 'convert', label: 'Convert…', title: 'Go to Convert to change the format of videos and pictures', command: 'workspace.convert' },
    { id: 'export', label: 'Export…', title: 'Open the export dialog for the current project', primary: true, command: 'file.export' }
  ]
}

export const JOBS_ARCHIVE_EMPTY: EmptyModel = {
  id: 'jobs-archive',
  icon: '🗄',
  title: 'The Archive is empty',
  text: 'Archive finished jobs to keep the list short.',
  srText: 'The Archive is empty. Archive finished jobs to keep the list short.',
  actions: []
}

export const LIBRARY_NONE: EmptyModel = {
  id: 'library-none',
  icon: '📚',
  title: 'Create your Library',
  text: 'The Library keeps media for reuse in any project. Nothing is imported, copied or moved until you choose to.',
  srText: 'There is no Library yet. Create the Library in the folder shown, or choose another folder.',
  actions: [
    { id: 'library.create', label: 'Create the Library here', title: 'Create an empty Library in the folder shown. Nothing is imported yet.', primary: true },
    { id: 'library.chooseDir', label: 'Choose another folder…', title: 'Pick another folder. If it already holds a Library, that Library is opened.' }
  ]
}

/** No-Library empty surface: first-run create vs remembered folder that is gone (audit F13). */
export type LibraryNonePhase = 'create' | 'missing'

/** Selector for the NoLibrary empty state. `exists` libraries never use this surface. */
export function libraryNonePhase(lib: { exists: boolean; rootMissing?: boolean }): LibraryNonePhase | null {
  if (lib.exists) return null
  return lib.rootMissing ? 'missing' : 'create'
}

export const LIBRARY_FIRST: Pick<EmptyModel, 'id' | 'icon' | 'actions'> = {
  id: 'library-first',
  icon: '📚',
  actions: [
    { id: 'library.importFiles', label: 'Import files', title: 'Choose photos, GIFs, videos or sound files to add; you will be asked whether to leave them where they are or copy them in', primary: true },
    { id: 'library.importFolder', label: 'Import folder', title: 'Choose a folder whose media to add; you will be asked how to keep them' }
  ]
}

/**
 * Documents workspace empty state (DOC-workspace + DOC-script-math-maps).
 * Actions are owned by the Documents view handlers (createText / createMindMap / createMath), like Library —
 * not in EMPTY_STATE_COMMANDS (editor workspace only; not a pop-out allow-list surface).
 * While this empty state is showing, the Documents header create row is hidden
 * (`showDocumentsHeaderCreate`) so create CTAs appear once (FIX-UIREVIEW-DOC-workspace M2).
 */
export const DOCUMENTS_EMPTY: EmptyModel = {
  id: 'documents',
  icon: '📄',
  title: 'No documents yet',
  text: 'Create a text, Markdown, script, mind map or math document kept with this project. Documents are saved and recovered with the project (encrypted when it is protected).',
  srText: 'No documents yet. Create a text, Markdown, script, mind map or math document.',
  actions: [
    { id: 'documents.newTxt', label: 'New text', title: 'Create a plain text document', primary: true },
    { id: 'documents.newMarkdown', label: 'New Markdown', title: 'Create a Markdown document' },
    { id: 'documents.newScript', label: 'New script', title: 'Create a screenplay document' },
    { id: 'documents.newMindMap', label: 'New mind map', title: 'Create a mind map' },
    { id: 'documents.newMath', label: 'New math', title: 'Create a math document' },
    { id: 'documents.newPdf', label: 'New PDF', title: 'Create a PDF for annotate and visual stamps' }
  ]
}

/** Header create row (New text / New Markdown / …) only after the tree has a document; empty state owns create CTAs. */
export function showDocumentsHeaderCreate(documentCount: number): boolean {
  return documentCount > 0
}

/** Home's Recent list with no projects yet. Shown in the editor window only; the Hub runs the commands itself (not in EMPTY_STATE_COMMANDS). */
export const RECENT_EMPTY: EmptyModel = {
  id: 'recent',
  icon: '🕘',
  title: 'No recent projects yet',
  text: 'Projects you open or save appear here so you can pick up where you left off.',
  srText: 'No recent projects yet. Start a new project or open a saved one.',
  actions: [
    { id: 'new', label: 'New project', title: 'Start an empty project', primary: true, command: 'file.new' },
    { id: 'open', label: 'Open…', title: 'Open a saved project', command: 'file.open' }
  ]
}

/** Command ids the empty states may ask the editor to run from a pop-out window (anything else is refused). Documents uses view handlers, not this allow-list. */
export const EMPTY_STATE_COMMANDS: readonly string[] = [
  ...new Set(
    [TIMELINE_EMPTY, JOBS_EMPTY, JOBS_ARCHIVE_EMPTY, LIBRARY_NONE].flatMap((m) => m.actions.flatMap((a) => (a.command ? [a.command] : [])))
  )
]

/** The Library's own empty state (nothing imported yet): the shared text from `libraryUi.emptyState` plus the first-import actions. */
export function libraryFirstModel(title: string, hint: string): EmptyModel {
  return { ...LIBRARY_FIRST, title, text: hint, srText: `${title}. ${hint}` }
}
