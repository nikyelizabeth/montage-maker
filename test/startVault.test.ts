import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { startVaultIfEnabled, vaultEnabled, vaultExePath, verifyVaultExe } from '../src/main/vault/startVault'

test('vault is dark unless MM_KEY_VAULT=1', async () => {
  assert.equal(vaultEnabled({}), false)
  assert.equal(vaultEnabled({ MM_KEY_VAULT: '1' }), true)
  const r = await startVaultIfEnabled({ env: {}, exePath: null, confirmJsFallback: async () => assert.fail('no prompt'), log: () => {} })
  assert.equal(r, null)
})

test('exe path: packaged vs dev, null when missing', () => {
  const yes = () => true
  assert.match(vaultExePath({ packaged: true, resourcesPath: 'C:\\r', appPath: 'C:\\a', exists: yes })!, /vault[\\/]mm-vault\.exe$/)
  assert.match(vaultExePath({ packaged: false, resourcesPath: 'C:\\r', appPath: 'C:\\a', exists: yes })!, /native[\\/]vault[\\/]build[\\/]Release[\\/]mm-vault\.exe$/)
  assert.equal(vaultExePath({ packaged: true, resourcesPath: 'C:\\r', appPath: 'C:\\a', exists: () => false }), null)
})

test('hash check: match passes, mismatch/missing-when-required never launch', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mmv-'))
  try {
    const exe = path.join(dir, 'mm-vault.exe')
    writeFileSync(exe, 'fake-exe')
    verifyVaultExe(exe, false) // dev: no sidecar is fine
    assert.throws(() => verifyVaultExe(exe, true), /no integrity hash/)
    writeFileSync(`${exe}.sha256`, createHash('sha256').update('fake-exe').digest('hex') + '\n')
    verifyVaultExe(exe, true)
    writeFileSync(exe, 'tampered')
    assert.throws(() => verifyVaultExe(exe, true), /hash mismatch/)
    // Through the start path: a tampered exe is "unavailable", so the user must accept JS explicitly.
    await assert.rejects(
      startVaultIfEnabled({ env: { MM_KEY_VAULT: '1' }, exePath: exe, requireHash: true, confirmJsFallback: async () => false, log: () => {} }),
      /fallback was not accepted: .*hash mismatch/
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('enabled but exe missing: declined fallback throws, never silently JS', async () => {
  const lines: string[] = []
  await assert.rejects(
    startVaultIfEnabled({ env: { MM_KEY_VAULT: '1' }, exePath: null, confirmJsFallback: async () => false, log: (l) => lines.push(l) }),
    /fallback was not accepted/
  )
  const ok = await startVaultIfEnabled({ env: { MM_KEY_VAULT: '1' }, exePath: null, confirmJsFallback: async () => true, log: (l) => lines.push(l) })
  assert.deepEqual(ok, { backend: 'js' })
})
