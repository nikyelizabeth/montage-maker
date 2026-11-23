/**
 * Document storyboard board (CA-boards, DC-7): an ordered strip of shot/note cards on the shared board model, edited only
 * through applyDocumentOp (undoable, protected projects keep it in the encrypted project envelope). This is NOT the montage
 * timeline Storyboard view (components/Storyboard.tsx): it holds planning cards, not clips.
 */
import { useEffect, useRef, useState } from 'react'
import type { Board } from '../../../../shared/documents/board'
import { Button, TextField } from '../../ui'
import {
  addMindMapCard,
  addMindMapLink,
  removeMindMapCard,
  removeMindMapLink,
  reorderMindMapCards,
  retitleMindMapCard
} from '../../store/documentsEdits'

const CARD_W = 160
const CARD_H = 90

export function StoryboardBoardEditor({
  documentId,
  board,
  readOnly
}: {
  documentId: string
  board: Board
  readOnly: boolean
}): React.JSX.Element {
  const [title, setTitle] = useState('New shot')
  const [selected, setSelected] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [status, setStatus] = useState('')

  const cards = board.order.flatMap((id) => board.cards.find((c) => c.id === id) ?? [])
  const selectedCard = cards.find((c) => c.id === selected)
  const index = selectedCard ? board.order.indexOf(selectedCard.id) : -1

  useEffect(() => {
    setDraft(selectedCard?.title ?? '')
  }, [selectedCard?.id, selectedCard?.title])

  // Transient action messages ("Moved.") describe the last own edit only: any later board change (undo/redo, another
  // surface) clears them, so the line never contradicts the strip. Link state is derived from the document below.
  const ownEdit = useRef(false)
  useEffect(() => {
    if (ownEdit.current) {
      ownEdit.current = false
      return
    }
    setStatus('')
  }, [board])

  const report = (r: { ok: true } | { refused: string }, ok: string, fail: string): void => {
    if ('refused' in r) {
      setStatus(fail)
      return
    }
    ownEdit.current = true
    setStatus(ok)
  }

  const addShot = (): void => {
    const id = `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`
    const n = board.cards.length
    const r = addMindMapCard(documentId, {
      id,
      kind: 'shot',
      title: title.trim() || `Shot ${n + 1}`,
      x: (n % 4) * (CARD_W + 16),
      y: Math.floor(n / 4) * (CARD_H + 16),
      w: CARD_W,
      h: CARD_H
    })
    report(r, 'Shot added.', 'Could not add the shot.')
    if (!('refused' in r)) setSelected(id)
  }

  const moveBy = (delta: number): void => {
    if (!selectedCard) return
    const to = index + delta
    if (to < 0 || to >= board.order.length) return
    const order = [...board.order]
    order.splice(index, 1)
    order.splice(to, 0, selectedCard.id)
    report(reorderMindMapCards(documentId, order), 'Moved.', 'Could not reorder.')
  }

  const nextCard = index >= 0 ? cards[index + 1] : undefined
  const linkToNext = (): void => {
    if (!selectedCard || !nextCard) return
    const existing = board.links.find((l) => l.from === selectedCard.id && l.to === nextCard.id)
    if (existing) {
      report(removeMindMapLink(documentId, existing.id), '', 'Could not unlink.')
      return
    }
    report(
      addMindMapLink(documentId, { id: `e-${Date.now().toString(36)}`, from: selectedCard.id, to: nextCard.id }),
      '',
      'Could not link.'
    )
  }
  const linkedToNext = !!(selectedCard && nextCard && board.links.some((l) => l.from === selectedCard.id && l.to === nextCard.id))

  return (
    <div className="documents-storyboard" data-testid="documents-storyboard">
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 8, alignItems: 'flex-end' }}>
        <TextField label="Shot title" value={title} disabled={readOnly} onChange={setTitle} data-testid="documents-storyboard-title" />
        <Button kind="primary" disabled={readOnly} data-testid="documents-storyboard-add" onClick={addShot}>
          Add shot
        </Button>
        <Button disabled={readOnly || !selectedCard || index <= 0} data-testid="documents-storyboard-left" onClick={() => moveBy(-1)} title="Move the selected shot earlier">
          Move earlier
        </Button>
        <Button disabled={readOnly || !selectedCard || index >= cards.length - 1} data-testid="documents-storyboard-right" onClick={() => moveBy(1)} title="Move the selected shot later">
          Move later
        </Button>
        <Button disabled={readOnly || !selectedCard || !nextCard} data-testid="documents-storyboard-link" onClick={linkToNext} title="Link or unlink the selected shot and the one after it">
          {linkedToNext ? 'Unlink from next' : 'Link to next'}
        </Button>
        <Button
          disabled={readOnly || !selectedCard}
          data-testid="documents-storyboard-remove"
          onClick={() => {
            if (!selectedCard) return
            report(removeMindMapCard(documentId, selectedCard.id), 'Shot removed.', 'Could not remove the shot.')
            setSelected(null)
          }}
        >
          Remove shot
        </Button>
      </div>

      <ol
        data-testid="documents-storyboard-strip"
        style={{ display: 'flex', flexWrap: 'wrap', gap: 12, listStyle: 'none', margin: 0, padding: 0 }}
      >
        {cards.map((c, i) => {
          const linked = board.links.some((l) => l.from === c.id && cards[i + 1] && l.to === cards[i + 1].id)
          return (
            <li key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Button
                kind="secondary"
                selected={c.id === selected}
                aria-pressed={c.id === selected}
                data-testid={`documents-storyboard-card-${c.id}`}
                onClick={() => setSelected(c.id)}
                style={{ width: CARD_W, minHeight: CARD_H, flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'flex-start' }}
              >
                <span className="muted small">Shot {i + 1}</span>
                <span>{c.title || 'Untitled shot'}</span>
              </Button>
              {linked && (
                <span className="muted" aria-label="Linked to the next shot" data-testid={`documents-storyboard-linked-${c.id}`}>
                  →
                </span>
              )}
            </li>
          )
        })}
      </ol>
      {!cards.length && <p className="muted" style={{ padding: 16 }}>No shots yet. Add a shot to start the storyboard.</p>}

      {selectedCard && !readOnly && (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 12, alignItems: 'flex-end' }}>
          <TextField label="Selected shot" value={draft} onChange={setDraft} data-testid="documents-storyboard-rename" />
          <Button
            disabled={draft === (selectedCard.title ?? '')}
            data-testid="documents-storyboard-rename-apply"
            onClick={() => report(retitleMindMapCard(documentId, selectedCard.id, draft.trim()), 'Renamed.', 'Could not rename.')}
          >
            Rename
          </Button>
        </div>
      )}
      {(linkedToNext || status) && (
        <p role="status" className="muted small" data-testid="documents-storyboard-status">
          {status || 'Selected shot is linked to the next shot.'}
        </p>
      )}
    </div>
  )
}
