import { useEffect, useState } from 'react'
import { Switch } from '../ui'
import { LABS_FLAGS, type LabsFlag } from '../../../shared/flags'
import { setUpdateSettings, useLabsVisible, useUpdatesView } from '../store/updates'

const LABS_LOCAL_KEY = 'montage.labs.flags'
const ISOLATED_ID = 'labs.isolatedDevProfile'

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

/** Labs flag values for other Settings panes (default off). Isolated-dev is Updates prefs, not local. */
export function labsFlagEnabled(id: string): boolean {
  if (id === ISOLATED_ID) return false
  return readLocalFlags()[id] === true
}

/**
 * Preferences → Labs (private-dev / unfinished work).
 * Visibility from updates store (`labsVisible`); `labs.isolatedDevProfile` writes Updates prefs via store;
 * other flags stay localStorage default off. Zero `window.api` in this view.
 */
export function LabsSettingsSection(): React.JSX.Element | null {
  const visible = useLabsVisible()
  const updates = useUpdatesView()
  const [local, setLocal] = useState<LabsLocal>(() => readLocalFlags())

  useEffect(() => {
    const onLabs = (): void => setLocal(readLocalFlags())
    window.addEventListener('montage-labs-changed', onLabs)
    return () => window.removeEventListener('montage-labs-changed', onLabs)
  }, [])

  if (!visible) return null

  return (
    <div data-testid="labs-settings">
      <h3>Labs</h3>
      <p className="hint">Experimental options for private development builds. Everything here defaults off.</p>
      <ul className="labs-list">
        {LABS_FLAGS.map((f) => {
          const isolated = f.id === ISOLATED_ID
          const checked = isolated ? updates?.settings.isolatedDevProfile === true : local[f.id] === true
          return (
            <LabsRow
              key={f.id}
              flag={f}
              checked={checked}
              onChange={(on) => {
                if (isolated) {
                  void setUpdateSettings({ isolatedDevProfile: on })
                  return
                }
                writeLocalFlag(f.id, on)
                setLocal(readLocalFlags())
              }}
            />
          )
        })}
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
