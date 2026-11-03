// The picker process (`--mm-picker`, or a start with a registry present): reads the registry, lets the user choose a
// listed profile (the full picker window with each profile's own lock screen is plan task P7; until then a plain
// native list), launches or reaches the profile's process and exits. It never asks for or sends a secret.
import { app, dialog } from 'electron'
import { spawn } from 'node:child_process'
import { isAlive, ask } from './ipcLock'
import { chooseStart, encodeOpenLine, launchProfile, pickerArgs, readPickerPrefs, sendHandoff, type LaunchDeps, type LaunchResult } from './launcher'
import { ProfileRegistry } from './profileRegistry'
import { DEFAULT_PROCESS_CAP } from './runRegistry'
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

async function open(env: PickerEnv, e: VisibleEntry): Promise<void> {
  const r = await launchProfile(deps(env), { id: e.id, location: e.location }, env.projectPath)
  const msg = say(r)
  if (msg) await dialog.showMessageBox({ type: 'warning', message: msg, buttons: ['OK'] })
}

/** Runs the picker role to completion and exits the app. */
export async function runPicker(env: PickerEnv): Promise<void> {
  try {
    const visible = (await new ProfileRegistry(env.root).peekVisible()).sort((a, b) => b.lastUsed - a.lastUsed)
    const start = chooseStart(visible, await readPickerPrefs(env.prefsDir))
    if (start.kind === 'auto') await open(env, start.entry)
    else if (visible.length > 0) {
      const shown = visible.slice(0, 8)
      const r = await dialog.showMessageBox({ message: 'Who is using Montage Maker?', buttons: [...shown.map((e) => e.displayName), 'Cancel'], cancelId: shown.length, defaultId: 0 })
      if (r.response < shown.length) await open(env, shown[r.response])
    }
  } finally {
    app.exit(0)
  }
}
