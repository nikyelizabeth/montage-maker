/**
 * LAY-pip: Picture-in-picture / split templates in the panel Inspector (Advanced).
 * Add-panel insets never insert media; splits reuse the existing 2×1 / 1×2 grids.
 */
import { useEffect, useMemo, useState } from 'react'
import { PIP_SPLIT_TEMPLATES, PIP_TEMPLATES, type PipCorner, type PipSize } from '../../../shared/montage/layers'
import { InfoTip } from './InfoTip'
import { Button } from '../ui/Button'
import { Select } from '../ui/Fields'
import { addPipPanel, applyPipSplit } from '../store/pipTemplates'
import { useAdvancedMode } from '../store/editorMode'
import { registerCommand } from '../store/commands'

const CORNERS: { id: PipCorner; label: string }[] = [
  { id: 'tl', label: 'Top left' },
  { id: 'tr', label: 'Top right' },
  { id: 'bl', label: 'Bottom left' },
  { id: 'br', label: 'Bottom right' }
]
const SIZES: PipSize[] = ['s', 'm', 'l']

interface Props {
  sceneId: string
}

export function PipTemplatesFields({ sceneId }: Props): React.JSX.Element | null {
  const advanced = useAdvancedMode()
  const [note, setNote] = useState<string | null>(null)
  const [size, setSize] = useState<PipSize>('m')
  // One binding for the Inspector buttons and Ctrl K (Command Search uses the medium bottom-right default).
  const addCorner = useMemo(
    () => ({
      run(corner: PipCorner = 'br', insetSize: PipSize = 'm'): void {
        setNote(addPipPanel(sceneId, corner, insetSize, true).message)
      }
    }),
    [sceneId]
  )
  useEffect(() => {
    if (advanced) return registerCommand('video.addPipCorner', addCorner)
    return undefined
  }, [advanced, addCorner])
  if (!advanced) return null

  const split = (id: (typeof PIP_SPLIT_TEMPLATES)[number]['id']): void => {
    const r = applyPipSplit(sceneId, id)
    setNote(r.message)
  }

  return (
    <div className="pip-templates" data-testid="pip-templates">
      <h4>
        Picture-in-picture{' '}
        <InfoTip topic="Picture-in-picture">
          Add an empty corner panel (S/M/L) with a light border and shadow, or switch this scene to a side-by-side / top-bottom
          split. Media is never inserted — drop or assign clips yourself. One undo restores the previous panel count and layout.
          Overlay layers can use Place → corner (S/M/L) instead.
        </InfoTip>
      </h4>
      <Select
        label="Inset size"
        testId="pip-size"
        value={size}
        title="Picture-in-picture inset size"
        options={SIZES.map((s) => ({ value: s, label: s.toUpperCase() }))}
        onChange={setSize}
      />
      <div className="row wrap" role="group" aria-label="Add picture-in-picture panel">
        {CORNERS.map((c) => (
          <Button
            key={c.id}
            data-testid={`pip-add-${c.id}`}
            className="ui-btn ui-btn-secondary"
            title={`Add an empty ${c.label} panel at size ${size.toUpperCase()} (border + shadow). Undo removes it.`}
            onClick={() => addCorner.run(c.id, size)}
          >
            Add {c.label}
          </Button>
        ))}
      </div>
      <div className="row wrap" role="group" aria-label="Split-screen templates">
        {PIP_SPLIT_TEMPLATES.map((t) => (
          <Button
            key={t.id}
            data-testid={`pip-split-${t.id}`}
            className="ui-btn ui-btn-secondary"
            title={`${t.label}: uses the same ${t.layoutId} layout as Layout. Adds an empty panel when the scene has only one.`}
            onClick={() => split(t.id)}
          >
            {t.label}
          </Button>
        ))}
      </div>
      <p className="hint muted small" data-testid="pip-templates-count">
        {PIP_TEMPLATES.filter((t) => t.kind === 'inset').length} corner insets · {PIP_SPLIT_TEMPLATES.length} splits
      </p>
      {note ? (
        <p className="small" role="status" data-testid="pip-templates-note">
          {note}
        </p>
      ) : null}
    </div>
  )
}
