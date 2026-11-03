import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import path from 'node:path'
import { tryAcquire, ask, isAlive, randomPipeName } from '../src/main/ipcLock'

test('first acquirer wins, second gets null, release frees it', async () => {
  const name = randomPipeName('mmtest')
  const a = await tryAcquire(name)
  assert.ok(a)
  assert.equal(await tryAcquire(name), null)
  assert.equal(await isAlive(name), true)
  await a!.release()
  assert.equal(await isAlive(name), false)
  const b = await tryAcquire(name)
  assert.ok(b)
  await b!.release()
})

test('messages reach the owner and the answer returns', async () => {
  const name = randomPipeName('mmtest')
  const a = await tryAcquire(name, (m, reply) => reply(m === 'close' ? 'closing' : 'what'))
  assert.equal(await ask(name, 'close'), 'closing')
  await a!.release()
})

test('owner process death frees the pipe; two processes race to one winner', async () => {
  const name = randomPipeName('mmtest')
  const script = path.join(process.cwd(), 'test', 'fixtures', 'ipcLockChild.mjs')
  const lockMod = path.join(process.cwd(), 'src', 'main', 'ipcLock.ts')
  const run = (): Promise<{ out: string; kill: () => void }> =>
    new Promise((resolve) => {
      const p = spawn(process.execPath, ['--import', './test/ts-hooks.mjs', script, lockMod, name], { stdio: ['ignore', 'pipe', 'inherit'] })
      let out = ''
      p.stdout.on('data', (d) => {
        out += d
        if (out.includes('\n')) resolve({ out: out.trim(), kill: () => p.kill() })
      })
    })
  const [x, y] = await Promise.all([run(), run()])
  const results = [x.out, y.out].sort()
  assert.deepEqual(results, ['lost', 'won'])
  const winner = x.out === 'won' ? x : y
  assert.equal(await isAlive(name), true)
  winner.kill()
  for (let i = 0; i < 50 && (await isAlive(name)); i++) await new Promise((r) => setTimeout(r, 100))
  assert.equal(await isAlive(name), false)
  const c = await tryAcquire(name)
  assert.ok(c)
  await c!.release()
})
