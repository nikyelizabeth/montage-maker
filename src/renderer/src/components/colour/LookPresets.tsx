/**
 * COLOUR-C4: save / apply named look presets from the Colour inspector.
 * Presets live in profile settings (encrypted when the profile is protected).
 * Never stores media paths or LUT cube bytes — only grade params + Library LUT ids + effects.
 */
import { useState } from 'react'
import type { ClipInstance } from '../../../../shared/montage/model'
import {
  ALL_LOOK_PARTS,
  applyLookPresetToClip,
  cleanLookPresetList,
  lookPresetFromClip,
  type LookPreset,
  type LookPresetParts
} from '../../../../shared/colour/lookPreset'
import { Button, Checkbox, TextField } from '../../ui'
import { scopeRefs, type Scope } from '../../store/clipEdits'
import * as store from '../../store/project'
import { locate } from '../../../../shared/montage/edit'

const PART_LABELS: { id: keyof LookPresetParts; label: string }[] = [
  { id: 'correction', label: 'Colour correction' },
  { id: 'curves', label: 'Curves' },
  { id: 'wheels', label: 'Wheels' },
  { id: 'lut', label: 'LUT' },
  { id: 'effects', label: 'Filters and effects' }
]

export function LookPresets({
  clips,
  scope,
  saved,
  onSaved
}: {
  clips: ClipInstance[]
  scope: Scope
  saved: LookPreset[]
  onSaved: (list: LookPreset[]) => void
}): React.JSX.Element {
  const [name, setName] = useState('')
  const [parts, setParts] = useState<LookPresetParts>({ ...ALL_LOOK_PARTS })
  const [note, setNote] = useState<string | null>(null)
  const list = cleanLookPresetList(saved)
  const src = clips[0]

  const toggle = (id: keyof LookPresetParts): void => setParts((p) => ({ ...p, [id]: !p[id] }))

  const save = (): void => {
    if (!src) {
      setNote('Select a clip first.')
      return
    }
    const preset = lookPresetFromClip(src as ClipInstance & Record<string, unknown>, name || 'Look', parts)
    if (!preset) {
      setNote('Nothing to save for the chosen parts.')
      return
    }
    onSaved([...list.filter((p) => p.id !== preset.id), preset])
    setName('')
    setNote(`Saved look “${preset.name}”.`)
  }

  const apply = (preset: LookPreset): void => {
    const refs = scopeRefs(scope)
    if (!refs.length) {
      setNote('Nothing selected to apply to.')
      return
    }
    store.edit(`Apply look “${preset.name}” (${refs.length} clip${refs.length === 1 ? '' : 's'})`, (d) => {
      for (const r of refs) {
        const l = locate(d.arrangement, r)
        if (l) applyLookPresetToClip(l.clip as ClipInstance & Record<string, unknown>, preset, parts)
      }
    })
    setNote(`Applied “${preset.name}”. Undo reverts all clips at once.`)
  }

  const remove = (id: string): void => {
    onSaved(list.filter((p) => p.id !== id))
    setNote('Look removed.')
  }

  return (
    <div className="inspector-fieldset" data-testid="clip-colour-look-presets" style={{ marginTop: 12 }}>
      <div className="row gap" style={{ alignItems: 'center' }}>
        <span className="muted small">Look presets</span>
      </div>
      <p className="muted small">Save colour, curves, wheels, LUT and filters as a named look. Stored with this profile (encrypted when protected). No media files are copied.</p>
      <div style={{ display: 'grid', gap: 4, margin: '6px 0' }}>
        {PART_LABELS.map((p) => (
          <Checkbox key={p.id} label={p.label} checked={parts[p.id]} onChange={() => toggle(p.id)} testId={`look-part-${p.id}`} />
        ))}
      </div>
      <div className="row gap" style={{ alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <TextField label="Look name" value={name} onChange={setName} maxLength={80} data-testid="look-preset-name" placeholder="Look name" className="grow" />
        <Button type="button" data-testid="look-preset-save" onClick={save} disabled={!src}>
          Save look
        </Button>
      </div>
      {list.length > 0 && (
        <ul data-testid="look-preset-list" style={{ listStyle: 'none', padding: 0, margin: '8px 0 0' }}>
          {list.map((p) => (
            <li key={p.id} className="row gap" style={{ alignItems: 'center', marginBottom: 4 }}>
              <span style={{ flex: 1, minWidth: 0 }} title={p.name}>
                {p.name}
              </span>
              <Button type="button" data-testid={`look-preset-apply-${p.id}`} onClick={() => apply(p)}>
                Apply
              </Button>
              <Button type="button" data-testid={`look-preset-remove-${p.id}`} onClick={() => remove(p.id)} title="Remove look">
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      {note && (
        <p className="muted small" role="status" data-testid="look-preset-note">
          {note}
        </p>
      )}
    </div>
  )
}
