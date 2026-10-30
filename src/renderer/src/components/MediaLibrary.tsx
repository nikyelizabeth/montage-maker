import { useEffect, useMemo, useState } from 'react'
import { formatTime, itemDuration } from '../../../shared/timeline'
import { FILTER_LABELS, type FilterName, type MediaItem, type RenderSettings } from '../../../shared/types'
import { mediaUrl, moveItem } from '../util'

interface Props {
  media: MediaItem[]
  settings: RenderSettings
  busy: string | null
  onChange: (media: MediaItem[]) => void
  onImport: (paths: string[], recursive?: boolean) => void
  onShuffle: () => void
  onAssign: (ids: string[]) => void
}

type Tab = 'all' | 'shared' | number

function Thumb({ item }: { item: MediaItem }): React.JSX.Element {
  const [src, setSrc] = useState<string | null>(item.kind === 'video' ? null : mediaUrl(item.path))
  useEffect(() => {
    if (item.kind !== 'video') return
    let alive = true
    window.api.thumbnail(item.path).then((p) => alive && p && setSrc(mediaUrl(p)))
    return () => {
      alive = false
    }
  }, [item.kind, item.path])
  return src ? <img src={src} loading="lazy" draggable={false} /> : <div className="thumb-placeholder">🎬</div>
}

export function MediaLibrary({ media, settings, busy, onChange, onImport, onShuffle, onAssign }: Props): React.JSX.Element {
  const [dragId, setDragId] = useState<string | null>(null)
  const [dropActive, setDropActive] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [anchor, setAnchor] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('all')
  const n = settings.layout

  const inPanel = (m: MediaItem, p: number): boolean => m.panels.includes(p)
  const isShared = (m: MediaItem): boolean => !m.panels.some((p) => p < n)

  const visible = useMemo(
    () => media.filter((m) => (tab === 'all' ? true : tab === 'shared' ? isShared(m) : inPanel(m, tab))),
    [media, tab, n]
  )

  useEffect(() => {
    if (typeof tab === 'number' && tab >= n) setTab('all')
  }, [tab, n])

  useEffect(() => {
    const ids = new Set(media.map((m) => m.id))
    setSelected((sel) => {
      const next = new Set([...sel].filter((id) => ids.has(id)))
      return next.size === sel.size ? sel : next
    })
  }, [media])

  const patch = (id: string, p: Partial<MediaItem>): void =>
    onChange(media.map((m) => (m.id === id ? { ...m, ...p } : m)))

  const clickCard = (e: React.MouseEvent, id: string): void => {
    if (e.shiftKey && anchor) {
      const a = visible.findIndex((m) => m.id === anchor)
      const b = visible.findIndex((m) => m.id === id)
      const [lo, hi] = a < b ? [a, b] : [b, a]
      const range = visible.slice(lo, hi + 1).map((m) => m.id)
      setSelected(new Set(e.ctrlKey ? [...selected, ...range] : range))
      return
    }
    if (e.ctrlKey || e.metaKey) {
      const next = new Set(selected)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      setSelected(next)
    } else {
      setSelected(selected.size === 1 && selected.has(id) ? new Set() : new Set([id]))
    }
    setAnchor(id)
  }

  const counts = media.reduce((acc, m) => ({ ...acc, [m.kind]: acc[m.kind] + 1 }), { image: 0, gif: 0, video: 0 })
  const assignTargets = selected.size ? [...selected] : visible.map((m) => m.id)

  return (
    <div
      className={`panel library ${dropActive ? 'drop-active' : ''}`}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault()
          setDropActive(true)
        }
      }}
      onDragLeave={() => setDropActive(false)}
      onDrop={(e) => {
        setDropActive(false)
        if (e.dataTransfer.files.length === 0) return
        e.preventDefault()
        onImport(Array.from(e.dataTransfer.files).map((f) => window.api.pathForFile(f)))
      }}
    >
      <div className="panel-header">
        <h2>
          Media <span className="muted">
            {media.length} items · {counts.image} photos · {counts.gif} gifs · {counts.video} videos
          </span>
        </h2>
        <div className="row">
          <button onClick={async () => onImport(await window.api.pickFiles('media'))}>Add files</button>
          <button onClick={async () => onImport(await window.api.pickFolder(), true)}>Add folder</button>
          <button disabled={media.length < 2} onClick={onShuffle}>
            🔀 Randomize
          </button>
          <button
            disabled={media.length === 0}
            onClick={() => {
              const ids = new Set(selected)
              onChange(ids.size ? media.filter((m) => !ids.has(m.id)) : [])
            }}
          >
            {selected.size ? `Remove ${selected.size}` : 'Clear'}
          </button>
        </div>
      </div>

      {media.length > 0 && (
        <div className="library-bar">
          <div className="tabs">
            <button className={tab === 'all' ? 'active' : ''} onClick={() => setTab('all')}>
              All {media.length}
            </button>
            {n > 1 && (
              <>
                <button className={tab === 'shared' ? 'active' : ''} onClick={() => setTab('shared')}>
                  Shared {media.filter(isShared).length}
                </button>
                {Array.from({ length: n }, (_, p) => (
                  <button key={p} className={tab === p ? 'active' : ''} onClick={() => setTab(p)}>
                    P{p + 1} {media.filter((m) => inPanel(m, p)).length}
                  </button>
                ))}
              </>
            )}
          </div>
          <div className="row">
            <span className="muted small">
              {selected.size ? `${selected.size} selected` : 'Click, Ctrl+click or Shift+click to select'}
            </span>
            <button className="link" onClick={() => setSelected(new Set(visible.map((m) => m.id)))}>
              select all
            </button>
            {selected.size > 0 && (
              <button className="link" onClick={() => setSelected(new Set())}>
                clear
              </button>
            )}
            {n > 1 && (
              <button disabled={assignTargets.length === 0} onClick={() => onAssign(assignTargets)}>
                Assign {selected.size ? 'selected' : 'shown'} to panels…
              </button>
            )}
          </div>
        </div>
      )}

      {busy && <div className="busy">{busy}</div>}

      {media.length === 0 ? (
        <div className="empty">
          Drop photos, GIFs, videos or whole folders here.
          <br />
          <span className="muted">Audio files dropped here are added to the music list.</span>
        </div>
      ) : (
        <div className="grid">
          {visible.map((item) => {
            const dur = itemDuration(item, settings)
            const index = media.indexOf(item)
            return (
              <div
                key={item.id}
                className={`card ${dragId === item.id ? 'dragging' : ''} ${selected.has(item.id) ? 'selected' : ''}`}
                draggable
                onDragStart={(e) => {
                  setDragId(item.id)
                  e.dataTransfer.effectAllowed = 'move'
                }}
                onDragEnd={() => setDragId(null)}
                onDragOver={(e) => {
                  if (dragId) e.preventDefault()
                }}
                onDrop={(e) => {
                  if (!dragId) return
                  e.preventDefault()
                  e.stopPropagation()
                  onChange(moveItem(media, dragId, item.id))
                  setDragId(null)
                }}
              >
                <div className="thumb" onClick={(e) => clickCard(e, item.id)}>
                  <Thumb item={item} />
                  <span className={`badge ${item.kind}`}>{item.kind === 'image' ? 'photo' : item.kind}</span>
                  <span className="index">{index + 1}</span>
                  <button
                    className="remove"
                    title="Remove"
                    onClick={(e) => {
                      e.stopPropagation()
                      onChange(media.filter((m) => m.id !== item.id))
                    }}
                  >
                    ✕
                  </button>
                  {n > 1 && (
                    <span className="panel-chips">
                      {isShared(item) ? (
                        <span className="chip-mini shared">shared</span>
                      ) : (
                        item.panels
                          .filter((p) => p < n)
                          .map((p) => (
                            <span key={p} className="chip-mini">
                              P{p + 1}
                            </span>
                          ))
                      )}
                    </span>
                  )}
                </div>
                <div className="card-body">
                  <div className="name" title={item.path}>
                    {item.name}
                  </div>
                  <div className="row small">
                    <input
                      type="number"
                      min={0.1}
                      step={0.5}
                      placeholder={dur.toFixed(1)}
                      value={item.durationOverride ?? ''}
                      title="Seconds for this item (leave blank to use the panel or global setting)"
                      onChange={(e) =>
                        patch(item.id, { durationOverride: e.target.value === '' ? null : Math.max(0.1, Number(e.target.value)) })
                      }
                    />
                    <span className="muted">s</span>
                    {item.naturalDuration != null && (
                      <button
                        className="link"
                        title="Use this clip's natural length"
                        onClick={() => patch(item.id, { durationOverride: Number(item.naturalDuration!.toFixed(2)) })}
                      >
                        natural {formatTime(item.naturalDuration)}
                      </button>
                    )}
                  </div>
                  <select
                    value={item.filter}
                    onChange={(e) => patch(item.id, { filter: e.target.value as FilterName | 'inherit' })}
                  >
                    <option value="inherit">Filter: global</option>
                    {(Object.keys(FILTER_LABELS) as FilterName[]).map((f) => (
                      <option key={f} value={f}>
                        {FILTER_LABELS[f]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
