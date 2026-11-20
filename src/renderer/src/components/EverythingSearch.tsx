import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { AssetView } from '../../../shared/library'
import {
  CX1_DOCS_EMPTY,
  federateCx1,
  libraryHitsFromSnapshot,
  type Cx1Group,
  type Cx1Hit,
  type Cx1MarkerRow,
  type Cx1Open,
  type Cx1PresetRow
} from './cx1Search'
import { parseSf4SearchQuery } from './librarySf4Search'

function Marked({ text, query }: { text: string; query: string }): React.JSX.Element {
  const first = query.trim().toLowerCase().split(/\s+/).filter(Boolean)[0]
  if (!first) return <>{text}</>
  const lower = text.toLowerCase()
  const i = lower.indexOf(first)
  if (i < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, i)}
      <b>{text.slice(i, i + first.length)}</b>
      {text.slice(i + first.length)}
    </>
  )
}

/**
 * CX-1 Search everything: federated Library + project graph results, grouped by studio.
 * Does not replace Ctrl K command search (commands stay in CommandSearch).
 */
export function EverythingSearch({
  assets,
  videoMarkers,
  musicMarkers,
  presets,
  fetchSimilar,
  onClose,
  onOpen,
  returnFocus
}: {
  assets: AssetView[]
  videoMarkers: Cx1MarkerRow[]
  musicMarkers: Cx1MarkerRow[]
  presets: Cx1PresetRow[]
  /** Library meaning search (injected so this view never calls window.api). */
  fetchSimilar: (words: string) => Promise<string[]>
  onClose: () => void
  onOpen: (open: Cx1Open) => void
  returnFocus?: HTMLElement | null
}): React.JSX.Element {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [meaningIds, setMeaningIds] = useState<string[]>([])
  const listId = useId()
  const listRef = useRef<HTMLUListElement>(null)
  const ran = useRef(false)

  useEffect(() => {
    const words = parseSf4SearchQuery(query).words.trim()
    if (!words) {
      setMeaningIds([])
      return
    }
    let cancelled = false
    const t = window.setTimeout(() => {
      void fetchSimilar(words)
        .then((ids) => {
          if (!cancelled) setMeaningIds(Array.isArray(ids) ? ids : [])
        })
        .catch(() => {
          if (!cancelled) setMeaningIds([])
        })
    }, 180)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [query, fetchSimilar])

  const groups: Cx1Group[] = useMemo(() => {
    const libraryHits = libraryHitsFromSnapshot(assets, query, meaningIds)
    return federateCx1({
      query,
      libraryHits,
      videoMarkers,
      musicMarkers,
      presets,
      docsIndexReady: false
    })
  }, [assets, query, meaningIds, videoMarkers, musicMarkers, presets])

  const flat = useMemo(() => {
    const rows: { hit: Cx1Hit; groupLabel: string }[] = []
    for (const g of groups) {
      for (const h of g.hits) rows.push({ hit: h, groupLabel: g.label })
    }
    return rows
  }, [groups])

  useEffect(() => setActive(0), [query, flat.length])
  useEffect(() => {
    listRef.current?.querySelector(`[id="${listId}-${active}"]`)?.scrollIntoView?.({ block: 'nearest' })
  }, [active, listId])
  useEffect(() => {
    return () => {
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
    const row = flat[i]
    if (!row || row.hit.open.action === 'none') return
    ran.current = true
    const el = returnFocus
    if (el && document.contains(el)) {
      try {
        el.focus()
      } catch {
        /* detached */
      }
    }
    onClose()
    onOpen(row.hit.open)
  }

  const onKey = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      onClose()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, Math.max(flat.length - 1, 0)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      run(active)
    } else if (e.key === 'Tab') {
      e.preventDefault()
    }
  }

  const docsNote = groups.find((g) => g.studio === 'documents')?.emptyNote ?? CX1_DOCS_EMPTY

  return (
    <div className="modal-backdrop" style={{ alignContent: 'start', paddingTop: '12vh' }} onClick={onClose}>
      <div
        className="modal cmd-search cx1-search"
        role="dialog"
        aria-modal="true"
        aria-label="Search everything"
        data-testid="cx1-search"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onKey}
      >
        <input
          autoFocus
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={flat[active] ? `${listId}-${active}` : undefined}
          aria-autocomplete="list"
          aria-label="Search clips, songs, markers and more"
          data-testid="cx1-search-input"
          placeholder="Search clips, songs, markers, images, comments, presets…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ width: '100%', boxSizing: 'border-box' }}
        />
        <p data-testid="cx1-search-hint" style={{ margin: '6px 0 0', fontSize: 'var(--font-xs)', color: 'var(--muted)' }}>
          Media and project items. Commands stay in Ctrl K. Locked Library folders never appear.
        </p>
        <ul
          id={listId}
          ref={listRef}
          role="listbox"
          aria-label="Search everything results"
          data-testid="cx1-search-list"
          style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, maxHeight: '50vh', overflow: 'auto' }}
        >
          {!query.trim() && (
            <li role="option" aria-selected={false} aria-disabled="true" style={{ padding: '4px 8px', opacity: 0.6 }} data-testid="cx1-search-idle">
              Type to search the Library and this project. {docsNote}
            </li>
          )}
          {!!query.trim() &&
            groups.map((g) => (
              <Fragment key={g.studio}>
                <li
                  role="presentation"
                  data-testid="cx1-search-group"
                  data-studio={g.studio}
                  style={{ padding: '6px 8px 2px', fontSize: 'var(--font-xs)', letterSpacing: 0.8, color: 'var(--muted)' }}
                >
                  {g.label}
                </li>
                {g.hits.map((h) => {
                  const i = flat.findIndex((r) => r.hit.id === h.id)
                  return (
                    <li
                      key={h.id}
                      id={i >= 0 ? `${listId}-${i}` : undefined}
                      role="option"
                      aria-selected={i === active}
                      data-testid="cx1-search-hit"
                      data-kind={h.kind}
                      onMouseEnter={() => i >= 0 && setActive(i)}
                      onClick={() => i >= 0 && run(i)}
                      style={{
                        display: 'flex',
                        gap: 10,
                        alignItems: 'baseline',
                        padding: '4px 8px',
                        borderRadius: 6,
                        cursor: 'pointer',
                        background: i === active ? 'color-mix(in srgb, var(--accent) 25%, transparent)' : undefined
                      }}
                    >
                      <span style={{ flex: 1 }}>
                        <Marked text={h.title} query={query} />
                        {h.why[0] && (
                          <small style={{ display: 'block', opacity: 0.75, marginTop: 2 }} data-testid="cx1-search-why">
                            {h.why[0]}
                          </small>
                        )}
                      </span>
                      <small style={{ opacity: 0.7 }}>{h.subtitle ?? h.kind}</small>
                    </li>
                  )
                })}
                {g.emptyNote && (
                  <li
                    role="option"
                    aria-selected={false}
                    aria-disabled="true"
                    data-testid="cx1-search-docs-empty"
                    style={{ padding: '4px 8px', opacity: 0.7 }}
                  >
                    {g.emptyNote}
                  </li>
                )}
              </Fragment>
            ))}
          {!!query.trim() && !flat.length && !groups.some((g) => g.hits.length > 0 || g.emptyNote) && (
            <li
              role="option"
              aria-selected={false}
              aria-disabled="true"
              style={{ padding: '4px 8px', opacity: 0.6 }}
              data-testid="cx1-search-none"
            >
              No matching clips, songs, markers or presets
            </li>
          )}
        </ul>
      </div>
    </div>
  )
}
