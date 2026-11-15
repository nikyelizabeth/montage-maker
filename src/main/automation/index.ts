/**
 * Electron wiring for local automation (FEATURE-automation-api-phase1). Off by default: it starts only when the switch says so
 * (today the test-hook env `MM_AUTOMATION=1` with isolated data; the Preferences toggle is a follow-up) and never in a packaged
 * build unless that switch is wired to the user's setting. The editor window runs commands through the same `menu:command`
 * channel the macOS menu uses, so the renderer's own handler, state checks and undo path apply.
 */
import { app, type BrowserWindow } from 'electron'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { MENU_COMMAND_CHANNEL } from '../appMenu'
import { isCommandId, type CommandContext } from '../../shared/commands'
import { testHooksOn } from '../../shared/testHooks'
import { sendToEditor } from './handler'
import { startAutomationServer, type RunningServer } from './server'

export interface AutomationWiring {
  editor: () => BrowserWindow | null
  isLocked: () => boolean
  inDecoy: () => boolean
  protectedVisible: () => boolean
  context: () => Partial<CommandContext>
}

/** The switch. Test hooks only for now: unpackaged, MM_TEST_HOOKS=1, isolated MONTAGE_USER_DATA, MM_AUTOMATION=1. */
export function automationEnabled(env: Record<string, string | undefined>, isPackaged: boolean): boolean {
  return testHooksOn(env, isPackaged) && env['MM_AUTOMATION'] === '1'
}

let running: RunningServer | null = null

export async function startAutomation(w: AutomationWiring): Promise<void> {
  if (running || !automationEnabled(process.env, app.isPackaged)) return
  running = await startAutomationServer({
    dir: join(app.getPath('userData'), 'automation'),
    deps: {
      enabled: () => automationEnabled(process.env, app.isPackaged),
      locked: w.isLocked,
      decoy: w.inDecoy,
      protectedVisible: w.protectedVisible,
      context: w.context,
      now: () => Date.now(),
      // Editor window only, not broadcast: pop-outs and the browser window never receive an automation command.
      dispatch: (id) => sendToEditor(w.editor(), MENU_COMMAND_CHANNEL, id, isCommandId),
      screenshot: async () => {
        const win = w.editor()
        if (!win || win.isDestroyed()) return null
        // capturePage works for hidden/background windows; it never focuses or moves the window.
        return (await win.webContents.capturePage()).toPNG().toString('base64')
      },
      facts: () => ({ version: app.getVersion(), focused: w.editor()?.isFocused() ?? false })
    }
  })
  const sessionFile = running.sessionFile
  app.on('before-quit', () => void stopAutomation())
  // The token file must not outlive the app, whichever way it exits.
  app.on('will-quit', () => rmSync(sessionFile, { force: true }))
  process.once('exit', () => rmSync(sessionFile, { force: true }))
}

export async function stopAutomation(): Promise<void> {
  const r = running
  running = null
  await r?.close()
}
