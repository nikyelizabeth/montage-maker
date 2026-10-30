import { useEffect, useState } from 'react'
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
}

function Thumb({ item }: { item: MediaItem }): React.JSX.Element {
  const [src, setSrc] = useState<string | null>(item.kind === 'video' ? null : mediaUrl(item.path))
  useEffect(() => {
    if (item.kind !== 'video') return
    let alive = true
    window.api.thumbnail(item.path).then((p) => alive && p && setSrc(mediaUrl(p)))
    return () => {
      alive = false
    }
  }, [item])
  return src ? <img src={src} loading="lazy" draggable={false} /> : <div className="thumb-placeholder">🎬</div>
}

export function MediaLibrary({ media, settings, busy, onChange, onImport, onShuffle }: Props): React.JSX.Element {
  const [dragId, setDragId] = useState<string | null>(null)
  const [dropActive, setDropActive] = useState(false)

  const patch = (id: string, p: Partial<MediaItem>): void =>
    onChange(media.map((m) => (m.id === id ? { ...m, ...p } : m)))

  const counts = media.reduce(
    (acc, m) => ({ ...acc, [m.kind]: acc[m.kind] + 1 }),
    { image: 0, gif: 0, video: 0 }
  )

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
          <button disabled={media.length === 0} onClick={() => onChange([])}>
            Clear
          </button>
        </div>
      </div>

      {busy && <div className="busy">{busy}</div>}

      {media.length === 0 ? (
        <div className="empty">
          Drop photos, GIFs, videos or whole folders here.
          <br />
          <span className="muted">Audio files dropped here are added to the music list.</span>
        </div>
      ) : (
        <div className="grid">
          {media.map((item, i) => {
            const dur = itemDuration(item, settings)
            return (
              <div
                key={item.id}
                className={`card ${dragId === item.id ? 'dragging' : ''}`}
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
                <div className="thumb">
                  <Thumb item={item} />
                  <span className={`badge ${item.kind}`}>{item.kind === 'image' ? 'photo' : item.kind}</span>
                  <span className="index">{i + 1}</span>
                  <button className="remove" title="Remove" onClick={() => onChange(media.filter((m) => m.id !== item.id))}>
                    ✕
                  </button>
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
                      title="Seconds for this item (leave blank to use the global setting)"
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
