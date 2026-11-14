// The picker process (`--mm-picker`, or a start with a registry present): reads the registry, lets the user choose a
// listed profile in a plain script-free window (pickerPage.ts), launches or reaches the profile's process and exits.
// The profile's own process shows its lock screen. The picker never asks for or sends a secret.
//
// Seamless hand-off (FIX-seamless-picker-to-keypad-handoff): the picker window stays up after a click. The profile process
// gets the window's placement (numbers only) over the one-shot hand-off pipe, opens its own window hidden at exactly that
// place, and says "shown" on a pipe the picker holds once that window is painted and visible; only then is the picker window
// hidden and closed. Separate processes stay separate; the user sees one login screen whose tiles give way to the keypad.
import { app, BrowserWindow, dialog, nativeTheme, screen, systemPreferences } from 'electron'
import { CHANNEL } from './channel'
import { splashHtml, splashRemainingMs, SPLASH_MIN_MS } from './splashHtml'
import { testHooksOn } from '../shared/testHooks'
import { spawn } from 'node:child_process'
import { isAlive, ask } from './ipcLock'
import {
  askPlacement,
  awaitShown,
  tellShown,
  chooseStart,
  encodeOpenLine,
  launchProfile,
  newHandoffName,
  pickerArgs,
  readPickerPrefs,
  sendHandoff,
  writePickerPrefs,
  type LaunchDeps,
  type LaunchResult
} from './launcher'
import path from 'node:path'
import { BRAND_NAME } from '../shared/brand'
import { loginLookCss } from './loginLook'
import { MAX_SHOWN, adminChoiceHtml, handingOverHtml, parsePickerUrl, pickerHtml, signupFormHtml, userFormHtml } from './pickerPage'
import { ProfileRegistry } from './profileRegistry'
import { ProfileManager } from './profileManager'
import { readAccountSettings } from './accountSettings'
import { createGuestFolder, sweepGuests } from './guest'
import { lockEnabled } from './profileContext'
import { pickerExtras } from '../shared/accounts'
import { DEFAULT_PROCESS_CAP } from './runRegistry'
import { signInByName } from './usernameSignIn'
import { listedNow } from '../shared/privacy'
import type { VisibleEntry } from '../shared/profiles'
import { closeSplashWindow, createPickerWindow, createSplashWindow } from './ipcGuard'
import { getAppearance, nativeThemeSource, windowBackground } from './appearanceState'
import { HANDOFF_SHOWN_TIMEOUT_MS, placementOf, pickerWindowBounds, profileWindowStart, type WindowPlacement } from './windowHandoff'

export interface PickerEnv {
  root: string
  prefsDir: string
  /** Guard pipe name of a profile's data folder (scope included). */
  guard(id: string): string
  liveProfiles(): Promise<number>
  projectPath: string | null
  /** Windows taskbar identity (AppUserModelId) of a profile's process (null id: the picker's own), or null where there is none. A hash, never the id. */
  taskbarId?(id: string | null): string | null
  /** Pipe of the profile window this picker replaces (`--mm-from`), or null. */
  from?: string | null
}

/** Executable and fixed arguments to start another copy of this app (unpackaged dev runs need the app path first). */
const selfCommand = (): { cmd: string; pre: string[] } => ({ cmd: process.execPath, pre: app.isPackaged ? [] : [app.getAppPath()] })

export function spawnSelf(args: string[]): void {
  const { cmd, pre } = selfCommand()
  // No secrets exist in `args` (launcher.profileArgs); the environment is inherited unchanged.
  spawn(cmd, [...pre, ...args], { detached: true, stdio: 'ignore' }).unref()
}

/** Sign-out in a profile process: start a picker (the profile process then exits or lingers on its own). */
export const startPickerProcess = (projectPath: string | null = null, from: string | null = null): void => spawnSelf(pickerArgs(projectPath, from))

/**
 * Choose another profile / sign-out from a visible profile window: the picker opens exactly where this window is and says
 * "shown" once it is up; only then is this window hidden (the caller quits right after). Falls back to a plain start.
 */
export async function startPickerInPlace(w: BrowserWindow | null, timeoutMs = 10_000): Promise<void> {
  if (!w || w.isDestroyed() || !w.isVisible() || w.isMinimized()) return startPickerProcess()
  const from = newHandoffName()
  const holder = awaitShown(from, timeoutMs, placementOf(w))
  if (!(await holder.ready)) return startPickerProcess()
  startPickerProcess(null, from)
  await holder.shown
  if (!w.isDestroyed()) w.hide()
}

function deps(env: PickerEnv): LaunchDeps {
  return {
    isRunning: (id) => isAlive(env.guard(id)),
    liveCount: env.liveProfiles,
    cap: DEFAULT_PROCESS_CAP,
    deliverToRunning: async (id, project, intent) => (await ask(env.guard(id), encodeOpenLine(project, intent))) === 'ok',
    spawn: spawnSelf,
    send: (name, msg) => sendHandoff(name, msg)
  }
}

const say = (result: LaunchResult): string | null =>
  result === 'cap' ? `${BRAND_NAME} is already running ${DEFAULT_PROCESS_CAP} profiles. Close one first, then choose this profile again.` : result === 'failed' ? 'The profile could not be started.' : null

type Target = { id: string; location?: string; guest?: boolean }

/** Without a window (the "open automatically" start): launch and, on failure, say so in a message box. */
async function openWithoutWindow(env: PickerEnv, e: Target): Promise<void> {
  const msg = say(await launchProfile(deps(env), { id: e.id, location: e.location, guest: e.guest }, env.projectPath))
  if (!msg) return
  const opts = { type: 'warning' as const, message: msg, buttons: ['OK'] }
  // Parent it to any window this process has (modal to the app); the "open automatically" start often has none.
  const parent = BrowserWindow.getAllWindows().find((w) => !w.isDestroyed() && w.isVisible())
  await (parent ? dialog.showMessageBox(parent, opts) : dialog.showMessageBox(opts))
}

/**
 * Starts a fresh guest session from a profile process (lock-screen / Home "Guest" tile) through the same path the picker's Guest card uses.
 * Refuses (false) when guests are off; the caller falls back to the picker so nobody is stranded.
 */
export async function startGuestSession(env: PickerEnv): Promise<boolean> {
  if (!(await readAccountSettings(env.root)).guest) return false
  const g = await createGuestFolder(env.root)
  const r = await launchProfile(deps(env), { id: g.id, guest: true }, null)
  return r === 'started' || r === 'reached'
}

/**
 * Starts (or reaches) the profile with the picker window still up, and waits until the profile's window is shown on top of it.
 * Resolves null when the hand-off happened (the caller closes the picker), or the message to show in the picker when it failed.
 */
async function handOver(env: PickerEnv, w: BrowserWindow, e: Target, intent?: 'add-account'): Promise<string | null> {
  const shownPipe = newHandoffName()
  const waiter = awaitShown(shownPipe, HANDOFF_SHOWN_TIMEOUT_MS)
  const listening = await waiter.ready
  const placement = w.isDestroyed() ? undefined : placementOf(w)
  // Same taskbar button as the profile's window, so the swap shows no second entry (the picker's own id comes back on failure).
  const appId = env.taskbarId?.(e.id) ?? null
  if (appId && !w.isDestroyed()) w.setAppDetails({ appId })
  const r = await launchProfile(deps(env), { id: e.id, location: e.location, guest: e.guest }, env.projectPath, intent, {
    ...(placement ? { placement } : {}),
    ...(listening ? { shownPipe } : {})
  })
  const msg = say(r)
  if (msg) {
    const own = env.taskbarId?.(null) ?? null
    if (own && !w.isDestroyed()) w.setAppDetails({ appId: own })
    return msg
  }
  // A profile that already runs brings its own window forward; a new one says "shown" once its window is painted.
  // Without the pipe (or after the time-out) the picker goes anyway: nobody is left without a window for long.
  if (r === 'started' && listening) await waiter.shown
  return null
}

/** Hides the picker window in one step (the profile's window is already visible at the same place), then destroys it. */
function leave(w: BrowserWindow): void {
  if (w.isDestroyed()) return
  w.hide()
  w.destroy()
}

/** Shows the start-up splash (same page as the profile process's) and a promise that resolves once it has been visible SPLASH_MIN_MS. */
function startSplash(): { win: BrowserWindow; minElapsed: Promise<void> } {
  const anim = systemPreferences.getAnimationSettings()
  const bg = windowBackground()
  const win = createSplashWindow(
    splashHtml(BRAND_NAME, bg, {
      version: app.getVersion(),
      channelLabel: CHANNEL === 'dev' ? 'Development build' : '',
      status: 'Starting…',
      reducedMotion: anim.prefersReducedMotion || !anim.shouldRenderRichAnimation
    }),
    bg
  )
  const minElapsed = new Promise<void>((resolve) => {
    // Counted from the splash's first visible frame; if it never shows, the picker is not held longer than the minimum + 1 s.
    let timer = setTimeout(resolve, SPLASH_MIN_MS + 1000)
    win.once('show', () => {
      clearTimeout(timer)
      timer = setTimeout(resolve, splashRemainingMs(Date.now(), Date.now()))
    })
  })
  return { win, minElapsed }
}

/**
 * The picker window. Resolves when a profile was handed over (or reached) or the window was closed. It holds no script;
 * the username form is a plain GET form read in will-navigate. A failed start shows its message here and the picker stays.
 */
function chooseInWindow(
  env: PickerEnv,
  shown: readonly VisibleEntry[],
  offerAuto: boolean,
  extras: { add: 'create' | 'admin'; guest: boolean },
  reg: ProfileRegistry,
  mgr: ProfileManager,
  onAuto: () => Promise<void>,
  back: { from: string; placement: WindowPlacement } | null
): Promise<void> {
  // Same look as the lock screen that follows (the neutral pre-unlock appearance, Mirage), not the Windows light/dark setting:
  // the page's colour scheme, the window background and the caption buttons then match the profile window exactly.
  nativeTheme.themeSource = nativeThemeSource(getAppearance().theme)
  return new Promise((resolve) => {
    // Coming back from a profile window (Choose another profile / Switch user): open exactly where it is, then tell it to go.
    const start = back ? profileWindowStart(back.placement, screen.getAllDisplays().map((d) => d.workArea)) : null
    // Real launches (not a return from a profile window, not under test hooks) show the splash for at least SPLASH_MIN_MS;
    // the picker window is painted hidden meanwhile, then revealed over it and the splash fades out.
    const hooks = testHooksOn(process.env, app.isPackaged)
    const splash = !back && !hooks ? startSplash() : null
    // Harness only (test hooks on): MM_TEST_PICKER_SIZE=WxH opens the chooser at that size, to check the hand-over at several sizes.
    const testSize = hooks ? /^(\d{3,4})x(\d{3,4})$/.exec(process.env.MM_TEST_PICKER_SIZE ?? '') : null
    const wa = screen.getPrimaryDisplay().workArea
    const firstBounds = testSize
      ? { x: wa.x + Math.max(0, Math.round((wa.width - Number(testSize[1])) / 2)), y: wa.y + Math.max(0, Math.round((wa.height - Number(testSize[2])) / 2)), width: Math.min(Number(testSize[1]), wa.width), height: Math.min(Number(testSize[2]), wa.height) }
      : pickerWindowBounds(wa)
    // The app's own stylesheet for the chooser and the hand-over page (one CSS source with the lock screen).
    const look = loginLookCss(path.join(__dirname, '../renderer/assets'))
    const w = createPickerWindow(
      start ? { x: start.x, y: start.y, width: start.width, height: start.height } : firstBounds,
      BRAND_NAME,
      windowBackground(),
      {
        maximize: start?.maximize,
        fullscreen: start?.fullscreen,
        onShown: back ? () => void tellShown(back.from) : splash ? () => closeSplashWindow(splash.win) : undefined,
        holdUntil: splash?.minElapsed
      }
    )
    if (splash) w.once('closed', () => closeSplashWindow(splash.win, 0))
    const show = (html: string): void => void w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
    let busy = false
    const home = (notice: string | null = null): void =>
      show(pickerHtml(shown, { offerAuto, add: extras.add, guest: extras.guest, version: app.getVersion(), notice, look }))
    // One hand-off at a time: the window shows the chosen profile while its process starts; failure returns to the tiles with the message.
    const go = (entry: { displayName: string; avatar?: string } | null, run: () => Promise<string | null>, onError: (msg: string) => void): void => {
      if (busy) return
      busy = true
      show(handingOverHtml(entry, app.getVersion(), look))
      void run()
        .catch(() => 'The profile could not be started.')
        .then((err) => {
          busy = false
          if (w.isDestroyed()) return
          if (err === null) {
            leave(w)
            return
          }
          onError(err)
        })
    }
    w.webContents.on('will-navigate', (ev, url) => {
      ev.preventDefault()
      if (busy) return
      const a = parsePickerUrl(url, shown.length)
      if (!a) return
      if (a.kind === 'form') return show(userFormHtml(null))
      if (a.kind === 'back') return home()
      if (a.kind === 'add') {
        // Open sign-up shows the name form; otherwise the person chooses an administrator, who approves with their own PIN.
        if (extras.add === 'create') return show(signupFormHtml(null))
        return show(adminChoiceHtml(shown.map((entry, index) => ({ entry, index })).filter((x) => x.entry.isAdmin)))
      }
      if (a.kind === 'signup') {
        return go(
          { displayName: a.name },
          async () => {
            const r = await mgr.selfSignup({ displayName: a.name })
            if (!r.ok) return r.error
            return handOver(env, w, { id: r.id, location: r.location })
          },
          (err) => show(signupFormHtml(err))
        )
      }
      if (a.kind === 'user') {
        // Nothing about the account is drawn while it opens (it may be hidden): brand and "Opening…" only.
        return go(
          null,
          async () => {
            let launchErr: string | null = null
            const noMatch = await signInByName(reg, a.username, a.password, async (t) => {
              launchErr = await handOver(env, w, t)
            })
            return noMatch ?? launchErr
          },
          (err) => show(userFormHtml(err))
        )
      }
      if (a.kind === 'auto') {
        return go(shown[0] ?? null, async () => {
          await onAuto()
          return handOver(env, w, shown[0])
        }, home)
      }
      if (a.kind === 'pick') return go(shown[a.index], () => handOver(env, w, shown[a.index]), home)
      if (a.kind === 'admin' && shown[a.index]?.isAdmin) return go(shown[a.index], () => handOver(env, w, shown[a.index], 'add-account'), home)
      if (a.kind === 'guest') {
        return go({ displayName: 'Guest' }, async () => {
          if (!(await readAccountSettings(env.root)).guest) return 'Guest sessions are turned off.'
          const g = await createGuestFolder(env.root)
          return handOver(env, w, { id: g.id, guest: true })
        }, home)
      }
    })
    w.on('closed', () => resolve())
    home()
  })
}

/** Runs the picker role to completion and exits the app. */
export async function runPicker(env: PickerEnv): Promise<void> {
  try {
    const reg = new ProfileRegistry(env.root)
    // Guest folders left by a crash or an unclean exit go first (never one whose process is still alive).
    // Without the guard pipes (isolated test runs) a live guest cannot be told from a dead one, so nothing is swept then.
    if (lockEnabled()) await sweepGuests(env.root, (id) => isAlive(env.guard(id))).catch(() => {})
    const accounts = await readAccountSettings(env.root)
    const all = (await reg.peekVisible()).sort((a, b) => b.lastUsed - a.lastUsed)
    const now = Date.now()
    const visible = all.filter((e) => listedNow(e, now))
    const prefs = await readPickerPrefs(env.prefsDir)
    // Someone off the list (or a hidden profile) can only be reached through the window, so never skip it then.
    // The Add account and Guest cards need the window, so with either on the picker never skips it.
    const extras = pickerExtras(accounts)
    const noSkip = prefs.hiddenPossible || visible.length < all.length || accounts.selfSignup || accounts.guest
    const start = chooseStart(visible, { ...prefs, hiddenPossible: noSkip })
    if (start.kind === 'auto') await openWithoutWindow(env, start.entry)
    else {
      const shown = visible.slice(0, MAX_SHOWN)
      const mgr = new ProfileManager({ registry: reg, defaultParent: path.join(env.root, 'profiles'), isLive: (id) => isAlive(env.guard(id)) })
      const placement = env.from ? await askPlacement(env.from).catch(() => null) : null
      await chooseInWindow(
        env,
        shown,
        shown.length === 1 && !noSkip,
        extras,
        reg,
        mgr,
        () => writePickerPrefs(env.prefsDir, { ...prefs, openAutomatically: true }).catch(() => {}),
        env.from && placement ? { from: env.from, placement } : null
      )
    }
  } finally {
    app.exit(0)
  }
}
