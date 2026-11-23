import { useState } from 'react'
import { Button, Checkbox, Notice, Section, Select, TextField } from '../../ui'
import type { LiveScene, LiveSource } from '../../../../shared/live/scene'
import {
  removeSwitchRule, upsertSwitchRule,
  type LiveSwitchConfig, type LiveSwitchRule, type LiveSwitchRuleKind
} from '../../../../shared/live/switchRules'

/**
 * Auto scene switching rules (LV-8). Dark behind `liveStudio`. Controlled: the parent owns the config, the undo stack
 * (`onChange` receives the next config; the parent pushes the previous one) and the evaluator loop. Manual cut/Take
 * disarms automation; "Re-arm" is the only way back. This panel never starts Go Live or any network.
 * When `locked` (privacy curtain), Re-arm is disabled and the panel matches the evaluator's refuse.
 */
interface Props {
  cfg: LiveSwitchConfig
  scenes: LiveScene[]
  sources: LiveSource[]
  armed: boolean
  /** Privacy curtain / locked session — automation refuses; surface that honestly. */
  locked?: boolean
  onChange: (next: LiveSwitchConfig) => void
  onRearm: () => void
  onDisarm: () => void
  onUndo?: () => void
}

const KINDS: { value: LiveSwitchRuleKind; label: string; disabled?: boolean; title?: string }[] = [
  { value: 'speaker', label: 'Active speaker (level)' },
  // No OS focus reader in this build — keep existing `app` rules loadable, but do not offer new ones.
  { value: 'app', label: 'Focused app / window (coming later)', disabled: true, title: 'Focus reading is not available in this build' },
  { value: 'timer', label: 'Timer' },
  { value: 'idle', label: 'Idle' }
]

export function SwitchRulesPanel({ cfg, scenes, sources, armed, locked = false, onChange, onRearm, onDisarm, onUndo }: Props): React.JSX.Element {
  const [kind, setKind] = useState<LiveSwitchRuleKind>('speaker')
  const [sceneId, setSceneId] = useState(scenes[0]?.id ?? '')
  const [sourceId, setSourceId] = useState(sources[0]?.id ?? '')
  const [text, setText] = useState('')
  const [seconds, setSeconds] = useState('30')
  const audio = sources.filter((s) => s.kind === 'camera' || s.kind === 'display' || s.kind === 'window')

  const add = (): void => {
    if (!sceneId || kind === 'app') return
    const base: LiveSwitchRule = {
      id: `sw-${Date.now().toString(36)}`, kind, enabled: true,
      priority: (cfg.rules.reduce((m, r) => Math.max(m, r.priority), 0) || 0) + 10,
      sceneId, holdMs: 500
    }
    if (kind === 'speaker') Object.assign(base, { sourceId: sourceId || audio[0]?.id, thresholdDb: -40 })
    if (kind === 'timer' || kind === 'idle') base.seconds = Number(seconds)
    onChange(upsertSwitchRule(cfg, base))
  }

  const sceneName = (id: string): string => scenes.find((s) => s.id === id)?.name ?? id
  const setKindSafe = (v: string): void => {
    if (v === 'app') return
    setKind(v as LiveSwitchRuleKind)
  }

  return (
    <Section title="Auto switching">
      <div data-testid="live-switch-panel" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2, 8px)' }}>
        {locked ? (
          <Notice testId="live-switch-locked">Automation paused - privacy curtain is on</Notice>
        ) : (
          <Notice>{armed ? 'Automation is armed. A manual cut turns it off.' : 'Automation is off (manual control).'}</Notice>
        )}
        <div style={{ display: 'flex', gap: 'var(--space-2, 8px)' }}>
          <Button data-testid="live-switch-rearm" disabled={armed || locked || cfg.rules.length === 0} onClick={onRearm}>Re-arm</Button>
          <Button data-testid="live-switch-disarm" disabled={!armed} onClick={onDisarm}>Turn off</Button>
          {onUndo ? <Button data-testid="live-switch-undo" onClick={onUndo}>Undo</Button> : null}
        </div>
        <Select label="When" value={kind} testId="live-switch-kind" onChange={setKindSafe} options={KINDS} />
        {kind === 'speaker' ? (
          <Select label="Source" value={sourceId} testId="live-switch-source" onChange={setSourceId}
            options={audio.map((s) => ({ value: s.id, label: s.label }))} />
        ) : null}
        {kind === 'timer' || kind === 'idle' ? (
          <TextField label="Seconds" value={seconds} onChange={setSeconds} data-testid="live-switch-seconds" />
        ) : null}
        <Select label="Switch to" value={sceneId} testId="live-switch-scene" onChange={setSceneId}
          options={scenes.map((s) => ({ value: s.id, label: s.name }))} />
        <Button kind="primary" data-testid="live-switch-add" onClick={add}>Add rule</Button>
        {cfg.rules.length === 0 ? <span className="ui-hint">No rules yet.</span> : (
          <ul data-testid="live-switch-list" style={{ margin: 0, paddingLeft: 18 }}>
            {cfg.rules.slice().sort((a, b) => a.priority - b.priority).map((r) => (
              <li key={r.id} data-testid={`live-switch-row-${r.id}`}>
                <Checkbox label={`${r.priority}: ${r.kind} → ${sceneName(r.sceneId)}`} checked={r.enabled}
                  onChange={(v) => onChange(upsertSwitchRule(cfg, { ...r, enabled: v }))} testId={`live-switch-on-${r.id}`} />
                <Button data-testid={`live-switch-remove-${r.id}`} onClick={() => onChange(removeSwitchRule(cfg, r.id))}>Remove</Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Section>
  )
}
