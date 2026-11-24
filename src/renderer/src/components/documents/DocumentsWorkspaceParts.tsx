/** Small presentational pieces of DocumentsWorkspace (extracted to keep its complexity under the health gate). No state or behaviour of their own. */
import { Button, SegmentedControl } from '../../ui'
import { PAGE_WIDTHS, type PageWidth } from './documentChrome'

export interface CreateHandlers {
  createText: (format: 'txt' | 'markdown' | 'script') => void
  createMindMap: () => void
  createStoryboard: () => void
  createMath: () => void
  createPdf: () => void
}

type Variant = 'header' | 'empty'

const TITLES: Record<Variant, Record<'txt' | 'md' | 'script' | 'mindmap' | 'storyboard' | 'math' | 'pdf', string>> = {
  header: {
    txt: 'New plain text document',
    md: 'New Markdown document',
    script: 'New screenplay / script document',
    mindmap: 'New mind map',
    storyboard: 'New storyboard of ordered shot cards (separate from the timeline Storyboard view)',
    math: 'New math / LaTeX document',
    pdf: 'New PDF for annotate, form fill and visual stamps'
  },
  empty: {
    txt: 'Create a plain text document',
    md: 'Create a Markdown document',
    script: 'Create a screenplay document',
    mindmap: 'Create a mind map',
    storyboard: 'Create a storyboard of ordered shot cards',
    math: 'Create a math document',
    pdf: 'Create a PDF for annotate and visual stamps'
  }
}

/** The seven "New ..." buttons, used in the header and in the empty state (same testids, different tooltips). */
export function DocumentCreateButtons({ variant, readOnly, h }: { variant: Variant; readOnly: boolean; h: CreateHandlers }): React.JSX.Element {
  const t = TITLES[variant]
  return (
    <>
      <Button kind="primary" disabled={readOnly} data-testid="documents-new-txt" onClick={() => h.createText('txt')} title={t.txt}>
        New text
      </Button>
      <Button disabled={readOnly} data-testid="documents-new-md" onClick={() => h.createText('markdown')} title={t.md}>
        New Markdown
      </Button>
      <Button disabled={readOnly} data-testid="documents-new-script" onClick={() => h.createText('script')} title={t.script}>
        New script
      </Button>
      <Button disabled={readOnly} data-testid="documents-new-mindmap" onClick={h.createMindMap} title={t.mindmap}>
        New mind map
      </Button>
      <Button disabled={readOnly} data-testid="documents-new-storyboard" onClick={h.createStoryboard} title={t.storyboard}>
        New storyboard
      </Button>
      <Button disabled={readOnly} data-testid="documents-new-math" onClick={h.createMath} title={t.math}>
        New math
      </Button>
      <Button disabled={readOnly} data-testid="documents-new-pdf" onClick={h.createPdf} title={t.pdf}>
        New PDF
      </Button>
    </>
  )
}

/** Page width, Inspector re-open and Writing mode controls at the end of the header (text/script documents only). */
export function DocumentsBarEnd(p: {
  pageWidth: PageWidth
  setPageWidth: (w: PageWidth) => void
  inspectorCollapsed: boolean
  setInspectorOpen: (open: boolean) => void
  writing: boolean
  setWriting: (update: (v: boolean) => boolean) => void
}): React.JSX.Element {
  return (
    <div className="documents-bar-end row">
      <SegmentedControl<PageWidth>
        label="Page width"
        showLabel
        items={PAGE_WIDTHS.map((w) => ({ id: w.id, label: w.label, title: `Page width: ${w.label.toLowerCase()}`, testId: `documents-width-${w.id}` }))}
        value={p.pageWidth}
        onChange={p.setPageWidth}
      />
      {p.inspectorCollapsed && (
        <Button data-testid="documents-inspector-open" title="Show the inspector (stats, outline, links, tasks, versions, chords)" onClick={() => p.setInspectorOpen(true)}>
          Inspector
        </Button>
      )}
      <Button
        selected={p.writing}
        data-testid="documents-writing-mode"
        title={p.writing ? 'Leave writing mode (Esc)' : 'Writing mode: hide the document list, create buttons and inspector'}
        onClick={() => p.setWriting((v) => !v)}
      >
        Writing mode
      </Button>
    </div>
  )
}

/** Row of open-document tabs. */
export function DocumentTabs({
  tabs,
  names,
  activeId,
  openDoc
}: {
  tabs: ReadonlyArray<{ documentId: string; dirty?: boolean }>
  names: Record<string, string>
  activeId: string | null | undefined
  openDoc: (id: string) => void
}): React.JSX.Element {
  return (
    <div className="documents-tabs row" data-testid="documents-tabs" style={{ gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
      {tabs.map((t) => (
        <Button
          key={t.documentId}
          className="documents-tab"
          kind={t.documentId === activeId ? 'primary' : 'ghost'}
          selected={t.documentId === activeId}
          aria-current={t.documentId === activeId ? 'page' : undefined}
          data-testid={`documents-tab-${t.documentId}`}
          onClick={() => openDoc(t.documentId)}
        >
          {names[t.documentId] ?? t.documentId}
          {t.dirty ? ' •' : ''}
        </Button>
      ))}
    </div>
  )
}
