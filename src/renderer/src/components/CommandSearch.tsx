import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { CommandContext } from '../../../shared/commands'
import {
  groupOfCategory,
  groupResults,
  helpPageIdFromResult,
  helpTopicIdFromResult,
  searchCommands,
  searchHelpArticles
} from '../../../shared/commandSearch'
import type { HelpTopicId } from '../../../shared/helpTopics'
import { getBinding, hasBinding, runCommand, unboundCommandWhy } from '../store/commands'
import { effectiveCommands } from '../store/keymap'
import { platformOf } from '../store/menuItems'

function Marked({ text, marks }: { text: string; marks: number[] }): React.JSX.Element {
  if (!marks.length) return <>{text}</>
  const set = new Set(marks)
  return (
    <>
      {[...text].map((ch, i) => (set.has(i) ? <b key={i}>{ch}</b> : ch))}
    </>
  )
}

/** Command Search (Ctrl/Cmd+K): static commands + HELP articles (UQ-5 + HD-3 offline pages); nothing project- or profile-specific is indexed. */
export function CommandSearch({
  ctx,
  onClose,
  onOpenHelpTopic,
  onOpenHelpPage,
  returnFocus
}: {
  ctx: CommandContext
  onClose: () => void
  onOpenHelpTopic?: (id: HelpTopicId) => void
  onOpenHelpPage?: (id: string) => void
  /** Element that had focus before the palette opened; Esc restores it. Commands that open a dialog should focus this first so Dialog captures it as opener. */
  returnFocus?: HTMLElement | null
}): React.JSX.Element {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()
  const listRef = useRef<HTMLUListElement>(null)
  const ran = useRef(false)
  const results = useMemo(() => {
    const cmds = searchCommands(query, ctx, platformOf(), {
      list: effectiveCommands(),
      labelOf: (id) => getBinding(id)?.label?.()
    }).map((r) => {
      // Help articles use synthetic ids; only real command ids need a bound handler.
      if (!r.enabled || r.id.startsWith('help.topic.') || r.id.startsWith('help.page.') || hasBinding(r.id)) return r
      return { ...r, enabled: false, why: unboundCommandWhy(r.id) }
    })
    const help = ctx.locked ? [] : searchHelpArticles(query)
    return groupResults([...cmds, ...help]).flatMap((g) => g.items)
    // The context is a fresh object each render; its facts are cheap to recompute only when the query changes or the palette opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])
  useEffect(() => setActive(0), [query])
  useEffect(() => {
    listRef.current?.querySelector(`[id="${listId}-${active}"]`)?.scrollIntoView?.({ block: 'nearest' })
  }, [active, listId])
  useEffect(() => {
    return () => {
      // Esc / backdrop: put focus back. A run() leaves restoration to the opened dialog's opener capture.
      if (ran.current) return
      const el = returnFocus
      if (el && document.contains(el)) {
        try {
          el.focus()
        } catch {
          /* detached */
        }
      }
    }
  }, [returnFocus])

  const run = (i: number): void => {
    const r = results[i]
    if (!r || !r.enabled) return
    ran.current = true
    // Focus the pre-search opener before the command opens a Dialog, so Dialog's openerRef is not the (unmounting) search input.
    const el = returnFocus
    if (el && document.contains(el)) {
      try {
        el.focus()
      } catch {
        /* detached */
      }
    }
    onClose()
    const topic = helpTopicIdFromResult(r.id)
    if (topic) {
      onOpenHelpTopic?.(topic)
      return
    }
    const page = helpPageIdFromResult(r.id)
    if (page) {
      onOpenHelpPage?.(page)
      return
    }
    void runCommand(r.id)
  }
  const onKey = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      onClose()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, Math.max(results.length - 1, 0)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      run(active)
    } else if (e.key === 'Tab') {
      e.preventDefault() // focus trap: the input is the only tab stop
    }
  }

  return (
    <div className="modal-backdrop" style={{ alignContent: 'start', paddingTop: '12vh' }} onClick={onClose}>
      <div className="modal cmd-search" role="dialog" aria-modal="true" aria-label="Command Search" onClick={(e) => e.stopPropagation()} onKeyDown={onKey}>
        <input
          autoFocus
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
          aria-autocomplete="list"
          aria-label="Search commands"
          placeholder="Type a command or help topic…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ width: '100%', boxSizing: 'border-box' }}
        />
        <ul id={listId} ref={listRef} role="listbox" aria-label="Commands and help" data-testid="command-search-list" style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, maxHeight: '50vh', overflow: 'auto' }}>
          {results.map((r, i) => (
            <Fragment key={r.id}>
            {(i === 0 || groupOfCategory(results[i - 1].category) !== groupOfCategory(r.category)) && (
              <li role="presentation" data-testid="command-search-group" style={{ padding: '6px 8px 2px', fontSize: 'var(--font-xs)', letterSpacing: 0.8, color: 'var(--muted)' }}>
                {groupOfCategory(r.category)}
              </li>
            )}
            <li
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              aria-disabled={!r.enabled}
              onMouseEnter={() => setActive(i)}
              onClick={() => run(i)}
              title={!r.enabled ? r.why : undefined}
              style={{
                display: 'flex',
                gap: 10,
                alignItems: 'baseline',
                padding: '4px 8px',
                borderRadius: 6,
                cursor: r.enabled ? 'pointer' : 'default',
                opacity: r.enabled ? 1 : 0.5,
                background: i === active ? 'color-mix(in srgb, var(--accent) 25%, transparent)' : undefined
              }}
            >
              <span style={{ flex: 1 }}>
                <Marked text={r.label} marks={r.marks} />
                {!r.enabled && r.why && <small style={{ marginLeft: 8, opacity: 0.8 }}>{r.why}</small>}
              </span>
              <small style={{ opacity: 0.7 }}>{r.category}</small>
              {r.keys.map((k) => (
                <kbd key={k}>{k}</kbd>
              ))}
            </li>
            </Fragment>
          ))}
          {!results.length && <li role="option" aria-selected="false" aria-disabled="true" style={{ padding: '4px 8px', opacity: 0.6 }}>No matching command</li>}
        </ul>
      </div>
    </div>
  )
}
