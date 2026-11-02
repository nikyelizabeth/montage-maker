import { useEffect, useState } from 'react'
import { parseCustomResolution, RES_MAX, RES_MIN, RESOLUTION_GROUP_LABELS, RESOLUTION_PRESETS, type ResolutionGroup } from '../../../shared/outputLimits'
import { parseResolution } from '../../../shared/montage/layouts'
import type { Resolution } from '../../../shared/types'

const CUSTOM = 'custom'

/** Width × height fields for a size of your own; a valid size is applied as it is typed. */
export function CustomResolutionFields({ value, onChange }: { value: Resolution; onChange: (r: Resolution) => void }): React.JSX.Element {
  const [w0, h0] = parseResolution(value)
  const [w, setW] = useState(String(w0))
  const [h, setH] = useState(String(h0))
  // A size changed elsewhere (a preset, undo) replaces what was typed.
  useEffect(() => {
    const r = parseCustomResolution(w, h)
    if (!('resolution' in r) || r.resolution !== value) {
      setW(String(w0))
      setH(String(h0))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  const parsed = parseCustomResolution(w, h)
  const problem = 'problem' in parsed ? parsed.problem : null
  const edit = (nw: string, nh: string): void => {
    setW(nw)
    setH(nh)
    const r = parseCustomResolution(nw, nh)
    if ('resolution' in r && r.resolution !== value) onChange(r.resolution)
  }
  const tip = `Even numbers from ${RES_MIN} to ${RES_MAX.toLocaleString('en-US')} pixels`
  return (
    <span className="custom-resolution">
      <input className="res-input" inputMode="numeric" aria-label="Width" title={`Width: ${tip}`} aria-invalid={!!problem} value={w} onChange={(e) => edit(e.target.value, h)} />
      <span className="muted">×</span>
      <input className="res-input" inputMode="numeric" aria-label="Height" title={`Height: ${tip}`} aria-invalid={!!problem} value={h} onChange={(e) => edit(w, e.target.value)} />
      {problem && (
        <span className="warn-text small" role="alert">
          {problem}
        </span>
      )}
    </span>
  )
}

/** Preset sizes in groups (landscape, ultrawide, vertical and square) and a custom size. */
export function ResolutionPicker({
  value,
  onChange,
  title,
  groups
}: {
  value: Resolution
  onChange: (r: Resolution) => void
  title?: string
  /** Only these groups (the export dialog shows one orientation at a time). */
  groups?: ResolutionGroup[]
}): React.JSX.Element {
  const shown = RESOLUTION_PRESETS.filter((p) => !groups || groups.includes(p.group))
  const isPreset = shown.some((p) => p.id === value)
  const [custom, setCustom] = useState(!isPreset)
  useEffect(() => {
    if (!isPreset) setCustom(true)
  }, [isPreset])
  const groupList = (Object.keys(RESOLUTION_GROUP_LABELS) as ResolutionGroup[]).filter((g) => shown.some((p) => p.group === g))
  return (
    <>
      <select
        aria-label="Size"
        title={title ?? 'Picture size of the exported video, or a size of your own'}
        value={custom || !isPreset ? CUSTOM : value}
        onChange={(e) => {
          if (e.target.value === CUSTOM) return setCustom(true)
          setCustom(false)
          onChange(e.target.value as Resolution)
        }}
      >
        {groupList.map((g) =>
          groupList.length > 1 ? (
            <optgroup key={g} label={RESOLUTION_GROUP_LABELS[g]}>
              {shown
                .filter((p) => p.group === g)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
            </optgroup>
          ) : (
            shown.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))
          )
        )}
        <option value={CUSTOM}>Custom size…</option>
      </select>
      {(custom || !isPreset) && <CustomResolutionFields value={value} onChange={onChange} />}
    </>
  )
}
