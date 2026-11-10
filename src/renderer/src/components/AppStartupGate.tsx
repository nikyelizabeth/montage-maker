import { HomePage, NamePrompt } from './HomePage'
import { LockScreen } from './LockScreen'
import type { SecurityState } from '../../../shared/types'
import type { AppGate } from '../store/appGate'
import { guestFromLockError } from '../store/profileGate'

export function AppStartupGate({
  gate,
  displayName,
  security,
  hasLock,
  autoOpen,
  onOpenHome,
  onAutoOpen,
  addMode,
  guestOn,
  onHome,
  onSaveName,
  wantAdd,
  onLeaveHome
}: {
  gate: AppGate
  displayName: string
  security: SecurityState
  hasLock: boolean
  autoOpen: boolean
  onOpenHome: () => void
  onAutoOpen: (on: boolean) => void
  addMode: string | null
  guestOn: boolean
  onHome: () => void
  onSaveName: (name: string) => Promise<string | null>
  wantAdd: { current: boolean }
  onLeaveHome: () => void
}): React.JSX.Element | null {
  if (gate === 'home') {
    return (
      <HomePage
        name={displayName}
        hasLock={hasLock}
        autoOpen={autoOpen}
        onOpen={onOpenHome}
        onAutoOpen={(on) => void onAutoOpen(on)}
        addMode={addMode}
        onGuest={guestOn ? guestFromLockError : undefined}
        onAddAccount={() => {
          wantAdd.current = true
          onLeaveHome()
        }}
      />
    )
  }
  if (gate === 'unlock') return <LockScreen state={security} name={displayName} onHome={onHome} />
  if (gate === 'name') return <NamePrompt onSave={(name) => onSaveName(name)} />
  if (gate === 'wait') return <div className="lock-screen" />
  return null
}
