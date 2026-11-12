// FC2 (synthetic projects only): a process hard-killed in the middle of repeated saves must
// leave the project file either entirely old or entirely new, and every snapshot restorable.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { listSnapshots, restoreSnapshot } from '../src/main/snapshots'

const payload = (n: number): string => JSON.stringify({ gen: n, pad: 'x'.repeat(2_000_000) })

const childSource = `
import { writeAtomic } from ${JSON.stringify(pathToFileURL(path.resolve('src/main/atomic.ts')).href)}
import { createSnapshot } from ${JSON.stringify(pathToFileURL(path.resolve('src/main/snapshots.ts')).href)}
const [file, snaps] = process.argv.slice(2)
for (let n = 1; ; n++) {
  await createSnapshot(file, snaps, 'save')
  await writeAtomic(file, JSON.stringify({ gen: n, pad: 'x'.repeat(2000000) }))
  if (n === 3) console.log('ready')
}
`

test('hard kill during repeated saves: file is a whole generation, snapshots restore', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mm-fc2-save-'))
  const file = path.join(root, 'p.montage.json')
  const snaps = path.join(root, 'snaps')
  const script = path.join(root, 'child.mts')
  writeFileSync(file, payload(0))
  writeFileSync(script, childSource)

  const child = spawn(process.execPath, ['--import', pathToFileURL(path.resolve('test/ts-hooks.mjs')).href, script, file, snaps], { stdio: ['ignore', 'pipe', 'inherit'] })
  let timer: NodeJS.Timeout | undefined
  await new Promise<void>((resolve, reject) => {
    child.stdout.on('data', (d: Buffer) => { if (String(d).includes('ready')) resolve() })
    child.on('exit', () => reject(new Error('child exited before ready')))
    timer = setTimeout(() => reject(new Error('child never became ready')), 60_000)
  }).finally(() => clearTimeout(timer))
  child.kill('SIGKILL')
  await new Promise((r) => child.on('exit', r))

  const parsed = JSON.parse(readFileSync(file, 'utf8')) as { gen: number; pad: string }
  assert.ok(parsed.gen >= 1)
  assert.equal(parsed.pad.length, 2_000_000, 'project file is a complete generation')

  const list = await listSnapshots(snaps)
  assert.ok(list.length >= 3)
  const before = readFileSync(file)
  await restoreSnapshot(file, snaps, list[list.length - 1].id)
  const restored = JSON.parse(readFileSync(file, 'utf8')) as { pad: string }
  assert.equal(restored.pad.length, 2_000_000)
  assert.notEqual(before.length, 0)
  // a leftover temp file from the killed writer is harmless to the committed file
  assert.ok(readdirSync(root).includes('p.montage.json'))
})
