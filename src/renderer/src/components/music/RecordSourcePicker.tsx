import type { MusicSection } from '../../../../shared/music/model'
import { recordSourceKey, recordSourceLabel, stripSourceOptions, type RecordSource } from '../../../../shared/music/recordRouting'
import { Select } from '../../ui'

/**
 * Record source of one recording strip (R12b-resampling-b): device inputs, another track's output, a bus or aux return, or the
 * master. Rows the target cannot record (it would feed back, or the input does not exist) stay listed but disabled, with the
 * reason as their tooltip. The rules live in shared/music/recordRouting.ts; this only shows them.
 */
export function RecordSourcePicker({ section, targetId, targetName, deviceInputs, value, disabled, onChange }: {
  section: MusicSection | null
  /** The audio track this strip records onto (null: the first take adds it; it is new and empty, so every source is allowed). */
  targetId: string | null
  targetName: string
  deviceInputs: number
  value: RecordSource | null
  disabled?: boolean
  onChange: (source: RecordSource) => void
}): React.JSX.Element {
  const rows = section ? stripSourceOptions(section, targetId, deviceInputs) : []
  const current = value ? recordSourceKey(value) : ''
  const options = rows.map((r) => ({ value: recordSourceKey(r.source), label: r.label, disabled: r.disabledReason !== undefined, title: r.disabledReason }))
  // The configured source stays visible even when it is not offered any more (an input of another device, a removed bus).
  if (value && !options.some((o) => o.value === current)) options.unshift({ value: current, label: section ? recordSourceLabel(section, value) : 'Current source', disabled: true, title: 'Not available now' })
  if (!value) options.unshift({ value: '', label: '—', disabled: true, title: undefined })
  return (
    <Select
      label="Source"
      className="rec-source"
      testId="rec-source"
      value={current}
      options={options}
      disabled={disabled || rows.length === 0}
      title={targetId ? `What ${targetName} records` : 'What this strip records (the first take adds its audio track)'}
      onChange={(key) => {
        const row = rows.find((r) => recordSourceKey(r.source) === key)
        if (row && row.disabledReason === undefined) onChange(row.source)
      }}
    />
  )
}
