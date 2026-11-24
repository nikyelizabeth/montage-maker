/** The "New ..." document actions of DocumentsWorkspace: create, open the new tab, toast; status text on failure. */
import type { Dispatch, SetStateAction } from 'react'
import { openTab, type DocumentsWorkspaceState } from '../../../../shared/documents/workspace'
import { pushToastNotification } from '../../store/notifications'
import { newMathDocument, newMindMapDocument, newPdfDocument, newStoryboardDocument, newTextDocument } from '../../store/documentsEdits'
import type { CreateHandlers } from './DocumentsWorkspaceParts'

const TEXT_TOAST = { script: 'Created script document.', markdown: 'Created Markdown document.', txt: 'Created text document.' } as const

export function useDocumentCreators(setWs: Dispatch<SetStateAction<DocumentsWorkspaceState>>, setStatus: (s: string) => void): CreateHandlers {
  const finish = (id: string | null | undefined, failure: string, toast: string): void => {
    if (!id) {
      setStatus(failure)
      return
    }
    setWs((s) => openTab(s, id))
    pushToastNotification(toast)
  }
  return {
    createText: (format) => finish(newTextDocument(format), 'Could not create the document.', TEXT_TOAST[format]),
    createMindMap: () => finish(newMindMapDocument(), 'Could not create the mind map.', 'Created mind map.'),
    createStoryboard: () => finish(newStoryboardDocument(), 'Could not create the storyboard.', 'Created storyboard.'),
    createMath: () => finish(newMathDocument(), 'Could not create the math document.', 'Created math document.'),
    createPdf: () => {
      void newPdfDocument().then((id) => finish(id, 'Could not create the PDF.', 'Created PDF document.'))
    }
  }
}
