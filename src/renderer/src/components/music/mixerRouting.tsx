/**
 * MIX-v3-routing-dock (Mixer V3.2 Top-30 item 16; boards MixerV3-ultrawide.png, MixerV3-inspector.png): the Routing overview in
 * the mixer Tools dock and the bus highlight on the strips. Read-only: the graph draws the project's real outputs and sends
 * (routingGraphModel.ts) and the highlight is view state in memory. Routes are still changed on each strip (Output, Sends…),
 * so nothing here is clickable that does not work.
 */
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { MASTER_OUTPUT, type MusicSection } from '../../../../shared/music/model'
import { registerCommands } from '../../store/commands'
import { isViewWindow } from '../../store/project'
import { Button } from '../../ui'
import { InfoTip } from '../InfoTip'
import { edgeHighlighted, feedersOf, highlightTargets, layoutGraph, routingGraph, type RouteNode } from './routingGraphModel'

let hl: string | null = null
const subs = new Set<() => void>()
/** Highlight a group, return or folder (null clears). Memory only; never saved, never changes the mix. */
export function setRoutingHighlight(id: string | null): void {
  if (id === hl) return
  hl = id
  for (const f of subs) f()
}
export const routingHighlightNow = (): string | null => hl
export const useRoutingHighlight = (): string | null => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => hl)

/** Strip role under the current highlight: the highlighted bus itself, a feeder, or nothing. */
export function useStripRouteRole(section: MusicSection, trackId: string): 'target' | 'feeds' | null {
  const target = useRoutingHighlight()
  if (!target) return null
  if (trackId === target) return 'target'
  return cachedFeeders(section.tracks, target).has(trackId) ? 'feeds' : null
}
/** One feeder set per (tracks, target) shared by every strip, so a 256-strip mixer computes it once per change, not per strip. */
let cache: { tracks: MusicSection['tracks']; target: string; set: Set<string> } | null = null
function cachedFeeders(tracks: MusicSection['tracks'], target: string): Set<string> {
  if (cache?.tracks !== tracks || cache.target !== target) cache = { tracks, target, set: feedersOf(tracks, target) }
  return cache.set
}

const short = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s)

/** Routing overview: Tracks → Groups / Returns → Master, plus the highlight chips. */
export function RoutingPanel({ section }: { section: MusicSection }): React.JSX.Element {
  const target = useRoutingHighlight()
  const g = useMemo(() => routingGraph(section.tracks), [section.tracks])
  const targets = useMemo(() => highlightTargets(section.tracks), [section.tracks])
  const feeders = useMemo(() => (target ? cachedFeeders(section.tracks, target) : new Set<string>()), [section.tracks, target])
  const L = useMemo(() => layoutGraph(g), [g])
  // A highlight whose track was removed clears itself.
  useEffect(() => { if (target && !targets.some((t) => t.id === target)) setRoutingHighlight(null) }, [target, targets])
  useEffect(() => (isViewWindow() ? undefined : registerCommands({
    'music.routingOverview': {
      run: () => {
        window.dispatchEvent(new Event('mm-open-mixer-tools'))
        requestAnimationFrame(() => document.querySelector('[data-testid="mixer-routing-panel"]')?.scrollIntoView({ block: 'nearest' }))
      },
    },
    'music.routingHighlightClear': { run: () => setRoutingHighlight(null) },
  })), [])

  const outs = g.edges.filter((e) => e.kind === 'out').length
  const sends = g.edges.length - outs
  const summary = `Routing: ${g.sources.length} track${g.sources.length === 1 ? '' : 's'}, ${g.buses.length} group${g.buses.length === 1 ? '' : 's'} or return${g.buses.length === 1 ? '' : 's'}, ${outs} output${outs === 1 ? '' : 's'}, ${sends} send${sends === 1 ? '' : 's'}`
  const node = (n: RouteNode | { id: string; name: string; kind: 'master' }, labelSide: 'start' | 'end'): React.JSX.Element | null => {
    const p = L.pos.get(n.id)
    if (!p) return null
    const on = target !== null && (n.id === target || feeders.has(n.id))
    return (
      <g key={n.id} className={`mx-rg-node is-${n.kind}${on ? ' is-hl' : ''}`} data-node={n.id}>
        <circle cx={p.x} cy={p.y} r={3.5} />
        <text x={labelSide === 'end' ? p.x - 6 : p.x + 6} y={p.y} textAnchor={labelSide} dominantBaseline="central">
          {short(n.name, n.kind === 'source' ? 16 : n.kind === 'master' ? 8 : 11)}
        </text>
      </g>
    )
  }
  return (
    <section className="mixer-routing-panel" data-testid="mixer-routing-panel" aria-label="Routing overview">
      <h3 className="mx-name">
        Routing overview{' '}
        <InfoTip topic="routing overview">
          Where each track plays: solid lines are outputs (to a group, a return or Master), dashed lines are sends to returns. Change
          routes on each strip (Output, Sends…). Highlight a group, return or folder to make the channels that feed it glow.
        </InfoTip>
      </h3>
      <svg
        className={`mx-rg${target ? ' has-hl' : ''}`}
        data-testid="mixer-routing-graph"
        viewBox={`0 0 ${L.width} ${L.height}`}
        width={L.width}
        height={L.height}
        role="img"
        aria-label={summary}
      >
        <text className="mx-rg-col" x={L.width * 0.3} y={L.row / 2} textAnchor="end">TRACKS</text>
        <text className="mx-rg-col" x={L.width * 0.66} y={L.row / 2} textAnchor="middle">BUSES</text>
        {g.edges.map((e, i) => {
          const a = L.pos.get(e.from)
          const b = L.pos.get(e.to)
          if (!a || !b) return null
          const sameCol = Math.abs(a.x - b.x) < 1
          const d = sameCol
            ? `M ${a.x} ${a.y} C ${a.x + 28} ${a.y}, ${b.x + 28} ${b.y}, ${b.x} ${b.y}`
            : `M ${a.x} ${a.y} C ${(a.x + b.x) / 2} ${a.y}, ${(a.x + b.x) / 2} ${b.y}, ${b.x} ${b.y}`
          const on = edgeHighlighted(e, target, feeders)
          return <path key={i} className={`mx-rg-edge is-${e.kind}${on ? ' is-hl' : ''}`} data-edge={`${e.from}>${e.to}`} data-kind={e.kind} d={d} />
        })}
        {g.sources.map((n) => node(n, 'end'))}
        {g.buses.map((n) => node(n, 'start'))}
        {node({ id: MASTER_OUTPUT, name: 'Master', kind: 'master' }, 'start')}
      </svg>
      {g.buses.length === 0 ? <p className="small muted" data-testid="mixer-routing-none">No groups or returns yet: every track plays to Master.</p> : null}
      <div className="mx-console-row" role="group" aria-label="Highlight channels feeding">
        <span className="small muted">Highlight</span>
        {targets.length === 0 ? <span className="small muted">add a group, return or folder first</span> : targets.map((t) => (
          <Button
            key={t.id}
            data-testid="mixer-routing-hl"
            data-target={t.id}
            selected={target === t.id}
            title={target === t.id ? `Stop highlighting ${t.name}` : `Make the channels that feed ${t.name} glow (view only)`}
            onClick={() => setRoutingHighlight(target === t.id ? null : t.id)}
          >
            {t.name}{t.kind === 'folder' ? ' (folder)' : ''}
          </Button>
        ))}
        {target ? (
          <Button kind="ghost" data-testid="mixer-routing-hl-clear" title="Clear the highlight" onClick={() => setRoutingHighlight(null)}>
            Clear
          </Button>
        ) : null}
      </div>
      {target ? (
        <p className="small muted" role="status" data-testid="mixer-routing-hl-status">
          {feeders.size} channel{feeders.size === 1 ? '' : 's'} feed {targets.find((t) => t.id === target)?.name ?? ''}
        </p>
      ) : null}
    </section>
  )
}
