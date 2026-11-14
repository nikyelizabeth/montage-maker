import test from 'node:test'
import assert from 'node:assert/strict'
import { startVaultIfEnabled, vaultEnabled, vaultExePath } from '../src/main/vault/startVault'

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

test('enabled but exe missing: declined fallback throws, never silently JS', async () => {
  const lines: string[] = []
  await assert.rejects(
    startVaultIfEnabled({ env: { MM_KEY_VAULT: '1' }, exePath: null, confirmJsFallback: async () => false, log: (l) => lines.push(l) }),
    /fallback was not accepted/
  )
  const ok = await startVaultIfEnabled({ env: { MM_KEY_VAULT: '1' }, exePath: null, confirmJsFallback: async () => true, log: (l) => lines.push(l) })
  assert.deepEqual(ok, { backend: 'js' })
})
