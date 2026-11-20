import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  clipTabGroups,
  inspectorRegistry,
  normalizeInspector,
  preferredPropertiesMode,
  resetInspectorView,
  searchEntries,
  SECTION_KEYWORDS,
  setPreferredPropertiesMode,
  togglePin,
  type InspectorKind,
  type InspectorPrefs,
  type PropertiesMode,
  type PropertiesStudio
} from '../../../shared/inspector'
import { locate, parseRef } from '../../../shared/montage/edit'
import { nullSourceClipLabel } from '../../../shared/montage/credits'
import { displayTitle } from '../../../shared/titles'
import { projectNameOf } from '../../../shared/projectName'
import { useProjectState } from '../store/project'
import { useSelection } from '../store/selection'
import { usePreviewState } from '../preview/active'
import { INSPECTOR_SHOW, type InspectorShowDetail } from '../inspectorBus'
import { useInspectorKindValue } from '../store/inspectorKind'
import type { SectionDef } from './montageSections'
import { Button, SegmentedControl, Tabs } from '../ui'
import { Section } from './Section'
import { InInspector } from './InspectorGroup'
import { Icon } from './icons'
import { InfoTip } from './InfoTip'
import {
  inspectorPanelKeyAction,
  inspectorRevealMode,
  inspectorSearchKind,
  inspectorStudioTitlePath,
  inspectorTabIds,
  inspectorTabLabel,
  inspectorTitleText,
  isInspectorOverview,
  resolveInspectorCategory,
  resolveInspectorPresentation,
  sectionIdsForCategory
} from './inspectorShellComplexityHelpers'

const MONTAGE_TIP =
  'Whole-video settings live in the sections below (layout, timing, effects, sound, notes, export). Rename the project from the title bar. Export opens the existing export settings.'

interface Head {
  name: string
  proxy: boolean
  format: string
  length: string
  tracks: string
  scenes: number
  projectName: string
}

/** Header facts: the selected clip's name (+ proxy state), or the project's format, length and track count. */
function useInspectorHead(kind: string): Head {
  const { project, name, filePath } = useProjectState()
  const sel = useSelection()
  const prev = usePreviewState()
  const a = project.arrangement
  const first = [...sel.keys][0]
  const hit = kind === 'clip' && first ? locate(a, parseRef(first)) : null
  const item = hit?.clip.sourceId ? project.media.find((m) => m.id === hit.clip.sourceId) : undefined
  const dur = prev?.duration ?? 0
  const m = Math.floor(dur / 60)
  const s = Math.round(dur - m * 60)
  const clips = a.scenes.reduce((n, sc) => n + sc.panels.reduce((k, p) => k + (p.mirrorOf === null ? p.clips.length : 0), 0), 0)
  const audio = project.audio.length
  const many = sel.keys.size > 1
  const projectName = name?.trim() || (filePath ? projectNameOf(filePath) : 'Untitled')
  // Null-source generators (credits, bars, …): show clip title / generator label, not bare "Clip".
  const genName = !item && hit?.clip && !hit.clip.sourceId ? nullSourceClipLabel(hit.clip) : null
  return {
    name:
      many && kind === 'clip'
        ? `${sel.keys.size} clips`
        : item
          ? displayTitle(item, hit!.clip)
          : genName && genName !== 'black'
            ? genName
            : reg0.kindLabel(kind as InspectorKind),
    proxy: kind === 'clip' && item?.kind === 'video' && !!prev && prev.preparing.ready > 0,
    format: `${project.render.resolution.replace('x', ' × ')} · ${project.render.fps} fps`,
    length: dur > 0 ? `${m}:${String(s).padStart(2, '0')}` : '—',
    tracks: `${clips} clip${clips === 1 ? '' : 's'} · ${audio} audio`,
    scenes: a.scenes.length,
    projectName
  }
}
const reg0 = inspectorRegistry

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
  /** Studio-specific summary card drawn above the search (Combined Studio). */
  head?: React.ReactNode
  /**
   * Video / Music Video: show the Montage | Selection switcher and remember mode per studio.
   * Omit for Music Studio (kinds already cover project vs selection).
   */
  studio?: PropertiesStudio
}

/**
 * Selection-aware Inspector (UI-7a): the selection decides the categories; a category shows the existing Properties
 * sections that belong to it. Presentation only: the sections keep their own controls, commands and undo.
 * Search, pins, open sections, the category and the scroll position are kept per profile and shared by the docked and
 * the detached Inspector, so docking, undocking or changing the selection never loses them.
 *
 * Video / Music Video also get a Montage | Selection switcher (UX-properties-montage-vs-selection-tabs): Montage always
 * shows whole-video properties; Selection shows the selected item (or an empty state). Selecting something auto-switches
 * to Selection; empty clicks do not force a mode; Esc/deselect restores the last explicit choice per studio.
 */
export function InspectorShell({ defs, ids, prefs, onPrefs, away, actions, onPreferences, head: headCard, studio }: Props): React.JSX.Element {
  const kind = useInspectorKindValue()
  const reg = inspectorRegistry
  const sel = useSelection()
  const head = useInspectorHead(kind)
  const [local, setLocal] = useState<InspectorPrefs>(() => normalizeInspector(prefs))
  const cur = useRef(local)
  const pending = useRef<InspectorPrefs | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latest = useRef({ onPrefs })
  latest.current = { onPrefs }

  const hasSelection = kind !== 'none'
  const [autoSelect, setAutoSelect] = useState(hasSelection)
  const prevHad = useRef(hasSelection)
  useEffect(() => {
    if (hasSelection && !prevHad.current) setAutoSelect(true)
    if (!hasSelection && prevHad.current) setAutoSelect(false)
    prevHad.current = hasSelection
  }, [hasSelection])

  const preferred = studio ? preferredPropertiesMode(local, studio) : 'selection'
  const { mode, viewKind, selectionEmpty, montage } = resolveInspectorPresentation({
    studio,
    preferred,
    hasSelection,
    autoSelect,
    kind
  })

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

  const chooseMode = useCallback(
    (next: PropertiesMode): void => {
      if (!studio) return
      setAutoSelect(next === 'selection' && hasSelection)
      change((p) => setPreferredPropertiesMode(p, studio, next), true)
    },
    [studio, hasSelection, change]
  )

  const available = useMemo(() => new Set(ids.filter((i) => defs[i])), [ids, defs])
  const categories = reg.applicable(viewKind, available)
  const hasPins = local.pins.some((p) => available.has(p))
  // A selected clip shows Video / Audio / Colour / Speed / More; other kinds keep one tab per category.
  const groups = clipTabGroups(viewKind, categories)
  const tabKeys = groups ? groups.map((g) => g.id) : categories
  const tabs = inspectorTabIds(hasPins, tabKeys)
  const category = resolveInspectorCategory({
    savedCategory: local.category,
    hasPins,
    groups,
    categories,
    viewKind
  })

  const sectionIds = (cat: string): string[] =>
    sectionIdsForCategory({
      cat,
      pins: local.pins,
      availableHas: (id) => available.has(id),
      groupCategories: groups?.find((g) => g.id === cat)?.categories ?? null,
      sectionsOf: (c) => reg.sectionsOf(c)
    })
  const searching = local.search.trim().length > 0
  const shown: SectionDef[] = useMemo(() => {
    if (selectionEmpty) return []
    if (!searching) return sectionIds(category).map((i) => defs[i]!)
    const every = [...new Set(tabKeys.flatMap((c) => sectionIds(c)))]
    const entries = every.map((i) => ({ id: i, title: defs[i]!.title, summary: defs[i]!.summary, keywords: SECTION_KEYWORDS[i] }))
    return searchEntries(local.search, entries).map((e) => defs[e.id]!)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionEmpty, searching, local.search, local.pins, category, tabKeys.join('|'), defs, available])

  // Scroll: restored when the category changes (or the Inspector is opened), saved while scrolling.
  const body = useRef<HTMLDivElement>(null)
  const scrollKey = searching ? '@search' : category
  useLayoutEffect(() => {
    if (body.current) body.current.scrollTop = searching ? 0 : (local.scroll[category] ?? 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, searching, mode])

  // "Edit in Properties", tours and the like ask for a section that another category holds.
  const want = useRef<string | null>(null)
  useEffect(() => {
    const on = (e: Event): void => {
      const d = (e as CustomEvent<InspectorShowDetail>).detail
      if (!d || !available.has(d.id)) return
      // Reveal implies Selection (or Montage if the section is project-only and nothing is selected).
      const projectOnly = reg.applicable('none', available).some((c) => reg.sectionsOf(c).includes(d.id))
      const reveal = inspectorRevealMode({ studio: !!studio, hasSelection, projectOnly })
      if (reveal) chooseMode(reveal)
      const cat = tabKeys.find((c) => sectionIds(c).includes(d.id)) ?? tabKeys[0]
      d.handled = true
      change((p) => ({ ...p, search: '', category: cat }), true)
    }
    window.addEventListener(INSPECTOR_SHOW, on)
    return () => window.removeEventListener(INSPECTOR_SHOW, on)
  })

  const isOpen = (d: SectionDef): boolean => local.open[d.id] ?? d.open.advanced
  const label = (c: string): string =>
    inspectorTabLabel({
      id: c,
      groupLabel: groups?.find((g) => g.id === c)?.label,
      categoryLabel: reg.labelOf(c)
    })
  const pinButton = (d: SectionDef): React.JSX.Element => {
    const on = local.pins.includes(d.id)
    return (
      <button className="icon-btn inspector-pin" aria-pressed={on} aria-label={`${on ? 'Unpin' : 'Pin'} ${d.title}`} title={on ? 'Unpin this section from your Pinned tab' : 'Pin this section to the Pinned tab for quick access'} onClick={() => change((p) => ({ ...p, pins: togglePin(p.pins, d.id) }), true)}>
        {on ? '★' : '☆'}
      </button>
    )
  }

  const overview = isInspectorOverview({ selectionEmpty, searching, category, hasGroups: !!groups })
  const titleText = inspectorTitleText({
    montage,
    hasSelection,
    kind,
    projectName: head.projectName,
    headName: head.name,
    selCount: sel.keys.size
  })
  const searchKind = inspectorSearchKind(montage, reg.kindLabel(viewKind))

  const onPanelKey = (e: React.KeyboardEvent): void => {
    const action = inspectorPanelKeyAction({
      studio: !!studio,
      ctrlOrMeta: e.ctrlKey || e.metaKey,
      alt: e.altKey,
      shift: e.shiftKey,
      key: e.key
    })
    if (!action) return
    e.preventDefault()
    chooseMode(action)
  }

  // SegmentedControl has no aria-keyshortcuts prop; set it on the tab buttons after paint.
  useLayoutEffect(() => {
    if (!studio) return
    document.querySelector<HTMLElement>('[data-testid="properties-mode-montage"]')?.setAttribute('aria-keyshortcuts', 'Control+1')
    document.querySelector<HTMLElement>('[data-testid="properties-mode-selection"]')?.setAttribute('aria-keyshortcuts', 'Control+2')
  }, [studio, mode])

  function inspectorShellMode(): React.JSX.Element | null {
    if (!studio) return null
    return (
      <SegmentedControl
        className="inspector-mode"
        label="Properties mode"
        items={[
          { id: 'montage', label: 'Montage', title: 'Whole-video properties (Ctrl+1)', testId: 'properties-mode-montage' },
          { id: 'selection', label: 'Selection', title: 'Selected clip or item (Ctrl+2)', testId: 'properties-mode-selection' }
        ]}
        value={mode}
        onChange={chooseMode}
      />
    )
  }

  function inspectorShellTitle(): React.JSX.Element | null {
    if (studio) {
      if (inspectorStudioTitlePath({ mode, hasSelection, hasHeadCard: !!headCard }) === 'selection-card') {
        return (
          <>
            <div className="inspector-title inspector-title-mode" data-testid="inspector-title">
              <Icon name="select" size={16} />
              <strong className="inspector-name" title={titleText}>{titleText}</strong>
            </div>
            {headCard}
          </>
        )
      }
      return (
        <div className="inspector-title" data-testid="inspector-title">
          <Icon name={montage ? 'film' : 'select'} size={16} />
          <strong className="inspector-name" title={titleText}>{titleText}</strong>
          {!montage && head.proxy && (
            <span className="proxy-badge" title="This clip plays from a small proxy copy in the preview. The export always reads the original file.">
              PROXY
            </span>
          )}
        </div>
      )
    }
    if (headCard) return <>{headCard}</>
    return (
      <div className="inspector-title">
        <strong className="inspector-name" title={head.name}>{head.name}</strong>
        {head.proxy && (
          <span className="proxy-badge" title="This clip plays from a small proxy copy in the preview. The export always reads the original file.">
            PROXY
          </span>
        )}
      </div>
    )
  }

  function inspectorShellSearch(): React.JSX.Element | null {
    if (selectionEmpty) return null
    return (
      <div className="inspector-head">
        <input
          type="search"
          className="inspector-search"
          aria-label="Search properties"
          placeholder={`Search ${searchKind} properties…`}
          value={local.search}
          onChange={(e) => change((p) => ({ ...p, search: e.target.value }))}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && local.search) {
              e.preventDefault()
              change((p) => ({ ...p, search: '' }), true)
            }
          }}
        />
        <button className="icon-btn" aria-label="Reset the Inspector view" title="Collapse sections, clear the search and pins. No project setting changes." onClick={() => change((p) => ({ ...resetInspectorView(), modeByStudio: p.modeByStudio }), true)}>
          ⟲
        </button>
      </div>
    )
  }

  function inspectorShellTabs(): React.JSX.Element | null {
    if (selectionEmpty || searching) return null
    return (
      <Tabs
        className="inspector-tabs"
        label="Inspector categories"
        items={tabs.map((c) => ({ id: c, label: label(c) }))}
        value={category}
        onChange={(c) => change((p) => ({ ...p, category: c }))}
      />
    )
  }

  function inspectorShellEmpty(): React.JSX.Element | null {
    if (!selectionEmpty) return null
    return (
      <div className="inspector-empty-selection" data-testid="properties-selection-empty">
        <p className="muted">Select a clip to see its properties</p>
        <Button data-testid="properties-show-montage" onClick={() => chooseMode('montage')} title="Show whole-video properties">
          Show Montage properties
        </Button>
      </div>
    )
  }

  function inspectorShellOverview(): React.JSX.Element | null {
    if (!overview) return null
    return (
      <div className="inspector-overview">
        {montage && (
          <div className="inspector-summary-wrap" data-testid="properties-montage-summary">
            <dl className="inspector-summary" aria-label="Montage summary">
              <dt>Name</dt>
              <dd>{head.projectName}</dd>
              <dt>Format</dt>
              <dd>{head.format}</dd>
              <dt>Length</dt>
              <dd>{head.length}</dd>
              <dt>Scenes</dt>
              <dd>{head.scenes}</dd>
              <dt>Tracks</dt>
              <dd>{head.tracks}</dd>
            </dl>
            <InfoTip topic="Montage properties">{MONTAGE_TIP}</InfoTip>
          </div>
        )}
        {!montage && hasSelection && <strong>{`${reg.kindLabel(kind)} overview`}</strong>}
        <details className="inspector-all" open={!montage}>
          <summary>{montage ? 'Montage sections' : 'All sections'}</summary>
          <ul>
            {ids
              .filter((i) => defs[i])
              .map((i) => (
                <li key={i}>
                  <button
                    className="link"
                    onClick={() => {
                      const cat = groups ? tabKeys.find((c) => sectionIds(c).includes(i)) : categories.find((c) => c !== 'general' && reg.sectionsOf(c).includes(i))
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
        </details>
        {onPreferences && (
          <button onClick={onPreferences} title="Global settings that apply to every project, such as start-up mode and workspace">
            Preferences…
          </button>
        )}
      </div>
    )
  }

  function inspectorShellSections(): React.JSX.Element {
    return (
      <>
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
        {!selectionEmpty && !overview && shown.length === 0 && <p className="muted inspector-empty">{searching ? `Nothing matches “${local.search.trim()}”.` : 'Nothing to show for this category yet.'}</p>}
      </>
    )
  }

  function inspectorShellBody(): React.JSX.Element {
    return (
      <div
        className="inspector-body"
        ref={body}
        role={selectionEmpty || searching ? 'region' : 'tabpanel'}
        aria-label={selectionEmpty ? 'No selection' : searching ? `${shown.length} matching properties` : label(category)}
        onScroll={(e) => {
          const top = e.currentTarget.scrollTop
          if (scrollKey !== '@search') change((p) => ({ ...p, scroll: { ...p.scroll, [scrollKey]: top } }))
        }}
      >
        {inspectorShellEmpty()}
        {inspectorShellOverview()}
        {inspectorShellSections()}
      </div>
    )
  }

  return (
    <InInspector.Provider value={true}>
      <div
        className="inspector"
        data-kind={viewKind}
        data-properties-mode={studio ? mode : undefined}
        data-testid="inspector-shell"
        onKeyDown={onPanelKey}
      >
        {inspectorShellMode()}
        {inspectorShellTitle()}
        {inspectorShellSearch()}
        {inspectorShellTabs()}
        {inspectorShellBody()}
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
