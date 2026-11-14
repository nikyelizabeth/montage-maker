import { useState } from 'react'
import type { LockMode, SecurityState } from '../../../shared/types'
import { Button } from '../ui'
import { Icon } from './icons'
import { SecretPad, type SecretReply } from './SecretPad'

/**
 * First step of the Security dialog when a PIN/password is set: the standard unlock card only
 * (SecretPad). No tab bar or tab content is shown behind it. The parent supplies the existing
 * unlockSettings submit path so this file does not call IPC itself. PIN auto-unlock and ✓ come
 * from SecretPad; wrong tries are counted by main.
 */
export function SecurityReauthGate({
  state,
  submit
}: {
  state: SecurityState
  /** One try = one call to the existing Security unlockSettings path (parent wires it). */
  submit: (secret: Uint8Array) => Promise<SecretReply>
}): React.JSX.Element {
  const masterOnly = state.policy.requireMasterForSettings && state.hasMaster
  // Primary method per settings; optional "Use password instead" when a PIN profile also has a master password.
  const [usePassword, setUsePassword] = useState(masterOnly || state.mode === 'password')
  const padMode: LockMode = masterOnly || usePassword || state.mode === 'password' ? 'password' : 'pin'
  const canSwitch = state.mode === 'pin' && state.hasMaster && !masterOnly

  const title = masterOnly
    ? 'Enter your master password'
    : padMode === 'pin'
      ? 'Enter your PIN'
      : 'Enter your password'

  return (
    <div className="security-reauth" data-testid="security-reauth">
      <div className="lock-box login-card">
        <div className="login-card-head">
          <span className="login-card-title">
            <span aria-hidden="true" className="login-lock-icon">
              <Icon name="lock" size={18} />
            </span>{' '}
            Unlock Security
          </span>
        </div>
        <p className="muted small security-reauth-ask">{title} to view or change these settings.</p>
        <SecretPad
          mode={padMode}
          security={state}
          submit={submit}
          idBase="security-reauth-secret"
          unlockLabel="Unlock settings"
        />
        {canSwitch && (
          <div className="security-reauth-alt">
            {usePassword ? (
              <Button className="link" title="Go back to the PIN keypad" onClick={() => setUsePassword(false)}>
                Use PIN instead
              </Button>
            ) : (
              <Button className="link" title="Type your master password instead of the PIN" onClick={() => setUsePassword(true)}>
                Use password instead
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
