/**
 * Note repeat and 16 levels (1.6.14). Labs-gated panel for pads/keys.
 * Settings are session-local (one change = remembered; no project undo).
 * Scheduling is control-plane only (host timers → NoteSink).
 */
import {
  NOTE_REPEAT_PAD_COUNT,
  NOTE_REPEAT_RATES,
  type SixteenLevelsMode
} from '../../../../shared/music/noteRepeat'
import { PAD_BASE_PITCH } from '../../../../shared/music/keyboardModes'
import { Button } from '../../ui/Button'
import { Select, TextField } from '../../ui/Fields'
import { Switch } from '../../ui/Toggle'
import { InspectorGroup } from '../InspectorGroup'
import {
  mapPadThroughLevels,
  setNoteRepeatSettings,
  sixteenLevelsPads,
  useNoteRepeatSettings
} from '../../store/noteRepeat'

export function NoteRepeatControls(): React.JSX.Element {
  const s = useNoteRepeatSettings()
  const pads = sixteenLevelsPads(PAD_BASE_PITCH, s.levels, s.fixedVelocity)

  return (
    <InspectorGroup title="Note repeat" hint="Repeat held pads/keys; optional 16 levels" openFor={['keys']}>
      <div className="inspector-fields" data-testid="note-repeat">
        <Switch
          label="Note repeat"
          checked={s.enabled}
          testId="note-repeat-enabled"
          title="While a pad or key is held, retrigger at the chosen rate"
          onChange={(on) => setNoteRepeatSettings({ ...s, enabled: on })}
        />
        <Select
          label="Rate"
          value={s.rate}
          testId="note-repeat-rate"
          disabled={!s.enabled}
          onChange={(v) => setNoteRepeatSettings({ ...s, rate: v as (typeof NOTE_REPEAT_RATES)[number] })}
          options={NOTE_REPEAT_RATES.map((r) => ({ value: r, label: r }))}
        />
        <TextField
          label="Swing (%)"
          type="number"
          min={0}
          max={100}
          step={1}
          data-testid="note-repeat-swing"
          disabled={!s.enabled}
          value={String(s.swing)}
          onChange={(t) => {
            const v = Number(t)
            if (t.trim() === '' || !Number.isFinite(v)) return
            setNoteRepeatSettings({ ...s, swing: v })
          }}
        />
        <TextField
          label="Gate (%)"
          type="number"
          min={1}
          max={100}
          step={1}
          data-testid="note-repeat-gate"
          disabled={!s.enabled}
          value={String(s.gate)}
          onChange={(t) => {
            const v = Number(t)
            if (t.trim() === '' || !Number.isFinite(v)) return
            setNoteRepeatSettings({ ...s, gate: v })
          }}
        />
        <Switch
          label="Velocity follow"
          checked={s.velocityFollow}
          testId="note-repeat-velocity-follow"
          disabled={!s.enabled}
          title="Use the held pad velocity for each repeat"
          onChange={(on) => setNoteRepeatSettings({ ...s, velocityFollow: on })}
        />
        <TextField
          label="Fixed velocity"
          type="number"
          min={1}
          max={127}
          step={1}
          data-testid="note-repeat-fixed-velocity"
          disabled={!s.enabled || s.velocityFollow}
          value={String(s.fixedVelocity)}
          onChange={(t) => {
            const v = Math.floor(Number(t))
            if (t.trim() === '' || !Number.isFinite(v)) return
            setNoteRepeatSettings({ ...s, fixedVelocity: v })
          }}
        />
        <Select
          label="16 levels"
          value={s.levels}
          testId="note-repeat-levels"
          onChange={(v) => setNoteRepeatSettings({ ...s, levels: v as SixteenLevelsMode })}
          options={[
            { value: 'off', label: 'Off' },
            { value: 'velocity', label: 'Velocity' },
            { value: 'pitch', label: 'Pitch' },
            { value: 'filter', label: 'Filter' }
          ]}
        />
        {s.levels !== 'off' && (
          <div className="note-repeat-pads" data-testid="note-repeat-pads" role="list" aria-label="16 levels pads">
            {pads.map((p) => {
              const mapped = mapPadThroughLevels(p.index, PAD_BASE_PITCH, s)
              return (
                <Button
                  key={p.index}
                  role="listitem"
                  className="note-repeat-pad"
                  data-testid={`note-repeat-pad-${p.index}`}
                  title={`Pad ${p.index + 1}: pitch ${mapped.pitch}, velocity ${mapped.velocity}${
                    s.levels === 'filter' ? `, filter ${mapped.filter.toFixed(2)}` : ''
                  }`}
                >
                  {p.index + 1}
                </Button>
              )
            })}
            <span className="small muted">
              {NOTE_REPEAT_PAD_COUNT} pads · {s.levels}
            </span>
          </div>
        )}
      </div>
    </InspectorGroup>
  )
}
