/**
 * Credits roll/crawl editor (CE-credits-roll): row list + paste-from-text.
 * Helpful details stay behind "?" — not long on-screen paragraphs.
 * Uses shared ui/ controls only (qa:ui raw-control ratchet).
 * Keyboard: Tab through row fields; Enter adds a credit row; Delete removes the focused row.
 */
import { useState } from 'react'
import type { CreditsRow, CreditsSpec } from '../../../shared/montage/credits'
import { creditsRowsToPaste, parseCreditsPaste } from '../../../shared/montage/credits'
import { Button } from '../ui/Button'
import { Select, TextArea, TextField } from '../ui/Fields'
import { InfoTip } from './InfoTip'

export interface CreditsEditorProps {
  value: CreditsSpec
  onChange: (next: CreditsSpec) => void
}

function rowKey(r: CreditsRow, i: number): string {
  if (r.kind === 'spacer') return `sp-${i}-${r.lines ?? 1}`
  if (r.kind === 'credit') return `cr-${i}-${r.role}-${r.name}`
  return `${r.kind}-${i}-${r.text}`
}

function rowIndexFromTarget(el: EventTarget | null): number | null {
  const row = (el as HTMLElement | null)?.closest?.('[data-credits-row]')
  if (!row) return null
  const i = Number((row as HTMLElement).dataset.creditsRow)
  return Number.isFinite(i) ? i : null
}

export function CreditsEditor({ value, onChange }: CreditsEditorProps): React.JSX.Element {
  const [paste, setPaste] = useState(creditsRowsToPaste(value.rows))
  const [pasteOpen, setPasteOpen] = useState(false)

  const patch = (partial: Partial<CreditsSpec>): void => onChange({ ...value, ...partial })

  const setRows = (rows: CreditsRow[]): void => {
    patch({ rows })
    setPaste(creditsRowsToPaste(rows))
  }

  const updateRow = (i: number, row: CreditsRow): void => {
    const rows = value.rows.slice()
    rows[i] = row
    setRows(rows)
  }

  const removeRow = (i: number): void => {
    setRows(value.rows.filter((_, j) => j !== i))
  }

  const addRow = (kind: CreditsRow['kind']): void => {
    const next: CreditsRow =
      kind === 'title'
        ? { kind: 'title', text: 'Title' }
        : kind === 'name'
          ? { kind: 'name', text: 'Name' }
          : kind === 'spacer'
            ? { kind: 'spacer', lines: 1 }
            : { kind: 'credit', role: 'Role', name: 'Name' }
    setRows([...value.rows, next])
  }

  const applyPaste = (): void => {
    setRows(parseCreditsPaste(paste))
    setPasteOpen(false)
  }

  const onEditorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'TEXTAREA') return
      e.preventDefault()
      addRow('credit')
      return
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && !e.ctrlKey && !e.metaKey) {
      const tag = (e.target as HTMLElement)?.tagName
      // Only when focus is not typing in a field (empty field + Delete still removes via closest row).
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        const input = e.target as HTMLInputElement | HTMLTextAreaElement
        if (input.value.length > 0) return
      }
      const i = rowIndexFromTarget(e.target)
      if (i === null || value.rows.length <= 1) return
      e.preventDefault()
      removeRow(i)
    }
  }

  return (
    <div className="credits-editor" onKeyDown={onEditorKeyDown}>
      <div className="row gap" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <Select
          label="Scroll"
          value={value.mode}
          options={[
            { value: 'roll', label: 'Roll (vertical)' },
            { value: 'crawl', label: 'Crawl (horizontal)' }
          ]}
          onChange={(v) => patch({ mode: v as 'roll' | 'crawl' })}
        />
        <Select
          label="Timing"
          value={value.timing ?? 'fit'}
          options={[
            { value: 'fit', label: 'Fit to duration' },
            { value: 'speed', label: 'Speed (px/s)' }
          ]}
          onChange={(v) => patch({ timing: v as 'fit' | 'speed' })}
        />
        <InfoTip topic="credits timing">
          Fit completes the scroll over the clip length. Speed advances at a fixed pixel rate and holds at the end.
        </InfoTip>
      </div>
      {(value.timing ?? 'fit') === 'speed' && (
        <TextField
          label="Speed px/s"
          value={String(value.speedPx ?? 80)}
          onChange={(t) => {
            const n = Number(t)
            if (Number.isFinite(n)) patch({ speedPx: Math.max(8, Math.min(2000, n)) })
          }}
        />
      )}
      <div className="row gap" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField
          label="Background"
          value={value.background ?? '#000000'} // design-check-allow: default of saved project data
          onChange={(t) => {
            if (/^#[0-9a-fA-F]{6}$/.test(t.trim())) patch({ background: t.trim().toLowerCase() })
          }}
          hint="#rrggbb"
        />
        <Button kind="ghost" selected={value.fadeEdges !== false} onClick={() => patch({ fadeEdges: value.fadeEdges === false })}>
          Fade edges
        </Button>
        <Button kind="ghost" selected={value.columns !== false} onClick={() => patch({ columns: value.columns === false })}>
          Role / name columns
        </Button>
      </div>

      <div className="credits-rows" role="list" aria-label="Credits rows">
        {value.rows.map((r, i) => (
          <div
            key={rowKey(r, i)}
            className="row gap credits-row"
            role="listitem"
            data-credits-row={i}
            style={{ alignItems: 'center' }}
          >
            <span className="muted small" style={{ width: '4.5rem' }}>
              {r.kind}
            </span>
            {r.kind === 'title' || r.kind === 'name' ? (
              <TextField
                label={`${r.kind} text`}
                className="credits-row-field"
                value={r.text}
                onChange={(t) => updateRow(i, { ...r, text: t })}
              />
            ) : null}
            {r.kind === 'credit' ? (
              <>
                <TextField label="Role" className="credits-row-field" value={r.role} onChange={(t) => updateRow(i, { ...r, role: t })} />
                <TextField label="Name" className="credits-row-field" value={r.name} onChange={(t) => updateRow(i, { ...r, name: t })} />
              </>
            ) : null}
            {r.kind === 'spacer' ? (
              <TextField
                label="Lines"
                value={String(r.lines ?? 1)}
                onChange={(t) => updateRow(i, { kind: 'spacer', lines: Math.max(1, Math.min(20, Number(t) || 1)) })}
              />
            ) : null}
            <Button kind="ghost" title="Remove row" onClick={() => removeRow(i)}>
              ×
            </Button>
          </div>
        ))}
      </div>

      <div className="row gap" style={{ flexWrap: 'wrap' }}>
        <Button kind="ghost" onClick={() => addRow('title')}>
          + Title
        </Button>
        <Button kind="ghost" onClick={() => addRow('credit')}>
          + Role / name
        </Button>
        <Button kind="ghost" onClick={() => addRow('name')}>
          + Name
        </Button>
        <Button kind="ghost" onClick={() => addRow('spacer')}>
          + Spacer
        </Button>
        <Button kind="ghost" onClick={() => setPasteOpen((o) => !o)}>
          Paste from text…
        </Button>
      </div>

      {pasteOpen && (
        <div className="credits-paste">
          <TextArea
            label="Paste rows"
            rows={8}
            value={paste}
            onChange={setPaste}
            spellCheck={false}
            hint="Blank line = spacer. Tab or em-dash between role and name = credit. TITLE: … or ALL CAPS = title. Other lines = name."
          />
          <InfoTip topic="credits paste">
            Blank line = spacer. Tab or em-dash between role and name = credit. TITLE: … or ALL CAPS = title. Other lines = name.
          </InfoTip>
          <Button kind="secondary" onClick={applyPaste}>
            Apply paste
          </Button>
        </div>
      )}
    </div>
  )
}
