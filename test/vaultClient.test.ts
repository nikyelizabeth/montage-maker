import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import path from 'node:path'
import { JsCryptoBackend } from '../src/main/vault/cryptoBackend'
import { HEADER_LEN, decryptChunked, encryptChunked, makeHeader } from '../src/main/chunked'
import { VaultClient, VaultError, VAULT_STATUS } from '../src/main/vaultClient'

const EXE = path.resolve('native/vault/build/Release/mm-vault.exe')
const have = process.platform === 'win32' && existsSync(EXE)
const opts = { skip: have ? false : 'mm-vault.exe not built (npm run build:vault)' }

const nonceOf = (prefix: Buffer, index: number, last: boolean): Buffer => {
  const n = Buffer.alloc(12)
  prefix.copy(n, 0)
  n.writeUInt32BE(index, 7)
  n[11] = last ? 1 : 0
  return n
}

test('vault seal/open are byte-identical to the MMENC2 chunk format (cross-backend KAT)', opts, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    assert.equal(v.ping().protocol, 1)
    const dom = randomBytes(16)
    const key = randomBytes(32)
    const h = v.importKey(key)
    const hdr = makeHeader(dom)
    for (const size of [0, 1, 1234, 65536]) {
      const plain = randomBytes(size)
      const sealed = v.sealChunk(h, hdr.fileId, hdr.raw, nonceOf(hdr.prefix, 0, true), plain)
      // a file the vault sealed is readable by the existing JS decryptor...
      assert.deepEqual(decryptChunked(key, Buffer.concat([hdr.raw, sealed])), plain)
      // ...and the vault opens a file the existing JS writer produced
      const file = encryptChunked(key, dom, plain)
      const fh = file.subarray(0, HEADER_LEN)
      assert.deepEqual(v.openChunk(h, fh.subarray(24, 40), fh, nonceOf(fh.subarray(40, 47), 0, true), file.subarray(HEADER_LEN)), plain)
    }
    // same bytes as the JS backend for the same inputs
    const js = new JsCryptoBackend()
    const jh = js.adopt(dom.toString('hex'), key)
    const plain = randomBytes(5000)
    const n = nonceOf(hdr.prefix, 3, false)
    assert.deepEqual(v.sealChunk(h, hdr.fileId, hdr.raw, n, plain), js.sealChunk(jh, hdr.fileId, hdr.raw, n, plain))
  } finally {
    v.close()
  }
})

test('vault: tampered chunk fails with auth and no plaintext; revoked handle is refused', opts, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    const dom = randomBytes(16)
    const h = v.importKey(randomBytes(32))
    const hdr = makeHeader(dom)
    const nonce = nonceOf(hdr.prefix, 0, true)
    const sealed = v.sealChunk(h, hdr.fileId, hdr.raw, nonce, randomBytes(100))
    const bad = Buffer.from(sealed)
    bad[3] ^= 1
    assert.throws(() => v.openChunk(h, hdr.fileId, hdr.raw, nonce, bad), (e) => e instanceof VaultError && e.status === VAULT_STATUS.authFail)
    assert.throws(() => v.openChunk(h, hdr.fileId, hdr.raw, nonceOf(hdr.prefix, 0, false), sealed), (e) => e instanceof VaultError && e.status === VAULT_STATUS.authFail)
    assert.equal(v.openChunk(h, hdr.fileId, hdr.raw, nonce, sealed).length, 100)
    // pipelined: results match single calls; one bad chunk fails the whole call, and the pipe stays in sync after
    const many = Array.from({ length: 11 }, (_, i) => ({ nonce: nonceOf(hdr.prefix, i, i === 10), plain: randomBytes(10 + i) }))
    const sealedMany = v.sealChunks(h, hdr.fileId, hdr.raw, many)
    assert.deepEqual(v.openChunks(h, hdr.fileId, hdr.raw, many.map((m, i) => ({ nonce: m.nonce, sealed: sealedMany[i] }))), many.map((m) => m.plain))
    const tampered = many.map((m, i) => ({ nonce: m.nonce, sealed: Buffer.from(sealedMany[i]) }))
    tampered[4].sealed[0] ^= 1
    assert.throws(() => v.openChunks(h, hdr.fileId, hdr.raw, tampered), (e) => e instanceof VaultError && e.status === VAULT_STATUS.authFail)
    assert.equal(v.ping().protocol, 1)
    v.revoke(h)
    v.revoke(h) // idempotent
    assert.throws(() => v.openChunk(h, hdr.fileId, hdr.raw, nonce, sealed), (e) => e instanceof VaultError && e.status === VAULT_STATUS.noHandle)
    assert.throws(() => v.importKey(Buffer.alloc(31)), RangeError)
  } finally {
    v.close()
  }
})

test('vault refuses a client that does not hold the launch secret, and exits when the client leaves', opts, async () => {
  const name = randomBytes(16).toString('hex')
  const child = spawn(EXE, ['--pipe', name, '--parent', String(process.pid)], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true })
  const exited = new Promise<number | null>((r) => child.once('exit', r))
  await new Promise<void>((resolve) => {
    child.stdout!.on('data', (d: Buffer) => d.toString().includes('ready') && resolve())
    child.stdin!.write(randomBytes(32))
  })
  const { openSync, writeSync, readSync, closeSync } = await import('node:fs')
  const fd = openSync(`\\\\.\\pipe\\mm-vault-${name}`, 'r+')
  // an op before HELLO is refused...
  const ping = Buffer.alloc(9)
  ping.writeUInt32LE(5, 0)
  ping[4] = 2
  writeSync(fd, ping)
  const head = Buffer.alloc(9)
  readSync(fd, head, 0, 9, null)
  assert.equal(head[4], VAULT_STATUS.notAuthenticated)
  closeSync(fd)
  // ...and the vault drops the session and exits (keys wiped)
  assert.notEqual(await Promise.race([exited, new Promise((r) => setTimeout(() => r('timeout'), 5000))]), 'timeout')
})

test('vault exits when the client closes (no orphaned key holder)', opts, async () => {
  const v = await VaultClient.launch(EXE)
  const pid = (v as unknown as { child: { pid: number } }).child.pid
  v.importKey(randomBytes(32))
  v.close()
  await new Promise((r) => setTimeout(r, 500))
  assert.throws(() => process.kill(pid, 0))
})

test('vault killed while in use: onDeath fires once, later calls throw (fail closed); a deliberate close does not fire it', opts, async () => {
  const v = await VaultClient.launch(EXE)
  let died = 0
  v.onDeath(() => { died++ })
  v.importKey(randomBytes(32))
  ;(v as unknown as { child: { kill: () => void } }).child.kill()
  await new Promise((r) => setTimeout(r, 800))
  assert.equal(died, 1)
  assert.throws(() => v.importKey(randomBytes(32)))
  v.close()
  const w = await VaultClient.launch(EXE)
  let d2 = 0
  w.onDeath(() => { d2++ })
  w.close()
  await new Promise((r) => setTimeout(r, 500))
  assert.equal(d2, 0)
})

test('vault process DACL: same-user callers cannot read memory, duplicate handles or inject; query/terminate still work', opts, async () => {
  const v = await VaultClient.launch(EXE)
  const pid = (v as unknown as { child: { pid: number } }).child.pid
  try {
    const ps = `
Add-Type -Namespace W -Name K -MemberDefinition '[DllImport("kernel32.dll", SetLastError=true)] public static extern System.IntPtr OpenProcess(uint a, bool i, uint p); [DllImport("kernel32.dll")] public static extern bool CloseHandle(System.IntPtr h);'
$r = @{}
foreach ($m in @(@('vmread',0x10),@('vmwrite',0x20),@('vmop',0x8),@('dup',0x40),@('thread',0x2),@('setinfo',0x200),@('query',0x1000),@('terminate',0x1),@('sync',0x100000))) {
  $h = [W.K]::OpenProcess($m[1], $false, ${pid})
  $r[$m[0]] = ($h -ne [System.IntPtr]::Zero)
  if ($h -ne [System.IntPtr]::Zero) { [void][W.K]::CloseHandle($h) }
}
($r.GetEnumerator() | Sort-Object Name | ForEach-Object { "$($_.Name)=$($_.Value)" }) -join ','`
    const out = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { encoding: 'utf8', windowsHide: true, timeout: 60000 })
    const got = Object.fromEntries(out.stdout.trim().split(',').map((kv) => kv.split('=')))
    for (const denied of ['vmread', 'vmwrite', 'vmop', 'dup', 'thread', 'setinfo']) assert.equal(got[denied], 'False', `${denied} must be denied: ${out.stdout}${out.stderr}`)
    for (const allowed of ['query', 'terminate', 'sync']) assert.equal(got[allowed], 'True', `${allowed} must be allowed: ${out.stdout}${out.stderr}`)
    // the launcher's own handle still works after the lockdown
    const key = v.importKey(randomBytes(32))
    assert.ok(key !== undefined)
  } finally {
    v.close()
  }
})

test('vault crash handler: an access violation wipes and ends with exit 13 (no WER dialog/dump), and the app sees a dead vault', opts, async () => {
  const prev = process.env.MM_VAULT_TEST_CRASH
  // the vault reads the hook from its own environment at PING time, so it is set before launch
  process.env.MM_VAULT_TEST_CRASH = '1'
  const v2 = await VaultClient.launch(EXE)
  const child2 = (v2 as unknown as { child: import('node:child_process').ChildProcess }).child
  const exited2 = new Promise<number | null>((resolve) => child2.once('exit', (code) => resolve(code)))
  try {
    v2.importKey(randomBytes(32))
    assert.throws(() => v2.ping())
    const code = await Promise.race([exited2, new Promise<string>((r) => setTimeout(() => r('timeout'), 15000))])
    assert.equal(code, 13)
  } finally {
    if (prev === undefined) delete process.env.MM_VAULT_TEST_CRASH
    else process.env.MM_VAULT_TEST_CRASH = prev
    try { v2.close() } catch { /* already dead */ }
  }
})

test('vault pipelined openChunks round-trips correctly (correctness only, no timing)', opts, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    const dom = randomBytes(16)
    const h = v.importKey(randomBytes(32))
    const hdr = makeHeader(dom)
    const plain = randomBytes(65536)
    const n = nonceOf(hdr.prefix, 0, false)
    const sealed = v.sealChunk(h, hdr.fileId, hdr.raw, n, plain)
    const out = v.openChunks(h, hdr.fileId, hdr.raw, Array.from({ length: 4 }, () => ({ nonce: n, sealed })))
    assert.equal(out.length, 4)
    for (const o of out) assert.ok(Buffer.from(o as Uint8Array).equals(plain))
  } finally {
    v.close()
  }
})

// Opt-in benchmark: `npm run bench:vault` (MM_VAULT_BENCH=1). Not part of npm test because timing is load-sensitive.
const benchOpts = { skip: have ? (process.env.MM_VAULT_BENCH === '1' ? false : 'set MM_VAULT_BENCH=1 (npm run bench:vault)') : opts.skip }
test('vault chunk-open throughput (64 KiB chunks) vs JS backend, budget 300 MB/s', benchOpts, async () => {
  const v = await VaultClient.launch(EXE)
  try {
    const dom = randomBytes(16)
    const key = randomBytes(32)
    const h = v.importKey(key)
    const hdr = makeHeader(dom)
    const n = nonceOf(hdr.prefix, 0, false)
    const sealed = v.sealChunk(h, hdr.fileId, hdr.raw, n, randomBytes(65536))
    const js = new JsCryptoBackend()
    const jh = js.adopt(dom.toString('hex'), key)
    const rate = (fn: () => void): number => {
      for (let i = 0; i < 50; i++) fn()
      const N = 2000
      const t = process.hrtime.bigint()
      for (let i = 0; i < N; i++) fn()
      return (N * 65536) / 1048576 / (Number(process.hrtime.bigint() - t) / 1e9)
    }
    const single = rate(() => v.openChunk(h, hdr.fileId, hdr.raw, n, sealed))
    const items = Array.from({ length: 8 }, () => ({ nonce: n, sealed }))
    const batched = rate(() => v.openChunks(h, hdr.fileId, hdr.raw, items)) * 8
    const jsRate = rate(() => js.openChunk(jh, hdr.fileId, hdr.raw, n, sealed))
    console.log(`vault open: single ${single.toFixed(0)} MB/s, pipelined x8 ${batched.toFixed(0)} MB/s; JS open ${jsRate.toFixed(0)} MB/s`)
    // The reader (cp3) uses the pipelined call; the budget applies to it. Single round trips are reported only.
    assert.ok(batched >= 300, `pipelined vault open ${batched.toFixed(0)} MB/s is under the 300 MB/s budget`)
  } finally {
    v.close()
  }
})
