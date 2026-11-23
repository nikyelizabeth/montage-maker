/**
 * Expressions (EXPRb): a text expression per picture setting, inside the Modulation dialog (Music Video + Labs picture
 * modulation only). Every edit is one `setExprBindings` command (one undo step). The text is committed on Enter or when
 * the field loses focus; the error shows inline and a broken expression plays the setting's own value. Help is behind "?".
 * Preview and export read the same value (`shared/expressions/wiring.ts`).
 */
import { useId, useMemo, useState } from 'react'
import { checkSource, type ExprBinding } from '../../../../shared/expressions/bindings'
import { readExprBindings, setExprBindings, splitTarget } from '../../../../shared/expressions/wiring'
import { panelId } from '../../../../shared/montage/ids'
import type { MusicSection } from '../../../../shared/music/model'
import { VISUAL_OUTPUT_LAYER, VISUAL_PROP_IDS, VISUAL_PROP_LABELS, type VisualProp } from '../../../../shared/music/visualModulationModel'
import { useProjectState } from '../../store/project'
import type { musicCommand } from '../../store/musicEdits'
import { pictureLayerName } from '../music/modulatePicture'
import { Button, Notice, Popover, Select, Switch, TextField } from '../../ui'

type Run = (c: Parameters<typeof musicCommand>[0], coalesce?: string) => void

const HELP = 'Variables: time, frame, fps, value (the setting without the expression), pi. Functions: sin cos abs sqrt floor ceil round min max pow mod clamp lerp smoothstep noise wiggle(freq, amp) audio(n). Example: value + wiggle(2, 0.1). audio(0) is the first modulator, 0 to 1.'

export const exprTargetName = (target: string, panels: ReadonlyArray<{ name?: string } | null | undefined>): string => {
  const t = splitTarget(target)
  return t ? `${pictureLayerName(t.layer, panels)} · ${VISUAL_PROP_LABELS[t.prop as VisualProp]}` : target
}

function Row(p: { b: ExprBinding; name: string; list: ExprBinding[]; run: Run }): React.JSX.Element {
  const { b } = p
  const [draft, setDraft] = useState(b.source)
  // Undo/Redo or Ctrl K can change the stored text from outside the field: the draft follows it (no stale re-commit on blur)
  const [seen, setSeen] = useState(b.source)
  if (seen !== b.source) { setSeen(b.source); setDraft(b.source) }
  const error = draft.trim() === '' ? null : checkSource(draft)
  const put = (next: ExprBinding | null, label: string): void => p.run(setExprBindings(next ? p.list.map((x) => (x.id === b.id ? next : x)) : p.list.filter((x) => x.id !== b.id), label))
  const commit = (): void => { if (draft !== b.source) put({ ...b, source: draft }, 'Edit expression') }
  return (
    <li className="mod-target expr-row" data-testid="expr-row" data-target={b.target}>
      <span className="mod-target-name">{p.name}</span>
      <TextField label="Expression" value={draft} onChange={setDraft} error={error ?? undefined} spellCheck={false} data-testid="expr-source"
        onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); else if (e.key === 'Escape') setDraft(b.source) }} />
      <Switch label="On" checked={b.enabled} testId="expr-enabled" onChange={(v) => put({ ...b, enabled: v }, v ? 'Enable expression' : 'Disable expression')} />
      <Button kind="ghost" data-testid="expr-remove" aria-label={`Remove expression on ${p.name}`} onClick={() => put(null, 'Remove expression')}>Remove</Button>
    </li>
  )
}

export function ExpressionsSection(p: { section: MusicSection; run: Run }): React.JSX.Element {
  const { section, run } = p
  const list = useMemo(() => readExprBindings(section), [section])
  const project = useProjectState().project
  const panels = project.panels
  const laneCount = Math.max(0, ...project.arrangement.scenes.map((s) => s.panels.length))
  const targets = [
    { value: VISUAL_OUTPUT_LAYER, label: 'Picture' },
    ...Array.from({ length: laneCount }, (_, i) => ({ value: panelId(i), label: pictureLayerName(panelId(i), panels) }))
  ]
  const [chosen, setTarget] = useState<string>(VISUAL_OUTPUT_LAYER)
  const target = targets.some((t) => t.value === chosen) ? chosen : VISUAL_OUTPUT_LAYER
  const taken = new Set(list.map((b) => b.target))
  const free = VISUAL_PROP_IDS.filter((x) => !taken.has(`${target}.${x}`)).map((x) => ({ value: x, label: VISUAL_PROP_LABELS[x] }))
  const headingId = `${useId()}-head`
  return (
    <div className="mod-picture" role="group" aria-labelledby={headingId} data-testid="expr-section">
      <h5 className="mod-picture-head" id={headingId}>
        Expressions{' '}
        <Popover label="About expressions" testId="expr-help" trigger="?"><p className="small">{HELP}</p></Popover>
      </h5>
      {list.length ? (
        <ul className="mod-targets" aria-label="Expressions">
          {list.map((b) => <Row key={b.id} b={b} name={exprTargetName(b.target, panels)} list={list} run={run} />)}
        </ul>
      ) : null}
      <div className="mod-add" role="group" aria-label="Add an expression" data-testid="expr-addline">
        <Select label="Expression for" testId="expr-add" value="" disabled={!free.length}
          options={[{ value: '', label: !free.length ? 'All settings have one' : 'Choose a picture setting…' }, ...free]}
          onChange={(v) => {
            const prop = VISUAL_PROP_IDS.find((x) => x === v)
            if (prop) run(setExprBindings([...list, { id: `expr-${crypto.randomUUID().slice(0, 8)}`, target: `${target}.${prop}`, source: 'value', enabled: true }], 'Add expression'))
          }} />
        {targets.length > 1 ? <Select label="on" testId="expr-target" value={target} options={targets} onChange={setTarget} /> : null}
      </div>
      {list.some((b) => b.enabled && b.source.trim() === '') ? <Notice tone="neutral">An empty expression plays the setting's own value.</Notice> : null}
    </div>
  )
}
