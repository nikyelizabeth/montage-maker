import { useEffect, useMemo, useState } from 'react'
import { registerCommands } from '../../store/commands'
import type { Layer } from '../../../../shared/montage/model'
import { BLEND_MODES, type BlendMode } from '../../../../shared/montage/blendOps'
import { graphFromLayers, layersFromGraph, type CompGraph, type CompNode } from '../../../../shared/nodecomp'
import { editLayers } from '../../store/layers'
import { Button, Notice, Section, Select, Slider, Switch } from '../../ui'
import { addMerge, addSolid, connectNodes, layout, removeNode, setMergeBlend, setPlaceOpacity, toggleNode, type EditResult } from './nodeEdit'

const COL_W = 150
const ROW_H = 56
const NODE_W = 124
const NODE_H = 34
const KIND_LABEL: Record<CompNode['kind'], string> = { source: 'Source', solid: 'Solid', place: 'Place', merge: 'Merge', output: 'Output' }

const nodeTitle = (n: CompNode): string => n.name ?? (n.kind === 'source' ? n.sourceId : KIND_LABEL[n.kind])

/**
 * Node view of the layer stack (a second VIEW of the same compositing data). Edits that still fit the layer chain are written
 * back to the layers (one undo step each); anything else becomes a session-only node-only draft with a clear badge.
 */
export function NodeCompPanel({ layers, locked }: { layers: readonly Layer[]; locked?: boolean }): React.JSX.Element {
  const derived = useMemo(() => graphFromLayers(layers), [layers])
  const [draft, setDraft] = useState<CompGraph | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const graph = draft ?? derived.graph
  const nodeOnly = draft !== null && !layersFromGraph(draft).ok
  const nodeOnlyReason = draft ? (() => { const r = layersFromGraph(draft); return r.ok ? '' : r.reason })() : ''
  const pos = useMemo(() => (graph ? layout(graph) : new Map<string, { x: number; y: number }>()), [graph])

  const apply = (r: EditResult, label: string): void => {
    if ('error' in r) return setMessage(r.error)
    setMessage(null)
    const back = layersFromGraph(r.graph)
    if (back.ok) {
      setDraft(null)
      const next = back.layers
      editLayers(label, () => next)
    } else {
      setDraft(r.graph)
    }
  }

  // Held Ctrl K commands (never exposed to automation); registered while the layers inspector is mounted.
  useEffect(() => {
    if (!graph || locked) return
    return registerCommands({
      'nodecomp.addSolid': { run: () => apply(addSolid(graph), 'Add solid node') },
      'nodecomp.addMerge': { run: () => apply(addMerge(graph), 'Add merge node') },
      'nodecomp.toggleSelected': { run: () => { if (selected) apply(toggleNode(graph, selected), 'Toggle node') } },
      'nodecomp.backToLayers': { run: () => { setDraft(null); setMessage(null) } }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph, selected, locked])

  if (!graph) {
    return (
      <Section title="Node view" defaultOpen={false}>
        <div data-testid="nodecomp-panel">
          <Notice tone="neutral" testId="nodecomp-unmapped">
            This stack stays in the layer view: {derived.unmapped.map((u) => `${layers.find((l) => l.id === u.id)?.name ?? u.id} (${u.reason})`).join('; ')}.
          </Notice>
        </div>
      </Section>
    )
  }

  const sel = graph.nodes.find((n) => n.id === selected) ?? null
  const cols = Math.max(0, ...[...pos.values()].map((p) => p.x))
  const rowsN = Math.max(0, ...[...pos.values()].map((p) => p.y))
  const width = (cols + 1) * COL_W + 16
  const height = (rowsN + 1) * ROW_H + 16
  const at = (id: string): { x: number; y: number } => {
    const p = pos.get(id) ?? { x: 0, y: 0 }
    return { x: 8 + p.x * COL_W, y: 8 + p.y * ROW_H }
  }
  const inputChoices = (n: CompNode): { value: string; label: string }[] =>
    graph.nodes.filter((o) => o.id !== n.id && o.kind !== 'output').map((o) => ({ value: o.id, label: `${nodeTitle(o)} (${o.id})` }))

  return (
    <Section title="Node view" defaultOpen={false}>
      <div className="nodecomp-panel" data-testid="nodecomp-panel">
        {nodeOnly && (
          <Notice tone="accent" testId="nodecomp-node-only">
            Node-only: {nodeOnlyReason}. This graph is not saved to the project; the layer view keeps the last layer stack, and preview and export still follow it until the graph fits again or you choose Back to layers.
          </Notice>
        )}
        {locked && (
          <Notice tone="neutral" testId="nodecomp-locked">
            The selected layer is locked, so the node view is read-only. Unlock the layer to edit.
          </Notice>
        )}
        {message && <Notice tone="warn" onDismiss={() => setMessage(null)}>{message}</Notice>}
        <div className="nodecomp-scroll">
          <svg className="nodecomp-canvas" width={width} height={height} role="group" aria-label="Node graph" data-testid="nodecomp-canvas">
            {graph.nodes.flatMap((n) =>
              n.inputs.map((i, k) => {
                const a = at(i)
                const b = at(n.id)
                const y2 = b.y + NODE_H / 2 + (n.inputs.length > 1 ? (k === 0 ? -6 : 6) : 0)
                return <path key={`${i}>${n.id}:${k}`} className="nodecomp-edge" d={`M${a.x + NODE_W},${a.y + NODE_H / 2} C${a.x + NODE_W + 20},${a.y + NODE_H / 2} ${b.x - 20},${y2} ${b.x},${y2}`} />
              })
            )}
            {graph.nodes.map((n) => {
              const p = at(n.id)
              const on = n.id === selected
              return (
                <g
                  key={n.id}
                  className={`nodecomp-node nodecomp-${n.kind}${on ? ' is-selected' : ''}${n.disabled ? ' is-disabled' : ''}`}
                  transform={`translate(${p.x},${p.y})`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={on}
                  aria-label={`${KIND_LABEL[n.kind]} node ${nodeTitle(n)}${n.disabled ? ' (disabled)' : ''}`}
                  data-testid={`nodecomp-node-${n.id}`}
                  onClick={() => setSelected(n.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setSelected(n.id)
                    }
                  }}
                >
                  <rect width={NODE_W} height={NODE_H} rx={6} />
                  <text x={8} y={14} className="nodecomp-kind">{KIND_LABEL[n.kind]}</text>
                  <text x={8} y={27} className="nodecomp-name">{nodeTitle(n).slice(0, 18)}</text>
                </g>
              )
            })}
          </svg>
        </div>
        <div className="nodecomp-actions">
          <Button kind="ghost" disabled={locked} onClick={() => apply(addSolid(graph), 'Add solid node')} title="Add a loose solid-colour node (wire it into a Merge)">Add solid</Button>
          <Button kind="ghost" disabled={locked} onClick={() => apply(addMerge(graph), 'Add merge node')} title="Add a Merge node that mixes two images">Add merge</Button>
          {draft && (
            <Button kind="ghost" onClick={() => { setDraft(null); setMessage(null) }} title="Drop the node-only changes and show the layer stack again">Back to layers</Button>
          )}
        </div>
        {sel ? (
          <div className="nodecomp-inspector" data-testid="nodecomp-inspector">
            <strong>{nodeTitle(sel)}</strong>
            {sel.kind !== 'output' && (
              <Switch label="Enabled" checked={!sel.disabled} disabled={locked} onChange={() => apply(toggleNode(graph, sel.id), `${sel.disabled ? 'Enable' : 'Disable'} node`)} />
            )}
            {sel.kind === 'place' && (
              <Slider label="Opacity" value={sel.opacity ?? 1} min={0} max={1} step={0.01} reset={1} format={(v) => `${Math.round(v * 100)}%`} disabled={locked} onChange={(v) => apply(setPlaceOpacity(graph, sel.id, v), 'Node opacity')} />
            )}
            {sel.kind === 'merge' && (
              <Select<BlendMode> label="Blend" value={sel.blend ?? 'normal'} options={BLEND_MODES.map((b) => ({ value: b, label: b }))} disabled={locked} onChange={(v) => apply(setMergeBlend(graph, sel.id, v), 'Node blend mode')} />
            )}
            {sel.inputs.map((inp, k) => (
              <Select
                key={k}
                label={sel.kind === 'merge' ? (k === 0 ? 'Background' : 'Foreground') : 'Input'}
                value={inp}
                options={inputChoices(sel).some((o) => o.value === inp) ? inputChoices(sel) : [{ value: inp, label: inp }, ...inputChoices(sel)]}
                disabled={locked}
                onChange={(v) => apply(connectNodes(graph, sel.id, k, v), 'Connect nodes')}
              />
            ))}
            {sel.kind !== 'output' && (
              <Button kind="ghost" disabled={locked} onClick={() => { apply(removeNode(graph, sel.id), 'Remove node'); setSelected(null) }} title="Remove this node (it must not feed another node)">Remove node</Button>
            )}
          </div>
        ) : (
          <p className="muted small">Select a node to enable, disable or rewire it.</p>
        )}
      </div>
    </Section>
  )
}
