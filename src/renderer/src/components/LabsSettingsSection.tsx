import { useEffect, useState } from 'react'
import { Switch } from '../ui'
import { LABS_FLAGS, type LabsFlag } from '../../../shared/flags'

const LABS_LOCAL_KEY = 'montage.labs.flags'

type LabsLocal = Record<string, boolean>

function readLocalFlags(): LabsLocal {
  try {
    const raw = localStorage.getItem(LABS_LOCAL_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return {}
    const out: LabsLocal = {}
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'boolean') out[k] = v
    }
    return out
  } catch {
    return {}
  }
}

function writeLocalFlag(id: string, on: boolean): void {
  const next = { ...readLocalFlags(), [id]: on }
  localStorage.setItem(LABS_LOCAL_KEY, JSON.stringify(next))
  window.dispatchEvent(new CustomEvent('montage-labs-changed', { detail: next }))
}

/** Labs flag values for other Settings panes (default off). */
export function labsFlagEnabled(id: string): boolean {
  return readLocalFlags()[id] === true
}

/**
 * Preferences → Labs (private-dev / unfinished work).
 * Switches default off and persist in local prefs (no view→IPC; UI layer ratchet).
 * Milestone packaged hide (`labsVisible`) + sync of `labs.isolatedDevProfile` to Updates
 * prefs need a model/store module (outside this task Owns) — follow-up.
 */
export function LabsSettingsSection(): React.JSX.Element {
  const [local, setLocal] = useState<LabsLocal>(() => readLocalFlags())

  useEffect(() => {
    const onLabs = (): void => setLocal(readLocalFlags())
    window.addEventListener('montage-labs-changed', onLabs)
    return () => window.removeEventListener('montage-labs-changed', onLabs)
  }, [])

  return (
    <div data-testid="labs-settings">
      <h3>Labs</h3>
      <p className="hint">Experimental options for private development builds. Everything here defaults off.</p>
      <ul className="labs-list">
        {LABS_FLAGS.map((f) => (
          <LabsRow
            key={f.id}
            flag={f}
            checked={local[f.id] === true}
            onChange={(on) => {
              writeLocalFlag(f.id, on)
              setLocal(readLocalFlags())
            }}
          />
        ))}
      </ul>
    </div>
  )
}

function LabsRow({
  flag,
  checked,
  onChange
}: {
  flag: LabsFlag
  checked: boolean
  onChange: (on: boolean) => void
}): React.JSX.Element {
  return (
    <li data-testid={`labs-flag-${flag.id}`}>
      <Switch
        className="field"
        label={`${flag.name} (risk: ${flag.risk})`}
        checked={checked}
        title={`${flag.description} Default: off.`}
        onChange={onChange}
      />
      <p className="hint">{flag.description}</p>
    </li>
  )
}
