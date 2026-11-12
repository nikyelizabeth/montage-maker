import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, mkdir, rm, writeFile, stat, readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { ProfileRegistry } from '../src/main/profileRegistry'
import { ProfileManager } from '../src/main/profileManager'
import { readAccountSettings, writeAccountSettings } from '../src/main/accountSettings'
import { GUEST_MARKER, WIPE_HELPER_SCRIPT, createGuestFolder, guestFolder, guestRoot, sweepGuests, wipeFolder } from '../src/main/guest'
import { ADD_START_URL, GUEST_URL, adminChoiceHtml, parsePickerUrl, pickerHtml, signupFormHtml } from '../src/main/pickerPage'
import { decodeHandoff, decodeOpenLine, encodeHandoff, encodeOpenLine, profileArgs } from '../src/main/launcher'
import { isGuestRole, parseRole, userDataFor } from '../src/main/profileContext'
import { ACCOUNT_SETTINGS_CHANGED, addAccountMode, showsAddProfile, applyAccountPatch, defaultAccountSettings, normalizeAccountSettings, pickerExtras } from '../src/shared/accounts'
import type { VisibleEntry } from '../src/shared/profiles'

const CHEAP = { alg: 'argon2id', v: 19, m: 64, t: 1, p: 1 } as const
const exists = (p: string): Promise<boolean> => stat(p).then(() => true, () => false)

async function setup(limit?: number): Promise<{ m: ProfileManager; reg: ProfileRegistry; regRoot: string; root: string; admin: string; plain: string; done: () => Promise<void> }> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-acc-'))
  const regRoot = path.join(root, 'reg')
  const reg = new ProfileRegistry(regRoot, { kdf: CHEAP, lockTimeoutMs: 5000 })
  const a = path.join(root, 'admin-folder')
  const b = path.join(root, 'plain-folder')
  await mkdir(a, { recursive: true })
  await mkdir(b, { recursive: true })
  const admin = await reg.addVisible({ displayName: 'Admin', location: a, isAdmin: true })
  const plain = await reg.addVisible({ displayName: 'Plain', location: b })
  const m = new ProfileManager({ registry: reg, defaultParent: path.join(root, 'profiles'), isLive: async () => false, limit: limit === undefined ? undefined : () => limit })
  return { m, reg, regRoot, root, admin: admin.id, plain: plain.id, done: () => rm(root, { recursive: true, force: true }) }
}

const entry = (name: string, isAdmin = false): VisibleEntry => ({ id: '0123456789abcdef', displayName: name, location: 'C:\\x', isAdmin, visibility: 'always', lastUsed: 1 })

test('account settings: safe defaults, strict parsing, patching', () => {
  assert.deepEqual(defaultAccountSettings(), { selfSignup: false, guest: false })
  assert.deepEqual(normalizeAccountSettings(null), defaultAccountSettings())
  assert.deepEqual(normalizeAccountSettings({ selfSignup: 'yes', guest: 1 }), defaultAccountSettings())
  assert.deepEqual(normalizeAccountSettings({ selfSignup: true }), { selfSignup: true, guest: false })
  assert.deepEqual(applyAccountPatch({ selfSignup: true, guest: false }, { guest: true, selfSignup: 'no', other: 1 }), { selfSignup: true, guest: true })
  assert.deepEqual(pickerExtras(defaultAccountSettings()), { add: 'admin', guest: false })
  assert.deepEqual(pickerExtras({ selfSignup: true, guest: true }), { add: 'create', guest: true })
})

test('Home page Add account by situation', () => {
  const f = { role: 'profile' as const, guest: false, isAdmin: false, selfSignup: false }
  assert.equal(addAccountMode({ ...f, role: 'legacy' }), 'setup')
  assert.equal(addAccountMode({ ...f, isAdmin: true }), 'manager')
  assert.equal(addAccountMode({ ...f, selfSignup: true }), 'signup')
  assert.equal(addAccountMode(f), 'refused')
  assert.equal(addAccountMode({ ...f, guest: true, isAdmin: true }), 'none')
  assert.equal(addAccountMode({ ...f, role: 'picker' }), 'none')
  // Self-signup on: administrators also get the no-password form (they keep an "Add as administrator" link in the dialog).
  assert.equal(addAccountMode({ ...f, isAdmin: true, selfSignup: true }), 'signup')
  assert.equal(addAccountMode({ ...f, role: 'legacy', selfSignup: true }), 'setup')
  assert.equal(addAccountMode({ ...f, guest: true, selfSignup: true }), 'none')
})

test('"+ Add profile" is drawn only for an administrator, self-signup or single-user setup', () => {
  for (const m of ['manager', 'signup', 'setup']) assert.equal(showsAddProfile(m), true, m)
  for (const m of ['refused', 'none', null, undefined, '']) assert.equal(showsAddProfile(m), false, String(m))
})

test('account settings round-trip so a change shows after the refresh event', () => {
  const on = applyAccountPatch(defaultAccountSettings(), { selfSignup: true, guest: true })
  assert.deepEqual(normalizeAccountSettings(JSON.parse(JSON.stringify(on))), { selfSignup: true, guest: true })
  assert.equal(ACCOUNT_SETTINGS_CHANGED, 'mm-account-settings-changed')
})

test('profiles:guestFromLock: no arguments, allowed while locked, refused for guests/hidden/off/running work, reveals nothing', async () => {
  const src = await readFile(path.join(import.meta.dirname, '..', 'src', 'main', 'index.ts'), 'utf8')
  const start = src.indexOf("handle('profiles:guestFromLock'")
  assert.ok(start > 0)
  const end = src.indexOf('}, true)', start)
  const body = src.slice(start, end)
  assert.ok(/async \(\) =>/.test(body), 'takes no arguments')
  assert.ok(body.includes('isGuestRole()'), 'a guest has no Guest tile')
  assert.ok(body.includes('.hidden'), 'hidden profile refused')
  assert.ok(body.includes('readAccountSettings(profilesRoot)).guest'), 'setting off refused')
  assert.ok(body.includes("runningWork() !== 'none'") && body.includes('Work is still running'), 'refused while work runs')
  assert.ok(body.indexOf('runningWork()') < body.indexOf('shutDown('), 'checked before anything is closed')
  assert.ok(body.includes('startGuestSession') && body.includes('startPickerProcess'), 'existing launch path, picker fallback')
  // the info handler only offers the tile when it would be accepted
  assert.ok(/guestEnabled: settings\.guest && !hidden && !isGuestRole\(\)/.test(src))
})

test('picker shows or hides the cards by setting', () => {
  const shown = [entry('Sam', true)]
  const off = pickerHtml(shown, { offerAuto: false, ...pickerExtras(defaultAccountSettings()) })
  assert.ok(off.includes('id="add-account"') && off.includes('+ Add profile') && off.includes('Asks an administrator'))
  assert.ok(!off.includes('id="guest-account"'))
  assert.ok(!off.includes('No PIN needed'))
  const open = pickerHtml(shown, { offerAuto: false, ...pickerExtras({ selfSignup: true, guest: true }) })
  assert.ok(open.includes('+ Add profile') && open.includes('no PIN needed'))
  assert.ok(open.includes('id="guest-account"') && open.includes(GUEST_URL))
  // no administrator on the list and no open sign-up: nothing to add through, so no button
  assert.ok(!pickerHtml([entry('Sam', false)], { offerAuto: false, ...pickerExtras(defaultAccountSettings()) }).includes('id="add-account"'))
  // the sign-up form is a plain GET form to the intercepted scheme, the admin route lists administrators only
  assert.ok(signupFormHtml(null).includes('mm-new://go'))
  const route = adminChoiceHtml([{ entry: entry('Sam', true), index: 0 }])
  assert.ok(route.includes('mm-addadmin://0') && route.includes('Sam'))
  assert.ok(adminChoiceHtml([]).includes('no administrator is shown'))
})

test('picker page: login look, strict CSP, no script, last-used profile focused and never Guest', () => {
  const html = pickerHtml([entry('Sam', true), entry('Alex', false)], { offerAuto: false, guest: true, add: 'admin', version: '1.2.3' })
  assert.ok(html.includes("default-src 'none'") && html.includes("style-src 'unsafe-inline'") && html.includes('img-src data:'))
  assert.ok(!/<script/i.test(html) && !/\son[a-z]+=/i.test(html), 'no script or handlers')
  assert.ok(html.includes('Choose a profile') && html.includes('MONTAGE') && html.includes('MIRAGE'))
  assert.ok(html.includes('Version 1.2.3') && html.includes('Profiles are encrypted on this device') && html.includes('Theme:'))
  assert.ok(html.includes('Nothing is kept') && html.includes('Last used'))
  assert.equal((html.match(/autofocus/g) ?? []).length, 1, 'exactly one autofocus')
  const first = html.indexOf('autofocus')
  assert.ok(first > html.indexOf('mm-pick://0') && first < html.indexOf('mm-pick://1'), 'autofocus is on the last-used profile')
  assert.ok(!/id="guest-account"[^>]*autofocus|autofocus[^>]*id="guest-account"/.test(html))
  assert.ok(!/class="tile selected"[^>]*GUEST/.test(html) && !html.includes('class="tile selected" id="guest-account"'))
  // guests off: no Guest tile; no profiles: no autofocus at all
  assert.ok(!pickerHtml([entry('Sam', true)], { offerAuto: false }).includes('guest-account'))
  assert.ok(!pickerHtml([], { offerAuto: false, guest: true }).includes('autofocus'))
})

test('picker links: add, sign-up, administrator and guest', () => {
  assert.deepEqual(parsePickerUrl(ADD_START_URL, 3), { kind: 'add' })
  assert.deepEqual(parsePickerUrl(GUEST_URL, 3), { kind: 'guest' })
  assert.deepEqual(parsePickerUrl('mm-new://go?n=Alex%20B', 3), { kind: 'signup', name: 'Alex B' })
  assert.deepEqual(parsePickerUrl('mm-addadmin://2', 3), { kind: 'admin', index: 2 })
  assert.equal(parsePickerUrl('mm-addadmin://3', 3), null)
  assert.equal(parsePickerUrl('mm-addadmin://x', 3), null)
})

test('only administrators change the account settings; defaults when no file', async () => {
  const s = await setup()
  try {
    assert.deepEqual(await s.m.accountSettings(), defaultAccountSettings())
    const bad = await s.m.setAccountSettings(s.plain, { selfSignup: true, guest: true })
    assert.equal(bad.ok, false)
    assert.deepEqual(await readAccountSettings(s.regRoot), defaultAccountSettings())
    const ok = await s.m.setAccountSettings(s.admin, { selfSignup: true })
    assert.equal(ok.ok, true)
    assert.deepEqual(await readAccountSettings(s.regRoot), { selfSignup: true, guest: false })
    // a damaged file means defaults, never an error or an open door
    await writeFile(path.join(s.regRoot, 'account-settings.json'), '{not json')
    assert.deepEqual(await readAccountSettings(s.regRoot), defaultAccountSettings())
  } finally {
    await s.done()
  }
})

test('self sign-up: refused by default, a normal non-admin account when allowed, limit still applies', async () => {
  const s = await setup()
  try {
    const no = await s.m.selfSignup({ displayName: 'Kim' })
    assert.equal(no.ok, false)
    await writeAccountSettings(s.regRoot, { selfSignup: true, guest: false })
    const r = await s.m.selfSignup({ displayName: 'Kim' })
    assert.ok(r.ok)
    if (r.ok) {
      const made = (await s.reg.peekVisible()).find((p) => p.id === r.id)
      assert.equal(made?.displayName, 'Kim')
      assert.equal(made?.isAdmin, false)
      assert.equal(made?.usernameHash, undefined)
      assert.ok(await exists(path.join(r.location, 'profile.json')))
    }
    assert.equal((await s.m.selfSignup({ displayName: '' })).ok, false)
  } finally {
    await s.done()
  }
  const full = await setup(2)
  try {
    await writeAccountSettings(full.regRoot, { selfSignup: true, guest: true })
    assert.equal((await full.m.selfSignup({ displayName: 'Third' })).ok, false) // two profiles already, limit 2
    // a guest folder is not a profile: it does not count against the limit
    await createGuestFolder(full.regRoot)
    assert.equal((await full.reg.peekVisible()).length, 2)
  } finally {
    await full.done()
  }
})

test('guest role: flag parsing, own folder under the registry root, no relation to profile folders', () => {
  const id = 'aaaaaaaaaaaaaaaa'
  assert.deepEqual(parseRole([`--mm-profile=${id}`, '--mm-guest']), { kind: 'profile', folderId: id, guest: true })
  assert.deepEqual(parseRole([`--mm-profile=${id}`]), { kind: 'profile', folderId: id })
  assert.deepEqual(parseRole(['--mm-guest']), { kind: 'legacy' }) // the flag alone does nothing
  assert.equal(isGuestRole({ kind: 'profile', folderId: id, guest: true }), true)
  assert.equal(isGuestRole({ kind: 'profile', folderId: id }), false)
  assert.deepEqual(profileArgs(id, null, null, true), [`--mm-profile=${id}`, '--mm-guest'])
  const root = path.join(os.tmpdir(), 'mm-root-x')
  const g = userDataFor({ kind: 'profile', folderId: id, guest: true }, 'C:\\AppData', 'Dev', root)
  assert.equal(g, guestFolder(root, id))
  assert.notEqual(path.dirname(g), root) // not a profile folder (those are <root>\<id>)
  assert.equal(path.dirname(g), guestRoot(root))
  assert.equal(userDataFor({ kind: 'profile', folderId: id }, 'C:\\AppData', 'Dev', root), path.join(root, id))
})

test('handoff and open line carry only the known intent', () => {
  assert.deepEqual(decodeHandoff(encodeHandoff({ intent: 'add-account' })), { intent: 'add-account' })
  assert.equal(decodeHandoff('{"v":1,"intent":"delete-everything"}'), null)
  assert.deepEqual(decodeOpenLine(encodeOpenLine(null, 'add-account')), { project: null, intent: 'add-account' })
  assert.deepEqual(decodeOpenLine(encodeOpenLine(null)), { project: null })
})

test('guest folder: created empty, wiped completely, swept after a crash but never while alive', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-guest-'))
  try {
    const a = await createGuestFolder(root)
    const b = await createGuestFolder(root)
    assert.ok(await exists(path.join(a.folder, GUEST_MARKER)))
    assert.deepEqual(JSON.parse(await readFile(path.join(a.folder, 'profile.json'), 'utf8')).profile, { displayName: 'Guest', autoOpen: true })
    // guest data: nested project, a large-ish file, a Browser-like partition folder
    await mkdir(path.join(a.folder, 'Partitions', 'browser', 'Cache'), { recursive: true })
    await writeFile(path.join(a.folder, 'Partitions', 'browser', 'Cache', 'data_0'), Buffer.alloc(3 * 1024 * 1024, 7))
    await writeFile(path.join(a.folder, 'projects.json'), 'secret project')
    await wipeFolder(a.folder)
    assert.equal(await exists(a.folder), false)
    // crash recovery: b's process is "alive" first, then gone
    await mkdir(path.join(guestRoot(root), 'not-an-id'), { recursive: true })
    assert.deepEqual(await sweepGuests(root, async () => true), [])
    assert.ok(await exists(b.folder))
    assert.deepEqual(await sweepGuests(root, async () => false), [b.id])
    assert.equal(await exists(b.folder), false)
    assert.ok(await exists(path.join(guestRoot(root), 'not-an-id'))) // only id-named folders are touched
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('wipe helper process: waits for the guest to end, wipes its folders, refuses others', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-guesthelper-'))
  try {
    const g = await createGuestFolder(root)
    await writeFile(path.join(g.folder, 'projects.json'), 'x')
    const work = path.join(root, `work-${g.id}`) // stands for the temporary work folder
    await mkdir(work, { recursive: true })
    await writeFile(path.join(work, 'part.mp4'), Buffer.alloc(2048, 1))
    const other = path.join(root, 'other-profile') // not named by the guest id: must survive
    await mkdir(other, { recursive: true })
    await writeFile(path.join(other, 'keep.txt'), 'keep')
    const r = spawnSync(process.execPath, ['-e', WIPE_HELPER_SCRIPT], {
      env: { ...process.env, MM_GUEST_PID: '2147483000', MM_GUEST_ID: g.id, MM_GUEST_DIRS: JSON.stringify([g.folder, work, other]) },
      timeout: 30_000
    })
    assert.equal(r.status, 0)
    assert.equal(await exists(g.folder), false)
    assert.equal(await exists(work), false)
    assert.equal(await readFile(path.join(other, 'keep.txt'), 'utf8'), 'keep')
    // a bad id does nothing at all
    const again = await createGuestFolder(root)
    const bad = spawnSync(process.execPath, ['-e', WIPE_HELPER_SCRIPT], { env: { ...process.env, MM_GUEST_PID: '2147483000', MM_GUEST_ID: 'nothex', MM_GUEST_DIRS: JSON.stringify([again.folder]) }, timeout: 30_000 })
    assert.equal(bad.status, 1)
    assert.ok(await exists(again.folder))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('a guest cannot reach other profiles: no manager rows, registry stays outside its folder', async () => {
  const s = await setup()
  try {
    const g = await createGuestFolder(s.regRoot)
    // the guest's data folder is a sibling folder of the registry file, never inside a profile's folder or the registry
    const folders = (await s.reg.peekVisible()).map((p) => path.resolve(p.location).toLowerCase() + path.sep)
    const guestDir = path.resolve(g.folder).toLowerCase() + path.sep
    assert.ok(!folders.some((f) => guestDir.startsWith(f) || f.startsWith(guestDir)))
    // the guest is not in the registry: the manager gives it no verdict (the main process also refuses to build a manager for it)
    const verdict = await s.m.setAccountSettings(g.id, { guest: true })
    assert.equal(verdict.ok, false)
    assert.equal((await s.m.list(g.id)).some((r) => r.isSelf), false)
    assert.equal((await s.m.create(g.id, { displayName: 'X' }, true)).ok, false)
  } finally {
    await s.done()
  }
})
