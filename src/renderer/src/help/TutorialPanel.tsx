import { useEffect, useMemo, useRef, useState } from 'react'
import { HELP_TOPICS, helpTopic, searchHelp, type HelpTopic, type HelpTopicId } from '../../../shared/helpTopics'
import { notificationPanelTop } from '../../../shared/notifications'
import { screenHelpFor, type HelpScreen } from '../../../shared/screenHelp'
import { pageTour, tourFor, type TourId, type TourView } from '../../../shared/tours'
import { Button, IconButton } from '../ui/Button'
import { useAppOverlay } from '../store/appOverlay'

/**
 * NotifyHelpV1 keycaps: board pairs columns (Space/R, L/Ctrl K, S/M). Source lists are
 * column-major (left column then right); the 2-col grid is row-major, so interleave.
 */
export function boardShortcutPairs<T>(shortcuts: readonly T[]): T[] {
  if (shortcuts.length < 2) return [...shortcuts]
  const mid = Math.ceil(shortcuts.length / 2)
  const out: T[] = []
  for (let i = 0; i < mid; i++) {
    out.push(shortcuts[i])
    if (i + mid < shortcuts.length) out.push(shortcuts[i + mid])
  }
  return out
}

export type HelpTab = 'screen' | 'guides' | 'shortcuts'

interface Props {
  view: TourView
  mode: 'quick' | 'advanced'
  /** Contextual screen for "For this screen" (music arrange/mix/edit, home, …). */
  screen?: HelpScreen
  /** A topic to show straight away (from an info button or Ctrl K HELP). */
  initialTopic?: HelpTopicId | null
  /** Which tab to open (e.g. Shortcuts from ? with no hover target). */
  initialTab?: HelpTab
  onTour: (id: TourId) => void
  onDemo: () => void
  /** Why the demo can't be opened right now (for example while the project is locked), or null. */
  demoBlocked: string | null
  onClose: () => void
}

const VIEW_NAMES: Record<TourView, string> = {
  montage: 'Montage',
  library: 'Library',
  convert: 'Convert',
  split: 'Split / Trim',
  jobs: 'Jobs',
  browser: 'Browser'
}

function TopicBody({ topic, onTopic, onTour }: { topic: HelpTopic; onTopic: (id: HelpTopicId) => void; onTour: (id: TourId) => void }): React.JSX.Element {
  return (
    <article className="tutorial-topic" aria-labelledby={`topic-${topic.id}`}>
      <h3 id={`topic-${topic.id}`}>{topic.title}</h3>
      <p className="muted">{topic.summary}</p>
      {topic.tour && (
        <button
          type="button"
          className="primary small"
          title={`Switches to ${VIEW_NAMES[tourFor(topic.tour).view]} if needed and points at the real controls; nothing in your project changes`}
          onClick={() => onTour(topic.tour!)}
        >
          Show me ({tourFor(topic.tour).title} tour)
        </button>
      )}
      {topic.sections.map((s, i) => (
        <section key={i}>
          {s.heading && <h4>{s.heading}</h4>}
          {s.text?.map((t, j) => (
            <p key={j}>{t}</p>
          ))}
          {s.steps && (
            <ol>
              {s.steps.map((t, j) => (
                <li key={j}>{t}</li>
              ))}
            </ol>
          )}
          {s.points && (
            <ul>
              {s.points.map((t, j) => (
                <li key={j}>{t}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
      {topic.related && topic.related.length > 0 && (
        <p className="small">
          See also:{' '}
          {topic.related.map((id, i) => (
            <span key={id}>
              {i > 0 && ', '}
              <button type="button" className="link small" onClick={() => onTopic(id)}>
                {helpTopic(id).title}
              </button>
            </span>
          ))}
        </p>
      )}
    </article>
  )
}

/**
 * Help panel (UQ-5 / NotifyHelpV1): side panel with For this screen, Guides and Shortcuts.
 * Extends the earlier Tutorial; Esc closes; tours and demo stay available.
 */
export function TutorialPanel({
  view,
  mode,
  screen,
  initialTopic = null,
  initialTab = 'screen',
  onTour,
  onDemo,
  demoBlocked,
  onClose
}: Props): React.JSX.Element {
  useAppOverlay()
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState<HelpTopicId | null>(initialTopic)
  const [tab, setTab] = useState<HelpTab>(initialTopic ? 'guides' : initialTab)
  const panel = useRef<HTMLElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const tour = pageTour(view, mode)
  const helpScreen = screen ?? view
  const contextual = useMemo(() => screenHelpFor(helpScreen, mode), [helpScreen, mode])
  const results = useMemo(() => {
    const found = searchHelp(query)
    if (query.trim()) return found
    return [...found.filter((t) => t.view === view), ...found.filter((t) => t.view !== view)]
  }, [query, view])
  const searching = query.trim().length > 0

  useEffect(() => {
    setTopic(initialTopic)
    if (initialTopic) setTab('guides')
  }, [initialTopic])
  useEffect(() => {
    if (initialTab && !initialTopic) setTab(initialTab)
  }, [initialTab, initialTopic])
  useEffect(() => {
    if (!topic) search.current?.focus({ preventScroll: true })
    else panel.current?.querySelector<HTMLElement>('.tutorial-body')?.scrollTo({ top: 0 })
  }, [topic])

  // Sit below the measured top/studio bar so Export, AI, bell, Help and account stay clickable.
  useEffect(() => {
    const root = document.documentElement
    const bar = document.querySelector<HTMLElement>('.header')
    const place = (): void => {
      const top = notificationPanelTop(bar?.getBoundingClientRect().bottom ?? null)
      root.style.setProperty('--help-top', `${top}px`)
    }
    place()
    const ro = typeof ResizeObserver !== 'undefined' && bar ? new ResizeObserver(place) : null
    if (ro && bar) ro.observe(bar)
    window.addEventListener('resize', place)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', place)
      root.style.removeProperty('--help-top')
    }
  }, [])

  const shortcutRows = useMemo(() => boardShortcutPairs(contextual.shortcuts), [contextual.shortcuts])

  return (
    <aside
      ref={panel}
      className="tutorial-panel help-panel"
      role="complementary"
      aria-label="Help"
      data-testid="help-panel"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.stopPropagation()
        if (topic) setTopic(null)
        else onClose()
      }}
    >
      <header className="tutorial-head">
        <h2>Help</h2>
        <span className="spacer" />
        <IconButton label="Close Help" title="Close Help (Esc). Your work and jobs are not affected." onClick={onClose}>
          ✕
        </IconButton>
      </header>
      <div className="help-tabs" role="tablist" aria-label="Help sections">
        {(
          [
            ['screen', 'For this screen'],
            ['guides', 'Guides'],
            ['shortcuts', 'Shortcuts']
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'active' : undefined}
            data-testid={`help-tab-${id}`}
            onClick={() => {
              setTab(id)
              setTopic(null)
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      {/* NotifyHelpV1: one search under the tabs on every tab; typing shows matching guides. */}
      <label className="field tutorial-search help-search">
        <span className="sr-only">Ask or search help</span>
        <input
          ref={search}
          type="search"
          data-testid="help-search"
          placeholder="Ask or search help… e.g. “how do I export?”"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setTopic(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[0]) {
              setTab('guides')
              setTopic(results[0].id)
            }
            if (e.key === 'Escape' && query) {
              e.stopPropagation()
              setQuery('')
            }
          }}
        />
      </label>
      <div className="tutorial-body">
        {searching && !topic && (
          <ul className="tutorial-list" aria-label="Search results" data-testid="help-search-results">
            {results.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => {
                    setTab('guides')
                    setTopic(t.id)
                  }}
                >
                  <strong>{t.title}</strong>
                  <span className="muted small">{t.summary}</span>
                </button>
              </li>
            ))}
            {!results.length && <li className="muted">Nothing found for “{query}”.</li>}
          </ul>
        )}
        {!searching && tab === 'screen' && !topic && (
          <div className="tutorial-page help-screen" data-testid="help-for-screen">
            <h3>{contextual.heading}</h3>
            <ul className="help-screen-list">
              {contextual.items.map((item) => (
                <li key={item.title}>
                  <strong>{item.title}</strong>
                  <span className="muted small">{item.body}</span>
                </li>
              ))}
            </ul>
            <div className="row wrap" style={{ marginTop: 10 }}>
              <Button
                kind="primary"
                className="primary"
                title="Points at the real controls one at a time. Next, Back and Esc work from the keyboard; nothing in your project changes."
                onClick={() => onTour(tour.id)}
              >
                Show me
              </Button>
              <Button
                disabled={!!demoBlocked}
                title={
                  demoBlocked ??
                  'Opens a separate, unsaved practice project with generated sample clips and music. You are asked about unsaved changes first; your project file is never overwritten.'
                }
                onClick={onDemo}
              >
                Open the demo project
              </Button>
            </div>
            <h4 className="help-shortcuts-heading">Shortcuts here</h4>
            <dl className="help-shortcut-grid">
              {shortcutRows.map((s) => (
                <div key={s.keys + s.label} className="help-shortcut-row">
                  <dt>
                    <kbd>{s.keys}</kbd>
                  </dt>
                  <dd>{s.label}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        {(tab === 'guides' || topic) && (
          <>
            {topic ? (
              <>
                <button type="button" className="link small" onClick={() => setTopic(null)}>
                  {searching ? '← Results' : '← All topics'}
                </button>
                <TopicBody topic={helpTopic(topic)} onTopic={setTopic} onTour={onTour} />
              </>
            ) : searching ? null : (
              <>
                <ul className="tutorial-list" aria-label="Guides">
                  {results.map((t) => (
                    <li key={t.id}>
                      <button type="button" onClick={() => setTopic(t.id)}>
                        <strong>{t.title}</strong>
                        <span className="muted small">{t.summary}</span>
                      </button>
                    </li>
                  ))}
                  {!results.length && <li className="muted">Nothing found for “{query}”.</li>}
                </ul>
                <p className="muted small">{HELP_TOPICS.length} topics · also searchable in Ctrl K under HELP.</p>
              </>
            )}
          </>
        )}
        {!searching && tab === 'shortcuts' && !topic && (
          <div className="help-screen" data-testid="help-shortcuts-tab">
            <h3>Shortcuts · {contextual.heading}</h3>
            <p className="muted small">These keys apply on this screen. Full list: Help → Keyboard shortcuts.</p>
            <dl className="help-shortcut-grid">
              {shortcutRows.map((s) => (
                <div key={s.keys + s.label} className="help-shortcut-row">
                  <dt>
                    <kbd>{s.keys}</kbd>
                  </dt>
                  <dd>{s.label}</dd>
                </div>
              ))}
            </dl>
            <p className="muted small" style={{ marginTop: 12 }}>
              Point at a control and press F1 or ? for what&apos;s this. Esc closes Help.
            </p>
          </div>
        )}
      </div>
      <p className="help-footer" data-testid="help-footer">
        Works offline · guides ship with the app
      </p>
    </aside>
  )
}
