/**
 * Documents mind-map editor (DOC-script-math-maps). First-class board body via applyDocumentOp —
 * not a third-party embed. Protected projects keep the board in the encrypted project envelope.
 */
import { useState } from 'react'
import type { Board } from '../../../../shared/documents/board'
import { Button, TextField } from '../../ui'
import {
  addMindMapCard,
  addMindMapLink,
  moveMindMapCard,
  removeMindMapCard,
  removeMindMapLink
} from '../../store/documentsEdits'

export function MindMapEditor({
  documentId,
  board,
  readOnly
}: {
  documentId: string
  board: Board
  readOnly: boolean
}): React.JSX.Element {
  const [title, setTitle] = useState('New node')
  const [selected, setSelected] = useState<string | null>(null)
  const [linkFrom, setLinkFrom] = useState<string | null>(null)
  const [status, setStatus] = useState('')

  const addNode = (): void => {
    const id = `n-${Date.now().toString(36)}`
    const x = 40 + (board.cards.length % 4) * 160
    const y = 40 + Math.floor(board.cards.length / 4) * 80
    const r = addMindMapCard(documentId, {
      id,
      kind: 'note',
      title: title.trim() || 'Node',
      x,
      y,
      w: 140,
      h: 48
    })
    setStatus('refused' in r ? 'Could not add node.' : 'Node added.')
    if (!('refused' in r)) setSelected(id)
  }

  const onSelect = (id: string): void => {
    if (linkFrom && linkFrom !== id) {
      const r = addMindMapLink(documentId, {
        id: `e-${Date.now().toString(36)}`,
        from: linkFrom,
        to: id
      })
      setStatus('refused' in r ? 'Could not link (maybe already linked).' : 'Linked.')
      setLinkFrom(null)
      setSelected(id)
      return
    }
    setSelected(id)
  }

  const selectedCard = board.cards.find((c) => c.id === selected)

  return (
    <div className="documents-mindmap" data-testid="documents-mindmap">
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 8, alignItems: 'flex-end' }}>
        <TextField label="Node title" value={title} disabled={readOnly} onChange={setTitle} data-testid="documents-mindmap-title" />
        <Button kind="primary" disabled={readOnly} data-testid="documents-mindmap-add" onClick={addNode}>
          Add node
        </Button>
        <Button
          disabled={readOnly || !selected}
          data-testid="documents-mindmap-link"
          onClick={() => {
            setLinkFrom(selected)
            setStatus('Select another node to link.')
          }}
          title="Link the selected node to the next one you click"
        >
          Link next…
        </Button>
        <Button
          disabled={readOnly || !selected}
          data-testid="documents-mindmap-remove"
          onClick={() => {
            if (!selected) return
            removeMindMapCard(documentId, selected)
            setSelected(null)
            setStatus('Node removed.')
          }}
        >
          Remove node
        </Button>
        {linkFrom && <span className="muted small">Linking from {board.cards.find((c) => c.id === linkFrom)?.title ?? linkFrom}…</span>}
      </div>

      <div
        data-testid="documents-mindmap-canvas"
        style={{
          position: 'relative',
          minHeight: 280,
          border: '1px solid var(--border)',
          borderRadius: 4,
          background: 'var(--panel, var(--surface, transparent))',
          overflow: 'auto'
        }}
      >
        <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden>
          {board.links.map((l) => {
            const a = board.cards.find((c) => c.id === l.from)
            const b = board.cards.find((c) => c.id === l.to)
            if (!a || !b) return null
            return (
              <line
                key={l.id}
                x1={a.x + a.w / 2}
                y1={a.y + a.h / 2}
                x2={b.x + b.w / 2}
                y2={b.y + b.h / 2}
                stroke="var(--border-strong, var(--border))"
                strokeWidth={2}
              />
            )
          })}
        </svg>
        {board.order.map((id) => {
          const c = board.cards.find((x) => x.id === id)
          if (!c) return null
          return (
            <Button
              key={c.id}
              kind={c.id === selected ? 'primary' : 'secondary'}
              selected={c.id === selected}
              data-testid={`documents-mindmap-node-${c.id}`}
              aria-pressed={c.id === selected}
              disabled={readOnly}
              onClick={() => onSelect(c.id)}
              style={{
                position: 'absolute',
                left: c.x,
                top: c.y,
                width: c.w,
                minHeight: c.h,
                zIndex: 1
              }}
            >
              {c.title || 'Node'}
            </Button>
          )
        })}
        {!board.cards.length && <p className="muted" style={{ padding: 16 }}>No nodes yet. Add a node to start the map.</p>}
      </div>

      {selectedCard && !readOnly && (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8, alignItems: 'flex-end' }}>
          <TextField
            label="X"
            value={String(Math.round(selectedCard.x))}
            onChange={(v) => {
              const x = Number(v)
              if (!Number.isFinite(x)) return
              moveMindMapCard(documentId, selectedCard.id, { x, y: selectedCard.y, w: selectedCard.w, h: selectedCard.h })
            }}
            data-testid="documents-mindmap-x"
          />
          <TextField
            label="Y"
            value={String(Math.round(selectedCard.y))}
            onChange={(v) => {
              const y = Number(v)
              if (!Number.isFinite(y)) return
              moveMindMapCard(documentId, selectedCard.id, { x: selectedCard.x, y, w: selectedCard.w, h: selectedCard.h })
            }}
            data-testid="documents-mindmap-y"
          />
          {board.links
            .filter((l) => l.from === selectedCard.id || l.to === selectedCard.id)
            .map((l) => (
              <Button key={l.id} data-testid={`documents-mindmap-unlink-${l.id}`} onClick={() => removeMindMapLink(documentId, l.id)}>
                Unlink {l.id}
              </Button>
            ))}
        </div>
      )}
      {status && (
        <p role="status" className="muted small" data-testid="documents-mindmap-status">
          {status}
        </p>
      )}
    </div>
  )
}
