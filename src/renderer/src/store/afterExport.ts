/** What to do with the project when an export started from it succeeds (D11). Lives in the editor window only. */
export type AfterExport = 'keep' | 'close' | 'ask'

interface Entry {
  choice: AfterExport
  /** Identifies the project the export came from: its file, or its protection id for an unsaved protected one. */
  project: string
}

const entries = new Map<string, Entry>()
const listeners = new Set<() => void>()
let last: AfterExport = 'keep'

const emit = (): void => listeners.forEach((l) => l())
export const subscribeAfter = (fn: () => void): (() => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export const projectKey = (filePath: string | null, protectionId: string | null): string => (filePath ? 'f:' + filePath.toLowerCase() : protectionId ? 'p:' + protectionId : '')
export const defaultAfter = (): AfterExport => last

export function rememberExport(jobId: string, choice: AfterExport, project: string): void {
  last = choice === 'ask' || choice === 'close' ? choice : 'keep'
  // An unsaved, unprotected project has no identity to match later, so nothing is ever closed for it.
  if (choice !== 'keep' && project) entries.set(jobId, { choice, project })
  emit()
}

export function changeAfter(jobId: string, choice: AfterExport, project: string): void {
  last = choice
  if (choice === 'keep' || !project) entries.delete(jobId)
  else entries.set(jobId, { choice, project })
  emit()
}

export const afterOf = (jobId: string): AfterExport => entries.get(jobId)?.choice ?? 'keep'
export const entryOf = (jobId: string): Entry | undefined => entries.get(jobId)
export const forgetAfter = (jobId: string): void => {
  entries.delete(jobId)
}
export const pendingAfter = (): string[] => [...entries.keys()]
