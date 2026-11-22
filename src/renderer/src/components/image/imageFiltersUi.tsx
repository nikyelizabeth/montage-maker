/**
 * Image Studio effects list (IMG-filters, dark behind `imageStudio`): blur, sharpen, noise, distort and render filters kept as an
 * ordered, non-destructive list in the quick-edit stack (`filters`). Body of the "Filter" tab under the colour looks; the same save,
 * reset and export path as every other edit. The original file is never touched.
 */
import { useState } from 'react'
import { Button, Checkbox, Select, Slider } from '../../ui'
import {
  IMAGE_FILTERS, IMAGE_FILTER_FAMILIES, IMAGE_FILTER_FAMILY_LABEL, IMAGE_FILTER_NAMES, MAX_IMAGE_FILTERS, newImageFilter,
  type ImageFilterEntry, type ImageFilterFamily, type ImageFilterName
} from '../../../../shared/imageFilters'

let seq = 0
const nextId = (): string => `fx${Date.now().toString(36)}${(seq++).toString(36)}`

export function ImageFiltersPanel({ filters, onChange }: { filters: ImageFilterEntry[]; onChange: (next: ImageFilterEntry[] | undefined) => void }) {
  const [family, setFamily] = useState<ImageFilterFamily>('blur')
  const names = IMAGE_FILTER_NAMES.filter((n) => IMAGE_FILTERS[n].family === family)
  const [name, setName] = useState<ImageFilterName>(names[0]!)
  const chosen = names.includes(name) ? name : names[0]!
  const set = (next: ImageFilterEntry[]): void => onChange(next.length > 0 ? next : undefined)
  const patch = (id: string, fn: (e: ImageFilterEntry) => ImageFilterEntry): void => set(filters.map((e) => (e.id === id ? fn(e) : e)))
  const move = (i: number, d: -1 | 1): void => {
    const j = i + d
    if (j < 0 || j >= filters.length) return
    const next = filters.slice()
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    set(next)
  }
  return (
    <div data-testid="qe-effects" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Select<ImageFilterFamily>
        label="Effect type"
        value={family}
        options={IMAGE_FILTER_FAMILIES.map((f) => ({ value: f, label: IMAGE_FILTER_FAMILY_LABEL[f] }))}
        onChange={(f) => { setFamily(f); setName(IMAGE_FILTER_NAMES.find((n) => IMAGE_FILTERS[n].family === f)!) }}
        testId="fx-family"
      />
      <Select<ImageFilterName>
        label="Effect"
        value={chosen}
        options={names.map((n) => ({ value: n, label: IMAGE_FILTERS[n].label }))}
        onChange={setName}
        testId="fx-name"
      />
      <Button onClick={() => set([...filters, newImageFilter(chosen, nextId())])} disabled={filters.length >= MAX_IMAGE_FILTERS} data-testid="fx-add">Add effect</Button>
      {filters.map((e, i) => (
        <div key={e.id} data-testid="fx-entry" style={{ display: 'flex', flexDirection: 'column', gap: 4, borderTop: '1px solid var(--border, #444)', paddingTop: 6 }}>
          <Checkbox label={IMAGE_FILTERS[e.name].label} checked={e.enabled} onChange={(v) => patch(e.id, (x) => ({ ...x, enabled: v }))} testId={`fx-enabled-${i}`} />
          {IMAGE_FILTERS[e.name].params.map((d) => (
            <Slider
              key={d.id}
              label={d.label}
              value={e.params[d.id] ?? d.default}
              min={d.min}
              max={d.max}
              step={d.step}
              reset={d.default}
              format={(v) => (d.id === 'angle' ? `${Math.round(v)}°` : d.id === 'seed' ? `${Math.round(v)}` : `${Math.round(v * 100)}`)}
              onChange={(v) => patch(e.id, (x) => ({ ...x, params: { ...x.params, [d.id]: v } }))}
            />
          ))}
          <div style={{ display: 'flex', gap: 8 }}>
            <Button onClick={() => move(i, -1)} disabled={i === 0} data-testid={`fx-up-${i}`}>Move up</Button>
            <Button onClick={() => move(i, 1)} disabled={i === filters.length - 1} data-testid={`fx-down-${i}`}>Move down</Button>
            <Button onClick={() => set(filters.filter((x) => x.id !== e.id))} data-testid={`fx-remove-${i}`}>Remove</Button>
          </div>
        </div>
      ))}
    </div>
  )
}
