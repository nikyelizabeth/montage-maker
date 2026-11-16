/**
 * Edit index panel (CE-edit-index): searchable / sortable list of every timeline edit.
 * Virtualised rows; keyboard list navigation; click jumps; multi-select syncs the timeline (UX-10).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  buildEditIndex,
  EDIT_INDEX_ROW_H,
  editIndexCsv,
  filterEditIndex,
  sortEditIndex,
  type EditIndexRow,
  type EditIndexSortKey
} from '../../../shared/montage/editIndex'
import { markerTime } from '../../../shared/montage/markers'
import { rowOffsets, visibleRange } from '../../../shared/storyboardOutline'
import { activePreview } from '../preview/active'
import { useSelection as useListSelection } from '../selection'
import { revealInTimeline, setSelection, useSelection } from '../store/selection'
import { setEditIndexOpen } from '../store/editIndexPanel'
import { useProjectState } from '../store/project'
import { Button } from '../ui/Button'
import { PopOutButton } from './PopOut'

const SORTS: { key: EditIndexSortKey; label: string }[] = [
  { key: 'programIn', label: 'In' },
  { key: 'duration', label: 'Length' },
  { key: 'scene', label: 'Scene' },
  { key: 'lane', label: 'Lane' },
  { key: 'source', label: 'Source' },
  { key: 'speed', label: 'Speed' },
  { key: 'disabled', label: 'Off' }
]

function speedLabel(r: EditIndexRow): string {
  if (r.freeze) return 'Freeze'
  if (r.reverse) return `−${r.speed}×`
  return r.speed === 1 ? '1×' : `${r.speed}×`
}

const rowDomId = (id: string): string => `edit-index-row-${id.replace(/[^a-zA-Z0-9_-]/g, '_')}`

export function EditIndexPanel({ windowed = false }: { windowed?: boolean }): React.JSX.Element {
  const { project, protection } = useProjectState()
  const timelineSel = useSelection()
  const [query, setQuery] = useState('')
  const [sortKey, setSortKey] = useState<EditIndexSortKey>('programIn')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [focusId, setFocusId] = useState<string | null>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [viewH, setViewH] = useState(320)
  const [note, setNote] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const filterRef = useRef<HTMLInputElement>(null)

  const rows = useMemo(
    () => buildEditIndex({ arrangement: project.arrangement, media: project.media, panels: project.panels }),
    [project.arrangement, project.media, project.panels]
  )
  const filtered = useMemo(() => sortEditIndex(filterEditIndex(rows, query), sortKey, sortDir), [rows, query, sortKey, sortDir])
  const listSel = useListSelection(filtered)
  const heights = useMemo(() => filtered.map(() => EDIT_INDEX_ROW_H), [filtered.length])
  const offsets = useMemo(() => rowOffsets(heights), [heights])
  const { first, last } = visibleRange(offsets, scrollTop, viewH, 120)
  const totalH = offsets[offsets.length - 1] ?? 0

  useEffect(() => {
    const el = listRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setViewH(el.clientHeight))
    ro.observe(el)
    setViewH(el.clientHeight)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (!focusId && filtered[0]) setFocusId(filtered[0].id)
    else if (focusId && !filtered.some((r) => r.id === focusId)) setFocusId(filtered[0]?.id ?? null)
  }, [filtered, focusId])

  useEffect(() => {
    if (windowed) return
    const k = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setEditIndexOpen(false)
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [windowed])

  useEffect(() => {
    filterRef.current?.focus()
  }, [])

  const syncTimeline = (ids: string[], seekId?: string): void => {
    setSelection(ids, seekId ?? ids[0] ?? null)
    const jumpId = seekId ?? ids[0]
    if (jumpId) {
      revealInTimeline(jumpId)
      const row = filtered.find((r) => r.id === jumpId)
      if (row) activePreview()?.seek(row.programIn)
    }
  }

  const jump = (row: EditIndexRow): void => {
    listSel.set([row.id])
    syncTimeline([row.id], row.id)
    setFocusId(row.id)
  }

  const onRowClick = (e: React.MouseEvent, row: EditIndexRow): void => {
    listSel.click(e, row.id)
    setFocusId(row.id)
    const additive = e.ctrlKey || e.metaKey || e.shiftKey
    queueMicrotask(() => {
      const ids = listSel.ids()
      syncTimeline(ids, row.id)
      if (!additive) activePreview()?.seek(row.programIn)
    })
  }

  const onListKey = (e: React.KeyboardEvent): void => {
    if (!filtered.length) return
    const idx = Math.max(0, filtered.findIndex((r) => r.id === focusId))
    const move = (next: number): void => {
      const i = Math.max(0, Math.min(filtered.length - 1, next))
      const row = filtered[i]
      if (!row) return
      setFocusId(row.id)
      const top = offsets[i] ?? 0
      const el = listRef.current
      if (el) {
        if (top < el.scrollTop) el.scrollTop = top
        if (top + EDIT_INDEX_ROW_H > el.scrollTop + el.clientHeight) el.scrollTop = top + EDIT_INDEX_ROW_H - el.clientHeight
      }
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      move(idx + 1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      move(idx - 1)
    } else if (e.key === 'Home') {
      e.preventDefault()
      move(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      move(filtered.length - 1)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const row = filtered[idx]
      if (row) jump(row)
    } else if (e.key === ' ' && focusId) {
      e.preventDefault()
      listSel.click({ shiftKey: e.shiftKey, ctrlKey: true, metaKey: false }, focusId)
      queueMicrotask(() => syncTimeline(listSel.ids(), focusId))
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
      e.preventDefault()
      listSel.selectAllMatching()
      queueMicrotask(() => syncTimeline(listSel.ids()))
    }
  }

  const exportCsv = async (): Promise<void> => {
    if (protection !== null && !window.confirm('This project is protected. An edit-index CSV is NOT encrypted. Save it anyway?')) return
    const text = editIndexCsv(filtered)
    const file = await window.api.saveMarkerList('csv', text).catch(() => null)
    setNote(file ? `Saved: ${file}` : null)
  }

  const toggleSort = (key: EditIndexSortKey): void => {
    if (key === sortKey) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  return (
    <aside
      className={`edit-index-panel${windowed ? ' windowed' : ''}`}
      role="region"
      aria-label="Edit index"
      data-testid="edit-index-panel"
    >
      <header className="edit-index-head">
        <h3>
          Edit index ({filtered.length}
          {filtered.length !== rows.length ? ` / ${rows.length}` : ''})
        </h3>
        <span className="edit-index-actions">
          <Button kind="ghost" onClick={() => void exportCsv()} title="Export the visible rows as CSV">
            CSV
          </Button>
          <button
            type="button"
            className="icon"
            aria-label="Edit index help"
            title="Click a row to jump. Shift or Ctrl selects several clips on the timeline. Arrow keys move; Enter jumps. CSV exports the filtered list."
          >
            ?
          </button>
          {!windowed && <PopOutButton id="editIndex" label="Edit index" />}
          {!windowed && (
            <button type="button" className="icon" aria-label="Close edit index" title="Close" onClick={() => setEditIndexOpen(false)}>
              ×
            </button>
          )}
        </span>
      </header>
      <div className="edit-index-toolbar">
        <input
          ref={filterRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter…"
          aria-label="Filter edits"
          data-testid="edit-index-filter"
        />
        <div className="edit-index-sorts" role="group" aria-label="Sort">
          {SORTS.map((s) => (
            <button
              key={s.key}
              type="button"
              className={sortKey === s.key ? 'is-active' : undefined}
              aria-pressed={sortKey === s.key}
              onClick={() => toggleSort(s.key)}
            >
              {s.label}
              {sortKey === s.key ? (sortDir === 'asc' ? ' ↑' : ' ↓') : ''}
            </button>
          ))}
        </div>
      </div>
      {note && (
        <p className="edit-index-note muted small" role="status">
          {note}
        </p>
      )}
      <div
        className="edit-index-list"
        ref={listRef}
        role="listbox"
        aria-label="Edits"
        aria-multiselectable="true"
        aria-activedescendant={focusId ? rowDomId(focusId) : undefined}
        tabIndex={0}
        data-testid="edit-index-list"
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        onKeyDown={onListKey}
      >
        {filtered.length === 0 ? (
          <p className="muted small" data-testid="edit-index-empty">
            {rows.length === 0 ? 'No clips on the timeline.' : 'No edits match this filter.'}
          </p>
        ) : (
          <div style={{ height: totalH, position: 'relative' }}>
            {filtered.slice(first, last + 1).map((row, i) => {
              const index = first + i
              const top = offsets[index] ?? 0
              const selected = listSel.has(row.id) || timelineSel.keys.has(row.id)
              const focused = focusId === row.id
              return (
                <div
                  key={row.id}
                  id={rowDomId(row.id)}
                  role="option"
                  aria-selected={selected}
                  data-testid="edit-index-row"
                  data-key={row.id}
                  data-disabled={row.disabled || undefined}
                  className={`edit-index-row${selected ? ' is-selected' : ''}${focused ? ' is-focused' : ''}${row.disabled ? ' is-disabled' : ''}`}
                  style={{ top, height: EDIT_INDEX_ROW_H }}
                  onClick={(e) => onRowClick(e, row)}
                  onDoubleClick={() => jump(row)}
                >
                  <span className="edit-index-cell scene" title={row.sceneName}>
                    {row.sceneName}
                  </span>
                  <span className="edit-index-cell lane" title={row.laneLabel}>
                    {row.laneLabel}
                  </span>
                  <span className="edit-index-cell time">
                    {markerTime(row.programIn)}–{markerTime(row.programOut)}
                  </span>
                  <span className="edit-index-cell source" title={row.sourceName}>
                    {row.sourceName}
                  </span>
                  <span className="edit-index-cell speed">{speedLabel(row)}</span>
                  <span className="edit-index-cell badges">
                    {row.hasEffects ? (
                      <span className="badge" title="Has effects">
                        FX
                      </span>
                    ) : null}
                    {row.disabled ? (
                      <span className="badge off" title="Disabled">
                        Off
                      </span>
                    ) : null}
                    {row.markerCount > 0 ? (
                      <span className="badge" title={row.markerNames.join(', ')}>
                        M{row.markerCount}
                      </span>
                    ) : null}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </aside>
  )
}
