import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUpdateChecker, type UpdaterLike } from '../src/main/updateCheck'
import { othersUnsaved, type RunEntry } from '../src/main/runRegistry'
import { BLOCKER_TEXT, SAVE_DIALOG, discardDialogKey, installBlockers, saveDialogKey, saveMethod, savePlan, type UpdatePrefs } from '../src/shared/updates'

// Requirements 2026-11-03 §4 (save before updating), §5 (automatic save), §6 (install options and blockers).

test('§4 dialog text is exactly as specified', () => {
  assert.equal(SAVE_DIALOG.title, 'Save your project before updating?')
  assert.equal(SAVE_DIALOG.text, 'Montage Mirage needs to restart to install the update.')
  assert.equal(SAVE_DIALOG.save, 'Save Project & Update')
  assert.equal(SAVE_DIALOG.cancel, 'Cancel')
  assert.equal(SAVE_DIALOG.saveAs, 'Save As…')
  assert.equal(SAVE_DIALOG.discard, 'Update Without Saving…')
  assert.match(SAVE_DIALOG.discardText, /unsaved changes may be lost/)
})

test('§4 keyboard: Enter = Save Project & Update, Esc = Cancel; nothing maps to discarding', () => {
  assert.equal(saveDialogKey('Enter'), 'save')
  assert.equal(saveDialogKey('Escape'), 'cancel')
  assert.equal(saveDialogKey(' '), null)
  // The second confirmation: both keys go back, never confirm.
  assert.equal(discardDialogKey('Enter'), 'back')
  assert.equal(discardDialogKey('Escape'), 'back')
  for (const k of ['Enter', 'Escape', 'Tab', ' ']) assert.ok(['save', 'cancel', null].includes(saveDialogKey(k)))
})

test('§4/§5 save plan: nothing unsaved installs straight away; unsaved asks, or saves quietly when the preference is on', () => {
  assert.equal(savePlan(false, false), 'none')
  assert.equal(savePlan(false, true), 'none')
  assert.equal(savePlan(true, false), 'ask')
  assert.equal(savePlan(true, true), 'auto')
})

test('§4/§5 a never-saved (or read-only) project goes to Save As; a saved one saves in place', () => {
  assert.equal(saveMethod(null, false), 'saveAs')
  assert.equal(saveMethod('C:/p/a.montage.json', false), 'save')
  assert.equal(saveMethod('C:/p/a.montage.json', true), 'saveAs')
})

test('§6 blockers: every one is named, including another profile with unsaved work', () => {
  assert.deepEqual(installBlockers({ jobsRunning: true, libraryBusy: true, unsavedWork: true, othersUnsaved: true }), ['jobs', 'library', 'unsaved', 'otherUnsaved'])
  assert.deepEqual(installBlockers({ jobsRunning: false, libraryBusy: false, unsavedWork: false }), [])
  for (const b of ['jobs', 'library', 'unsaved', 'otherUnsaved'] as const) assert.ok(BLOCKER_TEXT[b].length > 20)
})

test('§6 run registry: other processes with unsaved work are counted', () => {
  const e = (unsaved?: boolean): RunEntry => ({ pipe: 'p', role: 'profile', jobsRunning: false, ...(unsaved === undefined ? {} : { unsaved }) })
  assert.equal(othersUnsaved([e(), e(false), e(true), e(true)]), 2)
})

interface Env {
  jobsRunning?: boolean
  libraryBusy?: boolean
  others?: { count: number; jobsRunning: number; unsaved?: number }
  duringFlush?: () => void
}

const AVAILABLE = { isUpdateAvailable: true, updateInfo: { version: '1.3.0', releaseNotes: 'Notes' } }

async function ready(env: Env = {}) {
  const calls: string[] = []
  let store: UpdatePrefs | null = {}
  const updater: UpdaterLike = {
    checkForUpdates: async () => AVAILABLE,
    downloadUpdate: async () => void calls.push('download'),
    quitAndInstall: () => void calls.push('install'),
    autoInstallOnAppQuit: false,
    on: () => undefined
  }
  const c = createUpdateChecker({
    build: 'stable',
    version: '1.2.0',
    packaged: true,
    updater: () => updater,
    newCancel: () => ({ cancel: () => undefined }),
    work: () => ({ jobsRunning: !!env.jobsRunning, libraryBusy: !!env.libraryBusy }),
    beforeInstall: async () => {
      calls.push('flush')
      env.duringFlush?.()
    },
    shutDown: async () => void calls.push('shutdown'),
    others: async () => env.others ?? { count: 0, jobsRunning: 0, unsaved: 0 },
    closeOthers: async () => void calls.push('closeOthers'),
    loadPrefs: async () => store,
    savePrefs: async (p) => void (store = p),
    now: () => 1_000_000,
    onChange: () => undefined
  })
  await c.check()
  await c.download()
  return { c, calls, updater, store: () => store }
}

test('§4 save succeeded, nothing else pending: installs after the recovery flush', async () => {
  const t = await ready()
  const r = await t.c.install(false)
  assert.equal(r.ok, true)
  // The app's whole shut-down runs before the installer starts (electron-updater launches the installer first, then quits).
  assert.deepEqual(t.calls, ['download', 'flush', 'shutdown', 'install'])
})

test('§6 a job started in another profile during the autosave still blocks (others are looked at again)', async () => {
  const env: Env = { others: { count: 1, jobsRunning: 0, unsaved: 0 } }
  env.duringFlush = () => void (env.others = { count: 1, jobsRunning: 1, unsaved: 0 })
  const t = await ready(env)
  const r = await t.c.install(false, true)
  assert.deepEqual([r.ok, r.blockers], [false, ['jobs']])
  assert.ok(!t.calls.includes('install') && !t.calls.includes('shutdown'))
})

test('§4 failed or cancelled save: the project is still unsaved, so there is no restart', async () => {
  const t = await ready()
  const r = await t.c.install(true) // the window reports unsaved work when the save did not complete
  assert.deepEqual([r.ok, r.blockers], [false, ['unsaved']])
  assert.deepEqual(t.calls, ['download'])
})

test('§4 Update Without Saving still never bypasses a job or the Library', async () => {
  const env: Env = { jobsRunning: true }
  const t = await ready(env)
  assert.deepEqual((await t.c.install(false)).blockers, ['jobs'])
  env.jobsRunning = false
  env.libraryBusy = true
  assert.deepEqual((await t.c.install(false)).blockers, ['library'])
  assert.ok(!t.calls.includes('install'))
})

test('§6 another profile: running jobs or unsaved work block; idle profiles need the user to confirm, then are closed once', async () => {
  const env: Env = { others: { count: 2, jobsRunning: 1, unsaved: 0 } }
  const t = await ready(env)
  assert.deepEqual((await t.c.install(false, true)).blockers, ['jobs'])
  env.others = { count: 1, jobsRunning: 0, unsaved: 1 }
  const u = await t.c.install(false, true)
  assert.deepEqual(u.blockers, ['otherUnsaved'])
  assert.deepEqual(u.others?.unsaved, 1)
  env.others = { count: 2, jobsRunning: 0, unsaved: 0 }
  const ask = await t.c.install(false)
  assert.deepEqual([ask.ok, ask.blockers, ask.others?.count], [false, [], 2])
  assert.ok(!t.calls.includes('install'))
  const go = await t.c.install(false, true)
  assert.equal(go.ok, true)
  assert.deepEqual(t.calls, ['download', 'flush', 'closeOthers', 'shutdown', 'install'])
})

test('§6 Install When I Close: this update only, not saved, and never while other profiles are open', async () => {
  const t = await ready()
  assert.equal(t.c.view().closeInstall, false)
  assert.equal(t.updater.autoInstallOnAppQuit, false)
  const v = t.c.installWhenClosed(true)
  assert.equal(v.closeInstall, true)
  assert.equal(t.updater.autoInstallOnAppQuit, true)
  assert.equal(t.store()?.installOnClose, undefined) // the saved preference is untouched
  t.c.syncQuitInstall(true)
  assert.equal(t.updater.autoInstallOnAppQuit, false)
  t.c.syncQuitInstall(false)
  assert.equal(t.updater.autoInstallOnAppQuit, true)
  t.c.installWhenClosed(false)
  assert.equal(t.updater.autoInstallOnAppQuit, false)
  assert.equal(t.c.view().closeInstall, false)
})

test('§6 closing with install-on-close armed rechecks every blocker and disarms (never installs over work)', async () => {
  const env: Env = {}
  const t = await ready(env)
  t.c.installWhenClosed(true)
  // Nothing active: stays armed.
  assert.equal(await t.c.guardQuit(false), false)
  assert.equal(t.updater.autoInstallOnAppQuit, true)
  const cases: Array<[string, () => void, boolean]> = [
    ['job', () => (env.jobsRunning = true), false],
    ['library', () => (env.libraryBusy = true), false],
    ['unsaved', () => undefined, true],
    ['other profile job', () => (env.others = { count: 1, jobsRunning: 1, unsaved: 0 }), false],
    ['other profile unsaved', () => (env.others = { count: 1, jobsRunning: 0, unsaved: 1 }), false]
  ]
  for (const [name, set, unsaved] of cases) {
    env.jobsRunning = env.libraryBusy = false
    env.others = undefined
    t.c.installWhenClosed(true)
    set()
    assert.equal(await t.c.guardQuit(unsaved), true, name)
    assert.equal(t.updater.autoInstallOnAppQuit, false, name)
    assert.equal(t.c.view().closeInstall, false, name)
    assert.equal(t.c.view().closeSkipped, true, name)
  }
  // Choosing it again clears the note.
  env.jobsRunning = false
  env.others = undefined
  t.c.installWhenClosed(true)
  assert.equal(t.c.view().closeSkipped, false)
  // The saved preference works the same way.
  const p = await ready({ jobsRunning: true })
  await p.c.setInstallOnQuit(true)
  assert.equal(p.updater.autoInstallOnAppQuit, true)
  assert.equal(await p.c.guardQuit(false), true)
  assert.equal(p.updater.autoInstallOnAppQuit, false)
  assert.ok(!p.calls.includes('install'))
})

test('§5 the automatic-save preference is off by default and is saved', async () => {
  const t = await ready()
  assert.equal(t.c.view().settings.autoSave, false)
  assert.equal((await t.c.setSettings({ autoSave: true })).settings.autoSave, true)
  assert.equal(t.store()?.autoSave, true)
})
