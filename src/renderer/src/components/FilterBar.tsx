import { useMemo, useState } from 'react'
import { EMPTY_FILTER, extOf, isFilterActive, type LibraryFilter } from '../../../shared/filter'
import type { MediaItem, MediaKind } from '../../../shared/types'

interface Props {
  media: MediaItem[]
  filter: LibraryFilter
  onChange: (f: LibraryFilter) => void
  matching: number
}

const KIND_LABELS: Record<MediaKind, string> = { image: 'Photos', gif: 'GIFs', video: 'Videos' }

function NumberInput({
  value,
  onChange,
  placeholder
}: {
  value: number | null
  onChange: (v: number | null) => void
  placeholder: string
}): React.JSX.Element {
  return (
    <input
      type="number"
      min={0}
      placeholder={placeholder}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value === '' ? null : Math.max(0, Number(e.target.value)))}
    />
  )
}

/** Format, kind, name, duration, dimension and size filters shared by the Montage and Convert views. */
export function FilterBar({ media, filter, onChange, matching }: Props): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const set = (patch: Partial<LibraryFilter>): void => onChange({ ...filter, ...patch })

  const exts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const m of media) {
      const e = extOf(m.path)
      counts.set(e, (counts.get(e) ?? 0) + 1)
    }
    return [...counts].sort((a, b) => b[1] - a[1])
  }, [media])
  const missing = useMemo(() => media.reduce((n, m) => n + (m.missing ? 1 : 0), 0), [media])

  const toggle = <T,>(list: T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
  const range = (label: string, lo: keyof LibraryFilter, hi: keyof LibraryFilter, unit: string): React.JSX.Element => (
    <label className="range">
      <span>{label}</span>
      <NumberInput value={filter[lo] as number | null} onChange={(v) => set({ [lo]: v })} placeholder="min" />
      <span>–</span>
      <NumberInput value={filter[hi] as number | null} onChange={(v) => set({ [hi]: v })} placeholder="max" />
      <span className="muted">{unit}</span>
    </label>
  )

  return (
    <div className="filter-bar">
      <div className="row wrap">
        <input
          className="search"
          placeholder="Search name or folder…"
          value={filter.text}
          onChange={(e) => set({ text: e.target.value })}
        />
        {(Object.keys(KIND_LABELS) as MediaKind[]).map((k) => (
          <button key={k} className={`chip ${filter.kinds.includes(k) ? 'active' : ''}`} onClick={() => set({ kinds: toggle(filter.kinds, k) })}>
            {KIND_LABELS[k]}
          </button>
        ))}
        <button className={`chip ${open ? 'active' : ''}`} onClick={() => setOpen((o) => !o)}>
          More filters{open ? ' ▴' : ' ▾'}
        </button>
        {missing > 0 && (
          <button className={`chip danger ${filter.missingOnly ? 'active' : ''}`} onClick={() => set({ missingOnly: !filter.missingOnly })}>
            Missing {missing}
          </button>
        )}
        {isFilterActive(filter) && (
          <>
            <span className="muted small">{matching.toLocaleString()} match</span>
            <button className="link" onClick={() => onChange(EMPTY_FILTER)}>
              reset
            </button>
          </>
        )}
      </div>
      {open && (
        <div className="filter-more">
          <div className="row wrap">
            <span className="muted small">Format</span>
            {exts.map(([e, n]) => (
              <button key={e} className={`chip ${filter.exts.includes(e) ? 'active' : ''}`} onClick={() => set({ exts: toggle(filter.exts, e) })}>
                {e || '(none)'} <span className="muted">{n}</span>
              </button>
            ))}
          </div>
          <div className="row wrap">
            {range('Length', 'minDuration', 'maxDuration', 's')}
            {range('Width', 'minWidth', 'maxWidth', 'px')}
            {range('Height', 'minHeight', 'maxHeight', 'px')}
            {range('Size', 'minSizeMB', 'maxSizeMB', 'MB')}
          </div>
        </div>
      )}
    </div>
  )
}
