import { useEffect, useMemo, useRef, useState } from 'react'
import { HELP_TOPICS, helpTopic, searchHelp, type HelpTopic, type HelpTopicId } from '../../../shared/helpTopics'
import { pageTour, tourFor, type TourId, type TourView } from '../../../shared/tours'

interface Props {
  view: TourView
  mode: 'quick' | 'advanced'
  /** A topic to show straight away (from an info button's "More in the Tutorial"). */
  initialTopic?: HelpTopicId | null
  onTour: (id: TourId) => void
  onDemo: () => void
  /** Why the demo can't be opened right now (for example while the project is locked), or null. */
  demoBlocked: string | null
  onClose: () => void
}

const VIEW_NAMES: Record<TourView, string> = { montage: 'Montage', library: 'Library', convert: 'Convert', split: 'Split / Trim', jobs: 'Jobs', browser: 'Browser' }

function TopicBody({ topic, onTopic, onTour }: { topic: HelpTopic; onTopic: (id: HelpTopicId) => void; onTour: (id: TourId) => void }): React.JSX.Element {
  return (
    <article className="tutorial-topic" aria-labelledby={`topic-${topic.id}`}>
      <h3 id={`topic-${topic.id}`}>{topic.title}</h3>
      <p className="muted">{topic.summary}</p>
      {topic.tour && (
        <button className="primary small" title={`Switches to ${VIEW_NAMES[tourFor(topic.tour).view]} if needed and points at the real controls; nothing in your project changes`} onClick={() => onTour(topic.tour!)}>
          Show me ({tourFor(topic.tour).title} tour)
        </button>
      )}
      {topic.sections.map((s, i) => (
        <section key={i}>
          {s.heading && <h4>{s.heading}</h4>}
          {s.text?.map((t, j) => <p key={j}>{t}</p>)}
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
              <button className="link small" onClick={() => onTopic(id)}>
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
 * The Tutorial: topics for every part of the app, a tour of the page you're on and the demo project.
 * It sits beside the work (nothing is blocked, nothing stops) and keeps its place while open.
 */
export function TutorialPanel({ view, mode, initialTopic = null, onTour, onDemo, demoBlocked, onClose }: Props): React.JSX.Element {
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState<HelpTopicId | null>(initialTopic)
  const panel = useRef<HTMLElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const tour = pageTour(view, mode)
  const results = useMemo(() => {
    const found = searchHelp(query)
    // With no search, this page's topics come first.
    if (query.trim()) return found
    return [...found.filter((t) => t.view === view), ...found.filter((t) => t.view !== view)]
  }, [query, view])

  useEffect(() => setTopic(initialTopic), [initialTopic])
  useEffect(() => {
    if (!topic) search.current?.focus({ preventScroll: true })
    else panel.current?.querySelector<HTMLElement>('.tutorial-body')?.scrollTo({ top: 0 })
  }, [topic])

  return (
    <aside
      ref={panel}
      className="tutorial-panel"
      role="complementary"
      aria-label="Tutorial"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.stopPropagation()
        if (topic) setTopic(null)
        else onClose()
      }}
    >
      <header className="tutorial-head">
        <h2>Tutorial</h2>
        <span className="spacer" />
        <button className="icon-btn" aria-label="Close the Tutorial" title="Close the Tutorial (Esc). Your work and jobs are not affected." onClick={onClose}>
          ✕
        </button>
      </header>
      <div className="tutorial-body">
        {topic ? (
          <>
            <button className="link small" onClick={() => setTopic(null)}>
              ← All topics
            </button>
            <TopicBody topic={helpTopic(topic)} onTopic={setTopic} onTour={onTour} />
          </>
        ) : (
          <>
            <div className="tutorial-page">
              <h3>This page: {view === 'montage' ? `Montage (${mode === 'quick' ? 'Quick' : 'Advanced'} Mode)` : VIEW_NAMES[view]}</h3>
              <div className="row wrap">
                <button className="primary" title="Points at the real controls one at a time. Next, Back and Esc work from the keyboard; nothing in your project changes." onClick={() => onTour(tour.id)}>
                  Tour this page
                </button>
                <button
                  disabled={!!demoBlocked}
                  title={
                    demoBlocked ??
                    'Opens a separate, unsaved practice project with generated sample clips and music. You are asked about unsaved changes first; your project file is never overwritten.'
                  }
                  onClick={onDemo}
                >
                  Open the demo project
                </button>
              </div>
              <p className="muted small">
                Point at any control, or reach it with Tab, for a short explanation (Settings → Preferences → Tooltips). The ⓘ buttons explain more and stay open when clicked.
              </p>
            </div>
            <label className="field tutorial-search">
              <span className="sr-only">Search the Tutorial</span>
              <input
                ref={search}
                type="search"
                placeholder="Search the Tutorial"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && results[0]) setTopic(results[0].id)
                  if (e.key === 'Escape' && query) {
                    e.stopPropagation()
                    setQuery('')
                  }
                }}
              />
            </label>
            <ul className="tutorial-list" aria-label="Topics">
              {results.map((t) => (
                <li key={t.id}>
                  <button onClick={() => setTopic(t.id)}>
                    <strong>{t.title}</strong>
                    <span className="muted small">{t.summary}</span>
                  </button>
                </li>
              ))}
              {!results.length && <li className="muted">Nothing found for “{query}”.</li>}
            </ul>
            <p className="muted small">{HELP_TOPICS.length} topics.</p>
          </>
        )}
      </div>
    </aside>
  )
}
