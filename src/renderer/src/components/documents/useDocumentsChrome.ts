import { useEffect, useState } from 'react'
import { registerCommands } from '../../store/commands'
import { loadPageWidth, savePageWidth, type PageWidth } from './documentChrome'

/**
 * NOTES-suite-docs chrome state: writing mode, collapsible inspector, page width.
 * Writing mode hides the list, create row, rename row and inspector; Esc leaves it.
 */
export function useDocumentsChrome(): {
  writingPref: boolean
  setWriting: React.Dispatch<React.SetStateAction<boolean>>
  inspectorOpen: boolean
  setInspectorOpen: React.Dispatch<React.SetStateAction<boolean>>
  pageWidth: PageWidth
  setPageWidth: (w: PageWidth) => void
} {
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

  return { writingPref, setWriting, inspectorOpen, setInspectorOpen, pageWidth, setPageWidth }
}
