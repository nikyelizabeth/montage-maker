import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

const tmp = mkdtempSync(path.join(os.tmpdir(), 'mm-workroot-'))
for (const k of ['TEMP', 'TMP', 'TMPDIR']) process.env[k] = tmp
process.env['MM_STUB_USERDATA'] ??= tmp // stubs the ?nodeWorker import pulled in via scan -> images
const { OWNER_FILE, cleanStaleWork, makeWorkDir, workRoot } = await import('../src/main/work')

const deadPid = async (): Promise<number> => {
  const child = spawn(process.execPath, ['-e', ''])
  await new Promise((r) => child.on('exit', r))
  return child.pid as number
}

test('a run folder owned by another live process is kept, a dead owner is removed', async () => {
  const live = spawn(process.execPath, ['-e', 'setTimeout(()=>{}, 30000)'])
  try {
    const root = workRoot()
    mkdirSync(root, { recursive: true })
    const mk = (name: string, pid: number): string => {
      const d = path.join(root, name)
      mkdirSync(d)
      writeFileSync(path.join(d, OWNER_FILE), JSON.stringify({ pid, at: Date.now() }))
      writeFileSync(path.join(d, 'lane_0_0.txt'), 'x')
      return d
    }
    const inUse = mk('render-liveAAA', live.pid as number)
    const crashed = mk('render-deadBBB', await deadPid())
    const own = mk('sample-ownCCC', process.pid)
    await cleanStaleWork()
    assert.ok(existsSync(path.join(inUse, 'lane_0_0.txt')), 'live owner kept')
    assert.ok(!existsSync(crashed), 'dead owner removed')
    assert.ok(!existsSync(own), 'own pid at start-up removed (crash leftover)')
  } finally {
    live.kill()
  }
})

test('unknown owner: kept when young, removed after 24 h', async () => {
  const root = workRoot()
  mkdirSync(root, { recursive: true })
  const young = path.join(root, 'render-youngDDD')
  const old = path.join(root, 'render-oldEEE')
  mkdirSync(young)
  mkdirSync(old)
  const past = new Date(Date.now() - 25 * 3600_000)
  utimesSync(old, past, past)
  await cleanStaleWork()
  assert.ok(existsSync(young))
  assert.ok(!existsSync(old))
})

test('makeWorkDir records the owner and text images of a crashed export still go', async () => {
  const d = await makeWorkDir('render')
  assert.ok(existsSync(path.join(d, OWNER_FILE)))
  mkdirSync(path.join(d, 'text'))
  await cleanStaleWork() // our own pid: removed at start-up
  assert.ok(!existsSync(d))
  rmSync(tmp, { recursive: true, force: true })
})
