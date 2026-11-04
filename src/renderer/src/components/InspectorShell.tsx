import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  inspectorRegistry,
  normalizeInspector,
  pickCategory,
  resetInspectorView,
  searchEntries,
  SECTION_KEYWORDS,
  togglePin,
  type InspectorPrefs
} from '../../../shared/inspector'
import { INSPECTOR_SHOW, type InspectorShowDetail } from '../inspectorBus'
import { useInspectorKindValue } from '../store/inspectorKind'
import type { SectionDef } from './montageSections'
import { Section } from './Section'
import { InInspector } from './InspectorGroup'

const PINNED = '@pinned'
const SAVE_DELAY = 300

interface Props {
  /** Every Properties section, by id. */
  defs: Record<string, SectionDef>
  /** The sections this Inspector may show, in order. */
  ids: readonly string[]
  prefs: InspectorPrefs
  /** Saves the view state (per profile). Called a moment after typing or scrolling stops. */
  onPrefs: (next: InspectorPrefs) => void
  /** A section in a window of its own: what takes its place here (null: it is here). */
  away?: (d: SectionDef) => React.ReactNode | null
  /** Extra header controls of a section (Pop out). */
  actions?: (d: SectionDef) => React.ReactNode
  /** Opens Preferences (the editor window only). */
  onPreferences?: () => void
}

/**
 * Selection-aware Inspector (UI-7a): the selection decides the categories; a category shows the existing Properties
 * sections that belong to it. Presentation only: the sections keep their own controls, commands and undo.
 * Search, pins, open sections, the category and the scroll position are kept per profile and shared by the docked and
 * the detached Inspector, so docking, undocking or changing the selection never loses them.
 */
export function InspectorShell({ defs, ids, prefs, onPrefs, away, actions, onPreferences }: Props): React.JSX.Element {
  const kind = useInspectorKindValue()
  const reg = inspectorRegistry
  const [local, setLocal] = useState<InspectorPrefs>(() => normalizeInspector(prefs))
  const cur = useRef(local)
  const pending = useRef<InspectorPrefs | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latest = useRef({ onPrefs })
  latest.current = { onPrefs }

  const flush = useCallback((): void => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    const p = pending.current
    pending.current = null
    if (p) latest.current.onPrefs(p)
  }, [])
  const change = useCallback(
    (fn: (p: InspectorPrefs) => InspectorPrefs, now = false): void => {
      const next = fn(cur.current)
      cur.current = next
      pending.current = next
      setLocal(next)
      if (timer.current) clearTimeout(timer.current)
      timer.current = null
      if (now) flush()
      else timer.current = setTimeout(flush, SAVE_DELAY)
    },
    [flush]
  )
  // Another window changed the state: take it, unless a change of ours is still waiting to be saved.
  useEffect(() => {
    if (pending.current) return
    const next = normalizeInspector(prefs)
    cur.current = next
    setLocal(next)
  }, [prefs])
  useEffect(() => flush, [flush])

  const available = useMemo(() => new Set(ids.filter((i) => defs[i])), [ids, defs])
  const categories = reg.applicable(kind, available)
  const hasPins = local.pins.some((p) => available.has(p))
  const tabs = hasPins ? [PINNED, ...categories] : categories
  const category = local.category === PINNED && hasPins ? PINNED : pickCategory(local.category, categories)

  const sectionIds = (cat: string): string[] => {
    if (cat === PINNED) return local.pins.filter((p) => available.has(p))
    return reg.sectionsOf(cat).filter((s) => available.has(s))
  }
  const searching = local.search.trim().length > 0
  const shown: SectionDef[] = useMemo(() => {
    if (!searching) return sectionIds(category).map((i) => defs[i]!)
    const every = [...new Set(categories.flatMap((c) => sectionIds(c)))]
    const entries = every.map((i) => ({ id: i, title: defs[i]!.title, summary: defs[i]!.summary, keywords: SECTION_KEYWORDS[i] }))
    return searchEntries(local.search, entries).map((e) => defs[e.id]!)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searching, local.search, local.pins, category, categories.join('|'), defs, available])

  // Scroll: restored when the category changes (or the Inspector is opened), saved while scrolling.
  const body = useRef<HTMLDivElement>(null)
  const scrollKey = searching ? '@search' : category
  useLayoutEffect(() => {
    if (body.current) body.current.scrollTop = searching ? 0 : (local.scroll[category] ?? 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, searching])

  // "Edit in Properties", tours and the like ask for a section that another category holds.
  const want = useRef<string | null>(null)
  useEffect(() => {
    const on = (e: Event): void => {
      const d = (e as CustomEvent<InspectorShowDetail>).detail
      if (!d || !available.has(d.id)) return
      const cat = [PINNED, ...categories].find((c) => c !== PINNED && sectionIds(c).includes(d.id)) ?? categories[0]
      d.handled = true
      change((p) => ({ ...p, search: '', category: cat }), true)
    }
    window.addEventListener(INSPECTOR_SHOW, on)
    return () => window.removeEventListener(INSPECTOR_SHOW, on)
  })

  const isOpen = (d: SectionDef): boolean => local.open[d.id] ?? d.open.advanced
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const onTabKey = (e: React.KeyboardEvent, i: number): void => {
    const n = tabs.length
    const to = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (i + 1) % n : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (i + n - 1) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1
    if (to < 0) return
    e.preventDefault()
    tabRefs.current[to]?.focus()
    change((p) => ({ ...p, category: tabs[to] }))
  }
  const label = (c: string): string => (c === PINNED ? '★ Pinned' : reg.labelOf(c))
  const pinButton = (d: SectionDef): React.JSX.Element => {
    const on = local.pins.includes(d.id)
    return (
      <button className="icon-btn inspector-pin" aria-pressed={on} aria-label={`${on ? 'Unpin' : 'Pin'} ${d.title}`} title={on ? 'Unpin this section from your Pinned tab' : 'Pin this section to the Pinned tab for quick access'} onClick={() => change((p) => ({ ...p, pins: togglePin(p.pins, d.id) }), true)}>
        {on ? '★' : '☆'}
      </button>
    )
  }

  const overview = category === 'general' && !searching
  return (
    <InInspector.Provider value={true}>
    <div className="inspector" data-kind={kind}>
      <div className="inspector-head">
        <input
          type="search"
          className="inspector-search"
          aria-label="Search properties"
          placeholder={`Search ${reg.kindLabel(kind).toLowerCase()} properties…`}
          value={local.search}
          onChange={(e) => change((p) => ({ ...p, search: e.target.value }))}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && local.search) {
              e.preventDefault()
              change((p) => ({ ...p, search: '' }), true)
            }
          }}
        />
        <span className="inspector-kind" title="What the Inspector is showing. Select a clip in the timeline to see its properties.">{reg.kindLabel(kind)}</span>
        <button className="icon-btn" aria-label="Reset the Inspector view" title="Collapse sections, clear the search and pins. No project setting changes." onClick={() => change(() => resetInspectorView(), true)}>
          ⟲
        </button>
      </div>
      {!searching && (
        <div className="inspector-tabs" role="tablist" aria-label="Inspector categories">
          {tabs.map((c, i) => (
            <button
              key={c}
              ref={(el) => {
                tabRefs.current[i] = el
              }}
              role="tab"
              id={`inspector-tab-${c}`}
              aria-selected={c === category}
              tabIndex={c === category ? 0 : -1}
              className={c === category ? 'active' : ''}
              onKeyDown={(e) => onTabKey(e, i)}
              onClick={() => change((p) => ({ ...p, category: c }))}
            >
              {label(c)}
            </button>
          ))}
        </div>
      )}
      <div
        className="inspector-body"
        ref={body}
        role={searching ? 'region' : 'tabpanel'}
        aria-label={searching ? `${shown.length} matching properties` : label(category)}
        onScroll={(e) => {
          const top = e.currentTarget.scrollTop
          if (scrollKey !== '@search') change((p) => ({ ...p, scroll: { ...p.scroll, [scrollKey]: top } }))
        }}
      >
        {overview && (
          <div className="inspector-overview">
            <strong>{kind === 'none' ? 'Project overview' : `${reg.kindLabel(kind)} overview`}</strong>
            {kind === 'none' && <p className="muted">Nothing is selected, so this shows the whole project. Select a clip in the timeline to see its properties here.</p>}
            <ul>
              {ids
                .filter((i) => defs[i])
                .map((i) => (
                  <li key={i}>
                    <button
                      className="link"
                      onClick={() => {
                        const cat = categories.find((c) => c !== 'general' && reg.sectionsOf(c).includes(i))
                        want.current = i
                        if (cat) change((p) => ({ ...p, category: cat }), true)
                      }}
                    >
                      {defs[i]!.title}
                    </button>
                    {defs[i]!.summary && <span className="muted"> · {defs[i]!.summary}</span>}
                  </li>
                ))}
            </ul>
            {onPreferences && (
              <button onClick={onPreferences} title="Global settings that apply to every project, such as start-up mode and workspace">
                Preferences…
              </button>
            )}
          </div>
        )}
        {shown.map((d) => {
          const gone = away?.(d)
          if (gone) return <div key={d.id}>{gone}</div>
          return (
            <InspectorSection key={d.id} d={d} open={searching ? true : isOpen(d)} want={want} onToggle={(o) => change((p) => ({ ...p, open: { ...p.open, [d.id]: o } }), true)}
              actions={
                <>
                  {d.reset && (
                    <button className="icon-btn" aria-label={`Reset ${d.title} to defaults`} title="Reset this section to its default settings (Undo brings them back)" onClick={d.reset}>
                      ↺
                    </button>
                  )}
                  {pinButton(d)}
                  {actions?.(d)}
                </>
              }
            />
          )
        })}
        {!overview && shown.length === 0 && <p className="muted inspector-empty">{searching ? `Nothing matches “${local.search.trim()}”.` : 'Nothing to show for this category yet.'}</p>}
      </div>
    </div>
    </InInspector.Provider>
  )
}

function InspectorSection({ d, open, onToggle, actions, want }: { d: SectionDef; open: boolean; onToggle: (o: boolean) => void; actions: React.ReactNode; want: React.RefObject<string | null> }): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  // A section that was asked for (a link, "Edit in Properties") opens and scrolls into view once it is shown.
  useEffect(() => {
    if (want.current !== d.id) return
    want.current = null
    if (!open) onToggle(true)
    requestAnimationFrame(() => ref.current?.scrollIntoView({ block: 'nearest' }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div ref={ref}>
      <Section id={d.id} title={d.title} summary={d.summary} warnings={d.warnings} info={d.info} open={open} onToggle={onToggle} actions={actions}>
        {d.body}
      </Section>
    </div>
  )
}
