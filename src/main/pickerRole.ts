// The picker process (`--mm-picker`, or a start with a registry present): reads the registry, lets the user choose a
// listed profile in a plain script-free window (pickerPage.ts), launches or reaches the profile's process and exits.
// The profile's own process shows its lock screen. The picker never asks for or sends a secret.
import { app, BrowserWindow, dialog } from 'electron'
import { spawn } from 'node:child_process'
import { isAlive, ask } from './ipcLock'
import { chooseStart, encodeOpenLine, launchProfile, pickerArgs, readPickerPrefs, sendHandoff, writePickerPrefs, type LaunchDeps, type LaunchResult } from './launcher'
import { MAX_SHOWN, parsePickerUrl, pickerHtml, userFormHtml, type PickerAction } from './pickerPage'
import { ProfileRegistry } from './profileRegistry'
import { DEFAULT_PROCESS_CAP } from './runRegistry'
import { signInByName } from './usernameSignIn'
import { listedNow } from '../shared/privacy'
import type { VisibleEntry } from '../shared/profiles'

export interface PickerEnv {
  root: string
  prefsDir: string
  /** Guard pipe name of a profile's data folder (scope included). */
  guard(id: string): string
  liveProfiles(): Promise<number>
  projectPath: string | null
}

/** Executable and fixed arguments to start another copy of this app (unpackaged dev runs need the app path first). */
const selfCommand = (): { cmd: string; pre: string[] } => ({ cmd: process.execPath, pre: app.isPackaged ? [] : [app.getAppPath()] })

export function spawnSelf(args: string[]): void {
  const { cmd, pre } = selfCommand()
  // No secrets exist in `args` (launcher.profileArgs); the environment is inherited unchanged.
  spawn(cmd, [...pre, ...args], { detached: true, stdio: 'ignore' }).unref()
}

/** Sign-out in a profile process: start a picker (the profile process then exits or lingers on its own). */
export const startPickerProcess = (projectPath: string | null = null): void => spawnSelf(pickerArgs(projectPath))

function deps(env: PickerEnv): LaunchDeps {
  return {
    isRunning: (id) => isAlive(env.guard(id)),
    liveCount: env.liveProfiles,
    cap: DEFAULT_PROCESS_CAP,
    deliverToRunning: async (id, project) => (await ask(env.guard(id), encodeOpenLine(project))) === 'ok',
    spawn: spawnSelf,
    send: (name, msg) => sendHandoff(name, msg)
  }
}

const say = (result: LaunchResult): string | null =>
  result === 'cap' ? `Montage Maker is already running ${DEFAULT_PROCESS_CAP} profiles. Close one first, then choose this profile again.` : result === 'failed' ? 'The profile could not be started.' : null

async function open(env: PickerEnv, e: { id: string; location?: string }): Promise<void> {
  const r = await launchProfile(deps(env), { id: e.id, location: e.location }, env.projectPath)
  const msg = say(r)
  if (msg) await dialog.showMessageBox({ type: 'warning', message: msg, buttons: ['OK'] })
}

/** The picker window: resolves with the user's choice, or null when it is closed. It holds no script; the username form is a plain GET form read in will-navigate. */
function chooseInWindow(shown: readonly VisibleEntry[], offerAuto: boolean, onUser: (u: string, p: string) => Promise<string | null>): Promise<PickerAction> {
  return new Promise((resolve) => {
    const w = new BrowserWindow({
      width: 820,
      height: 480,
      title: 'Montage Maker',
      autoHideMenuBar: true,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false }
    })
    let answer: PickerAction = null
    w.removeMenu()
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    const show = (html: string): void => void w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
    let busy = false
    w.webContents.on('will-navigate', (e, url) => {
      e.preventDefault()
      const a = parsePickerUrl(url, shown.length)
      if (!a) return
      if (a.kind === 'form') return show(userFormHtml(null))
      if (a.kind === 'back') return show(pickerHtml(shown, { offerAuto }))
      if (a.kind === 'user') {
        if (busy) return
        busy = true
        void onUser(a.username, a.password).then((err) => {
          busy = false
          if (w.isDestroyed()) return
          if (err === null) {
            answer = { kind: 'user', username: '', password: '' }
            w.close()
          } else show(userFormHtml(err))
        })
        return
      }
      answer = a
      w.close()
    })
    w.on('closed', () => resolve(answer))
    show(pickerHtml(shown, { offerAuto }))
  })
}

/** Runs the picker role to completion and exits the app. */
export async function runPicker(env: PickerEnv): Promise<void> {
  try {
    const reg = new ProfileRegistry(env.root)
    const all = (await reg.peekVisible()).sort((a, b) => b.lastUsed - a.lastUsed)
    const now = Date.now()
    const visible = all.filter((e) => listedNow(e, now))
    const prefs = await readPickerPrefs(env.prefsDir)
    // Someone off the list (or a hidden profile) can only be reached through the window, so never skip it then.
    const noSkip = prefs.hiddenPossible || visible.length < all.length
    const start = chooseStart(visible, { ...prefs, hiddenPossible: noSkip })
    if (start.kind === 'auto') await open(env, start.entry)
    else {
      const shown = visible.slice(0, MAX_SHOWN)
      const a = await chooseInWindow(shown, shown.length === 1 && !noSkip, (u, p) => signInByName(reg, u, p, (t) => open(env, t)))
      if (a?.kind === 'auto') await writePickerPrefs(env.prefsDir, { ...prefs, openAutomatically: true }).catch(() => {})
      if (a?.kind === 'auto') await open(env, shown[0])
      else if (a?.kind === 'pick') await open(env, shown[a.index])
    }
  } finally {
    app.exit(0)
  }
}
