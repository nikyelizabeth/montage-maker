/**
 * FIX-test-dialogs-never-on-owner-screen: under test hooks native dialogs are auto-answered, never shown.
 * Only installed when testWindowMode() is non-null (see installTestWindowBehaviour); production is untouched.
 */
export interface DialogLike {
  showMessageBox: (...args: unknown[]) => Promise<unknown>
  showMessageBoxSync: (...args: unknown[]) => unknown
  showErrorBox: (...args: unknown[]) => void
  showOpenDialog: (...args: unknown[]) => Promise<unknown>
  showSaveDialog: (...args: unknown[]) => Promise<unknown>
}

type MessageBoxOptionsLike = { title?: string; message?: string; cancelId?: number; defaultId?: number }

/** The options object is the first or second argument (second when a parent window is given). */
function optionsOf(args: unknown[]): MessageBoxOptionsLike {
  const last = args.length > 1 ? args[1] : args[0]
  return last && typeof last === 'object' ? (last as MessageBoxOptionsLike) : {}
}

/** Cancel button when set, else the default button, else the first. */
function answerIndex(o: MessageBoxOptionsLike): number {
  return typeof o.cancelId === 'number' ? o.cancelId : typeof o.defaultId === 'number' ? o.defaultId : 0
}

/** Replaces the dialog functions in place; `log` receives `testDialog:<title>`. Open/save dialogs answer "canceled". */
export function stubDialogsForTests(dialog: DialogLike, log: (line: string) => void): void {
  const name = (o: MessageBoxOptionsLike): string => o.title ?? o.message ?? ''
  dialog.showMessageBox = async (...args: unknown[]) => {
    const o = optionsOf(args)
    log(`testDialog:${name(o)}`)
    return { response: answerIndex(o), checkboxChecked: false }
  }
  dialog.showMessageBoxSync = (...args: unknown[]) => {
    const o = optionsOf(args)
    log(`testDialog:${name(o)}`)
    return answerIndex(o)
  }
  dialog.showErrorBox = (title: unknown) => {
    log(`testDialog:${String(title)}`)
  }
  // Test hooks that answer a picker themselves do so before reaching here; anything else is cancelled, never shown.
  dialog.showOpenDialog = async (...args: unknown[]) => {
    log(`testDialog:${name(optionsOf(args))}`)
    return { canceled: true, filePaths: [] }
  }
  dialog.showSaveDialog = async (...args: unknown[]) => {
    log(`testDialog:${name(optionsOf(args))}`)
    return { canceled: true, filePath: '' }
  }
}
