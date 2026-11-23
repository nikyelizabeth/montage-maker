import { useState } from 'react'
import { Button, Notice, Section, Select, TextField } from '../../ui'
import type { LiveSceneSet } from '../../../../shared/live/scene'
import {
  LIVE_GRAPHIC_KINDS, LIVE_GRAPHIC_LABELS, applyLiveGraphic, scoreboardText,
  type LiveGraphicKind, type LiveGraphicResult
} from '../../../../shared/live/graphics'

/**
 * Live graphics operator panel (LV-9). Dark behind `liveStudio`. Controlled: the parent owns the scene set and
 * undo (`onApply` gets the result; the parent pushes the before-set). Adding a graphic only adds a new scene.
 */
interface Props {
  set: LiveSceneSet
  locked: boolean
  musicStudio: boolean
  onApply: (r: LiveGraphicResult) => void
}

export function GraphicsPanel({ set, locked, musicStudio, onApply }: Props): React.JSX.Element {
  const [kind, setKind] = useState<LiveGraphicKind>('lower-third')
  const [primary, setPrimary] = useState('')
  const [secondary, setSecondary] = useState('')
  const [extra, setExtra] = useState('')
  const [note, setNote] = useState<string | null>(null)

  const kinds = LIVE_GRAPHIC_KINDS.filter((k) => k !== 'now-playing' || musicStudio)
  const labels: Record<LiveGraphicKind, [string, string]> = {
    'lower-third': ['Name / headline', 'Subtitle'],
    name: ['Name', ''],
    scoreboard: ['Home', 'Away'],
    timer: ['', ''],
    ticker: ['', ''],
    'now-playing': ['Title', 'Artist']
  }
  const [l1, l2] = labels[kind]
  const preview = kind === 'scoreboard' ? scoreboardText(primary, 0, 0, secondary) : kind === 'timer' ? `${extra || '60'} s` : primary

  const add = (): void => {
    const r = applyLiveGraphic(
      set, kind,
      { primary, secondary, seconds: Number(extra), items: extra.split('|') },
      { locked, musicStudio }
    )
    setNote(r.error ?? (r.warnings.join(' ') || null))
    onApply(r)
  }

  return (
    <Section title="Graphics">
      <div data-testid="live-graphics" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Select label="Graphic" value={kind} onChange={(v) => setKind(v as LiveGraphicKind)} options={kinds.map((k) => ({ value: k, label: LIVE_GRAPHIC_LABELS[k] }))} />
        {l1 ? <TextField label={l1} value={primary} onChange={setPrimary} disabled={locked} /> : null}
        {l2 ? <TextField label={l2} value={secondary} onChange={setSecondary} disabled={locked} /> : null}
        {kind === 'timer' ? <TextField label="Seconds" value={extra} onChange={setExtra} disabled={locked} /> : null}
        {kind === 'ticker' ? <TextField label="Items (separate with |)" value={extra} onChange={setExtra} disabled={locked} /> : null}
        {preview ? <span data-testid="live-graphics-preview" className="ui-hint">{preview}</span> : null}
        <Button data-testid="live-graphics-add" disabled={locked} onClick={add}>Add graphic</Button>
        {note ? <Notice>{note}</Notice> : null}
      </div>
    </Section>
  )
}
