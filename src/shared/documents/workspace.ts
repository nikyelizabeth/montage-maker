/**
 * Documents workspace UI state (tree, tabs, find/replace query). Pure; the React shell holds a copy
 * and applies ops through applyDocumentOp + project save — never localStorage/IndexedDB.
 */
import type { DocumentKind } from './model'
import type { ProjectDocumentsBlock } from './projectDocuments'
import { findInText, type FindHit } from './textDocument'

export interface DocTreeNode {
  id: string
  name: string
  kind: DocumentKind
  protected?: boolean
}

export interface DocTab {
  documentId: string
  dirty: boolean
}

export interface DocumentsWorkspaceState {
  tabs: DocTab[]
  activeId: string | null
  findQuery: string
  replaceText: string
  /** When true, body is shown read-only (safe viewer / read-only project). */
  readOnly: boolean
}

export function emptyWorkspaceState(readOnly = false): DocumentsWorkspaceState {
  return { tabs: [], activeId: null, findQuery: '', replaceText: '', readOnly }
}

const WORKSPACE_KINDS: readonly DocumentKind[] = [
  'text-document',
  'script-document',
  'mind-map',
  'math-document',
  'pdf-document'
]

export function treeFromBlock(block: ProjectDocumentsBlock): DocTreeNode[] {
  return block.set.documents
    .filter((d) => WORKSPACE_KINDS.includes(d.kind))
    .map((d) => ({ id: d.id, name: d.name, kind: d.kind, protected: d.protected }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export function openTab(state: DocumentsWorkspaceState, documentId: string): DocumentsWorkspaceState {
  if (state.tabs.some((t) => t.documentId === documentId)) return { ...state, activeId: documentId }
  return { ...state, tabs: [...state.tabs, { documentId, dirty: false }], activeId: documentId }
}

export function closeTab(state: DocumentsWorkspaceState, documentId: string): DocumentsWorkspaceState {
  const tabs = state.tabs.filter((t) => t.documentId !== documentId)
  const activeId = state.activeId === documentId ? (tabs[tabs.length - 1]?.documentId ?? null) : state.activeId
  return { ...state, tabs, activeId }
}

export function markTabDirty(state: DocumentsWorkspaceState, documentId: string, dirty: boolean): DocumentsWorkspaceState {
  return {
    ...state,
    tabs: state.tabs.map((t) => (t.documentId === documentId ? { ...t, dirty } : t))
  }
}

export function setFindReplace(
  state: DocumentsWorkspaceState,
  patch: Partial<Pick<DocumentsWorkspaceState, 'findQuery' | 'replaceText'>>
): DocumentsWorkspaceState {
  return { ...state, ...patch }
}

export function findHitsForActive(block: ProjectDocumentsBlock, state: DocumentsWorkspaceState): FindHit[] {
  if (!state.activeId || !state.findQuery) return []
  const body = block.bodies[state.activeId]
  return body ? findInText(body.text, state.findQuery) : []
}

/** Drop tabs whose documents were deleted. */
export function reconcileTabs(state: DocumentsWorkspaceState, block: ProjectDocumentsBlock): DocumentsWorkspaceState {
  const ids = new Set(block.set.documents.map((d) => d.id))
  const tabs = state.tabs.filter((t) => ids.has(t.documentId))
  const activeId = state.activeId && ids.has(state.activeId) ? state.activeId : (tabs[0]?.documentId ?? null)
  return { ...state, tabs, activeId }
}
