import { useEffect, useRef, useState } from 'react'
import { Dialog } from '../ui/Dialog'
import { BrandLockup } from './BrandMark'
import { BLOCKER_TEXT, SAVE_DIALOG, discardDialogKey, saveDialogKey, saveMethod, savePlan, type InstallBlocker } from '../../../shared/updates'

/** What the flow needs to know about the open project, read fresh each time (the user may edit while it runs). */
export interface ProjectInfo {
  unsaved: boolean
  filePath: string | null
  readOnly: boolean
  media: number
  audio: number
}

export interface SaveOutcome {
  ok: boolean
  /** The file written (Save As may have chosen a new one). */
  file?: string
  /** Why it failed; absent when the user cancelled the Save As dialog. */
  message?: string
}

interface Props {
  info: () => ProjectInfo
  /** The app's one save implementation (protection and authentication are kept by it). */
  save: (how: 'save' | 'saveAs') => Promise<SaveOutcome>
  onClose: () => void
}

type Phase =
  | { kind: 'start' }
  | { kind: 'ask' }
  | { kind: 'discard' }
  | { kind: 'working'; text: string }
  | { kind: 'failed'; text: string }
  | { kind: 'blocked'; blockers: InstallBlocker[] }
  | { kind: 'others'; count: number }
  | { kind: 'restarting' }

/**
 * Restart & Install Now (requirements §4–§6): asks to save when the project has unsaved changes, saves through the
 * existing save path, verifies the file, lets the main process recheck every blocker, and only then restarts.
 * Nothing here discards work unless the user passes the second confirmation behind "Update Without Saving…".
 */
export function InstallUpdateFlow({ info, save, onClose }: Props): React.JSX.Element {
  const [phase, setPhase] = useState<Phase>({ kind: 'start' })
  const started = useRef(false)

  // Set only by the second confirmation behind "Update Without Saving…" (kept for the "other windows" step that may follow).
  const discarding = useRef(false)

  const tryInstall = async (confirmOthers = false): Promise<void> => {
    setPhase({ kind: 'working', text: 'Checking that it is safe to restart…' })
    try {
      // Read again now: a save can take a while and the project may have been edited meanwhile.
      // The main process still refuses for jobs, the Library and other profiles' unsaved work.
      const r = await window.api.updates.install(discarding.current ? false : info().unsaved, confirmOthers)
      if (r.ok) setPhase({ kind: 'restarting' })
      else if (r.blockers.length) setPhase({ kind: 'blocked', blockers: r.blockers })
      else if (r.others && r.others.count > 0) setPhase({ kind: 'others', count: r.others.count })
      else setPhase({ kind: 'failed', text: 'The update is not ready to install. Nothing was changed.' })
    } catch (err) {
      setPhase({ kind: 'failed', text: (err as Error).message })
    }
  }

  const saveThenInstall = async (how: 'save' | 'saveAs'): Promise<void> => {
    setPhase({ kind: 'working', text: how === 'save' ? 'Saving your project…' : 'Choose where to save your project…' })
    const res = await save(how)
    if (!res.ok || !res.file) {
      setPhase({
        kind: 'failed',
        text: res.message ? `Your project could not be saved: ${res.message}` : 'The save was cancelled. Nothing was changed.'
      })
      return
    }
    setPhase({ kind: 'working', text: 'Checking the saved file…' })
    const p = info()
    const verified = await window.api.updates.verifySaved(res.file, p.media, p.audio).catch(() => false)
    if (!verified) {
      setPhase({ kind: 'failed', text: 'The saved file could not be read back, so the update was not started. Your project is still open.' })
      return
    }
    await tryInstall()
  }

  useEffect(() => {
    if (started.current) return
    started.current = true
    void (async () => {
      const p = info()
      const auto = (await window.api.updates.get().catch(() => null))?.settings.autoSave === true
      const plan = savePlan(p.unsaved, auto)
      if (plan === 'none') await tryInstall()
      else if (plan === 'auto') await saveThenInstall(saveMethod(p.filePath, p.readOnly))
      else setPhase({ kind: 'ask' })
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The safe button holds the keyboard focus in every step, even if something else grabbed it while the dialog opened.
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const t = window.setTimeout(() => root.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus(), 50)
    return () => window.clearTimeout(t)
  }, [phase.kind])

  const how = (): 'save' | 'saveAs' => {
    const p = info()
    return saveMethod(p.filePath, p.readOnly)
  }

  const modal = (title: string, body: React.ReactNode, actions: React.ReactNode, onKey?: (e: React.KeyboardEvent) => void): React.JSX.Element => (
    // Escape and Enter stay with the flow's own handlers (they differ per step), so the shared Dialog is not dismissible here.
    // Enter on a non-button is handled by Dialog (clicks the primary); the flow's handler skips keys Dialog already handled.
    <div
      data-testid="install-flow"
      ref={root}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.defaultPrevented) return
        onKey?.(e)
      }}
    >
      <Dialog title={title} size="S" dismissible={false} onClose={onClose} actions={actions}>
        <div className="updates-brand"><BrandLockup size={28} /></div>
        <div id="install-body">{body}</div>
      </Dialog>
    </div>
  )

  switch (phase.kind) {
    case 'start':
    case 'working':
      return modal('Updating Montage Mirage', <p className="muted" role="status">{phase.kind === 'working' ? phase.text : 'Checking…'}</p>, null)
    case 'restarting':
      return modal('Restarting…', <p className="muted" role="status">Montage Mirage is closing to install the update. Your projects, Library and settings are kept.</p>, null)
    case 'ask':
      return modal(
        SAVE_DIALOG.title,
        <p>{SAVE_DIALOG.text}</p>,
        <>
          <button className="primary" autoFocus data-autofocus data-testid="install-save" onClick={() => void saveThenInstall(how())}>
            {SAVE_DIALOG.save}
          </button>
          <button data-testid="install-cancel" onClick={onClose}>
            {SAVE_DIALOG.cancel}
          </button>
          <button data-testid="install-saveas" onClick={() => void saveThenInstall('saveAs')}>
            {SAVE_DIALOG.saveAs}
          </button>
          <button className="link-button" data-testid="install-discard" style={{ marginLeft: 'auto', fontSize: '0.85em', opacity: 0.8 }} onClick={() => setPhase({ kind: 'discard' })}>
            {SAVE_DIALOG.discard}
          </button>
        </>,
        (e) => {
          const a = saveDialogKey(e.key)
          if (a === 'cancel') onClose()
          // Enter on a focused button does that button's own action; Enter anywhere else is the safe primary.
          else if (a === 'save' && !(e.target instanceof HTMLButtonElement)) void saveThenInstall(how())
        }
      )
    case 'discard':
      return modal(
        SAVE_DIALOG.discardTitle,
        <p>{SAVE_DIALOG.discardText}</p>,
        <>
          <button className="primary" autoFocus data-autofocus data-testid="discard-back" onClick={() => setPhase({ kind: 'ask' })}>
            {SAVE_DIALOG.discardBack}
          </button>
          <button className="danger" data-testid="discard-confirm" onClick={() => {
              discarding.current = true
              void tryInstall()
            }}>
            {SAVE_DIALOG.discardConfirm}
          </button>
        </>,
        (e) => {
          if (discardDialogKey(e.key) === 'back' && !(e.target instanceof HTMLButtonElement && e.key === 'Enter')) setPhase({ kind: 'ask' })
        }
      )
    case 'failed':
      return modal(
        'The update was not started',
        <p role="alert">{phase.text}</p>,
        <button className="primary" autoFocus data-autofocus onClick={onClose}>
          OK
        </button>,
        (e) => e.key === 'Escape' && onClose()
      )
    case 'blocked':
      return modal(
        'Not restarting yet',
        <>
          <p>The update is downloaded and will wait. You can install it later from About and updates, or when you close Montage Mirage.</p>
          <ul data-testid="install-blockers">
            {phase.blockers.map((b) => (
              <li key={b}>{BLOCKER_TEXT[b]}</li>
            ))}
          </ul>
        </>,
        <>
          <button className="primary" autoFocus data-autofocus onClick={onClose}>
            Install Later
          </button>
        </>,
        (e) => e.key === 'Escape' && onClose()
      )
    case 'others':
      return modal(
        'Other Montage Mirage windows will close',
        <p>
          {phase.count === 1 ? 'One other profile is' : `${phase.count} other profiles are`} open. None has unsaved changes or running jobs. Installing closes {phase.count === 1 ? 'it' : 'them'} too.
        </p>,
        <>
          <button className="primary" autoFocus data-autofocus onClick={() => void tryInstall(true)}>
            Restart & Install Now
          </button>
          <button onClick={onClose}>Cancel</button>
        </>,
        (e) => e.key === 'Escape' && onClose()
      )
  }
}
