import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { createUpdateChecker, type UpdaterLike } from '../src/main/updateCheck'
import { randomPipeName } from '../src/main/ipcLock'
import { acquireHeavyToken, acquireUpdaterOwner, allowInstallOnQuit, canStartProfile, createRunRegistry, heavyJobElsewhere, othersRunningJobs, runChannel, type RunState } from '../src/main/runRegistry'

// Plan P3: run registry, process cap, install-on-quit guard, updater owner, close-all, export semaphore. "Processes" are
// registries in this one test process, each with its own pipe, which behaves like separate processes to the code under test.

const fresh = async (): Promise<{ dir: string; channel: string }> => ({ dir: await mkdtemp(path.join(os.tmpdir(), 'mm-run-')), channel: randomPipeName('t').slice(0, 14) })

function proc(dir: string, channel: string, state: RunState, closed: string[] = [], name = 'p') {
  const reg = createRunRegistry({ dir, channel, state: () => state, onClose: () => void closed.push(name) })
  return reg
}

test('entries list live processes only and carry no identity', async () => {
  const { dir, channel } = await fresh()
  const a = proc(dir, channel, { role: 'profile', jobsRunning: false })
  const b = proc(dir, channel, { role: 'profile', jobsRunning: true })
  await a.join()
  await b.join()
  const seenByA = await a.others()
  assert.equal(seenByA.length, 1)
  assert.deepEqual(Object.keys(seenByA[0]).sort(), ['jobsRunning', 'pipe', 'role', 'unsaved'])
  assert.equal(othersRunningJobs(seenByA), 1)
  assert.equal(await a.liveProfiles(), 2)
  // A file in the folder holds nothing (no name, no id): only its file name is the pipe.
  const files = await readdir(dir)
  assert.equal(files.length, 2)
  await b.leave()
  assert.equal((await a.others()).length, 0)
  assert.equal(await a.liveProfiles(), 1)
  // The entry file of a process that left (or died) is pruned by the next reader.
  assert.equal((await readdir(dir)).length, 1)
  await a.leave()
  await rm(dir, { recursive: true, force: true })
})

test('a dead process leaves a file that is detected and removed', async () => {
  const { dir, channel } = await fresh()
  const a = proc(dir, channel, { role: 'legacy', jobsRunning: false })
  const b = proc(dir, channel, { role: 'profile', jobsRunning: false })
  await a.join()
  await b.join()
  // Simulate a crash: the pipe goes away but the file stays.
  const before = await readdir(dir)
  assert.equal(before.length, 2)
  const bFile = (await a.others())[0].pipe
  await b.leave()
  await rm(path.join(dir, `${bFile}.run`), { force: true })
  const ghost = path.join(dir, `mm-run-${channel}-dead.run`)
  await (await import('node:fs/promises')).writeFile(ghost, '')
  assert.equal((await a.others()).length, 0)
  assert.deepEqual(await readdir(dir).then((l) => l.filter((n) => n.includes('dead'))), [])
  await a.leave()
  await rm(dir, { recursive: true, force: true })
})

test('close-all asks each other process through its pipe; self is not asked', async () => {
  const { dir, channel } = await fresh()
  const closed: string[] = []
  const regs = ['a', 'b', 'c'].map((n) => proc(dir, channel, { role: 'profile', jobsRunning: false }, closed, n))
  for (const r of regs) await r.join()
  const asker = regs[0]
  const res = await asker.closeOthers(400)
  assert.equal(res.asked, 2)
  assert.deepEqual(closed.sort(), ['b', 'c'])
  // They did not leave in this variant, so they remain: the wait times out and reports it.
  assert.equal(res.remaining, 2)
  for (const r of regs) await r.leave()
  await rm(dir, { recursive: true, force: true })
})

test('close-all resolves when the others actually go away', async () => {
  const { dir, channel } = await fresh()
  const asker = proc(dir, channel, { role: 'profile', jobsRunning: false })
  let other: ReturnType<typeof proc> | null = null
  other = createRunRegistry({ dir, channel, state: () => ({ role: 'profile', jobsRunning: false }), onClose: () => void other?.leave() })
  await asker.join()
  await other.join()
  const res = await asker.closeOthers(3000)
  assert.deepEqual(res, { asked: 1, remaining: 0 })
  await asker.leave()
  await rm(dir, { recursive: true, force: true })
})

test('process cap and install-on-quit rules', () => {
  assert.equal(canStartProfile(3), true)
  assert.equal(canStartProfile(4), false)
  assert.equal(canStartProfile(4, 6), true)
  assert.equal(canStartProfile(0, 0), true)
  assert.equal(allowInstallOnQuit(true, 0), true)
  assert.equal(allowInstallOnQuit(true, 1), false)
  assert.equal(allowInstallOnQuit(false, 0), false)
})

test('isolated folders get their own scope; the real channel stays as it is', () => {
  assert.equal(runChannel('stable'), 'stable')
  assert.notEqual(runChannel('stable', 'C:\\a'), runChannel('stable', 'C:\\b'))
  assert.equal(runChannel('stable', 'C:\\A'), runChannel('stable', 'c:\\a'))
})

test('one updater owner at a time', async () => {
  const ch = randomPipeName('t')
  const first = await acquireUpdaterOwner(ch)
  assert.ok(first)
  assert.equal(await acquireUpdaterOwner(ch), null)
  await first!.release()
  const again = await acquireUpdaterOwner(ch)
  assert.ok(again)
  await again!.release()
})

test('export semaphore: one at a time by default, two when allowed, freed on release', async () => {
  const ch = randomPipeName('t')
  const a = await acquireHeavyToken(ch)
  assert.ok(a)
  assert.equal(await acquireHeavyToken(ch), null)
  assert.equal(await heavyJobElsewhere(ch), true)
  const b = await acquireHeavyToken(ch, 2)
  assert.ok(b)
  assert.equal(await acquireHeavyToken(ch, 2), null)
  await a!.release()
  await b!.release()
  assert.equal(await heavyJobElsewhere(ch), false)
})

// ---- the update checker with other processes ----

function checker(opts: { others: { count: number; jobsRunning: number }; owner?: boolean; closed?: string[] }) {
  const calls: string[] = []
  const full: UpdaterLike = {
    checkForUpdates: async () => (calls.push('check'), { isUpdateAvailable: true, updateInfo: { version: '1.3.0' } }),
    downloadUpdate: async () => (calls.push('download'), undefined),
    quitAndInstall: () => void calls.push('install'),
    autoInstallOnAppQuit: false,
    on: () => undefined
  }
  let store: Record<string, unknown> | null = {}
  const c = createUpdateChecker({
    build: 'stable',
    version: '1.2.0',
    packaged: true,
    updater: () => full,
    newCancel: () => ({ cancel: () => undefined }),
    work: () => ({ jobsRunning: false, libraryBusy: false }),
    beforeInstall: async () => void calls.push('flush'),
    loadPrefs: async () => store,
    savePrefs: async (p) => void (store = p as Record<string, unknown>),
    now: () => 1_000_000,
    onChange: () => undefined,
    others: async () => opts.others,
    closeOthers: async () => void calls.push('closeOthers'),
    acquireOwner: async () => (opts.owner === false ? null : { release: async () => void calls.push('release') })
  })
  return { c, full, calls }
}

test('updater: a process that is not the owner neither checks nor downloads', async () => {
  const x = checker({ others: { count: 0, jobsRunning: 0 }, owner: false })
  const v = await x.c.check()
  assert.equal(v.status.state, 'idle')
  assert.deepEqual(x.calls, [])
})

test('updater: the owner checks and downloads, and gives the ownership back', async () => {
  const x = checker({ others: { count: 0, jobsRunning: 0 } })
  await x.c.check()
  await x.c.download()
  assert.deepEqual(x.calls, ['check', 'release', 'download', 'release'])
})

test('updater: install-on-quit is forced off while other processes are alive', async () => {
  const x = checker({ others: { count: 1, jobsRunning: 0 } })
  x.c.setInstallOnQuit(true)
  await x.c.check()
  x.c.syncQuitInstall(true)
  await x.c.download()
  assert.equal(x.full.autoInstallOnAppQuit, false)
  x.c.syncQuitInstall(false)
  assert.equal(x.full.autoInstallOnAppQuit, true)
  x.c.syncQuitInstall(true)
  assert.equal(x.full.autoInstallOnAppQuit, false)
  x.c.setInstallOnQuit(true)
  assert.equal(x.full.autoInstallOnAppQuit, false)
})

test('updater: restart waits for confirmation, refuses while another process runs jobs, then closes the others first', async () => {
  const jobs = checker({ others: { count: 2, jobsRunning: 1 } })
  await jobs.c.check()
  await jobs.c.download()
  const blocked = await jobs.c.install(false, true)
  assert.equal(blocked.ok, false)
  assert.deepEqual(blocked.blockers, ['jobs'])
  assert.ok(!jobs.calls.includes('install') && !jobs.calls.includes('closeOthers'))

  const x = checker({ others: { count: 2, jobsRunning: 0 } })
  await x.c.check()
  await x.c.download()
  const ask = await x.c.install(false)
  assert.equal(ask.ok, false)
  assert.deepEqual(ask.blockers, [])
  assert.deepEqual(ask.others, { count: 2, jobsRunning: 0 })
  assert.ok(!x.calls.includes('install'))
  const go = await x.c.install(false, true)
  assert.equal(go.ok, true)
  const tail = x.calls.slice(x.calls.indexOf('flush'))
  assert.deepEqual(tail, ['flush', 'closeOthers', 'install'])
})

test('updater: with no other process the restart behaves as before', async () => {
  const x = checker({ others: { count: 0, jobsRunning: 0 } })
  await x.c.check()
  await x.c.download()
  const r = await x.c.install(false)
  assert.equal(r.ok, true)
  assert.equal(r.others, undefined)
  assert.ok(!x.calls.includes('closeOthers'))
})
