// Sign-out policy (plan 4.1). Pure: what the dialog offers and what each choice does.
//  - nothing running: sign out at once, no question;
//  - unprotected jobs: the user chooses; keeping them running is the default;
//  - protected jobs (they need keys in memory and decrypted staging files): the default is pause and lock, and
//    keeping them running is allowed only after the warning below has been shown.
export type RunningWork = 'none' | 'unprotected' | 'protected'
export type SignOutChoice = 'keep' | 'pause'

export interface SignOutOffer {
  /** Show the keep/pause question at all. */
  ask: boolean
  /** Preselected answer. */
  defaultChoice: SignOutChoice
  /** Keeping the work running needs an explicit warning (names the exposure) before it is accepted. */
  warnKeep: boolean
}

export function signOutOffer(work: RunningWork): SignOutOffer {
  if (work === 'none') return { ask: false, defaultChoice: 'pause', warnKeep: false }
  if (work === 'unprotected') return { ask: true, defaultChoice: 'keep', warnKeep: false }
  return { ask: true, defaultChoice: 'pause', warnKeep: true }
}

export interface SignOutAction {
  /** The process stays alive without a window until its queue is done. */
  linger: boolean
  /** Keys zeroed, staging deleted, jobs stopped and saved (the ordinary shutdown). */
  pauseAndLock: boolean
}

/**
 * `acknowledged` is true only once the user has seen and accepted the protected-work warning. A "keep" for protected
 * work without it falls back to pause and lock, so a stray call can never leave keys in memory.
 */
export function signOutAction(work: RunningWork, choice: SignOutChoice, acknowledged: boolean): SignOutAction {
  if (work === 'none') return { linger: false, pauseAndLock: true }
  if (choice === 'pause') return { linger: false, pauseAndLock: true }
  if (work === 'protected' && !acknowledged) return { linger: false, pauseAndLock: true }
  return { linger: true, pauseAndLock: false }
}

export const KEEP_PROTECTED_WARNING =
  'Keeping protected work running leaves your protection key in memory and decrypted working copies on disk until the work is finished. Anyone using this Windows account could reach them meanwhile.'
