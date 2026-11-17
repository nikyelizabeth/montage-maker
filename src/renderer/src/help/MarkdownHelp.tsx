/**
 * Minimal trusted-Markdown renderer for bundled offline help pages (HD-3).
 * React text nodes are used (no HTML injection). Supports headings, nested lists, paragraphs,
 * internal links, emphasis, code, tables; images show alt text only; http(s) links are not opened.
 */

import type { ReactNode, JSX } from 'react'
import type { OfflineHelpPage } from '../../../shared/offlineHelp'
import { Button } from '../ui/Button'

/** Normalise Markdown line endings so heading/list parsers see LF only. */
export function normalizeHelpMarkdown(md: string): string {
  return md.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
}

/** Drop a leading H1 — the page title is shown once above the body. */
export function stripLeadingH1(md: string): string {
  return normalizeHelpMarkdown(md).replace(/^#\s+.+\n+/, '')
}

/** Folder segment of a docs/help path, for the meta line (no raw file path). */
export function helpPageSection(path: string): string {
  const seg = path.replace(/\\/g, '/').split('/').filter(Boolean)[0] || 'Help'
  return seg
    .replace(/\.md$/i, '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

function inline(text: string, onPage: (path: string) => void): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g
  let last = 0
  let m: RegExpExecArray | null
  let key = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const tok = m[0]
    if (tok.startsWith('**')) out.push(<strong key={key++}>{tok.slice(2, -2)}</strong>)
    else if (tok.startsWith('*')) out.push(<em key={key++}>{tok.slice(1, -1)}</em>)
    else if (tok.startsWith('`')) out.push(<code key={key++}>{tok.slice(1, -1)}</code>)
    else {
      const lm = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      if (lm) {
        const label = lm[1]
        const href = lm[2]
        if (/^https?:\/\//i.test(href)) {
          out.push(
            <span key={key++} className="muted" title="External links stay out of Help">
              {label}
            </span>
          )
        } else {
          const path = href.replace(/^\.\.\//, '').replace(/^\.\//, '')
          out.push(
            <Button key={key++} kind="ghost" className="link small" onClick={() => onPage(path)}>
              {label}
            </Button>
          )
        }
      }
    }
    last = m.index + tok.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

interface FlatListItem {
  indent: number
  ordered: boolean
  text: string
}

function matchListLine(line: string): FlatListItem | null {
  const m = line.match(/^([ \t]*)([-*]|\d+\.)[ \t]+(.*)$/)
  if (!m) return null
  const indent = m[1].replace(/\t/g, '  ').length
  return { indent, ordered: /^\d+\./.test(m[2]), text: m[3] }
}

function renderList(
  items: FlatListItem[],
  from: number,
  baseIndent: number,
  onPage: (path: string) => void,
  keyStart: number
): { node: ReactNode; next: number; key: number } {
  const ordered = items[from].ordered
  const lis: ReactNode[] = []
  let i = from
  let key = keyStart
  while (i < items.length && items[i].indent === baseIndent) {
    if (items[i].ordered !== ordered) break
    const text = items[i].text
    i++
    let childList: ReactNode = null
    if (i < items.length && items[i].indent > baseIndent) {
      const nested = renderList(items, i, items[i].indent, onPage, key)
      childList = nested.node
      i = nested.next
      key = nested.key
    }
    lis.push(
      <li key={key++}>
        {inline(text, onPage)}
        {childList}
      </li>
    )
  }
  const node = ordered ? <ol key={key++}>{lis}</ol> : <ul key={key++}>{lis}</ul>
  return { node, next: i, key }
}

function renderBlocks(md: string, onPage: (path: string) => void): ReactNode[] {
  const lines = normalizeHelpMarkdown(md).split('\n')
  const nodes: ReactNode[] = []
  let i = 0
  let key = 0
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) {
      i++
      continue
    }
    if (line.startsWith('```')) {
      const buf: string[] = []
      i++
      while (i < lines.length && !lines[i].startsWith('```')) {
        buf.push(lines[i])
        i++
      }
      i++
      nodes.push(
        <pre key={key++} className="help-md-pre">
          <code>{buf.join('\n')}</code>
        </pre>
      )
      continue
    }
    const hm = line.match(/^(#{1,4})\s+(.+)$/)
    if (hm) {
      const level = hm[1].length
      const text = hm[2]
      const kids = inline(text, onPage)
      if (level === 1) nodes.push(<h3 key={key++}>{kids}</h3>)
      else if (level === 2) nodes.push(<h4 key={key++}>{kids}</h4>)
      else nodes.push(<h5 key={key++}>{kids}</h5>)
      i++
      continue
    }
    if (matchListLine(line)) {
      const items: FlatListItem[] = []
      while (i < lines.length) {
        const item = matchListLine(lines[i])
        if (!item) break
        items.push(item)
        i++
      }
      let pos = 0
      while (pos < items.length) {
        const r = renderList(items, pos, items[pos].indent, onPage, key)
        nodes.push(r.node)
        pos = r.next
        key = r.key
      }
      continue
    }
    if (line.startsWith('|') && lines[i + 1]?.includes('|')) {
      const rows: string[][] = []
      while (i < lines.length && lines[i].startsWith('|')) {
        const cells = lines[i]
          .split('|')
          .slice(1, -1)
          .map((c) => c.trim())
        if (!cells.every((c) => /^:?-+:?$/.test(c))) rows.push(cells)
        i++
      }
      if (rows.length) {
        const [head, ...body] = rows
        nodes.push(
          <table key={key++} className="help-md-table">
            <thead>
              <tr>
                {head.map((c, j) => (
                  <th key={j}>{inline(c, onPage)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((r, ri) => (
                <tr key={ri}>
                  {r.map((c, j) => (
                    <td key={j}>{inline(c, onPage)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )
      }
      continue
    }
    if (/^!\[/.test(line)) {
      const im = line.match(/^!\[([^\]]*)\]\(([^)]+)\)/)
      nodes.push(
        <p key={key++} className="muted small">
          {im ? `[Image: ${im[1] || im[2]}]` : line}
        </p>
      )
      i++
      continue
    }
    if (/^---+$/.test(line.trim())) {
      nodes.push(<hr key={key++} />)
      i++
      continue
    }
    const buf: string[] = [line]
    i++
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^#{1,4}\s/.test(lines[i]) &&
      !matchListLine(lines[i]) &&
      !lines[i].startsWith('|') &&
      !lines[i].startsWith('```') &&
      !/^---+$/.test(lines[i].trim())
    ) {
      buf.push(lines[i])
      i++
    }
    nodes.push(<p key={key++}>{inline(buf.join(' '), onPage)}</p>)
  }
  return nodes
}

export function MarkdownHelpBody({
  page,
  onOpenPath
}: {
  page: OfflineHelpPage
  onOpenPath: (path: string) => void
}): JSX.Element {
  // Skip the first H1 — title is already shown once above (handles CRLF bodies).
  const body = stripLeadingH1(page.body)
  const section = helpPageSection(page.path)
  return (
    <article className="tutorial-topic help-md" aria-labelledby={`offline-${page.id}`} data-testid="help-offline-page">
      <h3 id={`offline-${page.id}`}>{page.title}</h3>
      <p className="muted small" data-testid="help-offline-meta">
        Offline reference · {section}
      </p>
      {renderBlocks(body, onOpenPath)}
    </article>
  )
}
