import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { VaultClient } from '../src/main/vaultClient'

const EXE = path.resolve('native/vault/build/Release/mm-vault.exe')
const have = process.platform === 'win32' && existsSync(EXE)
const opts = { skip: have ? false : 'mm-vault.exe not built (npm run build:vault)' }

/** Files under `dirs` modified at or after `sinceMs` that look like dumps. */
export function newDumps(dirs: string[], sinceMs: number): string[] {
  const out: string[] = []
  const walk = (d: string, depth: number): void => {
    let names: string[]
    try { names = readdirSync(d) } catch { return }
    for (const n of names) {
      const p = path.join(d, n)
      let st
      try { st = statSync(p) } catch { continue }
      if (st.isDirectory()) { if (depth < 3) walk(p, depth + 1) } else if (/\.(dmp|mdmp|hdmp)$/i.test(n) && st.mtimeMs >= sinceMs) out.push(p)
    }
  }
  for (const d of dirs) walk(d, 0)
  return out
}

/** True when `key` (raw bytes, or its hex form) appears in any file. The build gate for every process's dump. */
export function filesContainKey(files: string[], key: Buffer): string[] {
  const hex = Buffer.from(key.toString('hex'))
  return files.filter((f) => {
    const b = readFileSync(f)
    return b.includes(key) || b.includes(hex)
  })
}

test('dump scanner: finds a planted key (raw and hex) and ignores clean files', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-dumpscan-'))
  try {
    const key = randomBytes(32)
    const a = path.join(dir, 'a.dmp'), b = path.join(dir, 'b.dmp'), c = path.join(dir, 'c.dmp')
    writeFileSync(a, Buffer.concat([randomBytes(100), key, randomBytes(50)]))
    writeFileSync(b, Buffer.concat([randomBytes(100), Buffer.from(key.toString('hex')), randomBytes(50)]))
    writeFileSync(c, randomBytes(500))
    assert.deepEqual(filesContainKey([a, b, c], key).sort(), [a, b])
    assert.equal(newDumps([dir], Date.now() - 60000).length, 3)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('vault crash with a planted key leaves no dump anywhere and no key in any new dump', opts, async () => {
  const since = Date.now() - 2000
  const key = randomBytes(32)
  const prev = process.env.MM_VAULT_TEST_CRASH
  process.env.MM_VAULT_TEST_CRASH = '1'
  const v = await VaultClient.launch(EXE)
  const child = (v as unknown as { child: import('node:child_process').ChildProcess }).child
  const exited = new Promise<number | null>((resolve) => child.once('exit', (code) => resolve(code)))
  try {
    v.importKey(key)
    assert.throws(() => v.ping())
    assert.equal(await Promise.race([exited, new Promise<string>((r) => setTimeout(() => r('timeout'), 15000))]), 13)
  } finally {
    if (prev === undefined) delete process.env.MM_VAULT_TEST_CRASH
    else process.env.MM_VAULT_TEST_CRASH = prev
    try { v.close() } catch { /* already dead */ }
  }
  const local = process.env.LOCALAPPDATA ?? ''
  // the vault's own exe folder, the WER LocalDumps default and the WER report queue/archive (shallow; tmp is too big to walk)
  const dirs = [path.dirname(EXE), path.join(local, 'CrashDumps'), path.join(local, 'Microsoft', 'Windows', 'WER', 'ReportQueue'), path.join(local, 'Microsoft', 'Windows', 'WER', 'ReportArchive')]
  const dumps = newDumps(dirs, since)
  assert.deepEqual(filesContainKey(dumps, key), [], 'no new dump may contain the planted key')
})
